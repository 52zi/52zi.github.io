/** 首页唯一的 AdSense 接入点。站长配置说明见 docs/adsense.md。 */
(() => {
  const config = {
    enabled: false,
    host: '52zi.github.io', // 正式站点的 hostname，不含协议或项目路径
    client: '',    // ca-pub- 加 16 位数字
    slot: ''       // AdSense 展示广告单元 ID
  };
  const container = document.getElementById('sponsor');
  if (!container) return;

  // 预览只展示本地样式，即使正式站点已投放，也不创建广告单元或发起广告请求。
  if (new URLSearchParams(location.search).get('ads') === 'preview') {
    const preview = document.getElementById('adPreview');
    container.hidden = preview.hidden = false;
    new ResizeObserver(() => {
      document.getElementById('adDimensions').textContent = `${preview.offsetWidth} × ${preview.offsetHeight} px`;
    }).observe(preview);
    return;
  }
  if (!config.enabled || location.protocol !== 'https:' ||
      !config.host || location.hostname !== config.host ||
      !/^ca-pub-\d{16}$/.test(config.client) || !/^\d+$/.test(config.slot)) return;

  // 由站点的同意管理平台在允许加载广告时调用。未收到许可时不发起请求。
  // 此函数只负责加载，不自行判断访客年龄、地区或同意状态。
  let requested = false;
  window.loadMogeAd = () => {
    if (requested) return;
    requested = true;
    const unit = document.createElement('ins');
    unit.className = 'adsbygoogle';
    unit.style.display = 'block';
    Object.assign(unit.dataset, {
      adClient:config.client, adSlot:config.slot,
      adFormat:'horizontal', fullWidthResponsive:'true'
    });
    container.append(unit);
    container.hidden = false;
    const script = document.createElement('script');
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${config.client}`;
    script.onerror = () => { container.hidden = true; };
    document.head.append(script);
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  };
})();
