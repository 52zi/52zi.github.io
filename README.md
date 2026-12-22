# 墨格字帖 · Moge Zitie

[Markdown 编辑器](https://moge.i-dz.com/markdown-editor.html) 用于普通文档，不解析数学公式。可生成目录、打印和导出独立 HTML。桌面支持双向按比例滚动，双击预览段落定位原文，手机可切换编辑和预览。

两版都可以点击工具栏的表格按钮新建表格，或点击预览中的单元格编辑已有表格。支持从电子表格粘贴制表符分隔的数据、增删行列和设置列对齐。回车移到下一行，末行回车新增一行。点击「应用」写回 Markdown，可撤销。可视化编辑适用于顶层表格，最多 500 行（含表头）、32 列、共 4000 个单元格。引用或列表里的表格请直接编辑源码。

[Markdown 公式打印](https://moge.i-dz.com/markdown.html) 支持中文搜索公式模板、选区套用和 Tab 跳到下一处方框。两版均离线处理，不加载统计或外链图片。选择、粘贴或拖入的 PNG、JPEG、WebP 以内嵌数据写入原稿；点击预览中的独立图片可调整宽度、替换或移除。打印按钮会检查缺图及公式排版错误，点问题可定位源码。表格使用本地 Papa Parse 5.5.3 解析 TSV；带引号或大范围数据先确认，单元格内换行转为空格。宽表可在页面设置开启分列，续表重复第一列。

### 一份原稿，多种试卷

点击工具栏「插入题目」，可把选区变成题干。也可按下面格式输入，标记单独占一行，题目前后留空行。`3 lines` 表示三行横线，`2 blank` 表示两行留白。教师专用内容（包括脚注定义）要放在题目内的教师栏中。

```text
## 第一章

:::question 3 lines
计算 12 × 5。
:::answer
60
:::analysis
10 × 5 + 2 × 5 = 60。
:::score
列式和结果各 1 分。
:::end
```

打印前选择学生卷（自动编号和答题区）、教师卷（含答案、解析和评分）、练习册（自动目录，按二级标题分页，没有二级标题时用一级标题）或错题本（勾选保留题目）。题目外的公共内容照常输出。**保存 .md 和复制原文始终包含教师内容**，给学生发对应版本的 PDF。恢复草稿后请重新选择打印版本。

「更多工具」中可选标签页暂存或在此设备保存，默认关闭，取消勾选清除对应副本。图片会增大文档体积，浏览器空间不足时请直接下载原稿。

两个入口的「页面设置」支持 A3/A4/A5/A6、B4/B5、16K、Letter、Legal、Tabloid、80 至 600 mm 自定义纸张、横竖向、边距、页码和黑白打印。预览缩放不影响出纸。页码需浏览器支持 CSS 页边框，打印时请关闭浏览器自带页眉页脚。

「…」展开更多工具。`Ctrl/Cmd` 配合 B、I、U、K、F、S 分别加粗、斜体、下划线、链接、查找和保存，Z 撤销，Shift+Z 重做。草稿默认关闭，勾选后在当前标签页按入口暂存文稿和排版，取消勾选会删除该副本。`mermaid` 代码块支持简单 `flowchart LR` 或 `graph TD`、`A[开始] --> B[结束]`、多行分支；不支持的图表保留源码。

离线依赖：[markdown-it 15.2.0](vendor/markdown-it/LICENSE) 和 [KaTeX 0.19.1](vendor/katex/LICENSE)（含字体）。使用 `npm pack katex@0.19.1 markdown-it@15.2.0 --ignore-scripts` 下载后，执行 `python tools/build_markdown.py 包所在目录` 重建。

扩展依赖及许可在 [vendor/md-extra](vendor/md-extra/)。运行 `npm pack --ignore-scripts markdown-it-footnote@4.0.0 markdown-it-mark@4.0.0 markdown-it-ins@4.0.0 markdown-it-sub@2.0.0 markdown-it-sup@2.0.0 @highlightjs/cdn-assets@11.11.1 @dagrejs/dagre@1.1.5 lucide-static@0.468.0` 后用 `python tools/build_md_extra.py 包所在目录` 校验并重建。

[网站首页](https://moge.i-dz.com/) · [在线制作字帖](https://moge.i-dz.com/editor.html) · [GitHub 源码](https://github.com/52zi/52zi.github.io) · [意见反馈](https://github.com/52zi/52zi.github.io/issues/new) · [联系邮箱](mailto:brave.yhm@gmail.com)

**[使用指南 · User guide](https://moge.i-dz.com/guide.html)**

[简体中文](docs/usage.md) · [繁體中文](docs/usage.zh-TW.md) · [English](docs/usage.en.md) · [日本語](docs/usage.ja.md) · [한국어](docs/usage.ko.md) · [Español](docs/usage.es.md) · [Français](docs/usage.fr.md) · [Tiếng Việt](docs/usage.vi.md)

墨格字帖是一款可以离线使用的字帖生成器。输入一篇课文，先核对多音字，再用同一份校音结果生成跟读稿、田字格练习纸和默写卷。英文、数字和拼音也有独立模板。

双击 [index.html](index.html) 查看介绍与样张，或直接打开 [editor.html](editor.html) 制作字帖。整个目录可以复制到另一台电脑，无需安装 Node、PHP 或启动服务器。练习文本在本机处理，默认刷新后重置。

开启「刷新后保留本页草稿」后，编辑器将本页各练习的原文、有效校音、标题、排版、纸张设置和口算题暂存到当前标签页的 `sessionStorage`。关闭开关会删除本页暂存副本，不清空正在编辑的内容。浏览器恢复标签页时可能一并恢复草稿。共享设备上请保持关闭；离线文件或隐私设置可能限制存储，重要内容请先导出。

[五页打印样张](examples.pdf) · [文档中心](docs/README.md) · [开发指南](docs/development.md) · [优化评审](docs/review.md) · [参考项目分析](docs/ANALYSIS.md) · [开发清单](docs/TODO.md)

## 课堂工具

[打开学习工坊](learn.html) · [汉字字典](learn.html#dictionary) · [复习本](learn.html#review)。字典支持按部首和笔画筛选、逐笔播放和单步查看。错字、收藏、最近 50 个查过的字仅保存在当前浏览器，可直接转成卡片或书法字帖。

工坊提供 11 个 A4 打印模板：加减乘竖式、凑十法、九九乘法表、识字卡片、汉英对照卡片、作文纸、古诗竖排、书法字帖、班级课程表、学习计划表和每日打卡表。汉英卡片每行输入一组，如 `月亮 moon`。打印选 A4、无边距、100% 缩放，关闭浏览器页眉页脚。

字典收录 Unicode 基本区 20,992 字，部首按康熙部首归类，英文释义仅部分字可用。数据来自 [Unihan 17.0](https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip)（[Unicode License v3](vendor/unihan.LICENSE)），可用 `python tools/build_unihan.py` 联网重新生成。离线使用时请保留整个 `vendor` 目录。

[汉字字典](https://moge.i-dz.com/learn.html#dictionary) 有 9,935 字的本字笔顺动画：原库覆盖基本区 9,534 字，另从 [AnimCJK](https://github.com/parsimonhi/animCJK) 中文简繁字形中补充 401 字，包括「汙」。缺少轮廓时按需加载参考数据：8,477 字提供部件组合示意，2,418 字仅按横提、竖、撇、点捺、折五类逐笔高亮（如「丼」）。仍有 162 字暂未收录。

组合示意包括 12 个品字形字（如「龘」）和 8,465 个带五类码的字。后者使用 [CJKVI / CHISE 拆分表](https://github.com/cjkvi/cjkvi-ids) 的[筛选子集](vendor/component-ids.js)，按 [GPL v2](vendor/component-ids.LICENSE) 独立分发。左右、上下、左中右、上中下结构最多拆三层，逐层核对五类顺序。全包围限「囗」末横封口，半包围目前单独适配「沊」（先冘后水）。独体字作偏旁时笔形、比例可能变化，组合图仅供参考。部件加载失败仍可查看五类码。

更新轮廓库后运行 `python tools/build_stroke_order.py`，从 [FeiJiang Ye 汉字码表](https://github.com/yefeijiang/Chinese-characters-code-table) 重新生成 [离线参考表（含 BSD-2-Clause 许可）](vendor/stroke-order.js)。脚本排除已有轮廓，校验码点、编码范围及 Unihan 总笔画，输出缺字清单。笔画数一致不代表逐笔次序经教材核验。上线更新码表时同步更新 `assets/shared/practice.js` 的资源版本。

补充数据于 2026-12-20 从 `graphicsZhHans.txt`、`graphicsZhHant.txt` 提取与字典总笔画数一致的有序轮廓，按 [Arphic Public License](vendor/ARPHICPL.TXT) 单独分发，不提供担保。运行 `python tools/build_extra_strokes.py` 可重新生成 [字典补充包](vendor/extra-strokes)。

| 页面 | 用法 |
|---|---|
| [Excel 批量导入](https://moge.i-dz.com/excel.html) | 选择「姓名」「词组」等练习后导入 `.xlsx`、UTF-8 CSV 或 TSV（≤ 2 MB）。可选表、选列、跳过首行、去重、追加并预览。每条占一行。超出当前输入上限请分批处理，旧版 `.xls` 请先另存为 `.xlsx`。 |
| [口算练习](https://moge.i-dz.com/math.html) | 10、20、50、100 以内，每份 10–200 题。加减乘除可单选或混合。乘除法使用九九表，无负数和余数。附答案页可关闭，换纸和打印不重新出题。 |
| [拼音专项](https://moge.i-dz.com/pinyin.html) | 23 个声母、24 个韵母和 16 个整体认读音节，可分别修改和打印。 |
| [控笔训练](https://moge.i-dz.com/pen.html) | 横线、竖线、折线、波浪线、连环线及综合练习。 |
| [空白练习纸](https://moge.i-dz.com/blank.html) | 田字格、米字格、方格、拼音田字格、四线三格及横线纸。关闭页眉、页码可只印格线。 |

## 文章生成拼音

选择「汉字字帖 → 文章」，粘贴课文即可在汉字上方显示带调拼音。可切换「纯拼音」「格子练写」或「逐行抄写」，切换时保留校音结果。「复制全文拼音」会复制所有页，保留原文标点、换行以及当前声调设置。文章输入上限为 10000 个 UTF-16 代码单元。

## 逐行抄写

[课文抄写](https://moge.i-dz.com/editor.html?type=copy)和「古诗 → 逐行抄写」默认每行范字后加一行浅色描红、一行空白。两项分别可设 0–3 行。分页时整组排列，纸张放不下一整组会提示减少了跟写行。[英文段落](https://moge.i-dz.com/editor.html?type=paragraph)也能调整两种行数，默认只加一行空白。

- 调「每行格数」自动换算格宽；调「格子大小」则按 8–24 mm 排整格。最后调整的选项决定换纸后的排版。
- 「开头描红」按全文开头的字母、汉字及数字计数，跳过标点。选择「整篇描红」并将两个追加行数设为 0，只印浅色稿。范字颜色与描红不透明度在「字帖设置」里调整。

## 从汉字生成带拼音的田字格

1. 选择「汉字字帖 → 词组」，粘贴 `重庆 银行 行走 长大 音乐`。空格或逗号分词。粘贴整篇课文时选「文章」，不要在词中间加空格。
2. 选田字格、米字格或方格。默认每词先写一次深色范字，再重复两次描红，余格留空。描红按完整词组放置，超过行宽自动减少；长词换行不重复。文章按原文连续排，可开启「插入空行」。
3. 点击纸上的拼音，选择候选读音，或输入 `hang2`。校正只改这个位置及其描红副本。编辑原文会清空手动校正，因此建议先定稿再校音。
4. 切换「看拼音写汉字」隐藏有读音的汉字；「看汉字写拼音」则保留上面的空四线格。清空输入可生成整页空格纸。
5. 用「打印 / PDF」打印或选择「另存为 PDF」。请匹配纸张与方向，选择实际尺寸 100%、无额外边距、关闭浏览器页眉页脚，纸张留白已由应用生成。预览缩放不影响打印尺寸。点击缩放百分比恢复适宽。

## 语文专项练习

| 工具 | 用法 |
|---|---|
| [笔顺描红](https://moge.i-dz.com/editor.html?type=strokes) | 先印完整范字，后面每格突出新添的一笔，换行时重新显示范字。原库 9,574 字加补充 401 字，缺少本字轮廓时打印普通范字。 |
| [姓名字帖](https://moge.i-dz.com/editor.html?type=names) | 每行一个姓名，分别设置描红次数和每个姓名的行数（1–10）。开启拼音后请核对姓氏读音。 |
| [分年级词表](https://moge.i-dz.com/editor.html?type=grades) | 小学一至六年级各两组，共 96 个自编练习词，可编辑，不对应特定教材。 |
| [古诗注音和默写](https://moge.i-dz.com/editor.html?type=poems) | 12 首古诗可切换整篇注音、纯拼音、格子练写和逐行抄写。每首诗、每组词表各自暂存修改和校音。 |

点击预览里的汉字或逐笔格可以查看笔顺，点击拼音仍可校音。编辑器和字典均支持上一笔、下一笔及 0.5×、1×、2× 播放。部件示意和五类码仅供屏幕查看，不作为逐笔范字打印。

默认八字的笔顺数据约 7 KB，其他字按需加载分片，使用浏览器的 `DecompressionStream` 解压。请保留完整的 `vendor` 目录。加载失败时可重试或使用普通范字。字形和笔顺可能与当地教材不同，请按教学需要核对。

## 页面设置

编辑器左上角的「首页」可返回介绍页。首次访问默认使用白天模式，点击顶部的主题按钮切换明暗。语言菜单支持简体中文、繁體中文、English、日本語、한국어、Español、Français 和 Tiếng Việt。浏览器会在本机记住选择。

切换语言时保留练习原文、自定义标题和校音结果；默认标题与姓名、日期标签随界面语言更新。夜晚模式下纸张、打印和图片导出仍为白底。

在「页面设置 → 纸张尺寸」选择 A4（默认）、A3、A5、B5（ISO 176 × 250 mm）、16K（184 × 260 mm）、Letter 或 Legal。每种纸张均可切换纵向与横向，预览、分页、打印、PNG 和 SVG 同步更新。改变纸张或方向后回到第一页并适应宽度。

格线默认为朱红色，可在「字帖设置」更改。预览区左上角默认「上下滚动」，可切到「左右翻页」，用页码两侧的按钮逐页查看。图片导出当前页。多页字帖点「打印 / PDF」可选全部、当前页或连续页码范围；超过 50 页时默认选前 50 页，可手动更改。直接按 Ctrl+P 则准备完整文档。

汉字字帖和「拼音字帖 → 汉字转拼音」会在原文下方列出生成的拼音。可直接改为 `háng` 或 `hang2`，每字一个音节，保留标点及非汉字。重复标调或音节不合法时，输入框下方会提示出错位置。有效修改同步到预览、复制和打印；点「重新注音」可恢复自动读音。

「显示页眉」控制整行，标题、姓名、日期可分别勾选，页码单独开关。关闭页眉会释放正文空间。各类字帖共用这些开关和页边距，标题文字可按练习类型分别修改。

点击「页边距」分别调整上、下、左、右四边，或选择紧凑（9.5 mm）、标准（默认 15 mm）、宽（20 mm）后点「确认」。方格只排完整列，剩余宽度在左右边距之间均分。

## 其他类型

| 类型 | 用法 |
|---|---|
| 英文 | 字母 `ABC` 支持 `Aa Bb Cc`；单词按空格或逗号分隔；段落按实际字体宽度换行。 |
| 数字 | 单个数字逐行练；`12 34 56` 按组练；连续书写按原文填格。 |
| 拼音 | `ni3 hao3 lv4` → `nǐ hǎo lǜ`，也可直接输入拼音、用带调韵母键，或选「汉字转拼音」。仅要音节时用这里，要拼音下带格子则选汉字字帖。 |

「导出图片」保存当前页 PNG（按 300 像素/英寸换算，A4 纵向为 2480 × 3508）或 SVG。SVG 保留文本但不内嵌字体，跨设备分发优先用 PDF 或 PNG。中文可选系统楷体、宋体、黑体、仿宋或微软雅黑，缺字体时会回退。英文和拼音用 Andika；该字体不等于各地专用教材字形。自动注音可能误判姓名、地名和生僻字，打印前请校对。原文输入上限按 UTF-16 代码单元计：文章 10000，笔顺 100，其他类型 2000。

## 发布到 GitHub Pages

在 GitHub 仓库的 **Settings → Pages** 中选择 **Deploy from a branch**，分支选 `main`，目录选 `/ (root)`，保存后等待部署完成。项目使用相对路径，根目录的 `.nojekyll` 让 Pages 直接发布静态文件，无需构建。

墨格字帖官网为 [https://moge.i-dz.com/](https://moge.i-dz.com/)。向 `52zi/52zi.github.io` 仓库的 `main` 分支推送即可更新网站。GitHub Pages 的 **Custom domain** 和根目录的 [CNAME](CNAME) 均应为 `moge.i-dz.com`。Cloudflare 中的 `moge` 记录应使用 CNAME 类型，目标为组织的 GitHub Pages 默认主机名。

自行部署时，请更换或移除 `CNAME`，并同步更新页面规范网址、站点地图、统计与广告配置、仓库链接、联系邮箱和隐私说明。

站点通过 [analytics.js](assets/shared/analytics.js) 接入百度统计，仅在 `https://moge.i-dz.com` 加载。访问量按各页规范路径归并，离线版不加载统计。

[robots.txt](robots.txt) 已声明 [XML 站点地图](sitemap.xml)。另外提供[纯文本地图](sitemap.txt)，方便站长在抓取异常时单独提交和排查。新增页面时同步更新两份地图和页面的规范网址。站长可在以下平台验证 `https://moge.i-dz.com/` 并提交 `https://moge.i-dz.com/sitemap.xml`：

- [Google Search Console](https://search.google.com/search-console/welcome)：选择「网址前缀」，通过 HTML 标记或验证文件验证所有权，进入「站点地图」提交。
- [百度搜索资源平台](https://ziyuan.baidu.com/site/index)：添加并验证站点，在[普通收录](https://ziyuan.baidu.com/linksubmit/index)中按可用方式提交站点地图或页面地址。
- 其他站长平台：[360 搜索](https://zhanzhang.so.com/) · [搜狗](https://zhanzhang.sogou.com/) · [神马](https://zhanzhang.sm.cn/) · [头条搜索](https://zhanzhang.toutiao.com/)。站点验证方式和提交权限以各平台后台为准。

网页发布生效后可运行 `python tools/indexnow.py index.html editor.html guide.html privacy.html`，仅保留本次有更新的文件名。[IndexNow](https://www.indexnow.org/faq) 会将通知共享给参与方，包括 Bing、Yandex、Naver、Seznam.cz、Yep 和 Amazon。根目录中与验证值同名的 `.txt` 文件必须公开。HTTP 200 表示收到通知，202 表示等待验证；是否收录由各搜索引擎决定。

首页预留一个自适应广告位，默认关闭。[查看广告位预览](https://moge.i-dz.com/?ads=preview#sponsor)只显示本地示意框。启用前请阅读 [Google AdSense 接入方案](docs/adsense.md)。本站的[隐私说明](privacy.html)可从首页底部访问。

## 问题与建议

可在 [GitHub Issues](https://github.com/52zi/52zi.github.io/issues/new) 提交问题，或发送邮件至 [brave.yhm@gmail.com](mailto:brave.yhm@gmail.com)。反馈打印问题时，请注明浏览器、纸张尺寸和缩放比例。

## 素材来源与许可证

墨格字帖的界面、排版和导出代码使用 [MIT 许可证](LICENSE)。首页样张节选自唐代孟浩然《春晓》。中英文编辑器中的纸船短文为本项目编写，示范如何在同一语境中练习“行走”和“银行”。

[设计调研](docs/ANALYSIS.md) 记录了参考的公开站点、开源项目和实现差异。随项目分发的拼音库和字体分别按下列原许可使用。古诗选自唐宋作品，题目和作者见 [practice.js](assets/shared/practice.js)。

[笔顺数据](vendor/strokes.js) 来自 [hanzi-writer-data 2.0.1](https://github.com/chanind/hanzi-writer-data)，源自 [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) 与文鼎字体（© 1999 Arphic Technology Co., Ltd.）。2026-12-19 仅提取有序笔画轮廓，默认八字独立加载，其余按码点拆为 [256 个压缩分片](vendor/strokes)，坐标与笔顺不变。该数据按 [Arphic Public License](vendor/ARPHICPL.TXT) 单独分发，不提供担保。再分发须保留原许可和修改声明。运行 `python tools/build_strokes.py` 可下载、校验并重新生成数据，也可在命令后指定本地 npm `.tgz` 包。发布及离线复制时须包含整个 `vendor/strokes/` 目录。

## 修改与检查

先读[目录与开发规范](docs/workflow.md)和[项目审计](docs/audit.md)。复制离线版时同时保留 `assets/` 与 `vendor/`。

- `tools/build_tools.py`：修改 `editor.html` 后运行 `python tools/build_tools.py`，同步更新五个独立工具页。每页直接加载对应练习，具有独立标题、说明和规范网址。
- `assets/editor/school.js`、`assets/i18n/school-messages.js`：口算出题、答案分页、控笔轨迹和课堂工具词典。
- `assets/editor/import.js`：表格在本机解析。读取 `.xlsx` 时按需加载 [read-excel-file 9.3.29](https://www.npmjs.com/package/read-excel-file/v/9.3.29) 的浏览器包。请随包保留 [read-excel-file](vendor/read-excel-file.LICENSE)、[fflate](vendor/fflate.LICENSE) 和 [saxen](vendor/saxen.LICENSE) 的 MIT 许可。
- `index.html`、`assets/site/home.css`：站点首页、样张和使用指南。
- `editor.html`、`assets/editor/style.css`：编辑区、预览区和打印样式。
- `assets/editor/app.js`：示例、设置、按模式保存草稿、校音和导出事件。
- `assets/shared/practice.js`：分年级词表、古诗、短语读音和笔顺数据加载。
- `assets/editor/layout.js`：注音、分词、描红、英文测宽、毫米分页。
- `assets/editor/paper.js`：生成每页 SVG，或把相同图元绘制到 Canvas 输出 PNG。
- `vendor/`：来自 npm 的 [pinyin-pro 3.29.5](https://github.com/zh-lx/pinyin-pro)（[MIT](vendor/pinyin-pro.LICENSE)）和 [@fontsource/andika 5.3.1](https://fontsource.org/fonts/andika) 的 Latin、Latin Extended 400 字重（[OFL 1.1](vendor/andika.LICENSE)）。分发时保留许可证。

运行自动化检查需要 Python：

```sh
python -m pip install -r tools/requirements.txt
python -m playwright install chromium
python tools/audit.py
python tests/smoke.py
python tests/lessons.py
```

Windows 上的 Chromium 离线检查覆盖表格导入、口算答案、拼音专项、控笔、空白纸、混排校音、两种默写、SVG/PNG 导出、低缩放翻页、万字文章调色、指定页打印、81 字跨两页 A4 PDF 及窄屏宽度。样张展示五种练习的第一页。尚未实测实体打印机。

## 多课选字

[生字练习](editor.html?type=lessons)支持粘贴自己的教材生字表（每行一课），也可勾选自编词表和古诗。按首次出现顺序提取汉字，追加时跳过已有字。生字、单字、词组、词表可循环铺满末页，重复行共享校音，不改原文。

内置[统编语文旧版](https://github.com/TapXWorld/ChinaTextbook/tree/master/小学/语文/统编版)一至六年级上下册写字索引，共 260 组、2,500 条，跨册去重后 2,486 字。只列有写字任务的分组，不含识字表和课文正文。请按课名和生字核对版本；新版或其他教材可每行一课粘贴。综合生字帖的自编例词覆盖一年级写字表，读音不符或无例词时留空。看拼音写汉字时隐藏例词和笔顺。

各年级上下册写字表印刷页码依次为：一年级 118（含园地）和 121–123；二年级 115–117 和 119–121；三年级 117–118 和 119–120；四年级 126–127 和 140–141；五年级 122–123 和 121–122；六年级 130–131 和 121。安装 `tools/requirements.txt` 后运行 `python tools/build_books.py 教材目录`，用本地二至六年级 PDF（如 `二上.pdf`）核对课号、目录、册内字数及重复字，重建 `assets/editor/writing-lists.js`。一年级及例词维护在 `assets/editor/schoolbook.js`。
