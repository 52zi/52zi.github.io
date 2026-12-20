// 书写纸按行、竖排诗句按列分页。
function writingSheet(id,{select,text,title}) {
  if (id === 'essay') {
    const size = select('每页字数','size',[400,300,200]);
    return () => [range(+size.value/20).map(i=>`<div>${'<i></i>'.repeat(20)}<small>${i*20}</small></div>`).join('')];
  }
  if (id === 'poem') {
    const poems = Practice.choices('poems');
    const poem = select('选诗','poemChoice',poems.map(p=>p[0]));
    const body = text('诗句 · 每行一列',poems[0][1]);
    title.value = poems[0][0];
    poem.oninput = () => [title.value,body.value] = poems[poem.selectedIndex];
    return (_,lines) => pages(lines.flatMap(line=>line.match(/.{1,12}/gu)),8,part=>part.map(s=>`<div>${escapeText(s)}</div>`).join(''));
  }
  text('汉字','春夏秋冬山川日月风花雪雨');
  const trace = select('描红格数','trace',[2,1,0,3,4]);
  return value => pages(sheetChars(value),8,part=>part.map(c=>`<div>${range(6).map(i=>`<i>${i<=1+Number(trace.value)?c:''}</i>`).join('')}</div>`).join(''));
}
