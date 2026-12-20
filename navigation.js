// 三种入口共用一个目录：编辑器子类型、独立练习纸、工坊锚点。
const ToolNav = (() => {
  const groups = [
    ['汉字练写','永',[
      ['single','单字','田字格 米字格'],['words','词组','词语 描红 汉字字帖'],['article','文章注音','课文 看拼音写词语 默写'],
      ['copy','课文抄写'],['strokes','汉字笔顺描红'],['names','姓名字帖'],['grades','一至六年级词语'],['pen','控笔训练'],['blank','空白练习纸','田字格 米字格 横线纸']]],
    ['拼音与英语','ā',[
      ['syllables','拼音练习','拼音字帖 四线三格'],['fromHan','汉字转拼音'],['initials','声母','拼音专项练习'],['finals','韵母'],['whole','整体认读音节'],
      ['letters','字母练习','英文字帖'],['vocab','单词练习'],['paragraph','英文抄写']]],
    ['数学练习','×',[
      ['math','口算练习','加减乘除'],['#vertical','数学竖式','加减乘除 除法'],['#ten','凑十法'],['#times','九九乘法表'],
      ['digits','单个数字','数字字帖'],['groups','数字组合'],['sequence','连续书写','数字']]],
    ['查字与识记','字',[
      ['#dictionary','汉字字典','部首 笔画 笔顺动画 拼音'],['#review','复习本','错字本 收藏 历史记录'],['#cards','识字卡片'],['#pairs','汉英对照卡片','双语 英语']]],
    ['诗文与书法','诗',[
      ['poems','古诗注音与默写'],['#poem','古诗竖排'],['#essay','作文纸'],['#brush','书法字帖','米字格 描红']]],
    ['课堂与计划','课',[
      ['#schedule','班级课程表','课表'],['#plan','学习计划表'],['#check','每日打卡表'],['excel','Excel 批量导入','表格 名单 CSV XLSX']]]
  ];
  const standalone = {initials:'pinyin',math:'math',pen:'pen',blank:'blank',excel:'excel'};
  const home = document.getElementById('types');
  const workshop = document.getElementById('work');
  const tools = groups.flatMap(g=>g[2]);
  function href(id) {
    if (id.startsWith('#')) return (workshop ? '' : 'learn.html') + id;
    return standalone[id] ? `${standalone[id]}.html` : `editor.html?type=${id}`;
  }
  function link([id,name,keywords]) {
    const a = document.createElement('a');
    a.href = href(id);
    if (Preferences.local && !a.getAttribute('href').startsWith('#')) a.href = Preferences.localUrl(a.href);
    a.dataset.tool = id;
    if (!home && id === ToolNav.current?.()) a.setAttribute('aria-current','page');
    a.textContent = t(name);
    a.dataset.terms = [name,t(name),keywords,id].join(' ').toLowerCase();
    return a;
  }
  const directory = home || document.createElement('dialog');
  directory.classList.add('directory');
  directory.setAttribute('aria-labelledby','toolTitle');
  const trigger = document.querySelector('.allTools');
  if (!home) {
    document.body.append(directory);
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.onclick = () => {
      draw();
      directory.showModal();
      directory.scrollTop = 0;
    };
    directory.onclick = event => {
      const a = event.target.closest('a');
      if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      directory.close();
      if (a.dataset.tool && ToolNav.openEditor && !a.dataset.tool.startsWith('#')) {
        event.preventDefault();
        ToolNav.openEditor(a.dataset.tool);
      }
    };
  }
  function draw() {
    const heading = home ? 'h1':'h2';
    directory.innerHTML = `<div class="finder"><${heading} id="toolTitle"></${heading}><input type="search" autocomplete="off"></div><div class="toolGroups"></div><p role="status"></p>`;
    const title = directory.querySelector('#toolTitle');
    title.textContent = t('全部工具');
    const search = directory.querySelector('input');
    search.placeholder = t('搜索工具');
    search.setAttribute('aria-label',search.placeholder);
    if (!home) {
      const close = document.createElement('button');
      close.textContent = '×';
      close.title = t('关闭');
      close.setAttribute('aria-label',close.title);
      close.onclick = () => directory.close();
      title.parentNode.append(close);
    }
    const grid = directory.querySelector('.toolGroups');
    for (const [name,glyph,items] of groups) {
      const group = document.createElement('div');
      const h = document.createElement('h3');
      const mark = document.createElement('span');
      mark.setAttribute('aria-hidden','true');
      mark.textContent = glyph;
      h.append(mark,t(name));
      group.append(h,...items.map(link));
      grid.append(group);
    }
    search.oninput = () => {
      const query = search.value.trim().toLowerCase();
      for (const group of grid.children) {
        const match = group.firstChild.textContent.slice(1).toLowerCase().includes(query);
        for (const a of group.querySelectorAll('a')) a.hidden = !match && !a.dataset.terms.includes(query);
        group.hidden = !group.querySelector('a:not([hidden])');
      }
      directory.querySelector('[role=status]').textContent = grid.querySelector('a:not([hidden])') ? '' : t('未找到工具');
    };
    search.onkeydown = e => {
      if (e.key !== 'Enter' || e.isComposing) return;
      const hits = grid.querySelectorAll('a:not([hidden])');
      if (hits.length === 1) hits[0].click();
    };
    if (!home) {
      const links = document.createElement('div');
      links.className = 'toolFoot';
      for (const [url,label] of [['index.html','首页'],['guide.html','使用与打印指南'],['index.html#faq','常见问题']]) {
        const a = document.createElement('a');
        a.href = url;
        if (Preferences.local) a.href = Preferences.localUrl(a.href);
        a.textContent = t(label);
        links.append(a);
      }
      directory.append(links);
    }
  }
  if (home) {
    draw();
    document.addEventListener('moge-language',draw);
    trigger.onclick = () => directory.querySelector('input').focus();
  }
  return {groups,tools,link};
})();
