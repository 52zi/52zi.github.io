// 每种选材都有独立的临时草稿。词表按难度自编，非教材原文；古诗保留原题与作者。
const Practice = (() => {
  // 保留诗句换行时词库可能切错「一行」；只补完整短语，仍允许逐字手工校音。
  pinyinPro.customPinyin({
    '一行白鹭':'yì háng bái lù', '倒影':'dào yǐng', '磅礴':'páng bó',
    '早上':'zǎo shang', '朋友':'péng you', '窗户':'chuāng hu'
  });
  const grades = [
    ['山水 日月 白云 天空 大雨 小鸟 飞鱼 花朵', '爸爸 妈妈 早上 书本 学校 同学 朋友 回家'],
    ['春风 柳树 桃花 夏天 池塘 秋雨 落叶 冬雪', '认真 读书 写字 教室 窗户 操场 歌声 欢笑'],
    ['溪流 倒影 清晨 露珠 草地 旅行 观察 发现', '铅笔 橡皮 作业 练习 整齐 交换 诚实 勇敢'],
    ['潮水 宽阔 奔腾 笼罩 逐渐 恢复 平静 景象', '探索 科学 奥秘 想象 实验 记录 证明 结论'],
    ['清澈 波纹 繁茂 灿烂 黄昏 归巢 静谧 黎明', '敬佩 谦虚 谨慎 坚持 鼓励 信赖 责任 承诺'],
    ['辽阔 雄伟 峻峭 蜿蜒 磅礴 澎湃 苍茫 壮丽', '凝视 沉思 领悟 辨别 推敲 鉴赏 陶醉 眷恋']
  ].flat();
  const poems = [
    ['春晓 · 孟浩然','春眠不觉晓，\n处处闻啼鸟。\n夜来风雨声，\n花落知多少。'],
    ['静夜思 · 李白','床前明月光，\n疑是地上霜。\n举头望明月，\n低头思故乡。'],
    ['登鹳雀楼 · 王之涣','白日依山尽，\n黄河入海流。\n欲穷千里目，\n更上一层楼。'],
    ['悯农（其二）· 李绅','锄禾日当午，\n汗滴禾下土。\n谁知盘中餐，\n粒粒皆辛苦。'],
    ['江雪 · 柳宗元','千山鸟飞绝，\n万径人踪灭。\n孤舟蓑笠翁，\n独钓寒江雪。'],
    ['鹿柴 · 王维','空山不见人，\n但闻人语响。\n返景入深林，\n复照青苔上。'],
    ['相思 · 王维','红豆生南国，\n春来发几枝。\n愿君多采撷，\n此物最相思。'],
    ['绝句 · 杜甫','两个黄鹂鸣翠柳，\n一行白鹭上青天。\n窗含西岭千秋雪，\n门泊东吴万里船。'],
    ['望庐山瀑布 · 李白','日照香炉生紫烟，\n遥看瀑布挂前川。\n飞流直下三千尺，\n疑是银河落九天。'],
    ['咏柳 · 贺知章','碧玉妆成一树高，\n万条垂下绿丝绦。\n不知细叶谁裁出，\n二月春风似剪刀。'],
    ['小池 · 杨万里','泉眼无声惜细流，\n树阴照水爱晴柔。\n小荷才露尖尖角，\n早有蜻蜓立上头。'],
    ['题西林壁 · 苏轼','横看成岭侧成峰，\n远近高低各不同。\n不识庐山真面目，\n只缘身在此山中。']
  ];
  function choices(variant) {
    if (variant === 'poems') return poems;
    if (variant !== 'grades') return [];
    return grades.map((words,i) => [t('小学{n}年级',{n:Math.floor(i/2)+1}) + ` · ${i%2 ? 'B' : 'A'} · ${words.split(' ')[0]}`,words]);
  }

  // 默认范字直接加载；其余字按码点分片。URL 只含固定十六进制编号，支持 file://。
  let paths = null, commonPending = null, indexPending = null, orderPending = null, componentsPending = null;
  const loaded = new Set(), pending = new Map();
  const shard = char => (char.codePointAt(0) & 255).toString(16).padStart(2,'0');
  const chars = text => [...new Set([...text].filter(c => /\p{Script=Han}/u.test(c)))];
  function ready(text) {
    return !!paths && chars(text).every(c => Object.hasOwn(paths,c) ||
      (loaded.has(shard(c)) && (!basic(c) || (window.mogeExtraChars && !window.mogeExtraChars.includes(c)))));
  }
  async function scriptData(src, read) {
    const script = document.createElement('script');
    try {
      await new Promise((resolve,reject) => {
        script.onload = resolve;
        script.onerror = reject;
        script.src = src;
        document.head.append(script);
      });
      return await read();
    } finally {
      script.remove();
    }
  }
  async function loadShard(key) {
    try {
      const src = key.startsWith('extra-') ? `vendor/extra-strokes/${key.slice(6)}.js?v=1` : `vendor/strokes/${key}.js?v=2.0.1-split1`;
      await scriptData(src,async () => {
        const binary = atob(window.mogeStrokeChunks[key]);
        const bytes = Uint8Array.from(binary,c => c.charCodeAt(0));
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        Object.assign(paths,await new Response(stream).json());
        loaded.add(key);
      });
    } finally {
      delete window.mogeStrokeChunks?.[key];
      pending.delete(key);
    }
  }
  const basic = c => /^[\u4e00-\u9fff]$/u.test(c);
  async function load(text = '山水木火田日月人') {
    if (!paths) {
      await (commonPending ||= scriptData('vendor/strokes.js?v=2.0.1-split1',() => {
        if (!window.mogeStrokeCommon) throw new Error('Missing stroke data');
        paths = window.mogeStrokeCommon;
        delete window.mogeStrokeCommon;
      }).finally(() => { commonPending = null; }));
    }
    // 同片并发请求共用 Promise；成功片常驻，失败片移除 pending 后可重试。
    await Promise.all([...new Set(chars(text).filter(c => !Object.hasOwn(paths,c)).map(shard))]
      .filter(key => !loaded.has(key)).map(key => {
        if (!pending.has(key)) pending.set(key,loadShard(key));
        return pending.get(key);
      }));
    if (chars(text).every(c=>paths[c] || !basic(c))) return;
    // 编辑器和字典共享补充轮廓；常用字仍只加载原库。
    if (!window.mogeExtraChars) {
      await (indexPending ||= scriptData('vendor/extra-strokes/index.js?v=1',() => {
        if (!window.mogeExtraChars) throw new Error('Missing stroke index');
      }).finally(() => { indexPending = null; }));
    }
    await Promise.all(chars(text).filter(c=>!paths[c] && window.mogeExtraChars.includes(c)).map(async c=>{
      const key = 'extra-'+(c.codePointAt(0) & 15).toString(16);
      if (!pending.has(key)) pending.set(key,loadShard(key));
      await pending.get(key);
      if (!paths[c]?.length) throw new Error('Missing indexed character');
    }));
  }
  async function loadDictionaryChar(c) {
    await load(c);
    if (paths[c] || !basic(c)) return;
    if (!window.mogeExtraChars.includes(c)) {
      // 五类码只表示顺序，不能混入字帖使用的 SVG 轮廓库。
      if (!window.mogeOrder) {
        await (orderPending ||= scriptData('vendor/stroke-order.js?v=1',() => {
          if (!window.mogeOrder?.codes || !window.mogeOrder.triples) throw new Error('Missing stroke order');
        }).finally(() => { orderPending = null; }));
      }
      const part = window.mogeOrder.triples[c];
      if (part) await load(part);
      const code = window.mogeOrder.codes[c];
      if (!code) return {part};
      try {
        if (!window.mogeComponents) {
          await (componentsPending ||= scriptData('vendor/component-ids.js?v=8ab230b',() => {
            if (!window.mogeComponents) throw new Error('Missing component index');
          }).finally(() => { componentsPending = null; }));
        }
        const ids = window.mogeComponents[c];
        if (ids) {
          // 多层拆分只加载叶子字形，重复部件仍逐次计入笔数。
          const leaves = ids.replace(/[⿰⿱⿲⿳⿴⿺]/gu,'');
          await load(leaves);
          if ([...leaves].reduce((n,p)=>n+paths[p].length,0) === code.length) return {code,ids};
        }
      } catch {
        // 拆分表或部件缺失时保留五类码，下次查字可重新加载。
      }
      return {code};
    }
  }
  let factsPending;
  async function strokeCount(c) {
    if (typeof Unihan === 'undefined') {
      await (factsPending ||= scriptData('vendor/unihan.js',()=>Unihan).finally(()=>{ factsPending=null; }));
    }
    return Unihan[c]?.[1];
  }
  return {choices, get paths() {return paths;}, load, ready, loadDictionaryChar, strokeCount};
})();
