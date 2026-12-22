// 在全站翻译扫描前登记控件；单元格内容不参与翻译。
document.querySelector('main').insertAdjacentHTML('beforeend',`<dialog id="tableMD" aria-labelledby="tableLabel">
  <form method="dialog">
    <div class="bar"><strong id="tableLabel">编辑表格</strong><output id="positionMD" translate="no"></output></div>
    <div class="tableTools">
      <button type="button" id="addRowMD"><img src="vendor/lucide/icons/between-horizontal-end.svg" alt="">加行</button>
      <button type="button" id="delRowMD"><img src="vendor/lucide/icons/minus.svg" alt="">删行</button>
      <button type="button" id="addColMD"><img src="vendor/lucide/icons/between-vertical-end.svg" alt="">加列</button>
      <button type="button" id="delColMD"><img src="vendor/lucide/icons/minus.svg" alt="">删列</button>
      <div role="group" aria-label="列对齐">${['left','center','right'].map((dir,i)=>`<button type="button" title="${['左对齐','居中','右对齐'][i]}" data-align="${dir}"><img alt="" src="vendor/lucide/icons/align-${dir}.svg"></button>`).join('')}</div>
    </div>
    <div class="tableScroll"><table translate="no"></table></div>
    <div class="bar"><output role="status"></output><button type="button" id="cancelTableMD">取消</button><button class="btn">应用</button></div>
  </form></dialog>`);

