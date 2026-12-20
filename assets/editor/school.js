// 题目属于草稿，分页只读取它，不因换纸或打印而重新抽题。
const School = (() => {
  function shuffle(values) {
    for (let i=values.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [values[i],values[j]] = [values[j],values[i]];
    }
    return values;
  }
  function pool(op,limit) {
    const values = [];
    if (op === '+' || op === '-') {
      for (let sum=2;sum<=limit;sum++) {
        for (let a=1;a<sum;a++) values.push(op === '+' ? [a,'+',sum-a,sum] : [sum,'−',a,sum-a]);
      }
    } else {
      for (let a=1;a<=9;a++) {
        for (let b=1;b<=9 && a*b<=limit;b++) values.push(op === '*' ? [a,'×',b,a*b] : [a*b,'÷',a,b]);
      }
    }
    return shuffle(values);
  }
  function generate(o) {
    const pools = {};
    const items = [];
    // 混合练习均分各种运算，同类算式抽完一轮才重复。
    for (let i=0;i<o.mathCount;i++) {
      const op = o.operation[i%o.operation.length];
      if (!pools[op]?.length) pools[op] = pool(op,Number(o.mathLimit));
      items.push(pools[op].pop());
    }
    return shuffle(items);
  }
  function paginate(model) {
    const {o,perPage,w} = model;
    const cols = Math.min(o.mathCols,Math.floor(w/36));
    const pages = [];
    const items = o.problems;
    for (let i=0;i<items.length;i+=cols*perPage) {
      const rows = [];
      for (let j=i;j<Math.min(items.length,i+cols*perPage);j+=cols) rows.push(items.slice(j,j+cols));
      pages.push(rows);
    }
    const questionPages = pages.length;
    if (o.answers) pages.push(...pages);
    return {...model,cols,pages,questionPages};
  }
  // 所有轨迹用普通 SVG 路径，预览、打印和 Canvas 复用同一几何定义。
  function penRow(pattern,row,w,h) {
    const kinds = ['line','vertical','zigzag','wave','loops'];
    const kind = pattern === 'mixed' ? kinds[row%kinds.length] : pattern;
    const count = Math.floor(w/(h*1.15));
    const step = w/count;
    const parts = [];
    for (let i=0;i<count;i++) {
      const x = step*i;
      const y = h*.5;
      const a = h*.38;
      const q = step/4;
      const d = {
        line:`M${x+q*.2} ${y}h${step-q*.4}`,
        vertical:`M${x+q} ${y-a}v${2*a}m${2*q} ${-2*a}v${2*a}`,
        zigzag:`M${x} ${y+a}l${2*q} ${-2*a}l${2*q} ${2*a}`,
        wave:`M${x} ${y}q${q} ${-2*a} ${2*q} 0t${2*q} 0`,
        loops:`M${x} ${y+a}c${6*q} 0 ${3*q} ${-2.6*a} ${2*q} ${-1.9*a}s${-2*q} ${1.9*a} ${2*q} ${1.9*a}`
      }[kind];
      parts.push(d);
    }
    return [parts[0],parts.slice(1).join('')];
  }
  return {generate,paginate,penRow};
})();
