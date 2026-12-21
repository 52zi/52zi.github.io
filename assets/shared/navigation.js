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
      ['markdown','Markdown 公式打印','LaTeX KaTeX PDF 数学公式 试卷 讲义'],
      ['math','口算练习','加减乘除'],['#vertical','数学竖式','加减乘除 除法'],['#ten','凑十法'],['#times','九九乘法表'],
      ['digits','单个数字','数字字帖'],['groups','数字组合'],['sequence','连续书写','数字']]],
    ['查字与识记','字',[
      ['#dictionary','汉字字典','部首 笔画 笔顺动画 拼音'],['#review','复习本','错字本 收藏 历史记录'],['#cards','识字卡片'],['#pairs','汉英对照卡片','双语 英语']]],
    ['诗文与书法','诗',[
      ['poems','古诗注音与默写'],['#poem','古诗竖排'],['#essay','作文纸'],['#brush','书法字帖','米字格 描红']]],
    ['课堂与计划','课',[
      ['markdown-editor','Markdown 编辑器','普通 文档 笔记 写作 HTML md'],
      ['#schedule','班级课程表','课表'],['#plan','学习计划表'],['#check','每日打卡表'],['excel','Excel 批量导入','表格 名单 CSV XLSX']]]
  ];
  const standalone = {initials:'pinyin',math:'math',pen:'pen',blank:'blank',excel:'excel',markdown:'markdown','markdown-editor':'markdown-editor'};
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
    if (id === ToolNav.current?.()) a.setAttribute('aria-current','page');
    a.textContent = t(name);
    a.dataset.terms = [name,t(name),keywords,id].join(' ').toLowerCase();
    return a;
  }
  const trigger = document.querySelector('.allTools');
  const finder = document.querySelector('.finder');
  const search = finder.querySelector('input');
  const directory = document.createElement('dialog');
  const controls = [trigger,finder,directory];
  let closeTimer;
  directory.id = 'types';
  directory.className = 'directory';
  trigger.closest('header').after(directory);
  trigger.setAttribute('aria-controls',directory.id);
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.setAttribute('aria-expanded','false');
  search.setAttribute('aria-controls',directory.id);

  // 使用非模态下拉层，页头其他入口仍可直接点击。
  function position() {
    const bottom = Math.max(trigger.getBoundingClientRect().bottom,finder.getBoundingClientRect().bottom);
    directory.style.top = `${scrollY + bottom + 8}px`;
    directory.style.setProperty('--offset', `${bottom + 18}px`);
  }
  function close(keepQuery=false) {
    clearTimeout(closeTimer);
    trigger.setAttribute('aria-expanded','false');
    directory.open = false;
    if (!keepQuery) search.value = '';
  }
  function open() {
    if (!directory.open) {
      draw();
      position();
      trigger.setAttribute('aria-expanded','true');
      // show() 会自动移动焦点，鼠标路过时应保留编辑器的光标。
      directory.open = true;
    }
    filter();
  }
  function showAll() {
    search.value = '';
    open();
  }
  // 三处共用一个倒计时，跨过按钮和面板之间的空隙时不闪退。
  for (const el of controls) {
    el.onpointerenter = e => {
      clearTimeout(closeTimer);
      if (e.pointerType === 'mouse' && el === trigger) showAll();
    };
    el.onpointerleave = e => {
      if (e.pointerType !== 'mouse' || !directory.open) return;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => close(document.activeElement === search),5000);
    };
  }
  trigger.onclick = e => {
    if (directory.open && e.pointerType !== 'mouse' && !search.value) return close();
    showAll();
    if (!e.detail) directory.querySelector('a').focus();
  };
  search.onfocus = search.onclick = search.oninput = open;
  function dismiss(event) {
    if (directory.open && !controls.some(el => el.contains(event.target))) close();
  }
  document.addEventListener('pointerdown',dismiss);
  document.addEventListener('focusin',dismiss);
  document.addEventListener('keydown',e => {
    if (e.isComposing) return;
    if (e.key === 'ArrowDown' && (e.target === trigger || e.target === search)) {
      e.preventDefault();
      open();
      directory.querySelector('[data-tool]:not([hidden])')?.focus();
    }
    if (directory.open && e.key === 'Escape') {
      e.preventDefault();
      close();
      trigger.focus();
    }
  });
  window.addEventListener('resize',() => { if (directory.open) position(); });
  document.addEventListener('moge-language',() => close());
  directory.onclick = event => {
    const a = event.target.closest('a');
    if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    close();
    if (a.dataset.tool && !a.dataset.tool.startsWith('markdown') && ToolNav.openEditor && !a.dataset.tool.startsWith('#')) {
      event.preventDefault();
      ToolNav.openEditor(a.dataset.tool);
    }
  };
  function filter() {
    const query = search.value.trim().toLowerCase();
    for (const group of directory.querySelectorAll('.toolGroups>div')) {
      const match = group.dataset.title.includes(query);
      for (const a of group.querySelectorAll('a')) a.hidden = !match && !a.dataset.terms.includes(query);
      group.hidden = !group.querySelector('a:not([hidden])');
    }
    directory.scrollTop = 0;
    directory.querySelector('[role=status]').textContent = directory.querySelector('[data-tool]:not([hidden])') ? '' : t('未找到工具');
  }
  search.onkeydown = e => {
    if (e.key !== 'Enter' || e.isComposing) return;
    open();
    const hits = directory.querySelectorAll('[data-tool]:not([hidden])');
    if (hits.length === 1) hits[0].click();
  };
  function draw() {
    directory.setAttribute('aria-label',t('全部工具'));
    directory.innerHTML = `<button type="button">×</button><div class="toolGroups"></div><p role="status"></p>`;
    const exit = directory.querySelector('button');
    exit.title = t('关闭');
    exit.setAttribute('aria-label',exit.title);
    exit.onclick = () => close();
    const grid = directory.querySelector('.toolGroups');
    for (const [name,glyph,items] of groups) {
      const group = document.createElement('div');
      group.dataset.title = t(name).toLowerCase();
      const category = document.createElement('h3');
      const panel = document.createElement('div');
      panel.className = 'toolItems';
      panel.append(...items.map(link));
      const mark = document.createElement('span');
      mark.setAttribute('aria-hidden','true');
      mark.textContent = glyph;
      category.append(mark,t(name));
      group.append(category,panel);
      grid.append(group);
    }
    if (!document.querySelector('header .top nav')) {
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
  // 兼容旧版首页目录书签，普通访问保持折叠。
  if (location.hash === '#types' && document.querySelector('.hero')) {
    document.addEventListener('DOMContentLoaded',showAll);
  }
  return {groups,tools,link};
})();
