// 仅解析流程图中的节点和箭头，布局交给 Dagre；标签一律当纯文本。
function flowDiagram(text, escape) {
  const lines=text.trim().split(/\s*(?:;|\n)\s*/).filter(Boolean);
  const dir=/^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)$/.exec(lines.shift())?.[1];
  if(!dir || !lines.length || lines.length>80) return '';
  const graph=new dagre.graphlib.Graph().setGraph({rankdir:dir==='TD'?'TB':dir,marginx:10,marginy:10});
  for(const line of lines) {
    let prev;
    for(const part of line.split(/\s*-->\s*/)) {
      const match=/^([\p{L}\d_-]+)(?:\[([^\]]+)\])?$/u.exec(part);
      if(!match) return '';
      const id='n_'+match[1], label=match[2]||match[1];
      if(label.length>64) return '';
      if(!graph.hasNode(id)||match[2]) graph.setNode(id,{label,width:32+label.length*16,height:42});
      if(prev) graph.setEdge(prev,id,{});
      if(graph.nodeCount()>60 || graph.edgeCount()>80) return '';
      prev=id;
    }
  }
  dagre.layout(graph);
  const {width,height}=graph.graph();
  let svg=`<svg class="flowMD" role="img" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg"><title>${escape(text)}</title>`;
  for(const edge of graph.edges()) {
    const points=graph.edge(edge).points, end=points.at(-1), before=points.at(-2);
    const angle=Math.atan2(end.y-before.y,end.x-before.x)*180/Math.PI;
    svg+=`<polyline points="${points.map(p=>p.x+','+p.y).join(' ')}" stroke="#315e53" stroke-width="2" fill="none"/><path transform="translate(${end.x} ${end.y}) rotate(${angle})" d="M0 0L-10 -5V5Z" fill="#315e53"/>`;
  }
  for(const key of graph.nodes()) {
    const {x,y,width,label}=graph.node(key);
    svg+=`<rect x="${x-width/2}" y="${y-21}" width="${width}" height="42" rx="5" fill="#edf6f3" stroke="#315e53"/><text x="${x}" y="${y+5}" text-anchor="middle" font-size="16">${escape(label)}</text>`;
  }
  return svg+'</svg>';
}

function exportPaper(paper) {
  const copy=paper.cloneNode(true);
  copy.querySelectorAll('.dividedMD').forEach(el=>el.remove());
  copy.querySelectorAll('[data-src-line]').forEach(el=>delete el.dataset.srcLine);
  copy.querySelectorAll('table[data-grid]').forEach(el=>{delete el.dataset.grid;el.removeAttribute('title');});
  copy.querySelectorAll('input[type=checkbox]').forEach(el=>el.replaceWith(el.checked?'☑ ':'☐ '));
  return copy.outerHTML;
}

