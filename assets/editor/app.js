/**
 * 页面入口。用立即执行函数封装编辑状态，避免向全局暴露原文和校音记录。
 * 主要流程：切换类型或编辑 → sync/update → Layout.paginate → preview → Paper.render。
 * DOM 事件在这里接入，分词和毫米计算在 layout.js，绘制在 paper.js。
 */
(() => {
  const $ = id => document.getElementById(id);
  // mode 是一级类型，variant 是子类型。子类型的键也是 drafts 的索引，必须全局唯一。
  // 每个数组固定为 [按钮文案, 首次加载的示例, 输入提示, 默认页眉标题]。
  const modes = {
    han: {
      words:['词组','春天 花朵 小草 阳光 河流 远山 白云 飞鸟','空格或逗号分词，每个词占一行。','词语练习'],
      single:['单字','永天地人山水日月','每字一行，先按上下文判断多音字。','汉字练习'],
      article:['文章','雨停了，我和爷爷沿着小河行走。\n经过银行门口时，一只蓝色的纸船从桥下漂了出来。','粘贴文章自动生成拼音，保留标点和分段。','文章注音'],
      strokes:['笔顺','山水木火田日月人','先看范字，再按顺序描写每格新添的一笔。','笔顺练习'],
      names:['姓名','林小雨\n陈一帆','每行一个姓名，可分别设置描红次数和练习行数。','姓名练习'],
      grades:['词表','','一至六年级自编词表，可直接修改。','词语练习'],
      poems:['古诗','','选择古诗，切换注音、纯拼音或格子练写。','古诗练习'],
      lessons:['生字','','每字一行，先按上下文判断多音字。','生字']
    },
    en: {
      letters:['字母','ABCDEFGHIJKLMNOPQRSTUVWXYZ','每个英文字母占一行，可配对大小写。','字母练习'],
      vocab:['单词','apple banana orange lemon peach grape pear mango','空格或逗号分词，每个单词一行。','单词练习'],
      paragraph:['段落','After the rain, Grandpa and I walk by the river.\nA blue paper boat floats out from under the bridge.','自动折行，开启「插入空行」可跟写。','英语抄写']
    },
    num: {
      digits:['单个数字','1234567890','每个数字独占一行。','数字练习'],
      groups:['数字组合','10 20 30 40 50 60 70 80 90 100','空格或逗号分组，每组一行。','数字组合练习'],
      sequence:['连续书写','0123456789\n9876543210','按输入顺序填格，保留换行。','数字抄写']
    },
    py: {
      syllables:['直接输入','ā á ǎ à ō ó ǒ ò nǐ hǎo lǜ','空格分隔，支持 ni3、lv4 或点击下方韵母。','拼音练习'],
      fromHan:['汉字转拼音','春天来了，花儿开了。','输入汉字，自动转为带调音节，每音节一行。','拼音练习'],
      initials:['声母','b p m f d t n l g k h j q x zh ch sh r z c s y w','空格分隔，可删去已掌握的音节或字母。','声母练习'],
      finals:['韵母','a o e i u ü ai ei ui ao ou iu ie üe er an en in un ün ang eng ing ong','空格分隔，可删去已掌握的音节或字母。','韵母练习'],
      whole:['整体认读','zhi chi shi ri zi ci si yi wu yu ye yue yuan yin yun ying','空格分隔，可删去已掌握的音节或字母。','整体认读音节']
    },
    tools: {
      math:['口算','','乘除法用九九表，除法无余数。答案在试题之后。','口算练习'],
      pen:['控笔','','从左侧实线开始，沿虚线练习。','控笔训练'],
      blank:['空白纸','','选择格线样式，按实际尺寸打印。','空白练习纸']
    }
  };
  // 作用域由选择器区分：fields 跟随当前草稿；pageSettings 跨类型共享。
  // 页眉标题的文字属于草稿，是否显示它则属于页面设置。
  const fields = [...document.querySelectorAll(':is(#options,#copyTools,#schoolTools) :is(input,select),#title')];
  const pageChecks = [...document.querySelectorAll('#pageSettings input[type=checkbox]')];
  const marginSliders = [...document.querySelectorAll('#marginForm input[type=range]')];
  const defaultMargin = 15;
  const pageSettings = Object.fromEntries(marginSliders.map(el => [el.id,defaultMargin]));
  // 短边、长边均为毫米。B5 采用 ISO 规格；16K 采用 184 × 260 mm。
  const paperSizes = {
    A4:[210,297], A3:[297,420], A5:[148,210], B5:[176,250], '16K':[184,260],
    Letter:[215.9,279.4], Legal:[215.9,355.6]
  };
  const colors = {'松绿':'#70a496','朱红':'#d6817b','湖蓝':'#749bc2','墨灰':'#939b9c','乌黑':'#424749'};
  /** @type {Map<string,{source:string,options:object,fixes:Map<number,string>}>} */
  const drafts = new Map();
  // 记录每个一级类型上一次打开的子类型，返回时无需重选。
  const selected = {};
  const presets = {grades:0,poems:0};
  const sourceLimit = key => key === 'article' ? 10000 : key === 'strokes' ? 100 : 2000;
  const presetFor = key => Practice.choices(key)[presets[key]];
  const sampleFor = key => presetFor(key)?.[1] ?? modes[mode][key][1];
  const titleFor = options => options.variant === 'article' && options.format === 'copy' ? t('课文抄写')
    : Practice.choices(options.variant)[options.preset]?.[0] ?? t(modes[options.mode][options.variant][3]);
  let strokeError = false;
  const workspace = $('workspace'), sheet = $('sheet');
  const continuous = () => $('viewMode').value === 'scroll';
  // o 是 draft.options 的引用；model 是最近一次有效排版结果。
  // page 从 0 开始；zoom=0 表示自适应；editingId 对应原文 token，不随分页改变。
  let mode,variant,o,draft,model,page=0,zoom=0,editingId;

  /** 从 [值, 标签] 生成按钮，采用 data-* 记录值，让 activate() 同步选中状态。 */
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
  // 先同步预览占位框和 @page，确保直接 Ctrl+P 也能读到正确的纸张方向。
  function setPaper(orientation) {
    for (const option of $('paperSize').options) {
      const [short,long] = paperSizes[option.value];
      const [width,height] = orientation === 'landscape' ? [long,short] : [short,long];
      option.textContent = `${option.value} · ${width} × ${height} mm`;
      if (option.selected) pageSettings.paper = {orientation,width,height};
    }
    const {width,height} = pageSettings.paper;
    activate('orientation',orientation);
    $('paperSummary').textContent = $('paperSize').selectedOptions[0].textContent;
    sheet.style.setProperty('--paper-ratio',`${width} / ${height}`);
    $('pageRule').textContent = `@page {size:${width}mm ${height}mm; margin:0}`;
    if (model) {
      page = 0;
      zoom = 0;
      workspace.scrollLeft = 0;
      alignScroll(0);
      update($('plainText').getAttribute('aria-invalid') === 'true');
      resize();
    }
  }
  for (const name of Object.keys(paperSizes)) $('paperSize').add(new Option(name,name));
  $('paperSize').onchange = () => setPaper(pageSettings.paper.orientation);
  for (const button of $('orientation').children) button.onclick = () => {
    if (button.dataset.orientation !== pageSettings.paper.orientation) {
      setPaper(button.dataset.orientation);
    }
  };
  setPaper('portrait');
  // 每次构造新对象，避免“恢复默认”修改其他草稿。长度默认 mm，文章字号为 pt。
  function defaults() {
    const square = mode === 'han' || mode === 'num';
    return {mode,variant,grid:mode === 'num' ? 'box':'tian',color:colors['朱红'],study:'normal',fillPage:false,combined:false,
      showPy:variant !== 'names',tone:true,pair:true,trace:mode === 'han' ? 2 : 4,size:square ? 18 : 14,
      gap:square || mode === 'tools' ? 3 : 6,blank:false,font:'kai',scale:100,traceColor:variant === 'pen' ? '#54786e' : '#e99791',
      operation:'+-',mathLimit:'20',mathCount:50,mathCols:4,answers:true,pattern:'mixed',blankType:'tian',
      copyCols:0,copySize:12,copyStyle:'model',copyFirst:5,copyInk:'#222e2a',copyOpacity:40,
      copyTraces:variant === 'paragraph' ? 0 : 1,copyBlanks:1,
      format:'reading',articleSize:22,articleSpacing:0,centerLines:variant === 'poems',pyColor:'#b84032',
      preset:presets[variant],nameRows:4,highlight:true,space:false,offset:0,
      title:titleFor({mode,variant,preset:presets[variant]})};
  }
  /** 首次进入时才创建草稿，切回旧类型会恢复原文、排版选项及校音表。 */
  function switchTo(nextMode, nextVariant, format, remember=true) {
    // 有的浏览器选取素材时不会转移焦点，不能把上一份拼音留在新稿里。
    $('plainText').blur();
    mode = nextMode;
    variant = nextVariant || selected[mode] || Object.keys(modes[mode])[0];
    selected[mode] = variant;
    const key = variant + ':' + (presets[variant] ?? '');
    if (!drafts.has(key)) drafts.set(key,{source:sampleFor(variant),options:defaults(),fixes:new Map()});
    draft = drafts.get(key);
    o = draft.options;
    if (format) o.format = format;
    $('source').maxLength = sourceLimit(variant);
    $('source').value = draft.source;
    renderVariants();
    activate('mode',mode);
    page = 0;
    alignScroll(0);
    sync();
    if (remember) rememberTool();
  }
  $('preset').onchange = e => {
    presets[variant] = e.target.selectedIndex;
    switchTo(mode,variant);
  };
  let strokeJob = null, strokeSource = null;
  async function loadStrokes() {
    const source = draft.source;
    if (strokeJob?.source === source && strokeJob.draft === draft) return;
    const job = strokeJob = {source,draft};
    strokeSource = source;
    strokeError = false;
    strokeStatus();
    let failed = false;
    try { await Practice.load(source); } catch { failed = true; }
    // 旧请求可以填缓存，但不能改写新输入或其他练习的加载状态。
    if (strokeJob !== job) return;
    strokeJob = null;
    if (needsStrokes() && draft === job.draft && draft.source === source) {
      strokeError = failed;
      update($('plainText').getAttribute('aria-invalid') === 'true');
    }
  }
  $('retryStrokes').onclick = loadStrokes;
  function needsStrokes() {
    return variant === 'strokes' || (variant === 'lessons' && o.combined);
  }
  function strokeStatus() {
    const active = needsStrokes();
    $('strokeNote').hidden = !active;
    const waiting = active && !Practice.ready(draft.source);
    $('download').disabled = $('print').disabled = waiting && !strokeError;
    if (!active) return;
    $('retryStrokes').hidden = !strokeError;
    const missing = [...new Set(model.tokens.filter(c => /\p{Script=Han}/u.test(c.text) && !Practice.paths?.[c.text]).map(c => c.text))];
    $('strokeStatus').textContent = strokeError ? t('笔顺加载失败，暂用普通范字。') : waiting ? t('正在加载笔顺数据…')
      : missing.length ? t('以下字暂无笔顺，已显示普通范字：{chars}',{chars:missing.join('、')}) : '';
  }
  function renderVariants() {
    const choices = Practice.choices(variant);
    $('preset').hidden = !choices.length;
    $('preset').replaceChildren(...choices.map(([label],i) => new Option(label,i,false,i === presets[variant])));
    $('variants').classList.toggle('hanVariants',mode === 'han');
    $('variants').classList.toggle('pyVariants',mode === 'py');
    buttons($('variants'),Object.entries(modes[mode]).map(([k,v])=>[k,t(v[0])]),'variant',v => switchTo(mode,v));
    activate('variant',variant);
  }
  /**
   * 将当前草稿回填到表单，按排版类型显示适用控件，再触发排版。
   * 切换模式或更改影响控件显隐的选项时调用；只改文字时可直接调用 update()。
   */
  function sync(keepPinyin = false) {
    if (!o.customTitle) o.title = titleFor(o);
    const tools = mode === 'tools';
    const math = variant === 'math';
    if (math && !o.problems) o.problems = School.generate(o);
    $('schoolTools').hidden = !tools;
    $('pickLessons').hidden = variant !== 'lessons';
    $('combined').closest('.row').hidden = variant !== 'lessons';
    $('fillPage').closest('.row').hidden = !['lessons','single','words','grades'].includes(variant);
    $('mathTools').hidden = !math;
    $('penTools').hidden = variant !== 'pen';
    $('blankTools').hidden = variant !== 'blank';
    const intro = $('toolIntro');
    if (intro) intro.hidden = intro.dataset.start === 'words' ? tools : intro.dataset.start === 'initials' ? mode !== 'py' : intro.dataset.start !== variant;
    $('textInput').hidden = $('importBtn').hidden = tools;
    $('sample').hidden = tools || variant === 'lessons';
    document.querySelector('#options details').hidden = tools && variant !== 'pen';
    for (const el of fields) {
      if (el.type === 'checkbox') el.checked = o[el.id];
      else el.value = o[el.id];
      if (el.type === 'range') {
        const suffix = {trace:t(' 次'),nameRows:'',scale:'%',offset:'%',articleSize:' pt',copyOpacity:'%',
          mathCount:'',mathCols:'',copyCols:'',copyFirst:'',copyTraces:'',copyBlanks:''}[el.id] ?? ' mm';
        el.nextElementSibling.value = el.value + suffix;
      }
    }
    const han = mode === 'han';
    const article = variant === 'article' || variant === 'poems';
    const strokes = variant === 'strokes';
    const copy = o.format === 'copy';
    const follow = copy || variant === 'paragraph';
    const reading = article && !copy && o.format !== 'grid';
    const square = !reading && (han || mode === 'num');
    $('hint').textContent = t(follow ? '每行原文下方可加描红行和空行，设为 0 即可关闭。' : modes[mode][variant][2]);
    $('copyTools').hidden = !follow;
    $('copyHan').hidden = !copy;
    $('copyFirst').closest('.row').hidden = o.copyStyle !== 'first';
    $('blank').closest('.row').hidden = follow || tools;
    $('copyInk').closest('.row').hidden = $('copyOpacity').closest('.row').hidden = !copy;
    $('articleTools').hidden = !article;
    $('pinyinEditor').hidden = !han && variant !== 'fromHan';
    activate('format',o.format);
    $('articleSizeRow').hidden = $('pyColorRow').hidden = !reading;
    for (const id of ['articleSpacing','centerLines']) $(id).closest('.row').hidden = !reading;
    for (const id of ['colors','scale','offset']) $(id).closest('.row').hidden = reading;
    if (tools) $('scale').closest('.row').hidden = $('offset').closest('.row').hidden = true;
    $('size').closest('.row').hidden = $('traceColor').closest('.row').hidden = reading || copy;
    $('highlightRow').hidden = reading || strokes || copy || tools;
    $('gridRow').hidden = !square;
    $('studyRow').hidden = !han || reading || strokes || copy;
    $('fontRow').hidden = !han || strokes || (reading && o.format === 'pinyin');
    $('pyRow').hidden = !han || reading || (!copy && o.study !== 'normal');
    $('toneRow').hidden = !reading && mode !== 'py' && !(han && (copy ? o.showPy : o.study === 'dictate' || o.study === 'normal' && o.showPy));
    $('pairRow').hidden = variant !== 'letters';
    $('traceRow').hidden = article || strokes || tools || ['paragraph','sequence'].includes(variant);
    $('nameRowsRow').hidden = variant !== 'names';
    $('traceRow').firstChild.textContent = t(o.study === 'dictate' ? '重复次数' : '描红次数');
    $('spaceRow').hidden = !square || $('traceRow').hidden;
    $('spaceRow').firstChild.textContent = t(['single','digits'].includes(variant) ? '隔一格练写' : '组间空一格');
    $('highlightRow').firstChild.textContent = t($('traceRow').hidden ? '范字加深' : '首组范字加深');
    $('tones').hidden = mode !== 'py' || variant === 'fromHan';
    $('sizeLabel').textContent = t(square || (variant === 'blank' && !['four','lined'].includes(o.blankType)) ? '格子大小' : '行高');
    activate('grid',o.grid);
    activate('color',o.color);
    update(keepPinyin);
  }
  /** 读取共享开关，与当前选项合并成排版快照。此处不改写原文或清空校音。 */
  function update(keepPinyin = false) {
    queueSave();
    $('count').textContent = `${draft.source.length} / ${$('source').maxLength}`;
    for (const el of pageChecks) pageSettings[el.id] = el.checked;
    $('headerOptions').hidden = !pageSettings.showHeader;
    $('title').hidden = !pageSettings.showTitle;
    model = Layout.paginate({...o,...pageSettings}, draft.source, draft.fixes);
    if (needsStrokes()) {
      if (Practice.ready(draft.source)) strokeError = false;
      else if (!strokeError || strokeSource !== draft.source) loadStrokes();
    }
    if (variant === 'math') {
      $('mathCols').max = Math.min(5,Math.floor(model.w/36));
      $('mathCols').value = model.cols;
      $('mathCols').nextElementSibling.value = model.cols;
    }
    strokeStatus();
    $('paperWarning').hidden = !model.shortened || !$('copyTools').hidden;
    $('copyWarning').hidden = !model.shortened;
    if (model.columnRange) {
      Object.assign($('copyCols'),model.columnRange,{value:model.cols});
      $('copyCols').nextElementSibling.value = model.cols;
      $('copySize').value = model.o.size;
      $('copySize').nextElementSibling.value = Number(model.o.size.toFixed(2)) + ' mm';
    }
    // 输入时回写规范化拼音会打断输入法、移动光标，因此聚焦时只刷新预览。
    if (!keepPinyin && !$('pinyinEditor').hidden && document.activeElement !== $('plainText')) {
      refreshPinyin();
    }
    const layout = mode === 'tools' && !model.square ? (variant === 'math' ? t('{n} 列 × ',{n:model.cols}) : t(modes[mode][variant][0])+' · ')
      : model.article ? t(o.format === 'reading' ? '整篇注音' : '纯拼音') + ' · '
      : model.square ? t('{n} 列 × ',{n:model.cols}) : t('四线三格') + ' · ';
    $('info').textContent = layout + t('{n} 行 / 页',{n:model.perPage});
    $('tip').textContent = variant === 'math' && o.answers ? t('答案从第 {n} 页开始',{n:model.questionPages+1}) :
      t(model.article || (mode === 'han' && model.pyHeight && model.o.study !== 'writePy') ? '点击纸上的拼音可校音' : '仅在本机处理');
    preview();
  }
  function refreshPinyin() {
    const value = Layout.plainPinyin(model.tokens,o.tone);
    if ($('plainText').value !== value) $('plainText').value = value;
    $('plainText').setAttribute('aria-invalid','false');
    $('copyStatus').textContent = '';
    $('copyPy').disabled = !draft.source.trim();
  }
  // 全文校音是一次整体提交。输入法组词中或音节数量尚未对齐时保留上次结果，
  // 不能把半次编辑传播到后面的汉字、描红副本和打印页。
  function showPinyinError({error,params}) {
    $('copyStatus').textContent = t(error,params) + t('预览暂用上次有效拼音。');
  }
  $('plainText').oninput = e => {
    if (e.isComposing) return;
    const result = Layout.parsePinyin(e.target.value,model.tokens,o.tone,draft.fixes);
    const {changes} = result;
    e.target.setAttribute('aria-invalid',!changes);
    $('copyPy').disabled = !changes || !draft.source.trim();
    if (!changes) {
      showPinyinError(result);
      return;
    }
    draft.fixes = changes;
    update();
    $('copyStatus').textContent = t('已同步到字帖');
  };
  $('plainText').onblur = () => {
    if ($('plainText').getAttribute('aria-invalid') !== 'true') refreshPinyin();
  };
  $('restorePy').onclick = () => {
    draft.fixes.clear();
    update();
  };

  // 同步内部页索引和用户看到的页码，不直接滚动或重绘，避免滚动事件递归。
  function setPage(i) {
    page = i;
    $('pageNum').textContent = `${i+1} / ${model.pages.length}`;
    $('prev').disabled = i === 0;
    $('next').disabled = i === model.pages.length-1;
    sheet.querySelector('[aria-current]')?.removeAttribute('aria-current');
    if (continuous() && model.pages.length > 1) sheet.children[i]?.setAttribute('aria-current','page');
  }
  // 颜色、格线类型不影响字音和几何位置。立即更新导出快照，同帧只重画一次已挂载页。
  let paintFrame = 0;
  function repaint() {
    queueSave();
    // 仅替换外观属性，保留按列数计算的实际格宽及抄写专用的练习方式。
    const {color,grid,font,highlight,pyColor,traceColor,copyInk} = o;
    model = {...model,o:{...model.o,color,grid:variant === 'blank' ? model.o.grid : grid,font,pyColor,traceColor,copyInk,
      highlight:o.format === 'copy' || highlight}};
    if (paintFrame) return;
    paintFrame = requestAnimationFrame(() => {
      paintFrame = 0;
      for (const svg of sheet.querySelectorAll('.previewPage > svg')) {
        svg.replaceWith(Paper.render(model,Number(svg.parentNode.dataset.page),true));
      }
    });
  }
  // 连续预览始终保留每页的等高占位框，离开视口附近时只卸载其中的 SVG。
  // 旧回调可能在重排后才触发；忽略已离开 DOM 的节点，防止使用新模型画旧页。
  const nearPages = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (!target.isConnected) continue;
      if (!isIntersecting) target.replaceChildren();
      else if (!target.firstChild) target.append(Paper.render(model,Number(target.dataset.page),true));
    }
  },{root:workspace,rootMargin:'120% 0px'});
  /** 重排后页数可能减少。先校正当前页，再挂载单页或连续预览的占位框。 */
  function preview() {
    cancelAnimationFrame(paintFrame);
    paintFrame = 0;
    nearPages.disconnect();
    page = Math.min(page,model.pages.length-1);
    const indices = continuous() ? model.pages.keys() : [page];
    const fragment = document.createDocumentFragment();
    for (const i of indices) {
      const slot = document.createElement('div');
      slot.className = 'previewPage';
      slot.dataset.page = i;
      // 当前页及相邻页立即画出，其余页由观察器按需填入。单页模式无需观察。
      if (Math.abs(i-page) <= 1) slot.append(Paper.render(model,i,true));
      if (continuous() && model.pages.length > 2) nearPages.observe(slot);
      fragment.append(slot);
    }
    sheet.replaceChildren(fragment);
    setPage(page);
  }
  // 以下滚动与缩放均使用屏幕 CSS 像素，不得把这里的尺寸传回毫米分页算法。
  function pageStep() {
    return sheet.firstElementChild.getBoundingClientRect().height + parseFloat(getComputedStyle(sheet).rowGap);
  }
  // 小比例时屏幕能同时装下多页。程序滚动后记录浏览器实际接受的位置（含末页截断），
  // 仅当用户再次移动滚动条才按视口中心判页，防止一次“下一页”跳过两页。
  let alignedTop = 0;
  function alignScroll(top) {
    workspace.scrollTop = top;
    alignedTop = workspace.scrollTop;
  }
  function goToPage(i) {
    if (i < 0 || i >= model.pages.length) return;
    setPage(i);
    if (continuous()) {
      const slot = sheet.children[i];
      if (!slot.firstChild) slot.append(Paper.render(model,i,true));
      alignScroll(i * pageStep());
    } else {
      preview();
      alignScroll(0);
    }
  }
  // 连续滚动时以视口中心估算当前页。这个索引也决定“导出图片”使用哪一页。
  workspace.onscroll = () => {
    if (!continuous() || model.pages.length === 1 || workspace.scrollTop === alignedTop) return;
    alignedTop = workspace.scrollTop;
    const mid = workspace.scrollTop + workspace.clientHeight/2 - parseFloat(getComputedStyle(workspace).paddingTop);
    const last = model.pages.length-1;
    const bottom = workspace.scrollHeight - workspace.clientHeight;
    const i = workspace.scrollTop <= 0 ? 0 : workspace.scrollTop >= bottom-1 ? last
      : Math.max(0,Math.min(last,Math.floor(mid/pageStep())));
    if (i !== page) setPage(i);
  };
  $('viewMode').onchange = () => {
    preview();
    alignScroll(continuous() ? page * pageStep() : 0);
  };
  document.addEventListener('keydown',e => {
    if (continuous() || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input,select,textarea,dialog')) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      goToPage(page + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  // 任何原文编辑都可能移动后续 id、改变多音字语境，因此废弃旧校音并回到第一页。
  function edit() {
    draft.source = $('source').value;
    draft.fixes.clear();
    page = 0;
    alignScroll(0);
    update();
  }
  document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => switchTo(b.dataset.mode));
  document.querySelectorAll('[data-grid]').forEach(b => b.onclick = () => {
    o.grid = b.dataset.grid;activate('grid',o.grid);repaint();
  });
  document.querySelectorAll('[data-format]').forEach(b => b.onclick = () => {
    o.format = b.dataset.format;
    rememberTool();
    page = 0;
    alignScroll(0);
    sync();
  });
  $('copyPy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('plainText').value);
      $('copyStatus').textContent = t('已复制全文拼音');
    } catch {
      $('plainText').hidden = false;
      $('plainText').select();
      $('copyStatus').textContent = t('已选中，请手动复制');
    }
  };
  buttons($('colors'),Object.values(colors).map(c => [c,'']),'color',c => {
    o.color = c;activate('color',c);repaint();
  });
  function renderColors() {
    [...$('colors').children].forEach((b,i) => {
      b.title = t(Object.keys(colors)[i]);
      b.style.background = b.dataset.color;
      b.setAttribute('aria-label',b.title);
    });
  }
  renderColors();
  buttons($('tones'),Array.from('āōēīūǖáóéíúǘǎǒěǐǔǚàòèìùǜ',v => [v,v]),'vowel',v => {
    const input = $('source');
    if (input.value.length < input.maxLength) input.setRangeText(v,input.selectionStart,input.selectionEnd,'end');
    input.focus();edit();
  });
  $('source').oninput = edit;
  // 选课只读内置素材；确认前不改变编辑区或其他练习的草稿。
  const list = $('lessonList'), all = $('lessonAll'), lessonDialog = $('lessonDialog');
  function previewLessons() {
    const checked = [...list.querySelectorAll(':checked')];
    const visible = [...list.querySelectorAll('label:not([hidden]) input')];
    all.disabled = !visible.length;
    all.checked = !all.disabled && visible.every(input=>input.checked);
    all.indeterminate = !all.checked && visible.some(input=>input.checked);
    const base = $('lessonAppend').checked ? draft.source : '';
    const seen = new Set(base);
    let added = '';
    for (const input of checked) {
      for (const c of input.value) if (/\p{Script=Han}/u.test(c) && !seen.has(c)) {
        added += c;
        seen.add(c);
      }
    }
    const result = base + added;
    const tooLong = result.length > $('source').maxLength;
    $('lessonCount').textContent = tooLong ? t('超过字数上限') : t('已选 {n} 课，新增 {m} 字',{n:checked.length,m:[...added].length});
    $('lessonResult').textContent = result;
    $('lessonApply').disabled = tooLong || !added || result === draft.source;
  }
  const volume = $('lessonBook');
  function renderVolumes() {
    const current = volume.value || 'first';
    volume.replaceChildren();
    // 保留原有一年级数据键，按年级、学期排列。
    [...'一二三四五六'].forEach((grade,i) => {
      volume.add(new Option(t('{n}年级上册',{n:i+1}),i ? grade+'上' : 'first'));
      volume.add(new Option(t('{n}年级下册',{n:i+1}),i ? grade+'下' : 'second'));
    });
    volume.value = current;
  }
  renderVolumes();
  function renderLessons() {
    const kind = $('lessonKind').value, custom = kind === 'custom';
    $('lessonText').hidden = !custom;
    const book = kind === 'old' && Schoolbook.books[volume.value], unit = $('lessonUnit');
    volume.hidden = !book;
    unit.hidden = !book;
    if (book) {
      const units = new Set(book.map(row=>row[0]));
      unit.replaceChildren(new Option(t('全部单元'),''),...[...units].map(n=>new Option(t('第 {n} 单元',{n}),n)));
    }
    const rows = book ? book.map(([n,title,chars])=>[`${t('第 {n} 单元',{n})} · ${title} · ${chars}`,chars,n])
      : custom ? $('lessonText').value.split('\n').map((line,i)=>[`${i+1}. ${line}`,line]) : Practice.choices(kind);
    list.replaceChildren();
    for (const [title,text,n] of rows) {
      if (!/\p{Script=Han}/u.test(text)) continue;
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'checkbox';
      input.value = text;
      if (book) label.dataset.unit = n;
      input.checked = custom;
      label.append(input,kind === 'grades' ? `${title} · ${text}` : title);
      list.append(label);
    }
    previewLessons();
  }
  $('pickLessons').onclick = () => {
    $('lessonAppend').checked = !!draft.source;
    renderLessons();
    lessonDialog.showModal();
  };
  volume.onchange = $('lessonKind').onchange = $('lessonText').oninput = renderLessons;
  // 单元只过滤可见项，保留同册其他单元已选的课文。
  $('lessonUnit').onchange = e => {
    const unit = e.target.value;
    for (const label of list.children) label.hidden = !!unit && label.dataset.unit !== unit;
    previewLessons();
  };
  list.onchange = $('lessonAppend').onchange = previewLessons;
  all.onchange = () => {
    for (const input of list.querySelectorAll('label:not([hidden]) input')) input.checked = all.checked;
    previewLessons();
  };
  $('lessonCancel').onclick = () => lessonDialog.close();
  $('lessonApply').onclick = () => {
    $('source').value = $('lessonResult').textContent;
    lessonDialog.close();
    edit();
  };
  TableImport.init($('source'),edit);
  $('shuffle').onclick = () => {
    o.problems = School.generate(o);
    page = 0;
    alignScroll(0);
    update();
  };
  $('sample').onclick = () => { $('source').value = sampleFor(variant);edit(); };
  $('clear').onclick = () => { $('source').value = '';edit();$('source').focus(); };
  $('reset').onclick = () => {
    const copy = o.format === 'copy';
    draft.options = o = defaults();
    if (copy) o.format = 'copy';
    sync();
  };
  for (const el of pageChecks) el.onchange = () => update();

  // 四个滑块的 DOM 顺序为上、下、左、右。对话框中的变化只是暂存；
  // 只有提交才写入 pageSettings，因此取消或按 Esc 不影响现有分页。
  function marginSummary() {
    const values = marginSliders.map(el => pageSettings[el.id]);
    $('marginSummary').textContent = (new Set(values).size === 1 ? values[0] : values.join(' / ')) + ' mm';
    $('openMargins').title = t('上、下、左、右：') + values.join(' / ') + ' mm';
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
    if (el.id === 'title') o.customTitle = true;
    if (el.id === 'copySize') o.copyCols = 0;
    o[el.id] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? el.valueAsNumber : el.value;
    if (['operation','mathLimit','mathCount'].includes(el.id)) {
      o.problems = null;
      page = 0;
      alignScroll(0);
    }
    if (['pyColor','traceColor','highlight','font','copyInk'].includes(el.id)) repaint();
    else sync();
  };

  // 事件代理挂在稳定的 sheet 上；翻页、缩放或重排替换 SVG 时无需重新绑定。
  // 从任意描红副本进入，data-read 都指回同一个原文字音对。
  function correct(e) {
    if (e.target.dataset.read === undefined) return;
    editingId = Number(e.target.dataset.read);
    const token = model.tokens[editingId];
    $('correctTitle').textContent = t('校正「{char}」的读音',{char:token.text});
    buttons($('readings'),token.choices.map(s=>[s,s]),'choice',s => { $('reading').value = s; });
    $('reading').value = token.py;
    $('correct').showModal();
    $('reading').select();
  }
  const player = createStrokePlayer();
  $('strokeDialog').onclose = player.pause;
  function inspectCell(e) {
    const {glyph,sound} = e.target.dataset;
    if (!glyph) return correct(e);
    $('strokeTitle').textContent = `${glyph}  ${sound || pinyinPro.pinyin(glyph,{multiple:true})}`;
    $('strokeDialog').showModal();
    player.show(glyph);
  }
  $('sheet').onclick = inspectCell;
  $('sheet').onkeydown = e => {
    if (e.key === 'Enter' || (e.key === ' ' && e.target.dataset.glyph)) {
      e.preventDefault();
      inspectCell(e);
    }
  };
  $('correct').querySelector('form').onsubmit = e => {
    if (e.submitter?.value === 'cancel') return;
    const py = Layout.checkedSyllable($('reading').value);
    if (!py) {
      e.preventDefault();
      $('reading').setCustomValidity(t('请填写一个音节，声调只标一次，例如 háng 或 hang2'));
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
  /**
   * 100% 对应浏览器 96 CSS px/in 下的纸张宽度，适宽时最多放到 100%。
   * 用“已滚动的页数（含小数）”保存锚点，改变纸宽后再换回像素。
   */
  function resize() {
    const box = $('workspace');
    const full = pageSettings.paper.width*96/25.4;
    const fit = (box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft)*2)/full;
    const value = zoom || Math.min(1,fit);
    const anchor = continuous() ? box.scrollTop/pageStep() : 0;
    sheet.style.width = `${value * full}px`;
    if (anchor) alignScroll(anchor*pageStep());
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
  // 导出不复制预览 DOM：从模型重画当前页，去掉校音按钮等交互属性。
  // 延迟释放对象 URL，让浏览器有时间开始下载。
  for (const format of ['svg','png']) $(format).onclick = async () => {
    menu(false);
    if ($('download').disabled) return;
    const snapshot = model, target = page;
    await document.fonts.ready;
    const svg = Paper.render(snapshot,target);
    const a = document.createElement('a');
    a.download = `${snapshot.o.title || t('练习纸')}-${target+1}.${format}`;
    const blob = format === 'png' ? await Paper.png(svg) : new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'});
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),30000);
  };
  // 多页文档先在应用里选页；系统打印窗口的页码筛选发生得太晚，不能降低建图开销。
  const batchSize = 50;
  let printJob = null;
  function printRange() {
    const total = model.pages.length;
    const scope = $('printScope').value;
    const range = scope === 'range';
    $('rangeFields').hidden = !range;
    $('printFrom').disabled = $('printTo').disabled = !range;
    const first = range ? $('printFrom').valueAsNumber : scope === 'current' ? page+1 : 1;
    const last = range ? $('printTo').valueAsNumber : scope === 'current' ? page+1 : total;
    const valid = Number.isInteger(first) && Number.isInteger(last) && first >= 1 && first <= last && last <= total;
    const count = last-first+1;
    $('printHint').classList.toggle('warning',!valid || count > batchSize);
    $('printHint').textContent = !valid ? t('请按顺序输入 1 至 {total} 之间的整数页码。',{total})
      : t('将打印第 {first}–{last} 页，共 {count} 页。',{first,last,count}) + (count > batchSize
        ? t('页数较多，建议每次打印 {n} 页以内。',{n:batchSize}) : t('页脚保留原页码。'));
    $('printForm').querySelector('[type=submit]').disabled = !valid;
    return valid ? {snapshot:model,start:first-1,end:last} : null;
  }
  function startPrint(job) {
    printJob = job;
    window.print();
  }
  $('print').onclick = async () => {
    await document.fonts.ready;
    if ($('print').disabled) return;
    const total = model.pages.length;
    if (total === 1) return startPrint({snapshot:model,start:0,end:1});
    $('printTotal').textContent = t('共 {total} 页',{total});
    $('printPaper').textContent = $('paperSummary').textContent + ' · ' + t(pageSettings.paper.orientation === 'portrait' ? '纵向' : '横向');
    $('printScope').value = total > batchSize ? 'range' : 'all';
    $('printFrom').max = $('printTo').max = total;
    $('printFrom').value = 1;
    $('printTo').value = Math.min(batchSize,total);
    printRange();
    $('printDialog').showModal();
  };
  $('printForm').oninput = printRange;
  $('cancelPrint').onclick = () => $('printDialog').close();
  $('printForm').onsubmit = e => {
    e.preventDefault();
    const job = printRange();
    if (!job) return;
    $('printDialog').close();
    startPrint(job);
  };
  // 内部使用从零开始的半开区间。直接 Ctrl+P 仍按完整文档打印。
  window.addEventListener('beforeprint',() => {
    if ($('print').disabled) {
      $('printout').textContent = $('strokeStatus').textContent;
      return;
    }
    const {snapshot,start,end} = printJob || {snapshot:model,start:0,end:model.pages.length};
    const output = document.createDocumentFragment();
    for (let i = start; i < end; i++) output.append(Paper.render(snapshot,i));
    $('printout').replaceChildren(output);
  });
  window.addEventListener('afterprint',() => {
    printJob = null;
    $('printout').replaceChildren();
  });
  // 只更新默认页眉和界面。保留每份原文、手工标题、校音、页码和未提交的拼音输入。
  document.addEventListener('moge-language',() => {
    renderVolumes();
    if (lessonDialog.open) {
      const checked = [...list.querySelectorAll('input')].map(el=>el.checked);
      const unit = $('lessonUnit').value;
      renderLessons();
      list.querySelectorAll('input').forEach((el,i)=>el.checked = checked[i]);
      $('lessonUnit').value = unit;
      $('lessonUnit').dispatchEvent(new Event('change'));
    }
    for (const {options} of drafts.values()) {
      if (!options.customTitle) options.title = titleFor(options);
    }
    renderVariants();
    renderColors();
    marginSummary();
    const invalid = $('plainText').getAttribute('aria-invalid') === 'true';
    sync(invalid);
    if (invalid && !$('pinyinEditor').hidden) {
      showPinyinError(Layout.parsePinyin($('plainText').value,model.tokens,o.tone,draft.fixes));
    }
  });
  // 先渲染默认页；等 Andika 的基础和扩展字符子集都可用后，按实际字宽再次排版。
  // 首页只传预设类型。只从已知选项中匹配，不将练习原文附在网址上。
  ToolNav.current = () => variant === 'article' && o.format === 'copy' ? 'copy' : variant;
  // 文章的不同版式共用原文。历史条目只记录入口和版式，不包含草稿内容。
  const toolState = () => ({tool:ToolNav.current(),format:variant === 'article' ? o.format : undefined});
  function rememberTool() {
    const state = toolState();
    if (history.state?.tool === state.tool) {
      if (state.format !== history.state.format) history.replaceState(state,'');
      return;
    }
    const url = new URL(location.href);
    url.searchParams.set('type',state.tool);
    url.searchParams.delete('import');
    try { history.pushState(state,'',url); }
    catch { history.pushState(state,'','#type='+state.tool); }
  }
  function openTool(type,remember=true,savedFormat) {
    if (type === 'excel') {
      if (mode === 'tools') switchTo('han','words');
      $('importBtn').click();
      return;
    }
    const key = type === 'copy' ? 'article' : type;
    const target = Object.keys(modes).find(k => Object.hasOwn(modes[k],key));
    const format = type === 'copy' ? 'copy' : type === 'article' ? (savedFormat || 'reading') : undefined;
    switchTo(target || 'han',target ? key : 'words',format,remember);
  }
  ToolNav.openEditor = openTool;
  // 同一页面的各练习共享纸张设置。不同工具页、不同浏览器会话独立保存。
  const draftKey = 'moge.drafts.v1:' + location.pathname;
  const keep = $('keepDrafts'), status = $('draftStatus');
  let saveTimer, notice, lastSaved;
  function draftNotice(message) {
    notice = message;
    status.hidden = !message;
    status.textContent = message ? t(message) : '';
  }
  function saveDrafts() {
    clearTimeout(saveTimer);
    if (!keep.checked) return;
    try {
      const entries = [...drafts].map(([key,{source,options,fixes}])=>[key,source,options,[...fixes]]);
      const data = JSON.stringify({entries,presets,pageSettings,paper:$('paperSize').value});
      sessionStorage.setItem(draftKey,data);
      lastSaved = data;
      draftNotice('已暂存到当前标签页');
    } catch { draftNotice('草稿存储异常，请先导出'); }
  }
  function queueSave() {
    if (!keep.checked) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveDrafts,300);
  }
  keep.onchange = () => {
    if (keep.checked) return saveDrafts();
    clearTimeout(saveTimer);
    try { sessionStorage.removeItem(draftKey); draftNotice(''); }
    catch { keep.checked = true; draftNotice('草稿存储异常，请先导出'); }
  };
  window.addEventListener('pagehide',saveDrafts);
  // 从后退缓存返回时，不能用旧页面覆盖后来保存的内容或重新创建已删除的副本。
  window.addEventListener('pageshow',e=>{
    if (!e.persisted || !keep.checked) return;
    try {
      if (sessionStorage.getItem(draftKey) === lastSaved) return;
      keep.checked = false;
      clearTimeout(saveTimer);
      draftNotice('');
    } catch { draftNotice('草稿存储异常，请先导出'); }
  });
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) saveDrafts(); });
  // 只接受编辑器可生成的字段；校音按原文位置恢复，口算题与答案一起校验。
  function validProblem(item) {
    if (!Array.isArray(item) || item.length !== 4) return false;
    const [a,op,b,result] = item;
    return [a,b,result].every(n=>Number.isInteger(n) && n>0 && n<=100) &&
      ({'+':a+b,'−':a-b,'×':a*b,'÷':a/b})[op] === result;
  }
  const validPreset = (k,i) => Number.isInteger(i) && !!Practice.choices(k)[i];
  function restoreDrafts() {
    keep.checked = false;
    let raw;
    try { raw = sessionStorage.getItem(draftKey); } catch { return; }
    if (!raw) return;
    try {
      const saved = JSON.parse(raw), settings = saved.pageSettings;
      const restored = new Map();
      for (const [key,source,options,pairs] of saved.entries) {
        const {mode,variant,preset} = options;
        if (!Object.hasOwn(modes,mode) || !Object.hasOwn(modes[mode],variant) ||
            (Object.hasOwn(presets,variant) ? !validPreset(variant,preset) : preset !== undefined) ||
            key !== variant+':'+(preset ?? '') || typeof source !== 'string' || source.length > sourceLimit(variant) ||
            !['reading','pinyin','grid','copy'].includes(options.format) || !['mi','box','tian'].includes(options.grid) ||
            !Object.values(colors).includes(options.color) || typeof options.title !== 'string' ||
            (options.customTitle && options.title.length > $('title').maxLength) ||
            !Array.isArray(pairs) || pairs.some(([id,py])=>!Number.isInteger(id) || id<0 || id>=source.length ||
              typeof py !== 'string' || !Layout.checkedSyllable(py)) ||
            (variant === 'math' && (!Array.isArray(options.problems) || options.problems.length !== options.mathCount ||
              !options.problems.every(validProblem)))) throw Error();
        // 兼容开关上线前暂存的草稿。
        if (options.fillPage === undefined) options.fillPage = false;
        if (options.combined === undefined) options.combined = false;
        for (const el of fields) {
          const value = options[el.id];
          if (el.type === 'checkbox' && typeof value !== 'boolean') throw Error();
          if (el.type === 'color' && !/^#[0-9a-f]{6}$/i.test(value)) throw Error();
          if (el.type === 'range' && !(el.id === 'copyCols' && value === 0)) {
            const steps = (value - el.min)/(+el.step || 1);
            if (!Number.isFinite(value) || value < +el.min || value > +el.max ||
                Math.abs(steps-Math.round(steps)) > 1e-8) throw Error();
          }
          if (el.tagName === 'SELECT' && ![...el.options].some(item=>item.value === value)) throw Error();
        }
        restored.set(key,{source,options,fixes:new Map(pairs)});
      }
      if (!Object.hasOwn(paperSizes,saved.paper) || !['portrait','landscape'].includes(settings.paper.orientation) ||
          marginSliders.some(el=>!Number.isFinite(settings[el.id]) || settings[el.id]<0 || settings[el.id]>30) ||
          pageChecks.some(el=>typeof settings[el.id] !== 'boolean') ||
          Object.keys(presets).some(k=>!validPreset(k,saved.presets[k]))) throw Error();
      for (const [key,value] of restored) drafts.set(key,value);
      for (const k of Object.keys(presets)) presets[k] = saved.presets[k];
      for (const el of marginSliders) pageSettings[el.id] = settings[el.id];
      for (const el of pageChecks) el.checked = settings[el.id];
      $('paperSize').value = saved.paper;
      setPaper(settings.paper.orientation);
      marginSummary();
      lastSaved = raw;
      keep.checked = true;
      draftNotice('已暂存到当前标签页');
    } catch { draftNotice('草稿存储异常，请先导出'); }
  }
  restoreDrafts();
  document.addEventListener('moge-language',()=>draftNotice(notice));
  const requested = new URLSearchParams(location.hash.slice(1)).get('type') || new URLSearchParams(location.search).get('type') || $('toolIntro')?.dataset.start;
  openTool(requested === 'excel' ? 'words' : requested,false,keep.checked ? history.state?.format : undefined);
  history.replaceState(toolState(),'');
  window.addEventListener('popstate',e => { if (e.state?.tool) openTool(e.state.tool,false,e.state.format); });
  if (new URLSearchParams(location.search).get('import') === '1' && mode !== 'tools') $('importBtn').click();
  Promise.all([document.fonts.load('16px Andika','a'),document.fonts.load('16px Andika','ǜ')]).then(() => update());
})();