function tableEditor(source,paper,render) {
  const $=id=>document.getElementById(id);
  const dialog=$('tableMD'), grid=dialog.querySelector('table');
  const modes=dialog.querySelectorAll('[data-align]');
  const limits={rows:500,cols:32,cells:4000};
  const allowed=(r,c)=>r<=limits.rows && c<=limits.cols && r*c<=limits.cells;
  const separators={'':'---',left:':---',center:':---:',right:'---:'};
  let tables=[], rows, align, row, col, start, end, existing;
  function indexTables(tokens) {
    // 只为顶层表建立索引；嵌套表及代码示例不能被普通行替换。
    const starts=tokens.filter(node=>node.type==='table_open');
    const offsets=[0];
    if(starts.length) for(const m of source.value.matchAll(/\n/g)) offsets.push(m.index+1);
    tables=[];
    paper.querySelectorAll('table').forEach((el,i)=>{
      delete el.dataset.grid;
      const node=starts[i];
      if(node?.level!==0 || !node.map) return;
      const [first,last]=node.map;
      const from=offsets[first], to=offsets[last]===undefined?source.value.length:offsets[last]-1;
      if(last-first!==el.rows.length+1 || !allowed(el.rows.length,el.rows[0].cells.length)) return;
      el.dataset.grid=tables.length;
      el.title=t('编辑表格');
      tables.push({from,to,el});
    });
  }
  function cells(line) {
    // 与 markdown-it 表格语法一致，反斜线保护紧邻的竖线。
    return line.trim().replace(/^\|/,'').replace(/(?<!\\)\|$/,'').split(/(?<!\\)\|/).map(s=>s.trim());
  }
  function open(item=tables.find(t=>source.selectionStart>=t.from && source.selectionEnd<=t.to),r=0,c=0) {
    existing=!!item;
    start=item?.from ?? source.selectionStart;
    end=item?.to ?? source.selectionEnd;
    const lines=source.value.slice(start,end).split('\n');
    if(existing) {
      lines.splice(1,1);
      align=Array.from(item.el.rows[0].cells,cell=>cell.style.textAlign);
      rows=lines.map(cells);
      if(rows.some(line=>line.length>align.length)) {
        $('notice').textContent=t('表格有多余列，请检查原文');
        return;
      }
    } else {
      rows=lines.map(line=>line.split('\t'));
      const count=rows.reduce((n,line)=>Math.max(n,line.length),2);
      if(!allowed(rows.length,count)) { $('notice').textContent=t('超出表格编辑范围'); return; }
      align=Array(count).fill('');
      if(rows.length===1) rows.push([]);
    }
    for(const line of rows) while(line.length<align.length) line.push('');
    row=r; col=c;
    dialog.querySelector('[role=status]').textContent='';
    dialog.showModal();
    draw();
  }
  paper.addEventListener('click',e=>{
    if(e.target.closest('a,input,button') || !getSelection().isCollapsed) return;
    const cell=e.target.closest('td,th'), table=cell?.closest('table[data-grid]');
    if(table) open(tables[table.dataset.grid],cell.parentElement.rowIndex,cell.cellIndex);
  });
  function select() {
    $('positionMD').textContent=`${row+1}, ${col+1}  ·  ${rows.length} × ${align.length}`;
    $('delRowMD').disabled=row===0;
    $('delColMD').disabled=align.length===1;
    $('addRowMD').disabled=!allowed(rows.length+1,align.length);
    $('addColMD').disabled=!allowed(rows.length,align.length+1);
    for(const btn of modes) {
      btn.setAttribute('aria-label',btn.title);
      btn.setAttribute('aria-pressed',String(align[col]===btn.dataset.align));
    }
    grid.querySelector('.currentMD')?.classList.remove('currentMD');
    grid.rows[row].cells[col].classList.add('currentMD');
  }
  function draw() {
    grid.replaceChildren();
    const head=grid.createTHead(), body=grid.createTBody();
    rows.forEach((line,r)=>{
      const tr=(r?body:head).insertRow();
      line.forEach((value,c)=>{
        const field=document.createElement('input');
        field.value=value;
        field.autocomplete='off';
        field.style.textAlign=align[c];
        field.setAttribute('aria-label',`${r+1}, ${c+1}`);
        field.onfocus=()=>{row=r; col=c; select();};
        field.oninput=()=>{line[c]=field.value;};
        tr.insertCell().append(field);
      });
    });
    grid.rows[row].cells[col].firstChild.focus();
  }
  $('addRowMD').onclick=()=>{rows.splice(++row,0,Array(align.length).fill(''));draw();};
  $('delRowMD').onclick=()=>{rows.splice(row,1);row=Math.min(row,rows.length-1);draw();};
  $('addColMD').onclick=()=>{
    align.splice(++col,0,'');
    for(const line of rows) line.splice(col,0,'');
    draw();
  };
  $('delColMD').onclick=()=>{
    align.splice(col,1);
    for(const line of rows) line.splice(col,1);
    col=Math.min(col,align.length-1);draw();
  };
  for(const btn of modes) btn.onclick=()=>{
    align[col]=align[col]===btn.dataset.align?'':btn.dataset.align;
    for(const tr of grid.rows) tr.cells[col].firstChild.style.textAlign=align[col];
    grid.rows[row].cells[col].firstChild.focus();
  };
  grid.onkeydown=e=>{
    if(e.key!=='Enter'||e.isComposing) return;
    e.preventDefault();
    const next=row+(e.shiftKey?-1:1);
    if(next===rows.length) $('addRowMD').click();
    else grid.rows[next]?.cells[col].firstChild.focus();
  };
  grid.onpaste=e=>{
    const text=e.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n').replace(/\n$/,'');
    if(!/[\t\n]/.test(text)) return;
    e.preventDefault();
    const {data,errors}=Papa.parse(text,{delimiter:'\t',newline:'\n',preview:501});
    if(errors.length || !data.length || data.some(line=>line.length!==data[0].length)) {
      dialog.querySelector('[role=status]').textContent=t('表格格式错误');return;
    }
    const width=data.reduce((n,line)=>Math.max(n,col+line.length),align.length);
    const height=Math.max(rows.length,row+data.length);
    if(!allowed(height,width)) {
      dialog.querySelector('[role=status]').textContent=t('超出表格编辑范围');return;
    }
    // 先确认再扩容；Markdown 管道表不支持单元格内换行。
    if(text.includes('"') || data.length>10 || width>8) {
      const sample=data.slice(0,5).map(line=>line.map(v=>JSON.stringify(v.slice(0,50))).join(' | ')).join('\n');
      if(!confirm(`${data.length} × ${data[0].length}\n${sample}\n${t('粘贴并将单元格内换行转为空格？')}`)) return;
    }
    while(align.length<width) align.push('');
    while(rows.length<height) rows.push([]);
    for(const line of rows) while(line.length<width) line.push('');
    data.forEach((line,r)=>line.forEach((value,c)=>{rows[row+r][col+c]=value.replace(/\n/g,' ');}));
    draw();
  };
  $('cancelTableMD').onclick=()=>dialog.close();
  dialog.querySelector('form').onsubmit=()=>{
    const lines=rows.map(line=>line.map(value=>value.trim().replace(/(?<!\\)\|/g,'\\|')));
    lines.splice(1,0,align.map(dir=>separators[dir]));
    const text=lines.map(line=>'| '+line.join(' | ')+' |').join('\n');
    dialog.close();
    source.setRangeText(existing?text:`\n\n${text}\n\n`,start,end,'end');
    render();
  };
  return {indexTables,open};
}
