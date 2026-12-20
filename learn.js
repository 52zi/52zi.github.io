// 模板共用纸张预览，保留各自的输入和题目，离开页面即释放草稿。
const $ = id => document.getElementById(id);
const types = {vertical:'数学竖式',ten:'凑十法',times:'九九乘法表',cards:'识字卡片',pairs:'汉英对照卡片',essay:'作文纸',poem:'古诗竖排',brush:'书法字帖',schedule:'班级课程表',plan:'学习计划表',check:'每日打卡表'};
const groups = {ten:'vertical',times:'vertical',pairs:'cards',poem:'essay',brush:'essay',plan:'schedule',check:'schedule'};
const drafts = new Map();
const poems = Practice.choices('poems');
const days = ['周一','周二','周三','周四','周五','周六','周日'];
const range = n => Array.from({length:n},(_,i)=>i+1);
let kind;
for (const [id,title] of Object.entries(types)) $('kind').add(new Option(title,id));
$('kind').onchange = () => location.hash = $('kind').value;
$('print').onclick = () => window.print();
function sheetsFrom(id,chars) {
  location.hash = id;
  route();
  $('text').value = chars.join('');
  render();
}
function route() {
  const id = location.hash.slice(1);
  kind = Object.hasOwn(types,id) || id === 'review' ? id : 'dictionary';
  Dictionary.pause();
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#'+(groups[kind] || kind)) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  $('lookupView').hidden = kind !== 'dictionary';
  $('reviewView').hidden = kind !== 'review';
  $('work').hidden = !Object.hasOwn(types,kind);
  window.scrollTo(0,0);
  if (kind === 'dictionary') return Dictionary.show();
  if (kind === 'review') return Dictionary.review();
  $('kind').value = kind;
  if (!drafts.has(kind)) drafts.set(kind,settings(kind));
  $('settings').replaceChildren(drafts.get(kind));
  render();
}
function settings(id) {
  const form = document.createElement('div');
  function field(label,control) {
    const el = document.createElement('label');
    el.append(label,control);
    form.append(el);
    return control;
  }
  function select(label,key,values) {
    const el = document.createElement('select');
    el.id = key;
    for (const value of values) el.add(new Option(value,value));
    return field(label,el);
  }
  function check(label,key,checked=false) {
    const el = document.createElement('input');
    el.type = 'checkbox';
    el.id = key;
    el.checked = checked;
    field(label,el);
  }
  function text(label,value) {
    const el = document.createElement('textarea');
    el.id = 'text';
    el.value = value;
    el.maxLength = 2000;
    el.rows = 7;
    return field(label,el);
  }
  const title = document.createElement('input');
  title.id = 'title';
  title.maxLength = 20;
  title.value = types[id];
  field('页眉',title);
  if (id === 'vertical' || id === 'ten') {
    const op = id === 'vertical' && select('运算','op',['加减混合','加法','减法','乘法']);
    const shuffle = document.createElement('button');
    shuffle.textContent = '换一组题';
    function generate() {
      if (id === 'ten') {
        form.items = School.generate({operation:['+'],mathLimit:18,mathCount:153})
          .filter(([a,,b,v])=>a<10 && b<10 && v>10).slice(0,12);
      } else {
        const operation = {'加减混合':['+','-'],加法:['+'],减法:['-'],乘法:['*']}[op.value];
        form.items = School.generate({operation,mathLimit:100,mathCount:16});
      }
    }
    generate();
    shuffle.onclick = () => { generate(); render(); };
    if (op) op.oninput = generate;
    check('显示答案','answers');
    form.append(shuffle);
  } else if (id === 'times') check('留空练习','blank');
  else if (id === 'cards' || id === 'brush') {
    text('汉字','春夏秋冬山川日月风花雪雨');
    if (id === 'cards') check('显示拼音','pronounce',true);
    else select('描红格数','trace',[2,1,0,3,4]);
  } else if (id === 'pairs') {
    text('每行一组：中文 空格 英文','太阳 sun\n月亮 moon\n星星 star\n天空 sky\n树 tree\n花 flower');
    check('显示拼音','pronounce',true);
  } else if (id === 'poem') {
    const poem = select('选诗','poemChoice',poems.map(p=>p[0]));
    const body = text('诗句 · 每行一列',poems[0][1]);
    title.value = poems[0][0];
    poem.oninput = () => [title.value,body.value] = poems[poem.selectedIndex];
  } else if (id === 'essay') select('每页字数','size',[400,300,200]);
  else if (id === 'schedule') {
    text('每行一节 · 周一至周五空格分隔','语文 数学 语文 数学 语文\n数学 英语 数学 语文 数学\n体育 语文 美术 英语 体育\n音乐 体育 科学 美术 班会');
  } else text('学习项目 · 每行一项','晨读 15 分钟\n练字一页\n口算 20 题\n课外阅读');
  form.oninput = render;
  return form;
}

