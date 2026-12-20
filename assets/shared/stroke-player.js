// 字典与纸面预览共用，独立于复习本和字典检索。
function createStrokePlayer() {
  const $ = id => document.getElementById(id);
  let current = '春', timer, position = 0, total = 0, paths = [], steps = [];
  function pause() {
    clearInterval(timer);
    timer = null;
    $('play').textContent = t('播放笔顺');
  }
  function frame(n) {
    position = n;
    paths.forEach((path,i) => path.setAttribute('fill',i >= n ? '#eeeae2' : i === n-1 ? '#be462e' : '#183b34'));
    steps.forEach((step,i) => {
      if (i === n-1) step.setAttribute('aria-current','step');
      else step.removeAttribute('aria-current');
    });
    $('progress').textContent = `${n} / ${total} 笔`;
    if (n === total) pause();
  }
  $('previousStroke').onclick = () => { pause(); frame(Math.max(0,position-1)); };
  $('step').onclick = () => { pause(); frame(position % total + 1); };
  function start() {
    clearInterval(timer);
    timer = setInterval(() => frame(position+1),550/Number($('strokeSpeed').value));
  }
  $('strokeSpeed').onchange = () => { if (timer) start(); };
  $('play').onclick = () => {
    if (timer) return pause();
    if (position === total) frame(0);
    $('play').textContent = t('暂停');
    start();
  };
  // 部件按实际墨迹居中，限制放大倍数，避免把“一”等细笔画拉满半格。
  function compose(ids) {
    $('glyph').innerHTML = `<svg class="sample" role="img" aria-label="${current}" viewBox="-80 -80 1184 1184"><g transform="translate(0 900) scale(1 -1)" fill="#183b34"></g></svg>`;
    const tokens = [...ids];
    function fit(node,x,y,w,h) {
      const box = node.getBBox();
      const sx = Math.min(1.05,w/box.width), sy = Math.min(1.05,h/box.height);
      node.setAttribute('transform',`translate(${x} ${y}) scale(${sx} ${sy}) translate(${-box.x-box.width/2} ${-box.y-box.height/2})`);
    }
    // IDS 为前缀表达式，先排子组再测量父组。DOM 顺序就是动画顺序。
    function draw(node) {
      const op = tokens.shift();
      if (Practice.paths[op]) {
        node.innerHTML = Practice.paths[op].map(d=>`<path d="${d}"/>`).join('');
        return op;
      }
      const count = '⿲⿳'.includes(op) ? 3 : 2;
      const groups = Array.from({length:count},()=>node.appendChild(document.createElementNS(node.namespaceURI,'g')));
      const names = groups.map(draw);
      const [first,second] = groups;
      if (op === '⿴') {
        // 原库囗的内空范围约 x=292..743, y=165..690；末横移到内件之后。
        fit(second,517,427,406,474);
        node.append(first.lastElementChild);
      } else if (op === '⿺') {
        // 沊：冘的竖弯钩托住水，不能把整个冘等比例缩到左边。
        for (const path of [...first.children].slice(0,3)) path.setAttribute('transform','scale(.58 1)');
        first.lastElementChild.setAttribute('transform','translate(-310 0) scale(1.32 1)');
        fit(second,674,450,422,614);
      } else {
        const horizontal = '⿰⿲'.includes(op);
        const weights = groups.map(g=>Math.sqrt(g.querySelectorAll('path').length));
        const sum = weights.reduce((a,b)=>a+b);
        const ratio = Math.max(.30,Math.min(.70,weights[0]/sum));
        let offset = 0;
        groups.forEach((g,i)=>{
          const size = count === 2 ? 900*(i ? 1-ratio : ratio) : 868*(.16+.52*weights[i]/sum);
          const center = offset+size/2;
          if (horizontal) fit(g,46+center,388,size,900);
          else fit(g,512,854-center,900,size);
          offset += size+32;
        });
      }
      return names.join(' + ');
    }
    const label = draw($('glyph').querySelector('svg > g'));
    $('orderHint').textContent = `${t('部件组合示意')} · ${current}：${label}`;
  }
  async function show(c,n) {
    pause();
    current = c;
    $('glyph').textContent = c;
    $('orderHint').textContent = '';
    $('orderSteps').replaceChildren();
    $('previousStroke').disabled = $('play').disabled = $('step').disabled = true;
    $('progress').textContent = t('正在加载笔顺…');
    let fallback;
    try {
      if (n === undefined) {
        // 独立编辑器首次打开时并行读取字典；缺少字典仍能展示轮廓。
        [fallback,n] = await Promise.all([Practice.loadDictionaryChar(c),Practice.strokeCount(c).catch(()=>null)]);
      } else fallback = await Practice.loadDictionaryChar(c);
    } catch {
      if (c === current) $('progress').replaceChildren(button(t('笔顺加载失败，点击重试'),()=>show(c,n)));
      return;
    }
    if (c !== current) return;
    const {part,code,ids} = fallback || {};
    paths = [];
    steps = [];
    const strokes = Practice.paths[part || c];
    if (strokes) {
      // 品字形示意按上、左下、右下排列，不用部件替换字典中的本字。
      const outline = strokes.map(d=>`<path d="${d}"/>`).join('');
      const body = part ? [[256,450],[0,-62],[512,-62]].map(([x,y])=>`<g transform="translate(${x} ${y}) scale(.5)">${outline}</g>`).join('') : outline;
      if (part) $('orderHint').textContent = `${t('部件组合示意')} · ${part} × 3`;
      // 字典与轮廓库的笔画划分可能不同，保留完整轮廓，不截断或拼凑笔画。
      else if (n && strokes.length !== n) $('orderHint').textContent = t('字典标注 {n} 笔，本字形演示 {m} 笔。',{n,m:strokes.length});
      $('glyph').innerHTML = `<svg class="sample" role="img" aria-label="${c}" viewBox="-80 -80 1184 1184"><g transform="translate(0 900) scale(1 -1)" fill="#183b34">${body}</g></svg>`;
    } else if (code && (!n || code.length === n)) {
      if (ids) compose(ids);
      else $('orderHint').textContent = t('五类笔顺参考（非字形动画）');
      const labels = ['', '横/提','竖','撇','点/捺','折'];
      steps = [...code].map(d => {
        const step = document.createElement('span');
        step.textContent = labels[d];
        return step;
      });
      $('orderSteps').append(...steps);
    } else { $('progress').textContent = t('暂未收录此字笔顺'); return; }
    paths = [...$('glyph').querySelectorAll('path')];
    total = paths.length || steps.length;
    position = total;
    $('progress').textContent = `${position} 笔`;
    $('previousStroke').disabled = $('play').disabled = $('step').disabled = false;
  }
  function button(label,click) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = click;
    return b;
  }
  return {show,pause};
}
