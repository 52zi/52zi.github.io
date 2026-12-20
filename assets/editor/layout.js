/**
 * 排版模块：原文 → 带位置的字音对 → 行 → 纸张。除特别标注外，长度均为毫米。
 * 这里只计算位置，不生成可见元素；预览缩放不参与断行和分页。
 * 依赖浏览器的字体测量和先加载的 pinyinPro，不能直接在无 DOM 的 Node 中执行。
 */
const Layout = (() => {
  const ctx = document.createElement('canvas').getContext('2d');
  const latin = 'Andika, "Century Gothic", Arial, sans-serif';
  // 用 100px 的字形测出“宽度 / 字号”比例，再乘目标毫米字号。
  // 这里的 100 不是屏幕 DPI；字体加载完后由 app.js 触发一次重排。
  const width = (s, size) => {
    ctx.font = `100px ${latin}`;
    return ctx.measureText(s).width * size / 100;
  };

  /**
   * 统一数字调号和带调拼音。例：lv4 → lǜ；隐藏声调后为 lü。
   * NFD 拆出组合符，只删四个声调，保留 ü 的两点和 ê 的抑扬符。
   * @param {string} value 单个音节，尾数 0、5 表示轻声。
   * @param {boolean} tone 控制输出形式，不改写原始读音。
   * @returns {string} 规范化的音节，不保证其符合拼音词典。
   */
  function syllable(value, tone = true) {
    const s = value.trim().toLowerCase().normalize().replaceAll('v', 'ü').replace(/[05]$/, '');
    const py = /[1-4]$/.test(s) ? pinyinPro.convert(s, {format:'numToSymbol'}) : s;
    return tone ? py : py.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/gu, '').normalize();
  }

  // 校音只检查普通话单音节的拼写，不限定某个汉字的候选读音，以便修正人名、地名。
  // 独立成音节的鼻音、感叹词与轻声也可录入；自动注音不经过手动输入的过滤。
  const syllables = new Set(`
    a ai an ang ao e ê ei en eng er i o ou u ü m n ng hm hng yo
    ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu
    pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu
    ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu
    fa fan fang fei fen feng fo fou fu
    da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo
    ta tai tan tang tao te teng ti tian tiao tie ting tong tou tu tuan tui tun tuo
    na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nuo nü nüe
    la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lü lüe
    ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo
    ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo
    ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo
    ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun
    qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun
    xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun
    zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo
    cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo
    sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo
    ran rang rao re ren reng ri rong rou ru ruan rui run ruo
    za zai zan zang zao ze zei zen zeng zi zong zou zu zuan zui zun zuo
    ca cai can cang cao ce cen ceng ci cong cou cu cuan cui cun cuo
    sa sai san sang sao se sen seng si song sou su suan sui sun suo
    ya yan yang yao ye yi yin ying yong you yu yuan yue yun
    wa wai wan wang wei wen weng wo wu
  `.trim().split(/\s+/));

  /** 两个校音入口共用。必须先检查原始声调，再转换数字调号，避免 háng2 被二次标调。 */
  function checkedSyllable(value) {
    const raw = value.trim().toLowerCase().normalize().replaceAll('v','ü');
    const marks = raw.normalize('NFD').match(/[\u0300\u0301\u0304\u030c]/gu) || [];
    if (marks.length > 1 || (marks.length && /\d$/.test(raw))) return null;
    const base = syllable(raw.replace(/[0-5]$/, ''),false);
    if (!syllables.has(base) || !/^[\p{Script=Latin}\p{M}]+[0-5]?$/u.test(raw)) return null;
    if (marks.length) {
      const tone = '\u0304\u0301\u030c\u0300'.indexOf(marks[0])+1;
      if (syllable(base+tone).normalize() !== raw) return null;
    }
    return syllable(raw).normalize();
  }

  // 只保留最近一份原文的基础读音。校音覆盖生成新对象，不写回缓存。
  let lastSource, baseTokens;

  /**
   * 全文一次注音后再分行，避免把“银行”的上下文截断。id 是库返回数组的下标，
   * 不是 UTF-16 偏移量或格子列号。多个“行”可各有读音，描红副本则共享原 id。
   * @param {string} source 原文，包括标点、换行和其他非汉字。
   * @param {Map<number,string>} fixes 从出现位置到人工读音的覆盖表。
   * @returns {Array<{id:number,text:string,py:string,choices:string[]}>}
   */
  function annotate(source, fixes) {
    if (source !== lastSource) {
      baseTokens = pinyinPro.pinyin(source, {type:'all', toneType:'symbol'}).map((item, id) => ({
        id, text:item.origin, py:item.pinyin, choices:item.polyphonic || []
      }));
      lastSource = source;
    }
    if (!fixes.size) return baseTokens;
    return baseTokens.map(t => fixes.has(t.id) ? {...t,py:fixes.get(t.id)} : t);
  }

  // 保留连续分隔符产生的空组。换行需要保留空行，词组分隔则由调用者过滤空组。
  function groupsOf(items, test) {
    const groups = [[]];
    for (const item of items) {
      if (test(item)) groups.push([]);
      else groups.at(-1).push(item);
    }
    return groups;
  }

  // 与下方音节匹配器使用相同的 Unicode 边界，包括 é 和分解形式的组合符。
  const latinPart = /[\p{Script=Latin}\p{M}]/u;
  /** 按原文而非印刷行生成可编辑文本，避免把重复描红和自动换行带入剪贴板。 */
  function plainPinyin(tokens, tone) {
    return tokens.map((t,i) => {
      const prev = tokens[i-1];
      // 避免后接的拉丁字母被读成音节的一部分，或把“中3”的 3 当声调。
      if (!t.py) return (prev?.py && (latinPart.test(t.text) || /[0-9]/.test(t.text)) ? ' ' : '') + t.text;
      return (prev?.py || latinPart.test(prev?.text || '') ? ' ' : '') + syllable(t.py,tone);
    }).join('');
  }

  /**
   * 对照原文逐项读取校音框。忽略排版空白，但标点、数字、英文必须能与原文对齐。
   * @param {string} value 用户输入的整段拼音。
   * @param {Array} tokens 当前有效的注音结果。
   * @param {boolean} tone 输入框当前是否显示声调。
   * @param {Map<number,string>} fixes 旧校音记录，解析失败时也不能部分写入。
   * @returns {{changes: Map<number,string>}|{error: string, params?: object}} 错误模板交由界面翻译。
   */
  function parsePinyin(value, tokens, tone, fixes) {
    // 原文中的 é 可能对应一个或两个 token；先分解两端，逐个匹配，音节再转回 NFC。
    const input = value.normalize('NFD');
    // y（粘连匹配）要求从 lastIndex 起读，禁止跳过中间无法识别的内容。
    const match = /[\p{Script=Latin}\p{M}]+[0-5]?/uy;
    const changes = new Map(fixes);
    let pos = 0;
    let number = 0;
    for (const t of tokens) {
      if (/^\s$/u.test(t.text)) continue;
      while (/\s/u.test(input[pos])) pos++;
      if (!t.py) {
        const literal = t.text.normalize('NFD');
        if (!input.startsWith(literal,pos)) return {error:'请保留原文中的「{char}」并检查前面的音节数。',params:{char:t.text}};
        pos += literal.length;
        continue;
      }
      match.lastIndex = pos;
      number++;
      const raw = match.exec(input)?.[0].normalize();
      if (!raw) return {error:'第 {n} 个读音「{char}」缺少拼音。',params:{n:number,char:t.text}};
      pos = match.lastIndex;
      // 关闭声调时若显示值没变，保留已有带调读音，避免改一字丢掉整篇声调。
      if (raw === syllable(t.py,tone)) continue;
      const py = checkedSyllable(raw);
      if (!py) return {error:'第 {n} 个读音「{char}」应为一个音节，声调只标一次。',params:{n:number,char:t.text}};
      changes.set(t.id,py);
    }
    return input.slice(pos).trim() ? {error:'末尾有多余的音节或符号。'} : {changes};
  }

  /**
   * 阅读版按字音对整体换行。字号以 pt 输入，1 英寸 = 72 pt = 25.4 mm。
   * span 取汉字与拼音所需宽度的较大值并留间隙；x 是相对行左端的中心坐标。
   * 纯拼音模式只为有读音的项省去汉字，数字、标点仍按原文绘制。
   */
  const closing = /^[，。、；：？！）》”’…,.!?;:]$/u;
  function articleRows(tokens, o, available) {
    const only = o.format === 'pinyin';
    const size = o.articleSize * 25.4 / 72;
    const pySize = only ? size * .82 : size * .48;
    const rows = [];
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
      // 字间距只加在相邻单元之间；按每行的实际宽度在可打印区域内居中。
      const spacing = o.articleSpacing ?? 0;
      function finishRow() {
        if (o.centerLines) {
          const shift = Math.max(0,(available - x) / 2);
          for (const cell of row) cell.x += shift;
        }
        rows.push(row);
        row = [];
        x = 0;
      }
      for (let i=0;i<cells.length;i++) {
        const cell = cells[i];
        // 尝试把连续的闭合标点留在前一个字之后，减少逗号、句号落在行首的情况。
        let needed = cell.span;
        for (let j=i+1;j<cells.length && closing.test(cells[j].text) && needed < available;j++) needed += spacing + cells[j].span;
        if (row.length && x+spacing+needed > available) finishRow();
        if (row.length) x += spacing;
        row.push({...cell,x:x+cell.span/2});
        x += cell.span;
      }
      finishRow();
    }
    return {rows,size,pySize,height:only ? size*1.35 : size*1.95};
  }

  const passage = variant => variant === 'article' || variant === 'poems';

  // 抄写按原文累计计数，标点占格但不占「开头描红」名额。切行不改变校音 id。
  function copyRows(tokens, cols, o) {
    const rows = [];
    let count = 0;
    for (const line of groupsOf(tokens,t => t.text === '\n')) {
      if (!line.length) rows.push([]);
      for (let i=0;i<line.length;) {
        let end = Math.min(i+cols,line.length);
        if (end<line.length && closing.test(line[end].text)) {
          let last = end-1;
          while (last>i && closing.test(line[last].text)) last--;
          if (last>i) end = last;
        }
        rows.push(line.slice(i,end).map(cell => {
          const trace = o.copyStyle === 'all' || (o.copyStyle === 'first' && /[\p{L}\p{N}]/u.test(cell.text) && ++count <= o.copyFirst);
          return trace ? {...cell,trace:true} : cell;
        }));
        i = end;
      }
    }
    return rows;
  }

  // 每一行（包括跨页续行）重印完整范字。步骤格只引用轮廓，不再生成注音。
  function strokeRows(rows, line, cols) {
    for (const token of line) {
      if (/[\s\p{P}]/u.test(token.text)) continue;
      const paths = Practice.paths?.[token.text];
      if (!paths?.length || cols < 2) { rows.push([token]); continue; }
      for (let start = 0; start < paths.length; start += cols-1) {
        const row = [{...token,paths}];
        for (let j=start; j<paths.length && row.length<cols; j++) row.push({text:token.text,paths,step:j+1});
        rows.push(row);
      }
    }
  }

  /** 方格排版：先按手动换行分段，再按子类型确定“一次练习”的单位。 */
  function squareRows(o, tokens, cols) {
    if (o.format === 'copy') return copyRows(tokens,cols,o);
    const rows = [];
    const continuous = passage(o.variant) || o.variant === 'sequence';
    for (const line of groupsOf(tokens, t => t.text === '\n')) {
      if (!line.length) { rows.push([]); continue; }
      if (o.variant === 'strokes') { strokeRows(rows,line,cols); continue; }
      let groups;
      if (continuous || o.variant === 'names') groups = [line];
      else if (['words','grades','groups'].includes(o.variant)) {
        groups = groupsOf(line, t => /[\s,，、;；]/u.test(t.text)).filter(a => a.length);
      } else groups = line.filter(t => !/[\s,，、]/u.test(t.text)).map(t => [t]);
      for (const group of groups) {
        const firstRow = rows.length;
        for (let i = 0; i < group.length; i += cols) {
          const cells = group.slice(i, i + cols);
          // 文章和连续数字按输入顺序走格；长词只折行，不对残段做重复描红。
          // step 算入可选的间隔格，只有能放下整个副本才追加，避免词组被截断。
          if (!continuous && group.length <= cols) {
            const step = group.length + Number(o.space);
            for (let k = 0; k < o.trace && cells.length + step <= cols; k++) {
              if (o.space) cells.push({text:''});
              cells.push(...group.map(t => ({...t, trace:true})));
            }
          }
          rows.push(cells);
        }
        if (o.variant === 'names') {
          // 长姓名按整组折行后再重复，所有副本共享原文的校音位置。
          const block = rows.slice(firstRow);
          for (let n=1; n<o.nameRows; n++) rows.push(...block);
        }
      }
    }
    return rows;
  }

  // 优先按单词换行；单个词比整行还宽时才逐字符拆分。多余的词间空白会合并。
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
    // 四线格中间一格高为行高的 1/3。Andika 的 em 为 2048 单位，x 高为 1040；
    // 据此反推字号，使默认的小写 x 占满中格。换字体时要重新核对此比例。
    const fontSize = o.size / 3 * (2048 / 1040) * o.scale / 100;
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
      // 左右各留 2 mm。长音节或单词优先缩小到可用宽度，offset 以文字左端计。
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

  /**
   * 三种行结构共用的分页入口。paper.js 根据 article、square 分支解释每行的单元。
   * @param {object} o 子类型选项和页面设置的合并快照，边距、格宽、行距均为毫米。
   * @param {string} source 本次排版使用的完整原文。
   * @param {Map<number,string>} fixes 只适用于当前原文的人工校音。
   * @returns {object} 含页眉、几何信息、tokens 和 pages[页][行][单元] 的排版模型。
   */
  function paginate(o, source, fixes) {
    const tokens = o.mode === 'han' || o.variant === 'fromHan' ? annotate(source, fixes)
      : Array.from(source, text => ({text}));
    const available = o.paper.width - o.marginLeft - o.marginRight;
    const math = o.variant === 'math';
    const gridPaper = o.variant === 'blank' && !['four','lined'].includes(o.blankType);
    if (gridPaper) o = {...o,grid:o.blankType === 'pinyin' ? 'tian' : o.blankType};
    const copy = o.format === 'copy';
    const follow = copy || o.variant === 'paragraph';
    const article = passage(o.variant) && !copy && o.format !== 'grid' ? articleRows(tokens,o,available) : null;
    // 按列数铺满或按毫米放整格，两种调节方式以最后改动者为准。换纸时只约束本次快照。
    let columnRange;
    if (copy) {
      columnRange = {min:Math.floor(available/24),max:Math.floor(available/8)};
      const n = Math.max(columnRange.min,Math.min(columnRange.max,o.copyCols));
      o = {...o,study:'normal',highlight:true,size:o.copyCols ? Math.min(24,available/n) : o.copySize};
    }
    const square = !article && (o.mode === 'han' || o.mode === 'num' || gridPaper);
    const pyHeight = square && (gridPaper ? o.blankType === 'pinyin' : o.mode === 'han' && (o.showPy || o.study !== 'normal')) ? o.size * .42 : 0;
    const cols = Math.floor(available / o.size + 1e-9);
    // 多余宽度在“扣完非对称边距的区域”内均分，而非相对整张纸居中。
    const w = square ? cols * o.size : available;
    const left = o.marginLeft + (available - w) / 2;
    const title = o.showHeader && o.showTitle ? o.title.trim() : '';
    const labels = [];
    if (o.showHeader && o.showName) labels.push('姓名');
    if (o.showHeader && o.showDate) labels.push('日期');
    const top = o.marginTop + (title || labels.length || (math && o.answers) ? 14 : 0);
    const bottom = o.paper.height - o.marginBottom;
    // pitch 是相邻行顶端的距离。末行下方无需行间距，所以分子补回一次 gap。
    // 综合版的笔顺条和下方练写格一起换页，不把逐笔路径复制到所有分页。
    const strip = o.variant === 'lessons' && o.combined ? 13 : 0;
    const pitch = (article ? article.height : o.size + pyHeight) + strip + o.gap;
    const perPage = Math.floor((bottom - top - (o.showPageNo ? 6 : 0) + o.gap) / pitch);
    const base = {o,tokens,article,square,cols,w,left,top,bottom,title,labels,pitch,perPage,pyHeight,strip};
    if (math) return School.paginate(base);
    if (o.mode === 'tools') return {...base,pages:[[]]};
    const rows = article ? article.rows : square ? squareRows(o,tokens,cols) : ruledRows(o,source,tokens,w);
    // 小纸横向配合大边距时可能仅能放下一行，此时优先排范字，避免零容量分页。
    const traces = follow ? o.copyTraces : 0;
    const blanks = follow ? o.copyBlanks : Number(o.blank);
    const stride = Math.max(1,Math.min(1+traces+blanks,perPage));
    const capacity = Math.max(1,Math.floor(perPage / stride));
    // 按完整行补足末页，共用原 token，校音、原文与复制内容不重复。
    if (o.fillPage && ['lessons','single','words','grades'].includes(o.variant) && source.trim()) {
      const models = rows.filter(row=>row.length);
      for (let i=0; models.length && rows.length % capacity; i++) rows.push(models[i % models.length]);
    }
    // 范字、描红、空行整组换页。原文和复制拼音始终只有一份。
    const pages = [];
    for (let i = 0; i < Math.max(1, rows.length); i += capacity) {
      const part = rows.slice(i, i + capacity);
      pages.push(stride === 1 ? part : part.flatMap(row => {
        const trace = traces ? row.map(c => ({...c,trace:true})) : null;
        return Array.from({length:stride},(_,j) => j===0 ? row : j<=traces ? trace : []);
      }));
    }
    return {...base,pages,columnRange,shortened:stride < 1+traces+blanks};
  }
  return {paginate, syllable, checkedSyllable, width, latin, plainPinyin, parsePinyin};
})();
