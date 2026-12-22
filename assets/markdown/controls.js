// 两个入口在界面翻译扫描前创建同一套分页和编辑工具。
const mdLayout = (() => {
  const $ = id => document.getElementById(id);
  const tool=(id,icon,title)=>`<button id="${id}" data-icon="${icon}" title="${title}">${['undoMD','redoMD','taskMD','moreMD'].includes(id)?'':title}</button>`;
  $('formatsMD').insertAdjacentHTML('afterbegin',tool('undoMD','undo-2','撤销')+tool('redoMD','redo-2','重做'));
  $('findMD').insertAdjacentHTML('beforebegin',tool('taskMD','list-checks','任务清单')+tool('moreMD','ellipsis','更多工具'));
  $('moreMD').setAttribute('aria-expanded','false');
  $('moreMD').setAttribute('aria-controls','extraMD');
  $('formatsMD').insertAdjacentHTML('afterend',`<div id="extraMD" hidden>
    <div class="mdTools">${[3,4,5,6].map(n=>`<button id="h${n}MD" title="H${n}">H${n}</button>`).join('')}
      ${tool('markMD','highlighter','高亮')}${tool('insMD','underline','下划线')}${tool('supMD','superscript','上标')}${tool('subMD','subscript','下标')}
      ${tool('ruleMD','minus','分隔线')}${tool('indentMD','indent-increase','增加缩进')}${tool('outdentMD','indent-decrease','减少缩进')}${tool('clearMD','eraser','清除行首格式')}
      ${tool('noteMD','clipboard-list','脚注')}${tool('flowMD','workflow','流程图')}
    </div><div class="mdTools">${tool('newMD','file-plus','新建')}${tool('copyMD','copy','复制原文')}${tool('txtMD','download','导出 TXT')}
      <label><input type="checkbox" id="breaksMD">保留换行</label><label><input type="checkbox" id="draftMD">刷新后保留本页草稿</label>
      <label><input type="checkbox" id="localMD">在此设备保存</label><output id="savedMD"></output>
    </div></div>`);
  if (!$('countMD')) $('pageBreak').insertAdjacentHTML('beforebegin','<span id="countMD"></span>');
  const formats = {A3:[297,420],A4:[210,297],A5:[148,210],A6:[105,148],B4:[250,353],B5:[176,250],
    '16K':[184,260],Letter:[215.9,279.4],Legal:[215.9,355.6],Tabloid:[279.4,431.8]};
  $('size').insertAdjacentHTML('beforebegin',`<button id="layoutMD" aria-haspopup="dialog" title="页面设置"><img src="vendor/lucide/icons/settings-2.svg" alt=""><span>页面设置</span><b translate="no">A4</b></button>`);
  $('size').replaceChildren(...[8,9,10,11,12,13,14,15,16,18,20,22,24].map(n=>new Option(n+'pt',n+'pt',n===12,n===12)));
  document.querySelector('main').insertAdjacentHTML('beforeend',`<dialog id="pageMD" aria-labelledby="pageLabel">
    <form method="dialog"><div class="bar"><strong id="pageLabel">页面设置</strong><output id="dimensionsMD" translate="no"></output></div>
    <div class="gridMD">
      <label>纸张大小<select id="formatMD">${Object.keys(formats).map(n=>`<option ${n==='A4'?'selected':''}>${n}</option>`).join('')}<option value="custom">自定义</option></select></label>
      <label>方向<select id="dirMD"><option value="p">纵向</option><option value="l">横向</option></select></label>
      <label hidden>宽度 (mm)<input id="widthMD" type="number" min="80" max="600" step="0.1" value="210" required></label>
      <label hidden>高度 (mm)<input id="heightMD" type="number" min="80" max="600" step="0.1" value="297" required></label>
      <label>上下边距 (mm)<input id="verticalMD" type="number" min="0" max="60" value="16" required></label>
      <label>左右边距 (mm)<input id="horizontalMD" type="number" min="0" max="60" value="16" required></label>
      <label>行距<select id="leadingMD"><option>1</option><option>1.25</option><option>1.5</option><option selected>1.75</option><option>2</option><option>2.5</option></select></label>
      <label>字体<select id="fontMD"><option value="system-ui">默认</option><option value="serif">宋体</option><option value="kai">楷体</option><option value="mono">等宽</option></select></label>
      <label><input type="checkbox" id="pagesMD">页码</label><label><input type="checkbox" id="bwMD">黑白打印</label>
      <label>页眉<input id="headerMD" maxlength="80"></label><label>页脚<input id="footerMD" maxlength="80"></label>
      <label>打印模板<select id="presetMD"><option value="">自定义</option><option value="student">学生卷</option><option value="book">练习册</option></select></label>
      <label><input type="checkbox" id="splitMD">宽表分列</label>
    </div><div class="bar"><button type="reset">恢复默认</button><button type="button" id="cancelMD">取消</button><button class="btn">应用</button></div></form></dialog>`);
  const dialog=$('pageMD'), form=dialog.querySelector('form'), style=document.createElement('style');
  document.head.append(style);
  const fields=[...form.querySelectorAll('select,input')];
  const values=()=>fields.map(el=>el.type==='checkbox'?el.checked:el.value);
  const fonts={'system-ui':'system-ui',serif:'SimSun, serif',kai:'KaiTi, STKaiti, serif',mono:'Consolas, monospace'};
  let applied, rule;
  function measure() {
    const custom=$('formatMD').value==='custom';
    for(const id of ['widthMD','heightMD']) {
      $(id).parentElement.hidden=!custom;
      $(id).disabled=!custom;
    }
    let [w,h]=formats[$('formatMD').value] || [+$('widthMD').value,+$('heightMD').value];
    if ((w>h)!==($('dirMD').value==='l')) [w,h]=[h,w];
    $('dimensionsMD').textContent=`${w} × ${h} mm`;
    $('verticalMD').min=$('pagesMD').checked||$('headerMD').value||$('footerMD').value?10:0;
    $('horizontalMD').max=Math.max(0,Math.min(60,Math.floor((w-40)/2)));
    $('verticalMD').max=Math.max(0,Math.min(60,Math.floor((h-40)/2)));
    return [w,h];
  }
  function apply() {
    const [w,h]=measure();
    if (!form.checkValidity()) return false;
    const x=+$('horizontalMD').value,y=+$('verticalMD').value;
    const pageNumber=$('pagesMD').checked?'@bottom-center{content:counter(page) " / " counter(pages);font:9pt system-ui}':'';
    // 页眉页脚同时写入独立 HTML 的 style，转义 CSS 字符串及标签起始符。
    const margin=(pos,value)=>value?`@${pos}{content:"${value.replace(/[<>"\\\x00-\x1f]/g,c=>'\\'+c.charCodeAt(0).toString(16)+' ')}";font:9pt system-ui}`:'';
    rule=`@page{size:${w}mm ${h}mm;margin:${y}mm ${x}mm;${pageNumber}${margin('top-center',$('headerMD').value)}${margin('bottom-left',$('footerMD').value)}}`;
    if ($('bwMD').checked) rule+='@media print{#paper,#paper *{color:black!important;background-color:white!important;border-color:black!important}#paper svg.flowMD{filter:grayscale(1)}}';
    style.textContent=rule;
    const sheet=$('paper').style;
    sheet.setProperty('--sheet-width',w+'mm');
    sheet.setProperty('--sheet-height',h+'mm');
    sheet.setProperty('--sheet-margin',`${y}mm ${x}mm`);
    sheet.lineHeight=$('leadingMD').value;
    sheet.fontFamily=fonts[$('fontMD').value];
    $('layoutMD').querySelector('b').textContent=$('formatMD').value==='custom'?`${w}×${h}`:$('formatMD').value+(w>h?' ↔':'');
    applied=values();
    return true;
  }
  function populate(state) {
    fields.forEach((el,i)=>el[el.type==='checkbox'?'checked':'value']=state[i]);
    measure();
  }
  $('layoutMD').onclick=()=>{populate(applied);dialog.showModal();};
  $('cancelMD').onclick=()=>dialog.close();
  form.oninput=e=>{
    if(e.target===$('presetMD') && e.target.value) {
      const book=e.target.value==='book';
      $('formatMD').value=book?'A5':'A4'; $('dirMD').value='p';
      $('verticalMD').value=book?12:18; $('horizontalMD').value=book?12:15;
      $('leadingMD').value=book?'1.5':'2'; $('pagesMD').checked=true; $('bwMD').checked=true;
    } else $('presetMD').value='';
    if (['widthMD','heightMD'].includes(e.target.id)) $('dirMD').value=+$('widthMD').value>+$('heightMD').value?'l':'p';
    if([$('dirMD'),$('formatMD')].includes(e.target) && $('formatMD').value==='custom') {
      const [w,h]=measure(); $('widthMD').value=w; $('heightMD').value=h;
    }
    if(e.target===$('pagesMD') && e.target.checked && +$('verticalMD').value<10) $('verticalMD').value=10;
    measure();
  };
  form.onreset=()=>queueMicrotask(measure);
  form.onsubmit=e=>{
    if(!apply()) return e.preventDefault();
    $('size').dispatchEvent(new Event('change'));
  };
  apply();
  // 整张纸等比缩小，保持左右边距和实际换行宽度；打印时取消屏幕缩放。
  const desk=$('paper').parentElement;
  $('outlineMD').insertAdjacentHTML('afterend',`<select id="zoomMD" aria-label="预览缩放"><option value="fit">适应宽度</option><option>50%</option><option>75%</option><option>100%</option><option>125%</option><option>150%</option><option>200%</option></select>`);
  $('zoomMD').onchange=scale;
  function scale() {
    const sheet=$('paper'), css=getComputedStyle(desk);
    const room=desk.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight);
    if(room>0 && sheet.offsetWidth) sheet.style.setProperty('--scale',$('zoomMD').value==='fit'?Math.min(1,room/sheet.offsetWidth):parseInt($('zoomMD').value,10)/100);
  }
  new ResizeObserver(scale).observe(desk);
  return {scale,css:()=>rule,state:()=>applied,split:()=>applied.at(-1),restore(state){
    if(!Array.isArray(state)) return;
    if(state.length===fields.length-4) state=state.concat('','','',false);
    if(state.length!==fields.length) return;
    populate(state);
    if(fields.every(el=>el.tagName!=='SELECT'||el.selectedIndex>=0)) apply();
  }};
})();
