# 字帖生成器方案：从阅读注音到可打印练习纸

**选型：本地注音用 pinyin-pro，纸张排版用 SVG，PDF 用浏览器打印。** 四类字帖共享纸张尺寸、分页和导出；差异在于输入如何分组、每行怎样画辅助线。普通田字格无需笔顺字库。

## 1. Z2H 实测

以下依据浏览器加载的公开页面、静态脚本、网络请求和一份实际导出的 PDF。前端显示什么、调用什么服务与服务内部使用什么算法是不同问题。

| 页面 | 界面行为或资源 | 本地对应实现 |
|---|---|---|
| [词组](https://z2h.cn/cizu) | 默认「你好 世界」，空格/逗号分词；可切换拼音、首字高亮、空行空列、方格、字体、字号与偏移、描红数量和颜色。开启注音后请求 `/api/pinyin`，页面还请求 `/api/subfont`。 | 整段注音后分词；词组放不下时不截断描红；使用系统中文字体。 |
| [字母](https://z2h.cn/alphabet) / [单词](https://z2h.cn/word) / [段落](https://z2h.cn/paragraph) | 分别以字母、词汇、段落为单位，字母可成对，段落可插入空行。观察到 `EnItalic` WOFF2。 | Andika 字体测宽；字母配对、按词重复、按词折行。 |
| [数字](https://z2h.cn/number) | 既可输入单个数字也可输入数字串，支持行高、偏移、空列及描红。 | 单个、组合、连续三种解析方式，共用方格绘制。 |
| [拼音](https://z2h.cn/pinyin) | 可直接写带调音节，提供韵母快捷输入；加载 `Pinyin1` WOFF2。 | 手输带调韵母、数字调号或从汉字转换，四线三格按基线定位。 |

### 能确认的库和导出流程

- **Next.js / React**：`/_next/static/chunks/`、Turbopack 引导脚本和 React 组件。组件上有 `data-radix-*`，脚本内可见 Zustand persist、Lucide 的标识。样式类类似 Tailwind/shadcn，不能仅凭类名锁定完整依赖或版本。
- **Canvas 2D**：各页预览都能找到 `canvas.paper-canvas.print-page`。实测 CSS 尺寸约 792 × 1119，绘图缓冲约 1583 × 2237。公开脚本中格线使用 `strokeRect`、`setLineDash` 等操作，先根据行高、注音区、页边距计算行列，再逐行绘制。
- **jsPDF**：导出菜单提供 PDF 和 PNG。公开导出逻辑按页取 Canvas 的 JPEG，依次 `addImage`、`addPage` 并保存。词组样张 PDF 的 `Producer` 为 `jsPDF 4.2.1`，第一页含 1 张图、0 个矢量绘图对象。这个结论针对导出按钮，不代表浏览器打印路径。
- **拼音与字体服务**：拼音开关触发接口请求，`/api/subfont` 名称和前端调用显示它用于按需处理字体。仅从浏览器侧不能确认服务端是否使用 `pinyin-pro`、`pypinyin` 或哪种字体裁剪工具。离线版不依赖这两个接口。

复核方法：打开 `/cizu`，在开发者工具 Network 清空记录后切换拼音；在 Elements 看 `canvas.paper-canvas`；用「导出为 PDF」下载后检查 PDF 属性与页面对象。前端构建文件名会随版本变化。

## 2. 喵字帖其实有两条路线

1. [文章注音](https://miaozitie.80wdb.com/pinyin) 的[源文件](https://github.com/caicaicai/miaozitie/blob/HEAD/pinyin.html)直接加载 `pinyin-pro.min.js`，`convertToPinyin()` 一次传入全文，按设置取 `symbol` 或 `none`，用 `<ruby>行<rt>háng</rt></ruby>` 表示汉字和拼音，再以 `@media print`、`window.print()` 打印。适合阅读，但 ruby 受字宽和浏览器换行影响，不能保证田字格等宽。
2. 同仓库 [moxie.html](https://github.com/caicaicai/miaozitie/blob/HEAD/moxie.html) 已经有**看拼音写汉字**：`getPinyinSafe(item, toneType)` 加 `.grid-container`，两条 CSS 虚线交叉形成空田字格。另见 [chaozi.html](https://github.com/caicaicai/miaozitie/blob/HEAD/chaozi.html) 和 [bihua.html](https://github.com/caicaicai/miaozitie/blob/HEAD/bihua.html)，后两者还用 Hanzi Writer 做笔画展示。`/pinyin` 本身并不需要 Hanzi Writer。

如果只改喵字帖，最小改动是在原文输入区增加「阅读 / 田字格」开关，保留阅读分支；练字分支改用固定宽度的字音对，上面注音、下面画格并根据练习方式显示字。只需默写时优先试仓库里的 `moxie.html`。要同时兼顾英文、数字、拼音和精确分页时，统一纸张渲染更容易维护。

## 3. 三个参考仓库

| 开源参考 | 核对位置与实现 | 建议借鉴 |
|---|---|---|
| [bunian/tianzigebishun](https://github.com/bunian/tianzigebishun/blob/master/tzg.php) | PHP `Pinyin.php`、逐字笔顺 JSON、SVG `path`；README 指向 Make Me a Hanzi 和 hanzi-writer-data。 | 第 n 步画前 n 条路径，用颜色强调新笔画。代码与数据需分别核对授权。 |
| [xxNull-lsk/Copybook](https://github.com/xxNull-lsk/Copybook/blob/master/pubspec.yaml) | Flutter/Dart，`pdf`、`printing`、`sqflite` 及本地字体。README 有全描、半描、不描、普通、看拼音写汉字等模式。仓库标 BSD-3-Clause。 | 借鉴练习方式和可调参数。适合另做桌面/移动应用，Web 版无需引入 Flutter。 |
| [pengshulin/copybook_generator](https://github.com/pengshulin/copybook_generator/blob/master/CopybookGeneratorApp.py) | wxPython + `svgwrite` 以厘米画 SVG；`pypinyin` 注音；CairoSVG 转单页 PDF，`pdfrw` 合并。代码分 `draw_cell_pinyin` 与 `draw_text_pinyin`。 | 最接近本项目的打印思路。保留物理单位和图文分层；把逐字 `pinyin(c)` 改为先按语境注音。 |

本项目独立实现排版，未搬用上述项目的字库、字体或网页脚本。喵字帖 README 标 MIT；bunian 与 pengshulin 两个仓库本次查看的根目录未见独立 LICENSE，若直接复用先确认授权。

## 4. 本地实现的关键

**第一步：先注音，后分行。** 在 `assets/editor/layout.js` 中取结构化结果，而非把拼音字符串按空格拆开再和原文硬配对：

```js
const tokens = pinyinPro.pinyin('银行行走', {type: 'all', toneType: 'symbol'});
// token.origin / token.pinyin：银 yín、行 háng、行 xíng、走 zǒu
```

同一个「行」在两处读音不同。如果先逐字转换，或先把「银」「行」拆到两页，就丢失上下文。按结果中的 `origin` 保留标点、换行、非汉字，再分组；不需要用 `indexOf` 回查重复段落。人工改音以原文出现位置为键，描红副本共享该位置。

**第二步：让拼音和字使用同一列中心。** 设格宽为 `s`，左边为 `x0`，则第 `i` 格的文字、拼音中心均为 `x0 + (i+0.5) × s`。在 `assets/editor/paper.js` 中上下两块共用一条边线；田字格为方框加虚线十字，米字格再加两条对角线。长音节用 `measureText` 缩小字号，不让拼音把格子撑宽。默写只改变要画的文字，格线坐标不变。

**第三步：按毫米分页。** `viewBox="0 0 210 297"` 对应竖向 A4。默认边距 15 mm、格宽 18 mm，故每行 `floor((210−30)/18)=10` 格。拼音区高 `0.42 × 18=7.56` mm，间距 3 mm，扣除页眉 14 mm 和页码预留 6 mm 后，每页能排 8 行。四边可独立设置，隐藏页眉或页码会释放对应空间。插空行时按两行一组分页。连续滚动时按需渲染可视区域附近的页面，左右翻页时只渲染当前页，打印前渲染所有页，打印后释放。

**逐笔 SVG：** [笔顺练习](https://moge.i-dz.com/editor.html?type=strokes) 使用 [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data) 的有序笔画轮廓。当前按需加载分片。绘制第 n 步时突出第 n 笔，前 n−1 笔用深色。数据单独按 [Arphic Public License](../vendor/ARPHICPL.TXT) 分发。实体打印校准见 [TODO](TODO.md)。

## 5. 国内外字帖生成器对比

2026-12-19 查阅各站公开的产品页、会员页和帮助说明。下表记录当时页面所列的功能和限制，未购买会员。各站有免费功能，价格和权益可能调整。

| 工具与来源 | 适用场景 | 免费范围或收费方式 |
|---|---|---|
| [拼音格子](https://pinyingezi.cn/guide) | 按教材选词、Excel 导入、批量出题 | 普通版单次最多导出 2 页，带水印；会员支持批量导入和无水印导出。 |
| [蜻蜓字帖](https://www.qtzt.com/) | 按年级课文选字、笔顺动画 | 页面标明游客每天免费生成 20 次；会员可用高级模板和更大字数上限。 |
| [字帖巴士](https://www.3415.cn/) | 多种练习版式、笔顺、姓名和词语练习 | 有免费模板；[会员页](https://www.3415.cn/pay.php)列出 20 元/月、100 元/年。 |
| [爱汉字](https://2hanzi.com/tianzige) | 田字格、教材生字、笔顺、手动校音 | 田字格工具标明免注册、不限次数、PDF 无水印。 |
| [Arch Chinese](https://www.archchinese.com/arch_membership.html) | 对外汉语教学，组合拼音、部首、笔顺和词义 | 个人标准订阅列价 59.99 美元/半年、99.99 美元/年。 |
| [Chinese Converter](https://www.chineseconverter.com/en/convert/chinese-character-practise-writing-sheets) | 面向多语种学习者的中文书写练习 PDF | 可免费使用；页面列出 3.28 美元/月去广告。 |
| [Hanzi Grids](https://www.hanzigrids.com/) | 简繁汉字练写，调整格距和辅助线，实时预览 | 提供注册入口、PDF 保存和浏览器打印；首页未列出定价。 |

### 墨格字帖适合谁

同类工具中已有免注册、无水印的产品。更有区分度的是让家长和老师用自己的课文做一套练习：打开[文章示例](https://moge.i-dz.com/editor.html?type=article)，核对「行走」和「银行」的读音，依次切换整篇注音、纯拼音和格子练写。切换排版保留校音，改动原文则重新注音。完整项目可以下载到无网络的教室使用。

- 搜索「免费字帖生成器」「小学语文工具」：首页说明免费范围、无水印和离线用法。
- 搜索「汉字转拼音」「整篇课文注音」「看拼音写词语」：从编辑器和使用指南进入具体练习，保留多音字示例和打印参数。
- 墨格提供笔顺描红、姓名字帖、自编年级词表和古诗练习。可从本机 [Excel 表格](https://moge.i-dz.com/excel.html)选取姓名或词语列，按需跳过表头、去重、追加。按特定课本选字可参考上表其他工具。文章输入上限为 10000 个 UTF-16 代码单元，长文建议分批打印，PNG 和 SVG 每次导出当前页。

### 文章抄写

查阅蜻蜓字帖的[古诗段落模板](https://www.qtzt.com/templates/gushi-duanluo)和[公开生成器](https://www.qtzt.com/generate?paper=hz-article&template=gushi-duanluo)，可设置每行格数、格子大小、字体、开头描字数量和透明度。墨格在原有 SVG 毫米排版中实现[逐行抄写](https://moge.i-dz.com/editor.html?type=copy)，复用文章与古诗草稿，按「原文 → 描红行 → 空行」成组分页。英文段落共用跟写行设置和分页逻辑。
