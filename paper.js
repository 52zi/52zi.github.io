const Paper = (() => {
  const fonts = {
    kai: 'KaiTi, STKaiti, "Kaiti SC", DFKai-SB, serif',
    song: 'SimSun, "Songti SC", serif',
    hei: 'SimHei, "Microsoft YaHei", sans-serif',
    fang: 'FangSong, STFangsong, serif',
    yahei: '"Microsoft YaHei", "PingFang SC", sans-serif'
  };
  const ink = '#222e2a';
  const muted = '#54655f';
  function node(parent, tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    parent?.append(el);
    return el;
  }
  function text(parent, str, x, y, size, font, fill, anchor='middle') {
    const el = node(parent, 'text', {x,y,'font-family':font,'font-size':size,'text-anchor':anchor,fill});
    el.textContent = str;
    return el;
  }
  function path(g, d, color, faint=false) {
    if (!d) return;
    const p = node(g,'path',{d,fill:'none',stroke:color,'stroke-width':faint ? .15 : .24});
    if (faint) {
      p.setAttribute('stroke-dasharray','1 .9');
      p.setAttribute('stroke-opacity','.68');
    }
  }
  function lines(g, w, h, color, sharedBottom=false) {
    path(g,`M0 0H${w}` + (sharedBottom ? '' : `M0 ${h}H${w}`),color);
    path(g,`M0 ${h/3}H${w}M0 ${2*h/3}H${w}`,color,true);
  }
  function squares(g, model) {
    const {o,cols,w,pyHeight:h} = model;
    const s = o.size;
    if (h) lines(g,w,h,o.color,true);
    let edge = `M0 ${h}h${w}v${s}H0Z`;
    let guides = o.grid === 'box' ? '' : `M0 ${h+s/2}h${w}`;
    for (let i = 0; i < cols; i++) {
      const x = s * i;
      if (i) edge += `M${x} ${h}v${s}`;
      if (o.grid !== 'box') guides += `M${x+s/2} ${h}v${s}`;
      if (o.grid === 'mi') guides += `M${x} ${h}l${s} ${s}m0 -${s}l-${s} ${s}`;
    }
    path(g, guides, o.color, true);
    path(g, edge, o.color);
  }
  function reading(g, cell, value, x, y, size, color, interactive) {
    const label = text(g,value,x,y,size,Layout.latin,color);
    if (interactive) {
      label.dataset.read = cell.id;
      label.setAttribute('role','button');
      label.setAttribute('tabindex','0');
      label.setAttribute('aria-label',`校正读音 ${value}`);
    }
  }
  function articleText(g, model, row, interactive) {
    const {o,article:{size,pySize}} = model;
    const only = o.format === 'pinyin';
    for (const cell of row) {
      if (cell.py) {
        reading(g,cell,cell.py,cell.x,only ? size : pySize,pySize,o.pyColor,interactive);
        if (only) continue;
      }
      text(g,cell.text,cell.x,only ? size : size*1.62,cell.latin ? size*.8 : size,
        cell.latin ? Layout.latin : fonts[o.font],ink);
    }
  }
  function squareText(g, model, cell, i, interactive) {
    const {o,pyHeight:h} = model;
    const x = (i+.5) * o.size;
    if (h && cell.py && o.study !== 'writePy') {
      const py = Layout.syllable(cell.py, o.tone);
      const fontSize = Math.min(h*.645, o.size*.94 / Layout.width(py,1));
      reading(g,cell,py,x,h*2/3,fontSize,cell.trace || !o.highlight ? o.traceColor : muted,interactive);
    }
    if (o.mode === 'han' && o.study === 'dictate' && cell.py) return;
    const isLatin = /^[\da-z]$/iu.test(cell.text);
    const size = o.size * (isLatin ? .88 : .72) * o.scale / 100;
    text(g,cell.text,x,h + o.size*(.5 + o.offset/100) + size*(isLatin ? .36 : .34),size,
      isLatin ? Layout.latin : fonts[o.font], cell.trace || !o.highlight ? o.traceColor : ink);
  }

  function render(model, page, interactive=false) {
    const {o,left,top,bottom,title,labels,pitch,perPage,pages,w,square} = model;
    const svg = node(null,'svg',{width:'210mm',height:'297mm',viewBox:'0 0 210 297',lang:'zh-CN'});
    node(svg,'rect',{width:210,height:297,fill:'white'});
    if (title) {
      const titleSize = Math.min(6.1,(w-labels.length*35)/title.length);
      text(svg,title,left,top-6,titleSize,fonts.kai,ink,'start').setAttribute('font-weight','bold');
    }
    labels.forEach((label,i) => {
      const x = left + w - 31 - 35*(labels.length-1-i);
      text(svg,label,x,top-6,3.4,fonts.hei,muted,'start');
      path(svg,`M${x+9} ${top-5.5}h22`,'#a2afa9');
    });
    for (let r=0;r<perPage;r++) {
      const g = node(svg,'g',{transform:`translate(${left} ${top+r*pitch})`});
      const row = pages[page][r] || [];
      if (model.article) {
        articleText(g,model,row,interactive);
      } else if (square) {
        squares(g,model);
        row.forEach((cell,i) => squareText(g,model,cell,i,interactive));
      } else {
        lines(g,w,o.size,o.color);
        for (const cell of row) {
          text(g,cell.text,cell.offset,o.size*(2/3 + o.offset/100),cell.size,Layout.latin,cell.trace || !o.highlight ? o.traceColor : ink,'start');
        }
      }
    }
    if (o.showPageNo) text(svg,`${page+1} / ${pages.length}`,left+w/2,bottom-1,3,'Arial, sans-serif',muted);
    return svg;
  }
  // Replay the printable SVG primitives with the page's loaded fonts. Loading a
  // standalone SVG as an image would lose the local web fonts under file://.
  function png(svg) {
    const canvas = document.createElement('canvas');
    canvas.width = 2480;
    canvas.height = 3508;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.scale(canvas.width/210, canvas.height/297);
    for (const el of svg.querySelectorAll('path,text')) {
      ctx.save();
      const attr = name => el.getAttribute(name);
      if (el.parentNode.localName === 'g') {
        const {e,f} = el.parentNode.transform.baseVal.getItem(0).matrix;
        ctx.translate(e,f);
      }
      if (el.localName === 'path') {
        ctx.strokeStyle = attr('stroke');
        ctx.lineWidth = Number(attr('stroke-width'));
        ctx.globalAlpha = Number(attr('stroke-opacity') || 1);
        if (attr('stroke-dasharray')) ctx.setLineDash(attr('stroke-dasharray').split(' ').map(Number));
        ctx.stroke(new Path2D(attr('d')));
      } else {
        ctx.fillStyle = attr('fill');
        ctx.textAlign = attr('text-anchor') === 'middle' ? 'center' : 'left';
        ctx.translate(Number(attr('x')),Number(attr('y')));
        ctx.scale(.01,.01);
        ctx.font = `${attr('font-weight') || 'normal'} ${100*Number(attr('font-size'))}px ${attr('font-family')}`;
        ctx.fillText(el.textContent,0,0);
      }
      ctx.restore();
    }
    return new Promise(resolve => canvas.toBlob(resolve,'image/png'));
  }
  return {render,png};
})();
