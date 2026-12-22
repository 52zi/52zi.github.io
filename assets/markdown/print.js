// 公式在 Markdown 分词阶段识别，代码块、行内代码和转义字符沿用原解析器。
(() => {
  const $ = id => document.getElementById(id);
  const source = $('source'), paper = $('paper');
  const md = markdownit({html:false,linkify:true});
  const escape = md.utils.escapeHtml;
  md.renderer.rules.image = (tokens,i) => {
    const image=tokens[i], url=image.attrGet('src'), alt=escape(image.content);
    if(!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/]+=*$/i.test(url)) return `<span class="missingMD">⚠ ${alt || escape(t('缺图'))}</span>`;
    const width=Math.min(100,parseInt(image.attrGet('title'),10)||100);
    return `<img src="${url}" alt="${alt}" style="width:${Math.max(5,width)}%;max-width:100%">`;
  };
  const plain = document.body.dataset.editor === 'plain';
  if (!plain) enableMath();

  function enableMath() {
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
  const cache=new Map();
  function formula(text,displayMode) {
    const key=displayMode+':'+text;
    if(cache.has(key)) return cache.get(key);
    try {
      const html=katex.renderToString(text,{displayMode,trust:false,maxSize:20,maxExpand:500,strict:'ignore'});
      if(html.length<32000) {
        if(cache.size>=256) cache.delete(cache.keys().next().value);
        cache.set(key,html);
      }
      return html;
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
      const math=state.push('display_math','',0);
      math.map=[line,last+1];
      math.content = state.getLines(line,last+1,state.blkIndent,false).trim().slice(2,-2);
      state.line = last+1;
    }
    return true;
  },{alt:['paragraph']});
  const fence = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens,i,...args) => tokens[i].info.trim()==='math'
    ? formula(tokens[i].content,true) : fence(tokens,i,...args);
  }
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
  function jump(line,position,length) {
    delete document.body.dataset.view;
    $('viewMD').textContent=t('打印预览');
    const start=position??offsets[line]??0;
    source.focus();
    source.setSelectionRange(start,length?start+length:(offsets[line+1]??source.value.length+1)-1);
    scrollToSource(start);
    source.scrollIntoView({block:'nearest'});
  }
  function status() {
    const notice=$('notice'); notice.replaceChildren();
    const positions=new Map();
    for(const el of paper.querySelectorAll('.invalid,.missingMD,img')) {
      if(el.closest('.continuationMD')) continue;
      if(el.tagName==='IMG' && el.naturalWidth) continue;
      const button=document.createElement('button');
      let line=Number(el.closest('[data-src-line]')?.dataset.srcLine||0);
      const needle=el.matches('.invalid')?el.textContent:'![';
      const pos=source.value.indexOf(needle,positions.get(line)??offsets[line]??0);
      if(pos>=0) {
        positions.set(line,pos+needle.length);
        while(offsets[line+1]<=pos) line++;
      }
      button.textContent=`${line+1} · ${t(el.matches('.invalid')?'有公式无法排版，已标红':'缺图')}`;
      button.onclick=()=>el.matches('.invalid') && pos>=0?jump(line,pos,needle.length):jump(line);
      notice.append(button);
    }
    return notice.childElementCount;
  }
  paper.addEventListener('load',status,true);
  paper.addEventListener('error',status,true);
  paper.ondblclick=e=>{
    const el=e.target.closest('[data-src-line]');
    if(el && !e.target.closest('table,a,input,img')) jump(+el.dataset.srcLine);
  };
  // 公式与容器均使用未缩放的布局尺寸，避免窄屏缩放两次。
  function fit() {
    const list=paper.querySelectorAll('.katex');
    for(const math of list) if(math.style.zoom) math.style.zoom='';
    const changes=[];
    for (const math of list) {
      const width = math.offsetWidth;
      const box = math.closest('td,th,li,blockquote') || paper;
      const css = getComputedStyle(box);
      const available = box.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
      if (width > available && available > 1) changes.push([math,(available-1)/width]);
    }
    for(const [math,zoom] of changes) math.style.zoom=zoom;
  }
  const outline = $('outlineMD'), search = $('searchMD'), query = $('queryMD');
  const preview = paper.parentElement;
  let syncing;
  function followSource(event) {
    if (!$('syncMD').checked || matchMedia('(max-width:850px)').matches) return;
    const from=event?.target||source, to=from===source?preview:source;
    if(syncing?.target===from && Math.abs(syncing.top-from.scrollTop)<1) {syncing=null;return;}
    const range=from.scrollHeight-from.clientHeight;
    if(range<=0) return;
    to.scrollTop=from.scrollTop/range*(to.scrollHeight-to.clientHeight);
    syncing={target:to,top:to.scrollTop};
  }
  // 目录只操作渲染结果，按标题顺序编号以区分同名章节。
  function updateDocument(headings) {
    $('countMD').textContent = t('{n} 字符',{n:Array.from(source.value).length});
    if (plain) $('exportHTML').disabled = !source.value.trim();
    $('tocMD').disabled = !headings.length;
    paper.querySelector('.contentsMD')?.remove();
    if ((!$('tocMD').checked && $('editionMD').value!=='book') || !headings.length) return;
    const toc = document.createElement('div');
    toc.className = 'contentsMD';
    headings.forEach((heading,i)=>{
      heading.id = `section-${i+1}`;
      const link = document.createElement('a');
      link.href = '#'+heading.id;
      link.textContent = headingText(heading);
      link.style.paddingInlineStart = `${Number(heading.tagName[1])-1}em`;
      toc.append(link);
    });
    paper.prepend(toc);
  }
  function headingText(h) {
    const copy = h.cloneNode(true);
    copy.querySelectorAll('.katex').forEach(el=>el.replaceWith(el.querySelector('annotation')?.textContent || ''));
    return copy.textContent;
  }
  function sections() {
    const headings = paper.querySelectorAll('h1,h2,h3,h4,h5,h6');
    updateDocument(headings);
    outline.replaceChildren(new Option(t('文档大纲'),''));
    headings.forEach((h,i) => {
      outline.add(new Option('\u2003'.repeat(Number(h.tagName[1])-1)+headingText(h),String(i)));
    });
    outline.disabled = !headings.length;
  }
  outline.onchange = () => {
    if (outline.value === '') return;
    paper.querySelectorAll('h1,h2,h3,h4,h5,h6')[outline.value].scrollIntoView({block:'start'});
    outline.value = '';
  };

  // 在源码里按字面量定位，保留反斜线、美元符号以及代码块中的匹配。
  let hits = [], current = 0;
  function locate(index,show=true) {
    current = hits.length ? (index+hits.length)%hits.length : 0;
    $('matchesMD').textContent = `${hits.length ? current+1 : 0}/${hits.length}`;
    for (const id of ['prevMD','nextMD','oneMD','allMD']) $(id).disabled = !hits.length;
    const context = $('matchContext');
    context.replaceChildren();
    if (!hits.length) return;
    const start = hits[current];
    const end = start+query.value.length;
    const mark = document.createElement('mark');
    mark.textContent = query.value;
    context.append(source.value.slice(Math.max(0,start-12),start).split('\n').pop(),mark,
      source.value.slice(end,end+24).split('\n')[0]);
    context.scrollLeft = 0;
    if (!show) return;
    source.setSelectionRange(start,end);
    scrollToSource(start);
  }
  function scrollToSource(start) {
    // 搜索框保留焦点，滚动到匹配所在行（含自动折行）。
    const mirror = source.cloneNode(false);
    mirror.removeAttribute('id');
    const style = getComputedStyle(source);
    mirror.style.cssText = `position:fixed;visibility:hidden;top:0;left:0;width:${source.clientWidth}px;height:0;min-height:0;overflow:hidden`;
    Object.assign(mirror.style,{font:style.font,lineHeight:style.lineHeight,padding:style.padding,boxSizing:'border-box'});
    mirror.value = source.value.slice(0,start);
    source.after(mirror);
    source.scrollTop = mirror.scrollHeight-source.clientHeight/2;
    mirror.remove();
  }
  function scan(show=false,from=0) {
    hits = [];
    const text = source.value, needle = query.value;
    if (needle) for (let i=text.indexOf(needle); i>=0; i=text.indexOf(needle,i+needle.length)) hits.push(i);
    locate(Math.max(0,hits.findIndex(i=>i>=from)),show);
  }
  function toggleFind(open) {
    search.hidden = !open;
    $('findMD').setAttribute('aria-expanded',String(open));
    if (!open) return source.focus();
    const selected = source.value.slice(source.selectionStart,source.selectionEnd);
    if (selected && !selected.includes('\n')) query.value = selected;
    query.focus();
    query.select();
    scan(true,source.selectionStart);
  }
  $('findMD').onclick = () => toggleFind(search.hidden);
  $('closeMD').onclick = () => toggleFind(false);
  query.oninput = () => scan(true);
  $('prevMD').onclick = () => {source.focus(); locate(current-1);};
  $('nextMD').onclick = () => {source.focus(); locate(current+1);};
  $('oneMD').onclick = () => {
    const start = hits[current], value = $('changeMD').value;
    source.setRangeText(value,start,start+query.value.length,'end');
    render();
    scan(true,start+value.length);
  };
  $('allMD').onclick = () => {
    if (!confirm(t('确认替换 {n} 处？',{n:hits.length}))) return;
    source.value = source.value.split(query.value).join($('changeMD').value);
    render();
    scan(true);
  };
  document.querySelector('.sourcePane').addEventListener('keydown',e=>{
    if (e.isComposing) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==='f') {
      e.preventDefault();
      toggleFind(true);
    } else if (e.key==='Escape' && !search.hidden) toggleFind(false);
    else if (e.key==='Enter' && e.target===query) locate(current+(e.shiftKey ? -1 : 1));
  });
  // 全文解析以保留跨段脚注和引用；按顶层块复用未变化的 DOM。
  let offsets=[],blocks=[];
  function patchPreview(tokens,env) {
    paper.querySelector('.contentsMD')?.remove();
    const next=[];
    let start=0;
    for(let i=0;i<tokens.length;i++) {
      const item=tokens[i];
      if(item.map && item.nesting===1) item.attrSet('data-src-line',String(item.map[0]));
      if((item.level>0 || item.nesting===1 || tokens[start].type==='footnote_block_open') && i<tokens.length-1) continue;
      const chunk=tokens.slice(start,i+1);
      start=i+1;
      const html=md.renderer.render(chunk,md.options,env), line=chunk[0].map?.[0];
      const old=blocks[next.length];
      if(old?.html===html && old.line===line) {next.push(old);continue;}
      const template=document.createElement('template');
      template.innerHTML=html.trim();
      const nodes=[...template.content.children];
      if(line!=null) for(const el of nodes) el.dataset.srcLine=line;
      paper.insertBefore(template.content,old?.nodes[0]||null);
      old?.nodes.forEach(el=>el.remove());
      next.push({html,line,nodes});
    }
    for(const old of blocks.slice(next.length)) old.nodes.forEach(el=>el.remove());
    blocks=next;
  }
  function render() {
    // 打印分表只是投影，编辑表格始终使用整表的索引。
    paper.querySelectorAll('.continuationMD').forEach(el=>el.remove());
    paper.querySelectorAll('.dividedMD').forEach(el=>el.classList.remove('dividedMD'));
    md.options.breaks=$('breaksMD').checked;
    const env = {};
    offsets=[0];
    for(const m of source.value.matchAll(/\n/g)) offsets.push(m.index+1);
    const tokens = md.parse(classroom.project(source.value),env);
    patchPreview(tokens,env);
    classroom.decorate();
    tables.indexTables(tokens);
    paper.style.fontSize = $('size').value;
    mdLayout.scale();
    const style=getComputedStyle(paper);
    const available=paper.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    for(const table of paper.querySelectorAll('table')) {
      const cols=table.rows[0].cells.length;
      const cap=Math.max(2,Math.floor(available/80));
      if(mdLayout.split() && cols>cap) {
        table.classList.add('dividedMD');
        for(let first=1;first<cols;first+=cap-1) {
          const part=table.cloneNode(true);
          part.className='continuationMD';part.style.fontSize='';
          delete part.dataset.grid;part.removeAttribute('title');
          for(const row of part.rows) for(let c=row.cells.length-1;c>0;c--) {
            if(c<first||c>=first+cap-1) row.deleteCell(c);
          }
          table.before(part);
        }
      }
      const width=available/cols;
      table.style.fontSize=width<64?`${Math.max(9,Math.min(14,width/3))}px`:'';
      table.classList.toggle('compactMD',width<64);
    }
    $('printDoc').disabled = !paper.children.length;
    if (!plain) document.fonts.ready.then(fit);
    sections();
    if (!search.hidden) scan(false,source.selectionStart);
    status();
    remember();
  }
  function insert(before,example,after) {
    const {selectionStart:a,selectionEnd:b} = source;
    const text = source.value.slice(a,b) || example;
    source.setRangeText(before+text+after,a,b,'end');
    source.focus();
    source.setSelectionRange(a+before.length,a+before.length+text.length);
    render();
  }
  // 插入独立块时保留选区原文，避免误把正文包进图表或分页标记。
  function block(text) {
    const end=source.selectionEnd;
    source.setRangeText('\n\n'+text+'\n\n',end,end,'end');
    source.focus(); render();
  }
  const wraps = {bold:'**',italic:'*',strikethrough:'~~',code:'`',highlighter:'==',underline:'++',superscript:'^',subscript:'~'};
  const prefixes = {'heading-1':'# ','heading-2':'## ',list:'- ','list-ordered':'1. ',quote:'> ','list-checks':'- [ ] ',eraser:''};
  for (const btn of document.querySelectorAll('.mdTools button')) {
    const icon = btn.dataset.icon || btn.textContent;
    if (btn.dataset.icon) {
      const img = document.createElement('img');
      img.src = `vendor/lucide/icons/${icon}.svg`;
      img.alt = '';
      btn.prepend(img);
    }
    if (/^H[3-6]$/.test(icon)) prefixes[icon]='#'.repeat(+icon[1])+' ';
    if (btn.id && !wraps[icon] && !Object.hasOwn(prefixes,icon) && !icon.startsWith('indent-')) continue;
    btn.onclick = () => {
      if (wraps[icon]) return insert(wraps[icon],'…',wraps[icon]);
      if (icon==='link') return insert('[','…','](https://example.com)');
      if (icon==='square-code') return insert('\n\n```\n','…','\n```\n\n');
      if (icon==='table') return tables.open();
      // 对整行应用块格式，末尾换行不生成多余的列表项。
      const a = source.selectionStart, b = source.selectionEnd, text = source.value;
      const start = text.slice(0,a).lastIndexOf('\n')+1;
      const end = b>a && text[b-1]==='\n' ? b-1 : text.indexOf('\n',b);
      const stop = end<0 ? text.length : end;
      const lines = text.slice(start,stop).split('\n').map((line,i)=>{
        const prefix = icon==='list-ordered' ? `${i+1}. ` : prefixes[icon];
        if(icon==='indent-increase') return '    '+line;
        if(icon==='indent-decrease') return line.replace(/^(?: {1,4}|\t)/,'');
        return prefix+line.replace(/^(?:#{1,6}|[-+*>]|\d+\.)\s+(?:\[[ xX]\]\s+)?/,'');
      });
      source.setRangeText(lines.join('\n'),start,stop,'select');
      source.focus();
      render();
    };
  }
  if (!plain) {
    $('inline').onclick = () => insert('$','x^2','$');
    $('display').onclick = () => insert('\n\n$$\n','\\sum_{i=1}^{n} i','\n$$\n\n');
  }
  $('pageBreak').onclick = () => block('<!-- pagebreak -->');
  $('openFile').onclick = () => $('file').click();
  $('file').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      if (source.value && source.value !== source.defaultValue && !confirm(t('替换当前内容？'))) return;
      source.value = text;
      source.dataset.name=file.name.replace(/\.[^.]+$/,'');
      render();
    } catch { $('notice').textContent = t('无法读取文件'); }
  };
  function download(content,type,name) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));
    const base=source.dataset.name || paper.querySelector('h1,h2,h3')?.textContent || 'moge';
    const safe=base.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(0,90).trim().replace(/[. ]+$/,'')||'moge';
    link.download = safe+name.slice(name.lastIndexOf('.'));
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  $('save').onclick = () => download(source.value,'text/markdown','moge.md');
  $('tocMD').onchange = render;
  source.addEventListener('scroll',followSource);
  preview.addEventListener('scroll',followSource);
  $('syncMD').onchange = ()=>{followSource();remember();};
  if (plain) {
    $('exportHTML').onclick = () => {
      render();
      const title = escape(paper.querySelector('h1,h2,h3')?.textContent || 'Markdown');
      const html = `<!doctype html><html lang="${escape(document.documentElement.lang)}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
<title>${title}</title><style>
body{max-width:46em;margin:auto;padding:4%;font:1rem/1.75 system-ui;color:#202622;overflow-wrap:anywhere}
pre{white-space:pre-wrap;background:#f4f6f5;padding:1em}table{border-collapse:collapse;width:100%;table-layout:fixed}
th,td{border:1px solid #939c99;padding:.35em .65em}tr{break-inside:avoid}thead{display:table-header-group;break-inside:avoid;break-after:avoid}
blockquote,.contentsMD{border-left:3px solid #879891;padding-left:1em;margin:1em 0}
.contentsMD a{display:block;color:#126851}.cut{break-before:page}.compactMD :is(td,th){padding:.3em 1px}
.flowMD{display:block;width:100%;max-height:70vh;break-inside:avoid}.taskItem{list-style:none}
${mdLayout.css()}@media print{body{padding:0;max-width:none}}
</style></head><body>${exportPaper(paper)}</body></html>`;
      download(html,'text/html','moge.html');
    };
  }
  $('printDoc').onclick = async () => {
    render();
    await Promise.all([...paper.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
    await document.fonts.ready;
    if(status() && !confirm(t('仍要打印？'))) return;
    fit();
    window.print();
  };
  window.addEventListener('resize',fit);
  window.addEventListener('beforeprint',fit);
  window.addEventListener('afterprint',()=>requestAnimationFrame(fit));
  const tables=tableEditor(source,paper,render);
  const classroom=setupClassroom(source,paper,render);
  const remember=extendMarkdown({md,source,paper,block,render,download});
  source.oninput=e=>{if(!e.isComposing) render();};
  source.addEventListener('compositionend',render);
  $('size').onchange = $('breaksMD').onchange = render;
  function translateTools() {
    document.querySelectorAll('.mdTools button').forEach(btn=>btn.setAttribute('aria-label',btn.title));
    if(document.body.dataset.view==='preview') $('viewMD').textContent='Markdown';
    render();
  }
  document.addEventListener('moge-language',translateTools);
  translateTools();
  ToolNav.current = () => plain ? 'markdown-editor' : 'markdown';
})();
