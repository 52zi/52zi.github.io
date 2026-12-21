// 只负责标签页存储和页面生命周期，数据校验与恢复由编辑器处理。
function bindDraftStorage(keep,status,snapshot,restore) {
  const key = 'moge.drafts.v1:' + location.pathname;
  const failed = '草稿存储异常，请先导出';
  const saved = '已暂存到当前标签页';
  let timer, notice, lastSaved;
  function show(message) {
    notice = message;
    status.hidden = !message;
    status.textContent = message ? t(message) : '';
  }
  function save() {
    clearTimeout(timer);
    if (!keep.checked) return;
    try {
      const data = JSON.stringify(snapshot());
      sessionStorage.setItem(key,data);
      lastSaved = data;
      show(saved);
    } catch { show(failed); }
  }
  keep.onchange = () => {
    if (keep.checked) return save();
    clearTimeout(timer);
    try { sessionStorage.removeItem(key); show(''); }
    catch { keep.checked = true; show(failed); }
  };
  window.addEventListener('pagehide',save);
  // 从后退缓存返回时，旧页面不能覆盖较新的内容或重新创建已删除的副本。
  window.addEventListener('pageshow',e=>{
    if (!e.persisted || !keep.checked) return;
    try {
      if (sessionStorage.getItem(key) === lastSaved) return;
      keep.checked = false;
      clearTimeout(timer);
      show('');
    } catch { show(failed); }
  });
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) save(); });
  document.addEventListener('moge-language',()=>show(notice));
  keep.checked = false;
  try {
    lastSaved = sessionStorage.getItem(key);
    if (lastSaved) {
      restore(JSON.parse(lastSaved));
      keep.checked = true;
      show(saved);
    }
  } catch { show(failed); }
  return function queueSave() {
    if (!keep.checked) return;
    clearTimeout(timer);
    timer = setTimeout(save,300);
  };
}
