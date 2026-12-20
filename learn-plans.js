// 课表的空节、空课位都占据原来的行列。
function planSheet(id,{text}) {
  const days = ['周一','周二','周三','周四','周五','周六','周日'];
  function table(head,rows) {
    return `<table><thead><tr>${head.map(s=>`<th>${escapeText(s)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(s=>`<td>${escapeText(s)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  if (id === 'schedule') {
    const input = text('每行一节 · 空格分隔 · 空课用 -','语文 数学 语文 数学 语文\n数学 英语 数学 语文 数学\n体育 语文 美术 英语 体育\n音乐 体育 - 美术 班会');
    return () => {
      const rows = input.value.trimEnd().split('\n').map((line,i)=>{
        const cells = line.trim().split(/\s+/);
        if (cells.length>5 || cells.some(s=>s.length>10)) throw Error(t('第 {n} 节最多五门课，每门最多 10 字。',{n:i+1}));
        return [String(i+1),...range(5).map(j=>cells[j-1] === '-' ? '' : cells[j-1] || '')];
      });
      while (rows.length<8) rows.push([String(rows.length+1),'','','','','']);
      return pages(rows,8,part=>table(['节次',...days.slice(0,5)],part));
    };
  }
  text('学习项目 · 每行一项','晨读 15 分钟\n练字一页\n口算 20 题\n课外阅读');
  return (_,lines) => {
    if (lines.some(s=>s.length>24)) throw Error(t('每项最多 24 字。'));
    while (lines.length<8) lines.push('');
    const plan = id === 'plan';
    return pages(lines,8,part=>table(plan?['学习项目','时间','目标','完成情况']:['本周任务',...days],part.map(s=>[s,...(plan?['','','']:Array(7).fill('□'))])));
  };
}
