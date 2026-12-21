// 公式在 Markdown 分词阶段识别，代码块、行内代码和转义字符沿用原解析器。
(() => {
  const $ = id => document.getElementById(id);
  const source = $('source'), paper = $('paper');
  const md = markdownit({html:false});
  const escape = md.utils.escapeHtml;
  md.renderer.rules.image = (tokens,i) => escape(tokens[i].content);
  const ends = {'$':'$', '$$':'$$', '\\(':'\\)', '\\[':'\\]'};
  md.inline.ruler.before('escape','math',(state,silent) => {
    const {src,pos,posMax} = state;
    const pair = src.slice(pos,pos+2);
    const start = Object.hasOwn(ends,pair) ? pair : src[pos];
    const end = ends[start];
    if (!end || (start === '$' && /\s/.test(src[pos+1]))) return false;
    const from = pos+start.length;
    let to = from;
    while (to < posMax && !src.startsWith(end,to)) {
      if (start === '$' && (src[to] === '\n' || src[to] === '`')) return false;
      to += src[to] === '\\' ? 2 : 1;
    }
    if (to === from || to+end.length > posMax || (start === '$' && /\s/.test(src[to-1]))) return false;
    if (!silent) {
      const display = start === '$$' || start === '\\[';
      state.push(display ? 'display_math' : 'inline_math','',0).content = src.slice(from,to);
    }
    state.pos = to+end.length;
    return true;
  });
  function formula(text,displayMode) {
    try {
      return katex.renderToString(text,{displayMode,trust:false,maxSize:20,maxExpand:500,strict:'ignore'});
    } catch {
      return `<code class="invalid">${escape(text)}</code>`;
    }
  }
  md.renderer.rules.inline_math = (items,i) => formula(items[i].content,false);
  md.renderer.rules.display_math = (items,i) => formula(items[i].content,true);
  // 独立公式允许空行及以减号开头的行，不让列表、引用等规则拆开公式。
  md.block.ruler.before('fence','math_block',(state,line,end,silent) => {
    const first = state.getLines(line,line+1,state.blkIndent,false).trim();
    const open = first.slice(0,2);
    if (open !== '$$' && open !== '\\[') return false;
    let last = line;
    while (last < end) {
      const part = last === line ? first.slice(2) : state.getLines(last,last+1,state.blkIndent,false).trim();
      if (part.endsWith(ends[open])) break;
      if (part.includes(ends[open])) return false;
      last++;
    }
    if (last === end) return false;
    if (!silent) {
      state.push('display_math','',0).content = state.getLines(line,last+1,state.blkIndent,false).trim().slice(2,-2);
      state.line = last+1;
    }
    return true;
  },{alt:['paragraph']});
  const fence = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens,i,...args) => tokens[i].info.trim()==='math'
    ? formula(tokens[i].content,true) : fence(tokens,i,...args);
  // 只接受独占一行的分页指令，不开放用户 HTML。
  md.block.ruler.before('paragraph','pagebreak',(state,line,end,silent) => {
    if (state.getLines(line,line+1,0,false).trim() !== '<!-- pagebreak -->') return false;
    if (!silent) {
      state.push('pagebreak','',0);
      state.line = line+1;
    }
    return true;
  },{alt:['paragraph']});
  md.renderer.rules.pagebreak = () => '<div class="cut"></div>';
  function status() {
    $('notice').textContent = paper.querySelector('.invalid') ? t('有公式无法排版，已标红') : '';
  }
  // 按 A4 可打印宽度缩放超长公式，窄屏仍可横向查看。
  function fit() {
    for (const math of paper.querySelectorAll('.katex')) {
      math.style.zoom = 1;
      const width = math.getBoundingClientRect().width;
      const box = math.closest('td,th,li,blockquote') || paper;
      const css = getComputedStyle(box);
      const available = box.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
      if (width > available && available > 0) math.style.zoom = (available-1)/width;
    }
  }
  function render() {
    paper.innerHTML = md.render(source.value);
    paper.style.fontSize = $('size').value;
    $('printDoc').disabled = !source.value.trim();
    document.fonts.ready.then(fit);
    status();
  }
  function insert(before,example,after) {
    const {selectionStart:a,selectionEnd:b} = source;
    const text = source.value.slice(a,b) || example;
    source.setRangeText(before+text+after,a,b,'end');
    source.focus();
    source.setSelectionRange(a+before.length,a+before.length+text.length);
    render();
  }
  $('inline').onclick = () => insert('$','x^2','$');
  $('display').onclick = () => insert('\n\n$$\n','\\sum_{i=1}^{n} i','\n$$\n\n');
  $('pageBreak').onclick = () => insert('\n\n<!-- pagebreak -->\n\n','','');
  $('openFile').onclick = () => $('file').click();
  $('file').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      if (source.value && source.value !== source.defaultValue && !confirm(t('替换当前内容？'))) return;
      source.value = text;
      render();
    } catch { $('notice').textContent = t('无法读取文件'); }
  };
  $('save').onclick = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([source.value],{type:'text/markdown;charset=utf-8'}));
    link.download = 'moge.md';
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
  $('printDoc').onclick = async () => {
    await document.fonts.ready;
    window.print();
  };
  window.addEventListener('resize',fit);
  window.addEventListener('beforeprint',fit);
  window.addEventListener('afterprint',()=>requestAnimationFrame(fit));
  source.oninput = $('size').onchange = render;
  document.addEventListener('moge-language',status);
  ToolNav.current = () => 'markdown';
  render();
})();
