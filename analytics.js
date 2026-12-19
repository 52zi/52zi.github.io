// 仅统计正式站点的页面访问；本地文件、开发服务器和其他部署不加载百度统计。
(() => {
  if (location.origin !== 'https://52zi.github.io') return;

  // 用规范路径合并模板、语言和预览参数，避免与默认 PV 重复计数。
  const page = document.querySelector('link[rel="canonical"]');
  const queue = window._hmt = window._hmt || [];
  queue.push(['_setAutoEventTracking', false]);
  queue.push(['_setAutoPageview', false]);
  queue.push(['_trackPageview', new URL(page.href).pathname]);

  const hm = document.createElement('script');
  hm.async = true;
  hm.src = 'https://hm.baidu.com/hm.js?930cda43313f8d1d6af5eb1ed57dd478';
  document.head.append(hm);
})();
