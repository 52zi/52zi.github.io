// 查询内容只在本页流转，网址和资源请求不携带生字。
function createDictionary() {
  const $ = id => document.getElementById(id);
  const names = {mistakes:'错字本',stars:'本地收藏',recent:'历史记录'};
  const books = {};
  const unavailable = () => $('warning').textContent = '本机存储不可用，更改只在当前页面有效。';
  for (const key in names) {
    books[key] = [];
    try {
      const saved = JSON.parse(localStorage.getItem('moge.learn.'+key) || '[]');
      books[key] = saved.filter(c => typeof c === 'string' && Object.hasOwn(Unihan,c));
    } catch { unavailable(); }
  }
  function save(key,values) {
    books[key] = values;
    try { localStorage.setItem('moge.learn.'+key,JSON.stringify(values)); } catch { unavailable(); }
  }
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
  $('step').onclick = () => { pause(); frame(position % total + 1); };
  $('play').onclick = () => {
    if (timer) return pause();
    if (position === total) frame(0);
    $('play').textContent = t('暂停');
    timer = setInterval(() => frame(position+1),550);
  };
  function toggles() {
    for (const key of ['mistakes','stars']) {
      const chosen = books[key].includes(current);
      $(key).textContent = t(key === 'stars' ? (chosen ? '取消收藏' : '收藏') : (chosen ? '移出错字本' : '加入错字本'));
      $(key).setAttribute('aria-pressed',chosen);
      $(key).onclick = () => {
        save(key,chosen ? books[key].filter(c => c !== current) : [current,...books[key]]);
        toggles();
      };
    }
  }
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
  async function lookup(c,record=true) {
    pause();
    if (!Object.hasOwn(Unihan,c)) {
      $('error').textContent = '请输入一个基本区汉字（如“海”）。';
      return;
    }
    current = c;
    if (record) save('recent',[c,...books.recent.filter(x => x !== c)].slice(0,50));
    $('error').textContent = '';
    $('search').elements[0].value = c;
    const [r,n,meaning] = Unihan[c];
    const sound = pinyinPro.pinyin(c,{multiple:true});
    $('sound').textContent = sound === c ? '暂无拼音' : sound;
    $('facts').textContent = `部首 ${r}　总笔画 ${n}　U+${c.codePointAt(0).toString(16).toUpperCase()}`;
    $('meaning').textContent = meaning || '暂无英文释义';
    toggles();
    $('practice').onclick = () => sheetsFrom('brush',[c]);
    $('glyph').textContent = c;
    $('orderHint').textContent = '';
    $('orderSteps').replaceChildren();
    $('play').disabled = $('step').disabled = true;
    $('progress').textContent = t('正在加载笔顺…');
    let fallback;
    try {
      fallback = await Practice.loadDictionaryChar(c);
    } catch {
      if (c === current) $('progress').replaceChildren(button(t('笔顺加载失败，点击重试'),()=>lookup(c,false)));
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
      else if (strokes.length !== n) $('orderHint').textContent = t('字典标注 {n} 笔，本字形演示 {m} 笔。',{n,m:strokes.length});
      $('glyph').innerHTML = `<svg class="sample" role="img" aria-label="${c}" viewBox="-80 -80 1184 1184"><g transform="translate(0 900) scale(1 -1)" fill="#183b34">${body}</g></svg>`;
    } else if (code && code.length === n) {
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
    $('play').disabled = $('step').disabled = false;
  }
  $('search').onsubmit = e => { e.preventDefault(); lookup(e.target.elements[0].value.trim()); };
  function button(label,click) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = click;
    return b;
  }
  function character(c) {
    return button(c,() => {
      location.hash = 'dictionary';
      lookup(c);
      window.scrollTo(0,0);
    });
  }
  const aliases = {水:'氵',手:'扌',心:'忄',人:'亻',言:'讠',金:'钅',食:'饣',糸:'纟',艸:'艹',犬:'犭',衣:'衤',火:'灬',辵:'辶',示:'礻',阜:'阝',邑:'阝',竹:'⺮',門:'门',貝:'贝',馬:'马',車:'车',鳥:'鸟',魚:'鱼',頁:'页',風:'风',見:'见',刀:'刂',肉:'月',攴:'攵'};
  const chars = Object.keys(Unihan).sort((a,b)=>Unihan[a][1]-Unihan[b][1]);
  const roots = [...new Set(chars.map(c=>Unihan[c][0]))];
  for (const r of roots) $('radical').add(new Option(r+(aliases[r] ? ' / '+aliases[r] : ''),r));
  function filter() {
    const hits = chars.filter(c=>Unihan[c][0] === $('radical').value && (!$('count').value || Unihan[c][1] === +$('count').value));
    $('matches').replaceChildren();
    $('total').textContent = `${hits.length} 字`;
    $('more').onclick = () => {
      $('matches').append(...hits.splice(0,60).map(character));
      $('more').hidden = !hits.length;
    };
    $('more').onclick();
  }
  $('radical').onchange = () => {
    const counts = chars.filter(c=>Unihan[c][0] === $('radical').value).map(c=>Unihan[c][1]);
    $('count').replaceChildren(new Option('全部笔画',''),...[...new Set(counts)].map(n=>new Option(n+' 画',n)));
    filter();
  };
  $('count').onchange = filter;
  $('radical').value = '水';
  $('radical').onchange();
  function review() {
    $('lists').replaceChildren();
    for (const key in names) {
      const values = books[key];
      const row = document.createElement('div'), title = document.createElement('h2'), group = document.createElement('div');
      row.className = 'actions';
      group.className = 'characters';
      title.textContent = `${t(names[key])} · ${values.length}`;
      row.append(title);
      if (values.length) {
        row.append(button(t('识字卡'),()=>sheetsFrom('cards',values)),button(t('书法字帖'),()=>sheetsFrom('brush',values)),button(t('清空'),()=>{
          if (confirm(t('清空{book}？',{book:t(names[key])}))) { save(key,[]); review(); }
        }));
        group.append(...values.map(c=>{
          const item = document.createElement('span');
          const remove = button('×',()=>{
            save(key,values.filter(value=>value !== c));
            review();
          });
          remove.className = 'remove';
          remove.title = t('从{book}移除{char}',{book:t(names[key]),char:c});
          remove.setAttribute('aria-label',remove.title);
          item.append(character(c),remove);
          return item;
        }));
      } else group.textContent = t('暂无记录');
      $('lists').append(row,group);
    }
  }
  return {pause,review,show:()=>lookup(current,false)};
}
