// 只在首次进入、换运算或主动换题时生成算式。
function mathSheet(id,{form,select,check}) {
  if (id === 'times') {
    const blank = check('留空练习','blank');
    return () => [range(9).map(b=>`<div>${range(b).map(a=>`<span>${a}×${b}=${blank.checked?'':a*b}</span>`).join('')}</div>`).join('')];
  }
  const operations = {'加减混合':['+','-'],加法:['+'],减法:['-'],乘法:['*'],除法:['/']};
  const op = id === 'vertical' && select('运算','op',Object.keys(operations));
  const answers = check('显示答案','answers');
  const shuffle = document.createElement('button');
  shuffle.dataset.label = '换一组题';
  function generate() {
    form.items = op ? School.generate({operation:operations[op.value],mathLimit:100,mathCount:16})
      : School.generate({operation:['+'],mathLimit:18,mathCount:153})
        .filter(([a,,b,v])=>a<10 && b<10 && v>10).slice(0,12);
  }
  generate();
  shuffle.onclick = () => { generate(); render(); };
  if (op) op.oninput = generate;
  form.append(shuffle);
  if (op) return () => [form.items.map(([a,sign,b,v])=> {
    const answer = answers.checked ? v : '';
    if (sign === '÷') return `<div class="sum division"><strong>${answer}</strong><span>${b}</span><div>${a}</div></div>`;
    return `<div class="sum">${a}<div><span>${sign}</span>${b}</div><strong>${answer}</strong></div>`;
  }).join('')];
  return () => [form.items.map(([a,,b,v])=> {
    const answer = n=>answers.checked ? n : '□';
    return `<div><div><span>${a} + </span>${b}<span> = ${answer(v)}</span></div><div>↙　↘</div><div>${answer(10-a)}　　 ${answer(v-10)}</div><div>10 + ${answer(v-10)} = ${answer(v)}</div></div>`;
  }).join('')];
}