function extendMarkdown({md,source,paper,block,render,download}) {
  const $=id=>document.getElementById(id);
  md.use(markdownitFootnote).use(markdownitMark).use(markdownitIns).use(markdownitSub).use(markdownitSup);
  md.options.highlight=(text,lang)=>lang && hljs.getLanguage(lang) && text.length<50000
    ? hljs.highlight(text,{language:lang,ignoreIllegals:true}).value : '';
  const fence=md.renderer.rules.fence;
  md.renderer.rules.fence=(tokens,i,...args)=>{
    if(tokens[i].info.trim()==='mermaid') {
      try {
        const svg=flowDiagram(tokens[i].content,md.utils.escapeHtml);
        if(svg) return svg;
      } catch { /* 无法布局时保留原代码。 */ }
    }
    return fence(tokens,i,...args);
  };
  // 由列表令牌的源行定位复选框，跳过代码块和普通段落。
  md.core.ruler.after('inline','tasks',state=>{
    const lines=state.src.split('\n');
    state.tokens.forEach((token,i)=>{
      if(token.type!=='list_item_open' || !token.map) return;
      const inline=state.tokens[i+2], line=token.map[0];
      const match=/^([\s>]*(?:[-+*]|\d+[.)])\s+\[)([ xX])\]\s+/.exec(lines[line]);
      if(!match || inline?.type!=='inline' || inline.children[0]?.type!=='text' || !/^\[[ xX]\]\s/.test(inline.children[0].content)) return;
      token.attrJoin('class','taskItem');
      inline.children[0].content=inline.children[0].content.slice(4);
      const box=new state.Token('task_box','input',0);
      box.meta={line,offset:match[1].length,done:match[2]!==' '};
      inline.children.unshift(box);
    });
  });
  md.renderer.rules.task_box=(tokens,i)=>{
    const {line,offset,done}=tokens[i].meta;
    return `<input type="checkbox" data-line="${line}" data-offset="${offset}" aria-label="${md.utils.escapeHtml(t('任务清单'))} ${line+1}"${done?' checked':''}>`;
  };
  paper.onchange=e=>{
    const box=e.target;
    if(!box.matches('input[data-line]')) return;
    const lines=source.value.split('\n');
    let pos=+box.dataset.offset;
    for(let i=0;i<+box.dataset.line;i++) pos+=lines[i].length+1;
    source.setRangeText(box.checked?'x':' ',pos,pos+1,'preserve');
    render();
    paper.querySelector(`input[data-line="${box.dataset.line}"]`)?.focus({preventScroll:true});
  };
  $('moreMD').onclick=()=>{
    $('extraMD').hidden=!$('extraMD').hidden;
    $('moreMD').setAttribute('aria-expanded',String(!$('extraMD').hidden));
  };
  $('newMD').onclick=()=>{
    if(source.value && !confirm(t('替换当前内容？'))) return;
    delete source.dataset.name; source.value=''; source.focus(); render();
  };
  $('copyMD').onclick=async()=>{
    try { await navigator.clipboard.writeText(source.value); $('notice').textContent=t('已复制'); }
    catch { source.select(); $('notice').textContent=t('请手动复制'); }
  };
  $('txtMD').onclick=()=>{
    const copy=paper.cloneNode(true);
    copy.querySelectorAll('.continuationMD').forEach(el=>el.remove());
    copy.querySelectorAll('.katex').forEach(el=>el.replaceWith(el.querySelector('annotation')?.textContent||''));
    copy.querySelectorAll('.flowMD').forEach(el=>el.replaceWith(el.querySelector('title').textContent));
    copy.querySelectorAll('input').forEach(el=>el.replaceWith(el.checked?'[x] ':'[ ] '));
    copy.querySelectorAll('br,p,li,tr,pre,h1,h2,h3,h4,h5,h6,.contentsMD a').forEach(el=>el.after('\n'));
    copy.querySelectorAll('th,td').forEach(el=>el.after('\t'));
    download(copy.textContent.trim(),'text/plain','moge.txt');
  };
  $('ruleMD').onclick=()=>block('---');
  $('flowMD').onclick=()=>block('```mermaid\nflowchart LR\nA --> B --> C\n```');
  $('noteMD').onclick=()=>{
    let n=1;
    while(source.value.includes(`[^${n}]`)) n++;
    const ref=`[^${n}]`, end=source.selectionEnd;
    source.setRangeText(ref,end,end,'end');
    source.value+=`\n\n${ref}: …`;
    source.focus(); source.setSelectionRange(source.value.length-1,source.value.length);
    source.scrollTop=source.scrollHeight; render();
  };

  // 只在主动勾选后暂存，两个入口的原稿与排版独立恢复。
  const key='moge.markdown:'+location.pathname;
  const draft=$('draftMD'), local=$('localMD'), saved=$('savedMD');
  const options=['tocMD','syncMD','breaksMD'];
  const storageError=()=>{saved.textContent=t('草稿存储失败');};
  saved.textContent=t('未保存');
  try {
    const tab=sessionStorage.getItem(key);
    const data=JSON.parse(tab||localStorage.getItem(key));
    if(typeof data?.text==='string') {
      source.value=data.text;
      if([...$('size').options].some(o=>o.value===data.size)) $('size').value=data.size;
      for(const id of options) $(id).checked=!!data[id];
      mdLayout.restore(data.layout);
      if(data.name) source.dataset.name=data.name;
      (tab?draft:local).checked=true;
    }
  } catch { storageError(); }
  for(const option of [draft,local]) option.onchange=()=>{
    const other=option===draft?local:draft;
    try {
      if(option.checked) {
        other.checked=false;
        if(!remember()) return;
        (option===draft?localStorage:sessionStorage).removeItem(key);
      } else {
        (option===draft?sessionStorage:localStorage).removeItem(key);
        saved.textContent=t('未保存');
      }
    } catch { storageError(); }
  };
  // textarea 的 setRangeText 不进入浏览器撤销栈，统一记录输入和工具命令。
  const history=[];
  let index=-1, composing=false;
  source.addEventListener('compositionstart',()=>{composing=true;});
  source.addEventListener('compositionend',()=>{composing=false;remember();});
  function remember() {
    if(composing) return;
    if(history[index]?.text!==source.value) {
      history.splice(index+1);
      history.push({text:source.value,start:source.selectionStart,end:source.selectionEnd});
      while(history.length>100 || (history.length>2 && history.reduce((n,item)=>n+item.text.length,0)>4000000)) history.shift();
      index=history.length-1;
    }
    $('undoMD').disabled=index<=0;
    $('redoMD').disabled=index>=history.length-1;
    if(!draft.checked && !local.checked) return;
    const data={text:source.value,name:source.dataset.name,size:$('size').value,layout:mdLayout.state()};
    for(const id of options) data[id]=$(id).checked;
    try {
      (local.checked?localStorage:sessionStorage).setItem(key,JSON.stringify(data));
      saved.textContent=t(local.checked?'已保存到设备':'已暂存');
      return true;
    }
    catch { storageError(); }
  }
  function move(delta) {
    const item=history[index+delta];
    if(!item) return;
    index+=delta;
    source.value=item.text;
    source.focus(); source.setSelectionRange(item.start,item.end); render();
  }
  $('undoMD').onclick=()=>move(-1);
  $('redoMD').onclick=()=>move(1);
  source.addEventListener('keydown',event=>{
    if(event.isComposing || !(event.ctrlKey||event.metaKey) || event.altKey) return;
    const key=event.key.toLowerCase();
    const actions={z:event.shiftKey?'redoMD':'undoMD',y:'redoMD',b:'bold',i:'italic',k:'link',s:'save',u:'insMD'};
    if(!Object.hasOwn(actions,key)) return;
    event.preventDefault();
    ($(actions[key]) || document.querySelector(`[data-icon="${actions[key]}"]`)).click();
  });
  return remember;
}
