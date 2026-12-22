// 控件先于共享翻译扫描创建，正文与公式不参与界面翻译。
(() => {
  const $=id=>document.getElementById(id);
  $('printDoc').insertAdjacentHTML('beforebegin',`<select id="editionMD" aria-label="打印版本">
    <option value="raw">原稿</option><option value="student">学生卷</option><option value="teacher">教师卷</option>
    <option value="book">练习册</option><option value="review">错题本</option></select>
    <button id="chooseMD" hidden>选题</button><button id="viewMD">打印预览</button>`);
  $('findMD').insertAdjacentHTML('beforebegin',`<button id="questionMD" data-icon="file-question" title="插入题目"></button>
    <button id="pictureMD" data-icon="image" title="图片"></button>
    ${$('inline')?'<button id="symbolsMD" data-icon="sigma" title="公式库"></button>':''}`);
  document.querySelector('main').insertAdjacentHTML('beforeend',`<input id="uploadMD" type="file" accept="image/png,image/jpeg,image/webp" hidden>
    <dialog id="photoMD"><form method="dialog"><label>图片 <input type="range" min="5" max="100"><output></output></label><div class="bar"><button value="replace">替换图片</button><button value="remove">移除</button><button value="ok">应用</button></div></form></dialog>
    <dialog id="pickerMD"><div class="bar"><strong>选题</strong><button>应用</button></div><div translate="no"></div></dialog>
    <dialog id="mathMD"><div class="bar"><strong>公式库</strong><button>取消</button></div><input type="search" aria-label="公式库" placeholder="LaTeX"><div translate="no"></div></dialog>
    <dialog id="askMD"><form method="dialog"><div class="gridMD"><label>答题行数<input type="number" min="0" max="40" required value="3"></label>
    <label><input type="checkbox" checked>横线</label><button type="button">取消</button><button>插入题目</button></div></form></dialog>`);
})();

function setupClassroom(source,paper,render) {
  const $=id=>document.getElementById(id);
  const mode=$('editionMD'), picker=$('pickerMD'), ask=$('askMD');
  const excluded=new Set();
  let questions=[];
  $('questionMD').onclick=()=>ask.showModal();
  ask.querySelector('button').onclick=()=>ask.close();
  ask.querySelector('form').onsubmit=()=>{
    const [count,lines]=ask.querySelectorAll('input');
    const stem=source.value.slice(source.selectionStart,source.selectionEnd)||'…';
    const text=`:::question ${count.value} ${lines.checked?'lines':'blank'}\n${stem}\n:::answer\n…\n:::analysis\n…\n:::score\n…\n:::end`;
    source.setRangeText('\n\n'+text+'\n\n',source.selectionStart,source.selectionEnd,'end');
    mode.value='teacher'; mode.onchange();
  };
  // 在解析前清掉教师段，包括其中的脚注、引用定义和标题。保留行数供表格和任务回写。
  function project(text) {
    questions=[];
    if(mode.value==='raw') return text;
    const lines=text.split('\n'), teacher=mode.value==='teacher';
    let active=false,hidden=false,skip=false,count=0;
    return lines.map(line=>{
      const q=/^:::question(?: +(\d+))?(?: +(lines|blank))?\s*$/.exec(line);
      if(q && !active) {
        active=true;
        questions.push('');
        skip=mode.value==='review' && excluded.has(questions.length);
        return skip?'':`**${++count}.**  `;
      }
      if(!active) return line;
      if(/^:::end\s*$/.test(line)) {active=hidden=skip=false;return '';}
      const part=/^:::(answer|analysis|score)\s*$/.exec(line)?.[1];
      if(!questions.at(-1) && !part && !hidden && line.trim()) questions[questions.length-1]=line;
      if(skip) {if(part) hidden=true;return '';}
      if(part) {
        if(teacher) return `**${t({answer:'答案',analysis:'解析',score:'评分标准'}[part])}**  `;
        hidden=true;
      }
      return hidden?'':line;
    }).join('\n');
  }
  function decorate() {
    paper.querySelectorAll('.spaceMD').forEach(el=>el.remove());
    paper.querySelectorAll('h1,h2').forEach(h=>h.style.breakBefore='');
    if(mode.value==='book') {
      const chapters=paper.querySelectorAll('h2').length?'h2':'h1';
      paper.querySelectorAll(chapters).forEach(h=>h.style.breakBefore='page');
    }
    if(!['book','review','student'].includes(mode.value)) return;
    const lines=source.value.split('\n');
    let area;
    for(const el of [...paper.children]) {
      const m=/^:::question(?: +(\d+))?(?: +(lines|blank))?\s*$/.exec(lines[el.dataset.srcLine]);
      if(m) {
        area=document.createElement('div'); area.className='spaceMD';
        area.style.breakInside='avoid';
        for(let n=0;n<Math.min(40,Number(m[1]??3));n++) {
          const row=document.createElement('div'); row.style.height='9mm';
          if(m[2]!=='blank') row.style.borderBottom='1px solid #aaa';
          area.append(row);
        }
        el.after(area);
      } else if(area && el.dataset.srcLine!=null) {
        const a=Number(area.previousElementSibling.dataset.srcLine), b=Number(el.dataset.srcLine);
        if(lines.slice(a,b).some(s=>/^:::end\s*$/.test(s))) area=null;
        else el.after(area);
      }
    }
  }
  mode.onchange=()=>{
    $('chooseMD').hidden=mode.value!=='review';
    render();
    if(mode.value==='review') $('chooseMD').click();
  };
  $('chooseMD').onclick=()=>{
    const list=picker.lastElementChild; list.replaceChildren();
    questions.forEach((text,i)=>{
      const label=document.createElement('label'), box=document.createElement('input');
      box.type='checkbox';box.checked=!excluded.has(i+1);
      label.append(box,`${i+1}. ${text.slice(0,100)}`); list.append(label);
    });
    picker.showModal();
  };
  picker.querySelector('button').onclick=()=>{
    excluded.clear();
    picker.querySelectorAll('input').forEach((box,i)=>{if(!box.checked) excluded.add(i+1);});
    picker.close();render();
  };
  $('viewMD').onclick=()=>{
    const preview=document.body.dataset.view!=='preview';
    document.body.dataset.view=preview?'preview':'source';
    $('viewMD').textContent=preview?'Markdown':t('打印预览');
    mdLayout.scale();
  };
  // 图片只允许内嵌位图，文件随 Markdown 一起下载。
  const upload=$('uploadMD'), photo=$('photoMD'), slider=photo.querySelector('input');
  let replacement;
  function attach(file,target) {
    if(!file) return;
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)) return alert('PNG / JPEG / WebP');
    const reader=new FileReader();
    const {start=source.selectionStart,end=source.selectionEnd,width=60,original=source.value}=target||{};
    reader.onerror=()=>alert(t('无法读取文件'));
    reader.onload=()=>{
      if(source.value!==original) return alert(t('无法读取文件'));
      source.setRangeText(`![image](${reader.result} "${width}%")`,start,end,'end');render();
    };
    reader.readAsDataURL(file);
  }
  $('pictureMD').onclick=()=>{replacement=null;upload.click();};
  upload.onchange=()=>{attach(upload.files[0],replacement);upload.value='';replacement=null;};
  slider.oninput=()=>{photo.querySelector('output').textContent=slider.value+'%';};
  for(const event of ['paste','drop']) source.addEventListener(event,e=>{
    const file=(e.clipboardData||e.dataTransfer).files[0];
    if(file) {e.preventDefault();attach(file);}
  });
  paper.addEventListener('click',e=>{
    if(!e.target.matches('img')||e.target.closest('a,table')) return;
    const parent=e.target.closest('[data-src-line]');
    if(!parent) return;
    const line=+parent.dataset.srcLine, original=source.value;
    const base=original.split('\n').slice(0,line).reduce((n,s)=>n+s.length+1,0);
    const images=[...parent.querySelectorAll('img')].filter(img=>img.src===e.target.src);
    const matches=[...original.slice(base).split('\n\n')[0].matchAll(/!\[([^\]\n]*)\]\((data:image\/[^\s)]+)(?: "\d+%")?\)/g)].filter(m=>m[2]===e.target.src);
    if(matches.length!==images.length) return;
    const m=matches[images.indexOf(e.target)],start=base+m.index,end=start+m[0].length;
    slider.value=parseInt(e.target.style.width);slider.oninput();photo.returnValue='';
    photo.onclose=()=>{
      const width=slider.value;
      if(photo.returnValue==='replace') {replacement={start,end,width,original};upload.click();return;}
      if(!photo.returnValue || original!==source.value) return;
      source.setRangeText(photo.returnValue==='remove'?'':`![${m[1]}](${m[2]} "${width}%")`,start,end,'end');render();
    };
    photo.showModal();
  });
  if($('symbolsMD')) enableTemplates(source,render);
  return {project,decorate};
}

