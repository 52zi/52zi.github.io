// 在首屏样式加载前选定配色，避免深色模式下先闪过白屏。仅持久化界面偏好。
const Preferences = (() => {
  const root = document.documentElement;
  const languages = {'zh-CN':'简体中文','zh-TW':'繁體中文',en:'English',ja:'日本語'};
  const system = matchMedia('(prefers-color-scheme: dark)');
  const local = location.protocol === 'file:';
  const params = new URLSearchParams(location.search);
  function read(key) {
    if (local && params.has(key)) return params.get(key);
    try { return localStorage.getItem('moge.' + key); } catch { return null; }
  }
  function save(key,value) {
    try { localStorage.setItem('moge.' + key,value); } catch { /* 禁用存储时仍可切换 */ }
  }
  const lang = read('lang');
  root.lang = Object.hasOwn(languages,lang) ? lang : 'zh-CN';
  const theme = read('theme');
  let followSystem = !['light','dark'].includes(theme);
  root.dataset.theme = followSystem ? (system.matches ? 'dark' : 'light') : theme;
  system.addEventListener('change', e => {
    if (followSystem) {
      root.dataset.theme = e.matches ? 'dark' : 'light';
      document.dispatchEvent(new Event('moge-theme'));
    }
  });
  function toggle() {
    followSystem = false;
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    save('theme',root.dataset.theme);
    document.dispatchEvent(new Event('moge-theme'));
  }
  function language(value) {
    if (!Object.hasOwn(languages,value)) return;
    root.lang = value;
    save('lang',value);
    document.dispatchEvent(new Event('moge-language'));
  }
  // 离线文件之间的存储可能不共享。仅传递界面设置，保留原模板类型与锚点。
  function localUrl(href) {
    const url = new URL(href);
    url.searchParams.set('lang',root.lang);
    if (followSystem) url.searchParams.delete('theme');
    else url.searchParams.set('theme',root.dataset.theme);
    return url;
  }
  return {languages,local,localUrl,toggle,language};
})();
