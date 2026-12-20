// 单字卡和双语卡共享裁切线与拼音排版。
function cardSheet(id,{text,check}) {
  if (id === 'cards') text('汉字','春夏秋冬山川日月风花雪雨');
  else text('每行一组：中文 空格 英文','太阳 sun\n月亮 moon\n星星 star\n天空 sky\n树 tree\n花 flower');
  const pronounce = check('显示拼音','pronounce',true);
  return (value,lines) => {
    const chars = sheetChars(value);
    const cards = id === 'cards' ? chars.map(c=>[c,'']) : lines.map((s,i)=>{
      const m = s.match(/^(\p{Unified_Ideograph}{1,4})\s+(.{1,32})$/u);
      if (!m) throw Error(t('第 {n} 组需为 1–4 个汉字、空格和英文（最多 32 字符）。',{n:i+1}));
      return [m[1],m[2]];
    });
    return pages(cards,12,part=>part.map(([word,en])=>`<div><small>${pronounce.checked?escapeText(pinyinPro.pinyin(word)):''}</small><b>${word}</b>${escapeText(en)}</div>`).join(''));
  };
}