function enableTemplates(source,render) {
  const dialog=document.getElementById('mathMD'), search=dialog.querySelector('input'), list=dialog.lastElementChild;
  const templates={'分数 除法 fraction':'\\frac{□}{□}','平方根 根号 root':'\\sqrt{□}','幂 指数 power':'{□}^{□}',
    '求和 sum':'\\sum_{i=1}^{□} □','积分 integral':'\\int_{□}^{□} □\\,dx','极限 limit':'\\lim_{x\\to □} □',
    '矩阵 matrix':'\\begin{pmatrix}□ & □ \\\\ □ & □\\end{pmatrix}','圆周率 pi':'\\pi','乘法 times':'\\times','不等于 neq':'\\ne'};
  function draw() {
    list.replaceChildren();
    for(const [keywords,tex] of Object.entries(templates)) {
      if(!(keywords+' '+tex).includes(search.value.trim().toLowerCase())) continue;
      const button=document.createElement('button'); button.title=keywords;
      katex.render(tex,button,{trust:false});
      button.onclick=()=>{
        const a=source.selectionStart,b=source.selectionEnd;
        const selected=source.value.slice(a,b).replace(/^\$+|\$+$/g,'');
        const body=selected?tex.replace('□',()=>selected):tex;
        const prefix=source.value.slice(0,a).split('\n\n').pop();
        const inside=/(?:\$\$?|\\\(|\\\[)[^$]*$/.test(prefix) && /^(?:[^$]*)(?:\$|\\\)|\\\])/.test(source.value.slice(b).split('\n\n')[0]);
        const value=inside?body:`$${body}$`;
        source.setRangeText(value,a,b,'end');dialog.close();source.focus();
        const slot=value.indexOf('□');if(slot>=0) source.setSelectionRange(a+slot,a+slot+1);
        render();
      };
      list.append(button);
    }
  }
  document.getElementById('symbolsMD').onclick=()=>{search.value='';draw();dialog.showModal();search.focus();};
  dialog.querySelector('button').onclick=()=>dialog.close();search.oninput=draw;
  source.addEventListener('keydown',e=>{
    if(e.key!=='Tab'||e.isComposing) return;
    const pos=source.value.indexOf('□',source.selectionEnd);
    if(pos>=0) {e.preventDefault();source.setSelectionRange(pos,pos+1);}
  });
}
