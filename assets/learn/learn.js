// 各模块只负责设置与纸面内容；路由、草稿和 A4 预览共用。
const $ = id => document.getElementById(id);
const modules = [
  {ids:['vertical','ten','times'],build:mathSheet},
  {ids:['cards','pairs'],build:cardSheet},
  {ids:['essay','poem','brush'],build:writingSheet},
  {ids:['schedule','plan','check'],build:planSheet}
];
const types = new Map(ToolNav.tools.filter(([id])=>id.startsWith('#')).map(item=>[item[0].slice(1),item]));
const drafts = new Map();
const range = n => Array.from({length:n},(_,i)=>i+1);
let kind, dictionary, loading;
ToolNav.current = () => '#'+kind;
$('print').onclick = () => window.print();

function sheetsFrom(id,chars) {
  location.hash = id;
  route();
  $('text').value = chars.join('');
  render();
}

// 直接进入练习纸时不加载字典。共用正在进行的请求，失败后允许重试。
function loadDictionary() {
  if (loading) return;
  const script = document.createElement('script');
  script.src = 'vendor/unihan.js';
  loading = true;
  $('loading').hidden = false;
  $('loading').textContent = t('正在加载字典…');
  script.onload = () => {
    dictionary = createDictionary();
    loading = false;
    if (kind === 'dictionary' || kind === 'review') route();
  };
  script.onerror = () => {
    loading = false;
    script.remove();
    const retry = document.createElement('button');
    retry.textContent = t('字典加载失败，点击重试');
    retry.onclick = loadDictionary;
    $('loading').replaceChildren(retry);
  };
  document.head.append(script);
}
function route() {
  const id = location.hash.slice(1);
  kind = types.has(id) ? id : 'dictionary';
  const group = modules.find(m=>m.ids.includes(kind));
  dictionary?.pause();
  for (const a of document.querySelectorAll('main>nav a')) {
    if (a.hash === '#'+(group?.ids[0] || kind)) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  $('lookupView').hidden = !dictionary || kind !== 'dictionary';
  $('reviewView').hidden = !dictionary || kind !== 'review';
  $('loading').hidden = !!group || !!dictionary;
  $('work').hidden = !group;
  document.title = t(types.get(kind)[1])+' · '+t('学习工坊')+' · '+t('墨格字帖');
  window.scrollTo(0,0);
  if (!group) {
    if (!dictionary) return loadDictionary();
    return kind === 'dictionary' ? dictionary.show() : dictionary.review();
  }
  $('templates').replaceChildren(...group.ids.map(key=>ToolNav.link(types.get(key))));
  $('kind').textContent = t(types.get(kind)[1]);
  if (!drafts.has(kind)) drafts.set(kind,settings(kind,group.build));
  const form = drafts.get(kind);
  $('settings').replaceChildren(form);
  for (const el of form.querySelectorAll('[data-label]')) el.textContent = t(el.dataset.label);
  render();
}

function settings(id,build) {
  const form = document.createElement('div');
  function field(label,control) {
    const el = document.createElement('label');
    const caption = document.createElement('span');
    caption.dataset.label = label;
    el.append(caption,control);
    form.append(el);
    return control;
  }
  function select(label,key,values) {
    const el = document.createElement('select');
    el.id = key;
    for (const value of values) {
      const option = new Option(value,value);
      if (key === 'op') option.dataset.label = value;
      el.add(option);
    }
    return field(label,el);
  }
  function check(label,key,checked=false) {
    const el = document.createElement('input');
    el.type = 'checkbox';
    el.id = key;
    el.checked = checked;
    return field(label,el);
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
  title.value = types.get(id)[1];
  field('页眉',title);
  form.content = build(id,{form,title,select,check,text});
  form.oninput = render;
  return form;
}

// 只拼接固定标记；所有来自输入框的字符串先转为纯文本。
function escapeText(s) {
  return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}
function sheetChars(value) {
  const chars = value.match(/\p{Unified_Ideograph}/gu) || [];
  if (chars.length > 200) throw Error(t('每次最多 200 字，请分批制作。'));
  return chars;
}
function pages(items,n,draw) {
  const result = [];
  for (let i=0;i<items.length;i+=n) result.push(draw(items.slice(i,i+n)));
  return result;
}
function render() {
  const value = $('text')?.value.trim() || '';
  const lines = value.split(/\n/).map(s=>s.trim()).filter(Boolean);
  let sheets = [];
  try {
    sheets = drafts.get(kind).content(value,lines);
    $('issue').textContent = sheets.length ? '' : t('请先填写练习内容。');
  } catch (e) { $('issue').textContent = e.message; }
  $('print').disabled = !sheets.length;
  $('pages').textContent = 'A4 · '+t('{n} 页',{n:sheets.length});
  $('preview').innerHTML = sheets.map((body,i)=>`<article><div class="heading"><b>${escapeText($('title').value)}</b><span>姓名 __________　日期 __________</span></div><div class="${kind}">${body}</div><div class="pageNum">${i+1} / ${sheets.length}</div></article>`).join('');
}
new ResizeObserver(([entry])=>{
  $('preview').style.zoom = Math.min(1,entry.contentRect.width/(210*96/25.4));
}).observe($('desk'));
window.addEventListener('hashchange',route);
document.addEventListener('moge-language',route);
route();
