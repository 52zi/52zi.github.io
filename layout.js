// Coordinates and text widths are measured in millimetres, independent of screen zoom.
const Layout = (() => {
  const ctx = document.createElement('canvas').getContext('2d');
  const latin = 'Andika, "Century Gothic", Arial, sans-serif';
  const width = (s, size) => {
    ctx.font = `100px ${latin}`;
    return ctx.measureText(s).width * size / 100;
  };

  function syllable(value, tone = true) {
    const s = value.trim().toLowerCase().normalize().replaceAll('v', 'ü').replace(/[05]$/, '');
    const py = /[1-4]$/.test(s) ? pinyinPro.convert(s, {format:'numToSymbol'}) : s;
    return tone ? py : py.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/gu, '').normalize();
  }

  // Assign occurrence IDs before removing separators or wrapping. A correction applies
  // to every tracing copy of this occurrence, not to every instance of the character.
  function annotate(source, fixes) {
    return pinyinPro.pinyin(source, {type:'all', toneType:'symbol'}).map((item, id) => ({
      id, text:item.origin, py:fixes.get(id) || item.pinyin, choices:item.polyphonic || []
    }));
  }

  function groupsOf(items, test) {
    const groups = [[]];
    for (const item of items) {
      if (test(item)) groups.push([]);
      else groups.at(-1).push(item);
    }
    return groups;
  }

  function plainPinyin(tokens, tone) {
    return tokens.map((t,i) => {
      const prev = tokens[i-1];
      // Keep adjacent Latin text and numbers distinct from editable syllables.
      if (!t.py) return (prev?.py && /[a-z0-9]/i.test(t.text) ? ' ' : '') + t.text;
      return (prev?.py || /[a-z]/i.test(prev?.text || '') ? ' ' : '') + syllable(t.py,tone);
    }).join('');
  }

  // Match against the original text so a missing syllable cannot shift later readings.
  function parsePinyin(value, tokens, tone, fixes) {
    const input = value.normalize();
    const match = /[\p{Script=Latin}\p{M}]+[0-5]?/uy;
    const changes = new Map(fixes);
    let pos = 0;
    for (const t of tokens) {
      if (/^\s$/u.test(t.text)) continue;
      while (/\s/u.test(input[pos])) pos++;
      if (!t.py) {
        if (!input.startsWith(t.text,pos)) return null;
        pos += t.text.length;
        continue;
      }
      match.lastIndex = pos;
      const raw = match.exec(input)?.[0];
      if (!raw || raw.length > 12) return null;
      pos = match.lastIndex;
      if (raw === syllable(t.py,tone)) continue;
      const py = syllable(raw);
      if (!/^[a-züê]+$/u.test(syllable(py,false))) return null;
      changes.set(t.id,py);
    }
    return input.slice(pos).trim() ? null : changes;
  }

  // A syllable and its character wrap together. Reserve room for the next
  // closing punctuation mark so it does not start a new line by itself.
  function articleRows(tokens, o, available) {
    const only = o.format === 'pinyin';
    const size = o.articleSize * 25.4 / 72;
    const pySize = only ? size * .82 : size * .48;
    const rows = [];
    const closing = /^[，。、；：？！）》”’…,.!?;:]$/u;
    for (const line of groupsOf(tokens,t => t.text === '\n')) {
      const cells = line.map(t => {
        const py = t.py ? syllable(t.py,o.tone) : '';
        const latin = /^[\x00-\x7f]$/u.test(t.text);
        const bodyWidth = latin ? width(t.text,size*.8) : size;
        const span = py && only ? width(py,pySize) + size*.27
          : Math.max(bodyWidth, width(py,pySize)) + (latin ? 0 : size*.15);
        return {...t,py,span,latin};
      });
      let row = [], x = 0;
      for (let i=0;i<cells.length;i++) {
        const cell = cells[i];
        let needed = cell.span;
        for (let j=i+1;j<cells.length && closing.test(cells[j].text) && needed < available;j++) needed += cells[j].span;
        if (row.length && x+needed > available) {
          rows.push(row);
          row = [];
          x = 0;
        }
        row.push({...cell,x:x+cell.span/2});
        x += cell.span;
      }
      rows.push(row);
    }
    return {rows,size,pySize,height:only ? size*1.35 : size*1.95};
  }

  function squareRows(o, tokens, cols) {
    const rows = [];
    for (const line of groupsOf(tokens, t => t.text === '\n')) {
      if (!line.length) { rows.push([]); continue; }
      let groups;
      if (o.variant === 'article' || o.variant === 'sequence') groups = [line];
      else if (o.variant === 'words' || o.variant === 'groups') {
        groups = groupsOf(line, t => /[\s,，、;；]/u.test(t.text)).filter(a => a.length);
      } else groups = line.filter(t => !/[\s,，、]/u.test(t.text)).map(t => [t]);
      for (const group of groups) {
        for (let i = 0; i < group.length; i += cols) {
          const cells = group.slice(i, i + cols);
          if (!['article','sequence'].includes(o.variant) && group.length <= cols) {
            const step = group.length + Number(o.space);
            for (let k = 0; k < o.trace && cells.length + step <= cols; k++) {
              if (o.space) cells.push({text:''});
              cells.push(...group.map(t => ({...t, trace:true})));
            }
          }
          rows.push(cells);
        }
      }
    }
    return rows;
  }

  function wrapEnglish(line, size, max) {
    const rows = [];
    let current = '';
    for (const word of line.trim().split(/\s+/)) {
      if (current && width(current+' '+word, size) > max) {
        rows.push(current);
        current = '';
      }
      if (current) current += ' ';
      for (const c of word) {
        if (width(current+c, size) > max) { rows.push(current); current = ''; }
        current += c;
      }
    }
    return [...rows, current];
  }

  function ruledRows(o, source, tokens, available) {
    const fontSize = o.size / 3 * (2048 / 1040) * o.scale / 100; // Andika x-height
    let values = [];
    if (o.variant === 'fromHan') {
      values = tokens.filter(t => t.py).map(t => t.py);
    } else {
      for (const line of source.split('\n')) {
        if (!line.trim()) values.push('');
        else if (o.variant === 'letters') {
          for (const c of line.match(/[a-z]/gi) || []) values.push(o.pair ? c.toUpperCase()+c.toLowerCase() : c);
        } else if (o.variant === 'paragraph') values.push(...wrapEnglish(line, fontSize, available - 4));
        else values.push(...line.split(/[\s,，、;；]+/u).filter(Boolean));
      }
    }
    return values.map(value => {
      if (!value) return [];
      const text = o.mode === 'py' ? syllable(value, o.tone) : value;
      const size = Math.min(fontSize, (available - 4) / width(text, 1));
      const step = Math.max(o.size * 1.4, width(text, size) + o.size * .7);
      const row = [{text,size,offset:2}];
      if (o.variant !== 'paragraph') {
        for (let k = 1; k <= o.trace && step*k + width(text,size) + 4 <= available; k++) {
          row.push({text,size,offset:step*k+2,trace:true});
        }
      }
      return row;
    });
  }

  function paginate(o, source, fixes) {
    const tokens = o.mode === 'han' || o.variant === 'fromHan' ? annotate(source, fixes)
      : Array.from(source, text => ({text}));
    const available = 210 - o.marginLeft - o.marginRight;
    const article = o.variant === 'article' && o.format !== 'grid' ? articleRows(tokens,o,available) : null;
    const square = !article && (o.mode === 'han' || o.mode === 'num');
    const pyHeight = square && o.mode === 'han' && (o.showPy || o.study !== 'normal') ? o.size * .42 : 0;
    const cols = Math.floor(available / o.size);
    const w = square ? cols * o.size : available;
    const left = o.marginLeft + (available - w) / 2;
    const title = o.showHeader && o.showTitle ? o.title.trim() : '';
    const labels = [];
    if (o.showHeader && o.showName) labels.push('姓名');
    if (o.showHeader && o.showDate) labels.push('日期');
    const top = o.marginTop + (title || labels.length ? 14 : 0);
    const bottom = 297 - o.marginBottom;
    const pitch = (article ? article.height : o.size + pyHeight) + o.gap;
    const perPage = Math.floor((bottom - top - (o.showPageNo ? 6 : 0) + o.gap) / pitch);
    const rows = article ? article.rows : square ? squareRows(o,tokens,cols) : ruledRows(o,source,tokens,w);
    const stride = o.blank ? 2 : 1;
    const capacity = Math.floor(perPage / stride);
    // Keep a model row and its empty practice row on the same page.
    const pages = [];
    for (let i = 0; i < Math.max(1, rows.length); i += capacity) {
      const part = rows.slice(i, i + capacity);
      pages.push(o.blank ? part.flatMap(row => [row, []]) : part);
    }
    return {o,tokens,article,square,cols,w,left,top,bottom,title,labels,pitch,perPage,pyHeight,pages};
  }
  return {paginate, syllable, width, latin, plainPinyin, parsePinyin};
})();
