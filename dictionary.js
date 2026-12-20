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
  let current = '春', timer, position = 0, paths = [];
  function pause() {
    clearInterval(timer);
    timer = null;
    $('play').textContent = t('播放笔顺');
  }
  function frame(n) {
    position = n;
    paths.forEach((path,i) => {
      if (path.localName === 'path') path.setAttribute('fill',i >= n ? '#eeeae2' : i === n-1 ? '#be462e' : '#183b34');
      else if (i === n-1) path.setAttribute('aria-current','step');
      else path.removeAttribute('aria-current');
    });
    $('progress').textContent = `${n} / ${paths.length} 笔`;
    if (n === paths.length) pause();
  }
  $('step').onclick = () => { pause(); frame(position % paths.length + 1); };
  $('play').onclick = () => {
    if (timer) return pause();
    if (position === paths.length) frame(0);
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
    const {part,code} = fallback || {};
    const strokes = Practice.paths[part || c];
    if (strokes) {
      // 品字形示意按上、左下、右下排列，不用部件替换字典中的本字。
      const outline = strokes.map(d=>`<path d="${d}"/>`).join('');
      const body = part ? [[256,450],[0,-62],[512,-62]].map(([x,y])=>`<g transform="translate(${x} ${y}) scale(.5)">${outline}</g>`).join('') : outline;
      if (part) $('orderHint').textContent = `${t('部件组合示意')} · ${part} × 3`;
      $('glyph').innerHTML = `<svg class="sample" role="img" aria-label="${c}" viewBox="-80 -80 1184 1184"><g transform="translate(0 900) scale(1 -1)" fill="#183b34">${body}</g></svg>`;
      paths = [...$('glyph').querySelectorAll('path')];
    } else if (code && code.length === n) {
      $('orderHint').textContent = t('五类笔顺参考（非字形动画）');
      const labels = ['', '横/提','竖','撇','点/捺','折'];
      paths = [...code].map(d => {
        const step = document.createElement('span');
        step.textContent = labels[d];
        return step;
      });
      $('orderSteps').append(...paths);
    } else { $('progress').textContent = t('暂未收录此字笔顺'); return; }
    position = paths.length;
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
