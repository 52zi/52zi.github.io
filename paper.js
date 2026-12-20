/**
 * 排版模型的绘图层。按所选纸张设置 viewBox，每个 SVG 用户单位对应 1 mm。
 * 页眉页脚用整页坐标；正文每行平移一次后用行内坐标，避免重复叠加边距。
 */
const Paper = (() => {
  // 中文使用系统字体回退链；拉丁字母、数字及拼音沿用 Layout 测宽时的字体。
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
  // y 是文字基线，不是顶边。原文和标题用 textContent 写入，不能当 SVG 标记解析。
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
  // 四线三格：上下实线、中间两条等距虚线。汉字上方的注音区与方格共用边线。
  function lines(g, w, h, color, sharedBottom=false) {
    path(g,`M0 0H${w}` + (sharedBottom ? '' : `M0 ${h}H${w}`),color);
    path(g,`M0 ${h/3}H${w}M0 ${2*h/3}H${w}`,color,true);
  }
  /** 一行只拼两组路径：实线外框和分隔线、虚线辅助线。h 为顶部拼音区高度。 */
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
      // 米字格在十字上加两条对角线：左上 → 右下，抬笔至右上 → 左下。
      if (o.grid === 'mi') guides += `M${x} ${h}l${s} ${s}m0 -${s}l-${s} ${s}`;
    }
    path(g, guides, o.color, true);
    path(g, edge, o.color);
  }
  // 仅屏幕预览将拼音暴露为可聚焦的校音按钮。导出和打印只保留文字。
  function reading(g, cell, value, x, y, size, color, interactive) {
    const label = text(g,value,x,y,size,Layout.latin,color);
    if (interactive) {
      label.dataset.read = cell.id;
      label.setAttribute('role','button');
      label.setAttribute('tabindex','0');
      label.setAttribute('aria-label',`${t('校正读音')} ${value}`);
    }
    return label;
  }
  // 阅读排版中的 x 已按变宽字音对算好。纯拼音模式仍需画出没有拼音的标点等内容。
  function strokeTarget(el,cell) {
    if (!/^\p{Script=Han}$/u.test(cell.text)) return;
    el.dataset.glyph = cell.text;
    el.dataset.sound = cell.py || '';
    if (!cell.step && !cell.trace) {
      el.setAttribute('role','button');
      el.setAttribute('tabindex','0');
      el.setAttribute('aria-label',`${t('播放笔顺')} ${cell.text}`);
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
      const glyph = text(g,cell.text,cell.x,only ? size : size*1.62,cell.latin ? size*.8 : size,
        cell.latin ? Layout.latin : fonts[o.font],ink);
      if (interactive) strokeTarget(glyph,cell);
    }
  }
  function squareText(g, model, cell, i, interactive) {
    const {o,pyHeight:h} = model;
    const copy = o.format === 'copy';
    const faint = cell.trace || !o.highlight;
    // 上下两层共用同一列中心。writePy 留出空注音区；dictate 只隐藏有注音的汉字。
    const x = (i+.5) * o.size;
    if (h && cell.py && o.study !== 'writePy') {
      const py = Layout.syllable(cell.py, o.tone);
      // 较长的音节（如 zhuāng）最多占列宽的 94%，避免碰到相邻格的读音。
      const fontSize = Math.min(h*.645, o.size*.94 / Layout.width(py,1));
      const label = reading(g,cell,py,x,h*2/3,fontSize,copy ? o.copyInk : faint ? o.traceColor : muted,interactive);
      if (copy && faint) label.setAttribute('fill-opacity',o.copyOpacity/100);
    }
    if (o.mode === 'han' && o.study === 'dictate' && cell.py) return;
    if (cell.paths) {
      // Hanzi Writer 字面为 1024 × 1024，纵轴从 -124 到 900，向上为正。
      const scale = o.size * .82 * o.scale / 100 / 1024;
      const y = h + o.size*(.5 + o.offset/100);
      const transform = `matrix(${scale} 0 0 ${-scale} ${x-512*scale} ${y+388*scale})`;
      for (let j=0; j<(cell.step ?? cell.paths.length); j++) {
        node(g,'path',{d:cell.paths[j],transform,fill:j+1 === cell.step ? o.traceColor : ink});
      }
      if (interactive) strokeTarget(node(g,'rect',{x:x-o.size/2,y:h,width:o.size,height:o.size,fill:'transparent'}),cell);
      return;
    }
    const isLatin = /^[\da-z]$/iu.test(cell.text);
    const size = o.size * (isLatin ? .88 : .72) * o.scale / 100;
    const glyph = text(g,cell.text,x,h + o.size*(.5 + o.offset/100) + size*(isLatin ? .36 : .34),size,
      isLatin ? Layout.latin : fonts[o.font], copy ? o.copyInk : faint ? o.traceColor : ink);
    if (copy && faint) glyph.setAttribute('fill-opacity',o.copyOpacity/100);
    if (interactive) strokeTarget(glyph,cell);
  }

  // 笔顺只用本字轮廓；两行仍放不下时按实际笔数缩小，保留最后一笔。
  function lessonStrip(svg,model,cell,y,interactive) {
    const {left,w,o} = model;
    const label = node(svg,'g',{transform:`translate(${left} ${y})`});
    text(label,t('组词'),0,7.5,3,fonts.hei,muted,'start');
    path(label,'M13 9H35',muted);
    if (o.study === 'dictate') return;
    const word = Schoolbook.words.get(cell.text);
    if (word && pinyinPro.pinyin(word,{type:'array'})[word.indexOf(cell.text)] === cell.py) {
      text(label,word,19,7.5,4.4,fonts[o.font],ink);
    }
    const paths = Practice.paths?.[cell.text];
    if (!paths?.length) return;
    const width = w-38, lines = paths.length*6 > width ? 2 : 1;
    const count = Math.ceil(paths.length/lines), size = Math.min(11/lines,width/count);
    const mini = {pyHeight:0,o:{...o,size,scale:100,offset:0}};
    for (let r=0;r<lines;r++) {
      const g = node(svg,'g',{transform:`translate(${left+38} ${y+1+r*size})`});
      for (let i=0;i<count && r*count+i<paths.length;i++) {
        squareText(g,mini,{...cell,paths,step:r*count+i+1},i,interactive);
      }
    }
  }

  function mathRow(g,model,row,answers) {
    const cellWidth = model.w/model.cols;
    const size = Math.min(model.o.size*.49,cellWidth/7.5);
    const y = model.o.size*.65;
    row.forEach(([a,op,b,result],i) => {
      const x = i*cellWidth;
      const sum = `${a} ${op} ${b} =`;
      text(g,sum,x+1,y,Math.min(size,(cellWidth*.63-1)/Layout.width(sum,1)),Layout.latin,ink,'start');
      path(g,`M${x+cellWidth*.66} ${y+1.5}h${cellWidth*.29}`,model.o.color);
      if (answers) text(g,result,x+cellWidth*.805,y,size,Layout.latin,'#126851');
    });
  }

  /**
   * @param {object} model Layout.paginate 的返回值。
   * @param {number} page 页索引，从 0 开始，调用方保证在 pages 范围内。
   * @param {boolean} interactive 是否附加预览专用的校音入口。
   * @returns {SVGSVGElement} 完整单页，尚未挂载到 DOM。
   */
  function render(model, page, interactive=false) {
    const {o,left,top,bottom,labels,pitch,perPage,pages,w,square} = model;
    const answers = page >= model.questionPages;
    const title = answers ? `${t('答案')} · ${page-model.questionPages+1}` : model.title;
    const {width,height} = o.paper;
    const svg = node(null,'svg',{width:`${width}mm`,height:`${height}mm`,viewBox:`0 0 ${width} ${height}`,lang:'zh-CN'});
    node(svg,'rect',{width,height,fill:'white'});
    // 窄纸或大边距时缩短填写横线，给标题保留一栏。
    const slot = Math.min(35,w / Math.max(1,labels.length + Number(!!title)));
    if (title) {
      const titleSize = Math.min(6.1,(w-labels.length*slot)/title.length);
      text(svg,title,left,top-6,titleSize,fonts.kai,ink,'start').setAttribute('font-weight','bold');
    }
    labels.forEach((label,i) => {
      const x = left + w - slot*(labels.length-i) + 4;
      const caption = t(label);
      const gap = Math.min(slot-8,Math.max(9,Layout.width(caption,3.4)+2));
      text(svg,caption,x,top-6,3.4,fonts.hei,muted,'start');
      path(svg,`M${x+gap} ${top-5.5}h${slot-4-gap}`,'#a2afa9');
    });
    // 按物理行数而非已有内容行数绘制，使末页余下的行也有可供练写的格线。
    for (let r=0;r<perPage;r++) {
      const row = pages[page][r] || [];
      const y = top+r*pitch;
      if (model.strip && row[0]) lessonStrip(svg,model,row[0],y,interactive);
      const g = node(svg,'g',{transform:`translate(${left} ${y+(model.strip || 0)})`});
      if (o.variant === 'math') {
        mathRow(g,model,row,answers);
      } else if (o.variant === 'pen') {
        path(g,`M0 0H${w}M0 ${o.size}H${w}`,o.color);
        const [first,rest] = School.penRow(o.pattern,r,w,o.size);
        path(g,first,ink);
        path(g,rest,o.traceColor,true);
        g.lastChild.setAttribute('stroke-width','.45');
      } else if (o.variant === 'blank' && o.blankType === 'lined') {
        path(g,`M0 ${o.size}H${w}`,o.color);
      } else if (model.article) {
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
  /**
   * 使用当前文档已加载的字体重画 SVG，避免 file:// 下图片上下文丢失网页字体。
   * 处理白底、线条、笔画轮廓及文字，行组平移后应用单个笔画的矩阵。
   * 新增图元、嵌套变换或样式时要同步检查这里，不能视为通用 SVG 转换器。
   * @param {SVGSVGElement} svg render() 返回的非交互单页。
   * @returns {Promise<Blob|null>} 浏览器编码成功时返回 PNG，失败可能为 null。
   */
  function png(svg) {
    const canvas = document.createElement('canvas');
    // 从导出快照取纸张毫米尺寸，按每英寸约 300 像素栅格化。
    const {width,height} = svg.viewBox.baseVal;
    canvas.width = Math.round(width*300/25.4);
    canvas.height = Math.round(height*300/25.4);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.scale(canvas.width/width, canvas.height/height);
    for (const el of svg.querySelectorAll('path,text')) {
      ctx.save();
      const attr = name => el.getAttribute(name);
      if (el.parentNode.localName === 'g') {
        const {e,f} = el.parentNode.transform.baseVal.getItem(0).matrix;
        ctx.translate(e,f);
      }
      if (el.localName === 'path' && attr('fill') !== 'none') {
        const {a,b,c,d,e,f} = el.transform.baseVal.getItem(0).matrix;
        ctx.transform(a,b,c,d,e,f);
        ctx.fillStyle = attr('fill');
        ctx.fill(new Path2D(attr('d')));
      } else if (el.localName === 'path') {
        ctx.strokeStyle = attr('stroke');
        ctx.lineWidth = Number(attr('stroke-width'));
        ctx.globalAlpha = Number(attr('stroke-opacity') || 1);
        if (attr('stroke-dasharray')) ctx.setLineDash(attr('stroke-dasharray').split(' ').map(Number));
        ctx.stroke(new Path2D(attr('d')));
      } else {
        ctx.fillStyle = attr('fill');
        ctx.globalAlpha = Number(attr('fill-opacity') || 1);
        ctx.textAlign = attr('text-anchor') === 'middle' ? 'center' : 'left';
        ctx.translate(Number(attr('x')),Number(attr('y')));
        // 字号放大 100 倍、坐标反向缩小，避免毫米小数直接作为极小的 CSS 字号。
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