// 只拼接固定标记；所有来自输入框的字符串先转为纯文本。
function escapeText(s) {
  return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function table(head,rows) {
  return `<table><thead><tr>${head.map(s=>`<th>${escapeText(s)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(s=>`<td>${escapeText(s)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function pages(items,n,draw) {
  const result = [];
  for (let i=0;i<items.length;i+=n) result.push(draw(items.slice(i,i+n)));
  return result;
}
function content() {
  const value = $('text')?.value.trim() || '';
  const lines = value.split(/\n/).map(s=>s.trim()).filter(Boolean);
  const items = drafts.get(kind).items;
  if (kind === 'vertical') return [items.map(([a,op,b,v])=>
    `<div class="sum">${a}<div><span>${op}</span>${b}</div><strong>${$('answers').checked?v:''}</strong></div>`).join('')];
  if (kind === 'ten') return [items.map(([a,,b,v])=> {
    const answer = n=>$('answers').checked ? n : '□';
    return `<div><div><span>${a} + </span>${b}<span> = ${answer(v)}</span></div><div>↙　↘</div><div>${answer(10-a)}　　 ${answer(v-10)}</div><div>10 + ${answer(v-10)} = ${answer(v)}</div></div>`;
  }).join('')];
  if (kind === 'times') return [range(9).map(b=>`<div>${range(b).map(a=>`<span>${a}×${b}=${$('blank').checked?'':a*b}</span>`).join('')}</div>`).join('')];
  if (kind === 'essay') return [range(+$('size').value/20).map(i=>`<div>${'<i></i>'.repeat(20)}<small>${i*20}</small></div>`).join('')];
  if (kind === 'poem') {
    const columns = lines.flatMap(line=>line.match(/.{1,12}/gu));
    return pages(columns,8,part=>part.map(s=>`<div>${escapeText(s)}</div>`).join(''));
  }
  if (kind === 'cards' || kind === 'brush' || kind === 'pairs') {
    const chars = value.match(/\p{Unified_Ideograph}/gu) || [];
    if (chars.length > 200) throw Error('每次最多 200 字，请分批制作。');
    if (kind === 'brush') return pages(chars,8,part=>part.map(c=>`<div>${range(6).map(i=>`<i>${i<=1+Number($('trace').value)?c:''}</i>`).join('')}</div>`).join(''));
    const cards = kind === 'cards' ? chars.map(c=>[c,'']) : lines.map((s,i)=>{
      const m = s.match(/^(\p{Unified_Ideograph}{1,4})\s+(.{1,32})$/u);
      if (!m) throw Error(`第 ${i+1} 组需为 1–4 个汉字、空格和英文（最多 32 字符）。`);
      return [m[1],m[2]];
    });
    return pages(cards,12,part=>part.map(([word,en])=>`<div><small>${$('pronounce').checked?escapeText(pinyinPro.pinyin(word)):''}</small><b>${word}</b>${escapeText(en)}</div>`).join(''));
  }
  if (kind === 'schedule') {
    const rows = lines.map((line,i)=>{
      const cells = line.split(/\s+/);
      if (cells.length>5 || cells.some(s=>s.length>10)) throw Error(`第 ${i+1} 节最多五门课，每门最多 10 字。`);
      return [String(i+1),...range(5).map(j=>cells[j-1] || '')];
    });
    while (rows.length<8) rows.push([String(rows.length+1),'','','','','']);
    return pages(rows,8,part=>table(['节次',...days.slice(0,5)],part));
  }
  if (lines.some(s=>s.length>24)) throw Error('每项最多 24 字。');
  while (lines.length<8) lines.push('');
  const plan = kind === 'plan';
  return pages(lines,8,part=>table(plan?['学习项目','时间','目标','完成情况']:['本周任务',...days],part.map(s=>[s,...(plan?['','','']:Array(7).fill('□'))])));
}
function render() {
  let sheets = [];
  try {
    sheets = content();
    $('issue').textContent = sheets.length ? '' : '请先填写练习内容。';
  } catch (e) { $('issue').textContent = e.message; }
  $('print').disabled = !sheets.length;
  $('pages').textContent = `A4 · ${sheets.length} 页`;
  $('preview').innerHTML = sheets.map((body,i)=>`<article><div class="heading"><b>${escapeText($('title').value)}</b><span>姓名 __________　日期 __________</span></div><div class="${kind}">${body}</div><div class="pageNum">${i+1} / ${sheets.length}</div></article>`).join('');
}
new ResizeObserver(([entry])=>{
  $('preview').style.zoom = Math.min(1,entry.contentRect.width/(210*96/25.4));
}).observe($('desk'));
window.addEventListener('hashchange',route);
route();
