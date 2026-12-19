(() => {
  const $ = id => document.getElementById(id);
  const modes = {
    han: {
      words:['词组','春天 花朵 小草 阳光 河流 远山 白云 飞鸟','空格或逗号分词，每个词占一行。','词语练习'],
      single:['单字','永天地人山水日月','每字一行，先按上下文判断多音字。','汉字练习'],
      article:['文章','床前明月光，疑是地上霜。\n举头望明月，低头思故乡。','粘贴文章自动生成拼音，保留标点和分段。','文章注音']
    },
    en: {
      letters:['字母','ABCDEFGHIJKLMNOPQRSTUVWXYZ','每个英文字母占一行，可配对大小写。','字母练习'],
      vocab:['单词','apple banana orange lemon peach grape pear mango','空格或逗号分词，每个单词一行。','单词练习'],
      paragraph:['段落','The sun is warm. The sky is blue.\nA little bird is singing in the tree.','自动折行，开启「插入空行」可跟写。','英语抄写']
    },
    num: {
      digits:['单个数字','1234567890','每个数字独占一行。','数字练习'],
      groups:['数字组合','10 20 30 40 50 60 70 80 90 100','空格或逗号分组，每组一行。','数字组合练习'],
      sequence:['连续书写','0123456789\n9876543210','按输入顺序填格，保留换行。','数字抄写']
    },
    py: {
      syllables:['直接输入','ā á ǎ à ō ó ǒ ò nǐ hǎo lǜ','空格分隔，支持 ni3、lv4 或点击下方韵母。','拼音练习'],
      fromHan:['汉字转拼音','春天来了，花儿开了。','输入汉字，自动转为带调音节，每音节一行。','拼音练习']
    }
  };
  const fields = [...document.querySelectorAll('#options input,#options select,#title')];
  const pageChecks = [...document.querySelectorAll('#pageSettings input[type=checkbox]')];
  const marginSliders = [...document.querySelectorAll('#marginForm input[type=range]')];
  const defaultMargin = 15;
  const pageSettings = Object.fromEntries(marginSliders.map(el => [el.id,defaultMargin]));
  const colors = {'松绿':'#70a496','朱红':'#d6817b','湖蓝':'#749bc2','墨灰':'#939b9c','乌黑':'#424749'};
  const drafts = new Map();
  const selected = {};
  const workspace = $('workspace'), sheet = $('sheet');
  const continuous = () => $('viewMode').value === 'scroll';
  let mode,variant,o,draft,model,page=0,zoom=0,editingId;

  function buttons(container, entries, key, action) {
    container.replaceChildren();
    for (const [value,label] of entries) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset[key] = value;
      b.textContent = label;
      b.onclick = () => action(value);
      container.append(b);
    }
  }
  function activate(key,value) {
    document.querySelectorAll(`[data-${key}]`).forEach(b => b.setAttribute('aria-pressed',b.dataset[key] === value));
  }
  function defaults() {
    const square = mode === 'han' || mode === 'num';
    return {mode,variant,grid:mode === 'num' ? 'box':'tian',color:colors['朱红'],study:'normal',
      showPy:true,tone:true,pair:true,trace:mode === 'han' ? 2 : 4,size:square ? 18 : 14,
      gap:square ? 3 : 6,blank:variant === 'paragraph',font:'kai',scale:100,traceColor:'#e99791',
      format:'reading',articleSize:22,pyColor:'#b84032',
      highlight:true,space:false,offset:0,title:modes[mode][variant][3]};
  }
  function switchTo(nextMode, nextVariant) {
    mode = nextMode;
    variant = nextVariant || selected[mode] || Object.keys(modes[mode])[0];
    selected[mode] = variant;
    const [,sample,hint] = modes[mode][variant];
    if (!drafts.has(variant)) drafts.set(variant,{source:sample,options:defaults(),fixes:new Map()});
    draft = drafts.get(variant);
    o = draft.options;
    $('source').maxLength = variant === 'article' ? 10000 : 2000;
    $('source').value = draft.source;
    $('hint').textContent = hint;
    buttons($('variants'),Object.entries(modes[mode]).map(([k,v])=>[k,v[0]]),'variant',v => switchTo(mode,v));
    activate('mode',mode);
    activate('variant',variant);
    page = 0;
    $('workspace').scrollTop = 0;
    sync();
  }
  function sync() {
    for (const el of fields) {
      if (el.type === 'checkbox') el.checked = o[el.id];
      else el.value = o[el.id];
      if (el.type === 'range') {
        const suffix = {trace:' 次',scale:'%',offset:'%',articleSize:' pt'}[el.id] ?? ' mm';
        el.nextElementSibling.value = el.value + suffix;
      }
    }
    const han = mode === 'han';
    const article = variant === 'article';
    const reading = article && o.format !== 'grid';
    const square = !reading && (han || mode === 'num');
    $('articleTools').hidden = !article;
    $('pinyinEditor').hidden = !han && variant !== 'fromHan';
    activate('format',o.format);
    $('articleSizeRow').hidden = $('pyColorRow').hidden = !reading;
    for (const id of ['size','colors','scale','offset','traceColor']) $(id).closest('.row').hidden = reading;
    $('highlightRow').hidden = reading;
    $('gridRow').hidden = !square;
    $('studyRow').hidden = !han || reading;
    $('fontRow').hidden = !han || (reading && o.format === 'pinyin');
    $('pyRow').hidden = !han || reading || o.study !== 'normal';
    $('toneRow').hidden = !article && mode !== 'py' && !(han && (o.study === 'dictate' || o.study === 'normal' && o.showPy));
    $('pairRow').hidden = variant !== 'letters';
    $('traceRow').hidden = ['article','paragraph','sequence'].includes(variant);
    $('traceRow').firstChild.textContent = o.study === 'dictate' ? '重复次数' : '描红次数';
    $('spaceRow').hidden = !square || $('traceRow').hidden;
    $('spaceRow').firstChild.textContent = ['single','digits'].includes(variant) ? '隔一格练写' : '组间空一格';
    $('highlightRow').firstChild.textContent = $('traceRow').hidden ? '范字加深' : '首组范字加深';
    $('tones').hidden = variant !== 'syllables';
    $('sizeLabel').textContent = square ? '格子大小' : '行高';
    activate('grid',o.grid);
    activate('color',o.color);
    update();
  }
  function update() {
    $('count').textContent = `${draft.source.length} / ${$('source').maxLength}`;
    for (const el of pageChecks) pageSettings[el.id] = el.checked;
    $('headerOptions').hidden = !pageSettings.showHeader;
    $('title').hidden = !pageSettings.showTitle;
    model = Layout.paginate({...o,...pageSettings}, draft.source, draft.fixes);
    if (!$('pinyinEditor').hidden && document.activeElement !== $('plainText')) {
      refreshPinyin();
    }
    const layout = model.article ? (o.format === 'reading' ? '整篇注音' : '纯拼音') + ' · '
      : model.square ? model.cols + ' 列 × ' : '四线三格 · ';
    $('info').textContent = `${layout}${model.perPage} 行 / 页`;
    $('tip').textContent = model.article || (model.pyHeight && o.study !== 'writePy') ? '点击纸上的拼音可校音' : '仅在本机处理';
    preview();
  }
  function refreshPinyin() {
    const value = Layout.plainPinyin(model.tokens,o.tone);
    if ($('plainText').value !== value) $('plainText').value = value;
    $('plainText').setAttribute('aria-invalid','false');
    $('copyStatus').textContent = '';
    $('copyPy').disabled = !draft.source.trim();
  }
  $('plainText').oninput = e => {
    if (e.isComposing) return;
    const changes = Layout.parsePinyin(e.target.value,model.tokens,o.tone,draft.fixes);
    e.target.setAttribute('aria-invalid',!changes);
    $('copyPy').disabled = !changes || !draft.source.trim();
    if (!changes) {
      $('copyStatus').textContent = '请核对音节数并保留原文标点。预览暂用上次有效拼音。';
      return;
    }
    draft.fixes = changes;
    update();
    $('copyStatus').textContent = '已同步到字帖';
  };
  $('plainText').onblur = () => {
    if ($('plainText').getAttribute('aria-invalid') !== 'true') refreshPinyin();
  };
  $('restorePy').onclick = () => {
    draft.fixes.clear();
    update();
  };

  function setPage(i) {
    page = i;
    $('pageNum').textContent = `${i+1} / ${model.pages.length}`;
    $('prev').disabled = i === 0;
    $('next').disabled = i === model.pages.length-1;
  }
  // Keep the height of every A4 page, but only draw pages near the viewport.
  const nearPages = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (!target.isConnected) continue;
      if (!isIntersecting) target.replaceChildren();
      else if (!target.firstChild) target.append(Paper.render(model,Number(target.dataset.page),true));
    }
  },{root:workspace,rootMargin:'120% 0px'});
  function preview() {
    nearPages.disconnect();
    setPage(Math.min(page,model.pages.length-1));
    const indices = continuous() ? model.pages.keys() : [page];
    const fragment = document.createDocumentFragment();
    for (const i of indices) {
      const slot = document.createElement('div');
      slot.className = 'previewPage';
      slot.dataset.page = i;
      if (Math.abs(i-page) <= 1) slot.append(Paper.render(model,i,true));
      if (continuous() && model.pages.length > 2) nearPages.observe(slot);
      fragment.append(slot);
    }
    sheet.replaceChildren(fragment);
  }
  function pageStep() {
    return sheet.firstElementChild.getBoundingClientRect().height + parseFloat(getComputedStyle(sheet).rowGap);
  }
  function goToPage(i) {
    if (i < 0 || i >= model.pages.length) return;
    setPage(i);
    if (continuous()) {
      const slot = sheet.children[i];
      if (!slot.firstChild) slot.append(Paper.render(model,i,true));
      workspace.scrollTop = i * pageStep();
    } else {
      preview();
      workspace.scrollTop = 0;
    }
  }
  workspace.onscroll = () => {
    if (!continuous() || model.pages.length === 1) return;
    const mid = workspace.scrollTop + workspace.clientHeight/2 - parseFloat(getComputedStyle(workspace).paddingTop);
    const i = Math.max(0,Math.min(model.pages.length-1,Math.floor(mid/pageStep())));
    if (i !== page) setPage(i);
  };
  $('viewMode').onchange = () => {
    preview();
    workspace.scrollTop = continuous() ? page * pageStep() : 0;
  };
  document.addEventListener('keydown',e => {
    if (continuous() || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input,select,textarea,dialog')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      goToPage(page + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  function edit() {
    draft.source = $('source').value;
    draft.fixes.clear();
    page = 0;
    workspace.scrollTop = 0;
    update();
  }
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => switchTo(b.dataset.mode));
  document.querySelectorAll('[data-grid]').forEach(b => b.onclick = () => {o.grid = b.dataset.grid; sync();});
  document.querySelectorAll('[data-format]').forEach(b => b.onclick = () => {
    o.format = b.dataset.format;
    page = 0;
    $('workspace').scrollTop = 0;
    sync();
  });
  $('copyPy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('plainText').value);
      $('copyStatus').textContent = '已复制全文拼音';
    } catch {
      $('plainText').hidden = false;
      $('plainText').select();
      $('copyStatus').textContent = '已选中，请手动复制';
    }
  };
  buttons($('colors'),Object.values(colors).map(c => [c,'']),'color',c => {o.color = c; sync();});
  [...$('colors').children].forEach((b,i) => {
    b.title = Object.keys(colors)[i];
    b.style.background = b.dataset.color;
    b.setAttribute('aria-label',b.title);
  });
  buttons($('tones'),Array.from('āōēīūǖáóéíúǘǎǒěǐǔǚàòèìùǜ',v => [v,v]),'vowel',v => {
    const input = $('source');
    if (input.value.length < input.maxLength) input.setRangeText(v,input.selectionStart,input.selectionEnd,'end');
    input.focus();edit();
  });
  $('source').oninput = edit;
  $('sample').onclick = () => { $('source').value = modes[mode][variant][1];edit(); };
  $('clear').onclick = () => { $('source').value = '';edit();$('source').focus(); };
  $('reset').onclick = () => { draft.options = o = defaults();sync(); };
  for (const el of pageChecks) el.onchange = update;

  function marginSummary() {
    const values = marginSliders.map(el => pageSettings[el.id]);
    $('marginSummary').textContent = (new Set(values).size === 1 ? values[0] : values.join(' / ')) + ' mm';
    $('openMargins').title = `上、下、左、右：${values.join('、')} mm`;
  }
  function fillMargins(preset) {
    for (const el of marginSliders) el.value = preset ?? pageSettings[el.id];
    displayMargins();
  }
  function displayMargins() {
    for (const el of marginSliders) el.nextElementSibling.value = `${el.value} mm`;
    for (const b of $('marginPresets').children) {
      b.setAttribute('aria-pressed',marginSliders.every(el => el.value === b.dataset.mm));
    }
  }
  marginSummary();
  $('openMargins').onclick = () => {fillMargins();$('marginDialog').showModal();};
  $('marginForm').oninput = displayMargins;
  for (const b of $('marginPresets').children) b.onclick = () => fillMargins(b.dataset.mm);
  $('resetMargins').onclick = () => fillMargins(defaultMargin);
  $('cancelMargins').onclick = () => $('marginDialog').close();
  $('marginForm').onsubmit = () => {
    for (const el of marginSliders) pageSettings[el.id] = el.valueAsNumber;
    marginSummary();
    update();
  };
  for (const el of fields) el.oninput = () => {
    o[el.id] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? el.valueAsNumber : el.value;
    sync();
  };

  function correct(e) {
    if (e.target.dataset.read === undefined) return;
    editingId = Number(e.target.dataset.read);
    const token = model.tokens[editingId];
    $('correctTitle').textContent = `校正「${token.text}」的读音`;
    buttons($('readings'),token.choices.map(s=>[s,s]),'choice',s => { $('reading').value = s; });
    $('reading').value = token.py;
    $('correct').showModal();
    $('reading').select();
  }
  $('sheet').onclick = correct;
  $('sheet').onkeydown = e => { if (e.key === 'Enter') correct(e); };
  $('correct').querySelector('form').onsubmit = e => {
    if (e.submitter?.value === 'cancel') return;
    const py = Layout.syllable($('reading').value);
    if (!py || !/^[a-züê]+$/u.test(Layout.syllable(py,false))) {
      e.preventDefault();
      $('reading').setCustomValidity('请填写一个拼音音节，例如 háng 或 hang2');
      $('reading').reportValidity();
      $('reading').setCustomValidity('');
      return;
    }
    draft.fixes.set(editingId,py);
    update();
  };
  $('reading').onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing) {e.preventDefault();$('correct').querySelector('[value=save]').click();}
  };

  for (const [id,step] of [['prev',-1],['next',1]]) $(id).onclick = () => goToPage(page+step);
  function resize() {
    const box = $('workspace');
    const full = 210*96/25.4;
    const fit = (box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft)*2)/full;
    const value = zoom || Math.min(1,fit);
    const anchor = continuous() ? box.scrollTop/pageStep() : 0;
    sheet.style.width = `${value * full}px`;
    if (anchor) box.scrollTop = anchor*pageStep();
    $('zoom').textContent = Math.round(value*100)+'%';
    $('less').disabled = value <= .3;
    $('more').disabled = value >= 1.6;
  }
  for (const [id,step] of [['less',-10],['more',10]]) $(id).onclick = () => {
    zoom = Math.max(.3,Math.min(1.6,(parseInt($('zoom').textContent)+step)/100));resize();
  };
  $('zoom').onclick = () => {zoom=0;resize();};
  new ResizeObserver(resize).observe($('workspace'));

  function menu(open) {
    $('formats').hidden = !open;
    $('download').setAttribute('aria-expanded',open);
  }
  $('download').onclick = () => menu($('formats').hidden);
  document.addEventListener('click',e => { if (!e.target.closest('.export')) menu(false); });
  document.addEventListener('keydown',e => { if (e.key === 'Escape') menu(false); });
  for (const format of ['svg','png']) $(format).onclick = async () => {
    menu(false);
    await document.fonts.ready;
    const svg = Paper.render(model,page);
    const a = document.createElement('a');
    a.download = `${o.title || '练习纸'}-${page+1}.${format}`;
    const blob = format === 'png' ? await Paper.png(svg) : new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'});
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),30000);
  };
  $('print').onclick = async () => { await document.fonts.ready; window.print(); };
  window.addEventListener('beforeprint',() => {
    $('printout').replaceChildren(...model.pages.map((_,i) => Paper.render(model,i)));
  });
  window.addEventListener('afterprint',() => $('printout').replaceChildren());
  switchTo('han');
  Promise.all([document.fonts.load('16px Andika','a'),document.fonts.load('16px Andika','ǜ')]).then(update);
})();
