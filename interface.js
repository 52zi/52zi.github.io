// 中文为 HTML 中的默认文案。词条依次是繁中、英文、日文；具名参数只替换一次。
const t = (() => {
  const root = document.documentElement;
  const messages = {
    '首页':['首頁','Home','ホーム'], '返回首页':['返回首頁','Home','ホーム'],
    '界面语言':['介面語言','Language','表示言語'],
    '语言与外观':['語言與外觀','Language and appearance','言語と外観'],
    '夜晚':['夜間','Dark','ダーク'], '白天':['日間','Light','ライト'],
    '切换到夜晚模式':['切換到夜間模式','Switch to dark mode','ダークモードに切り替え'],
    '切换到白天模式':['切換到日間模式','Switch to light mode','ライトモードに切り替え'],
    '墨格字帖':['墨格字帖','Moge Zitie','墨格字帖'],
    '汉字字帖':['漢字字帖','Chinese','漢字'], '英文字帖':['英文字帖','English','英字'],
    '数字字帖':['數字字帖','Numbers','数字'], '拼音字帖':['拼音字帖','Pinyin','ピンイン'],
    '字帖类型':['字帖類型','Worksheets','練習の種類'],
    ...pageMessages
  };
  function translate(key,params={},fallback=key) {
    const index = {'zh-TW':0,en:1,ja:2}[root.lang];
    const text = messages[key]?.[index] ?? fallback;
    return text.replace(/\{(\w+)\}/g,(_,name)=>params[name]);
  }
  // 只登记脚本启动前的静态界面；不扫描用户草稿、纸张或运行时创建的节点。
  const bindings = [];
  const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, el = node.parentElement;
    if (el.closest('svg,script,textarea,[translate=no]')) continue;
    const source = node.data, key = el.dataset.msg || source.trim();
    if (Object.hasOwn(messages,key)) {
      bindings.push(()=>{ node.data = source.replace(source.trim(),()=>translate(key,{},source.trim())); });
    }
  }
  for (const attr of ['aria-label','placeholder','title']) {
    for (const el of document.querySelectorAll(`[${attr}]`)) {
      const key = el.getAttribute(attr);
      if (Object.hasOwn(messages,key)) bindings.push(()=>el.setAttribute(attr,translate(key)));
    }
  }
  const originalTitle = document.title;
  const controls = document.querySelector('.preferences');
  controls.innerHTML = `
    <button id="themeToggle" type="button">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path class="moon" d="M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z"/>
      <g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></g></svg>
      <span id="themeLabel"></span>
    </button>
    <label class="languagePicker"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>
      <select id="language"></select>
    </label>`;
  const button = document.getElementById('themeToggle'), select = document.getElementById('language');
  for (const [code,label] of Object.entries(Preferences.languages)) {
    const option = new Option(label,code);
    option.lang = code;
    select.add(option);
  }
  // file:// 的存储可能按文件隔离，站内链接只携带界面设置和原有的模板名。
  function renderControls() {
    select.value = root.lang;
    select.setAttribute('aria-label',translate('界面语言'));
    button.title = translate(root.dataset.theme === 'dark' ? '切换到白天模式' : '切换到夜晚模式');
    document.getElementById('themeLabel').textContent = translate(root.dataset.theme === 'dark' ? '白天' : '夜晚');
    button.setAttribute('aria-label',button.title);
    if (Preferences.local) {
      for (const a of document.querySelectorAll('a[href*=".html"]')) {
        if (a.protocol === 'file:') a.href = Preferences.localUrl(a.href);
      }
      // 同步当前页地址，否则从首页进入后刷新会重新套用旧偏好。
      try { history.replaceState(history.state,'',Preferences.localUrl(location.href)); } catch { /* 部分浏览器限制 file: */ }
    }
  }
  function render() {
    document.title = translate('pageTitle',{},originalTitle);
    for (const bind of bindings) bind();
    renderControls();
  }
  button.onclick = Preferences.toggle;
  select.onchange = () => Preferences.language(select.value);
  document.addEventListener('moge-theme',renderControls);
  document.addEventListener('moge-language',render);
  render();
  return translate;
})();
