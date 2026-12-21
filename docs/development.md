# 开发指南

[返回文档中心](README.md) · [开发规范与发布](workflow.md) · [优化评审](review.md)

## 运行与依赖

无需打包。直接打开 `index.html`，或在仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1`，访问 `http://127.0.0.1:8000/`。后者方便检查 HTTP 资源路径，不能代替离线验证。

首页 `index.html` 有独立样式和可选的[广告接入点](adsense.md)。`editor.html?type=article` 打开文章模板；`type` 只接受 `modes` 中已有的子类型，缺省或未知值回到汉字词组。链接中不包含用户输入的内容。

各页先由 `assets/shared/preferences.js` 设置首屏语言和主题，再按顺序加载对应的词典（`assets/i18n/site-messages.js` 或 `assets/i18n/editor-messages.js`）及 `assets/shared/interface.js`。界面静态文案以简体中文为键，也可在纯文本元素上指定 `data-msg`。动态文案用 `t('文案 {n}',{n})`，原文、手工标题和拼音均不作为翻译键。深色界面样式在 `assets/shared/preferences.css` 的 `@media screen` 内。

编辑器 `editor.html` 随后用 `defer` 顺序加载 `vendor/pinyin-pro.js`、`assets/shared/practice.js`、`assets/editor/layout.js`、`assets/editor/paper.js`、`assets/editor/app.js`。`Practice`、`Layout` 和 `Paper` 是普通脚本中的顶层常量；`assets/editor/app.js` 用立即执行函数封装界面状态。使用相对路径，兼容本地文件和 GitHub Pages 项目子路径。第三方版本及许可证见[依赖说明](../README.md#素材来源与许可证)。

## 一次编辑如何到达打印页

草稿：`assets/editor/drafts.js` 必须先于 `app.js` 加载。`bindDraftStorage` 负责按页面路径保存、关闭清理、恢复和提示。`app.js` 的 `snapshotDrafts` 提供待保存数据，`restoreDrafts` 校验后恢复。添加选项时考虑旧草稿缺少字段的情况，运行 `python tests/drafts.py` 检查兼容性。

```text
原文修改 edit() ──────────────┐
设置变化 sync() ──────────────┼─→ update() → Layout.paginate() → model
校音 parsePinyin() / 单字确认 ┘                                  │
                              ┌──────────────────────────────────┘
                              ├─→ preview() → Paper.render(..., true)
                              ├─→ 当前页 SVG → 序列化或 Paper.png()
                              └─→ beforeprint → 选中范围的 SVG → #printout
```

### 状态归属

| 状态 | 所在位置 | 更新规则 |
|---|---|---|
| `source`、`options`、`fixes` | `assets/editor/app.js` 的 `drafts`，以 `variant:preset` 为键 | 各子类型、各词表与诗作独立；原文变化清空 `fixes`；「恢复默认」替换当前 `options`。 |
| `pageSettings` | `assets/editor/app.js` | 四边距和页眉、页码等开关共享。标题文字属于 `options.title`。 |
| `model` | `Layout.paginate()` 返回值 | 根据当前原文、设置快照和已确认的读音生成。临时的无效校音不会替换它。 |
| `page`、`zoom`、`viewMode` | 页面状态及预览下拉框 | 页索引从 0 开始，显示时加 1。`zoom=0` 表示自动适宽。 |

### 字音对与编辑

`annotate()` 先取 `pinyinPro.pinyin(source, {type:'all'})` 的全文结果。`银行行走` 的两个「行」分别在 `id=1` 和 `id=2`，可对应 `háng` 与 `xíng`。`id` 是注音结果中的位置，不能用汉字本身作键，也不要用原文的 UTF-16 字符偏移替代。描红副本保留原 `id`。

| 函数 | 约定 |
|---|---|
| `Layout.syllable(value, tone)` | 规范化单个音节。去调保留 `ü`；不负责判断音节是否存在。 |
| `Layout.checkedSyllable(value)` | 两个手工校音入口共用。校验单音节拼写和调号位置，返回带调音节或 `null`。 |
| `Layout.plainPinyin(tokens, tone)` | 按原始 token 顺序输出校音框和复制文本。 |
| `Layout.parsePinyin(value, tokens, tone, fixes)` | 对照原字音对解析，成功返回 `{changes: Map}`；失败返回错误模板 `{error: string, params?: object}`，不提交部分结果。 |
| `Layout.paginate(o, source, fixes)` | `o` 是 `{...options, ...pageSettings}`，`fixes` 为 `Map<number,string>`。返回 `tokens`、`pages` 和几何信息。 |
| `Paper.render(model, page, interactive=false)` | 返回独立 SVG。预览开启交互；导出和打印使用默认值。 |
| `Paper.png(svg)` | Promise 返回 PNG Blob，浏览器编码失败时可能为 `null`。只支持本项目的 SVG 图元子集。 |

### 一行有哪些数据

`model.pages[页][行]` 是单元数组；空数组表示空行。`perPage` 是最多能容纳的物理行数，不代表该页一定有这么多内容行。

| 分支 | 行数据中的关键字段 | 坐标 |
|---|---|---|
| `article` 阅读版 | `text, py, id, x, span, latin` | `x` 为变宽字音对的中心，`span` 是占用宽度。 |
| `square` 方格版 | `text, py?, id?, trace?` | 列号 `i` 的中心为 `(i + 0.5) × size`，无需另存 `x`。 |
| `strokes` 方格版 | `paths, step?` | 范字含原文与注音；步骤格引用相同轮廓，`step` 从 1 开始。将 1024 单位字面中心 `(512,388)` 映射到格心并翻转纵轴。 |
| 其余四线格 | `text, size, offset, trace?` | `offset` 为相对行左端的位置；`size` 为该文本的毫米字号。 |

## 核对 A4 分页

`assets/editor/app.js` 中 `setPaper()` 将纸型与方向转换成毫米宽高，写入 `pageSettings.paper`、预览宽高比和打印 `@page`。`assets/editor/layout.js` 按该尺寸分页，`assets/editor/paper.js` 从同一快照生成 SVG，并按其 `viewBox` 换算 PNG 像素。文章字号用 `pt × 25.4 / 72` 换算。下面以默认 A4 纵向的词组模板为例：

```text
可用宽 = 210 − 左 15 − 右 15 = 180 mm
列数   = floor(180 / 18) = 10
行距节拍 pitch = 方格 18 + 拼音区 18 × 0.42 + 行间距 3 = 28.56 mm
内容高 = 297 − 上 15 − 下 15 − 页眉 14 − 页码 6 = 247 mm
行数   = floor((247 + 3) / 28.56) = 8，末行不需要额外行间距
```

启用「插入空行」时先按 `floor(8 / 2) = 4` 行原文切页，再为每行追加空行。空输入也生成一页。扩展纸型或滑块范围时，必须确保 `cols` 和 `capacity` 始终大于 0，否则切行或分页循环不能前进。

`?type=copy` 直接打开文章的 `copy` 排版。`copyCols` 为 0 时以 `copySize` 的毫米数排整格，否则按列数反算实际格宽。只在排版快照里覆盖格宽和练习方式，返回普通格子时仍沿用原设置。中英文抄写以 `1 + copyTraces + copyBlanks` 行为一组；整组放不下时优先保留原文并提示。描红副本从换行后的单元生成，沿用原文的校音 id。

## 更新课堂工具

`assets/editor/school.js` 生成题目和控笔曲线。口算题保存在当前草稿的 `options.problems` 中，改变运算、数值上限、题数或换题时更新。答案页复用题页的行数据。`assets/editor/import.js` 在弹窗内读取工作表，只在确认后用 `edit()` 更新原文。表格文件和导入预览不保存。开启本页草稿后，确认导入的原文、有效校音及题目可进入当前标签页的 `sessionStorage`。

`excel.html`、`math.html`、`pinyin.html`、`pen.html`、`blank.html` 共用 `editor.html`。修改模板或 `tools/build_tools.py` 后执行 `python tools/build_tools.py` 并提交生成文件。`assets/i18n/school-messages.js` 需在页面词典之后、`assets/shared/interface.js` 之前执行。

## 更新多语言使用指南

修改 `docs/usage.md` 和 `docs/usage.<语言代码>.md`。第一段依次链接文档中心、文章示例和 PDF 样张。运行 `python -m pip install markdown-it-py` 后，在仓库根目录执行 `python tools/build_guide.py`，将生成的 `guide.html` 与 Markdown 一起提交。仅更新指南需要此步骤；网页本身不依赖 Python 或在线翻译服务。

## 性能和页码约定

- 笔顺通过 `Practice.load(source)` 按需加载，`Practice.ready(source)` 判断当前输入是否完成；`Practice.paths` 非空仅代表已有部分缓存。默认八字约 7 KB，其余按 Unicode 码点低八位加载固定编号分片；同片并发合并、成功缓存、失败可重试。加载完成仅刷新仍匹配原草稿与原文的请求。URL 不携带原文，但分片编号仍可被服务器观察。
- 笔顺专项验证：`python tests/strokes.py`；追加 `--network` 对固定旧提交与当前版本进行 5 Mbps / 80 ms 限速比较，需要完整 Git 历史。已有练习检查可单独运行 `python tests/smoke.py --practice`。浏览器路径可通过 `PLAYWRIGHT_EXECUTABLE` 指定。
- 2026-12-19 Chromium 本机对比：默认八字的笔顺数据从 12,654,617 字节降为 7,251 字节，驻留字数从 9574 降为 8；5 Mbps / 80 ms 冷启动从 22.80 秒降至 1.54 秒。此为单次受控测量，包含页面其他资源；实际速度取决于缓存、网络与设备。全库规范化内容 SHA256 保持一致，测试固定该摘要防止分片丢字或改笔。
- `annotate()` 只缓存最近一次注音的原文和基础字音对。人工读音以副本覆盖，不改写基础缓存；翻页和纯样式调整不需要重新注音。
- 颜色、格线类型等走 `repaint()`：先更新导出快照，再用 `requestAnimationFrame` 合并同一帧的可见页绘制。影响测宽、位置、分页的设置必须走 `update()` 或 `sync()`。
- `alignScroll()` 记录程序滚动后浏览器实际接受的偏移量。仅在用户继续滚动时用视口位置更新当前页。导出在等待字体之前锁定模型和页索引。
- `printRange()` 把用户输入的闭区间 3–5 转换为零基半开区间 `[2,5)`。`beforeprint` 仅绘制所选页面，保留模型中的页数；`afterprint` 释放图元和任务。未设置任务的 Ctrl+P 默认使用所有页。

## 修改入口与验证

- **增加设置**：在 `editor.html` 的 `#options` 内添加控件，`id` 与 `defaults()` 的键一致。滑块后紧跟 `output`，在 `sync()` 里补单位、显隐规则，最后在布局或绘图层消费该值。
- **增加子类型**：在 `modes` 中加全局唯一的键和四项文案；检查 `sync()`、`paginate()` 和对应行生成函数。避免把子类型键复用到另一个一级类型，否则会共享草稿。
- **改格线或字体**：验证预览、SVG、PNG、PDF 四种结果。PNG 回放路径、文字、行组平移和笔画填充矩阵；新增 SVG 图元时同步扩展 `Paper.png()`。替换 Andika 还要校准 `ruledRows()` 的 x 高比例。
- **改滚动**：`.previewPage` 空框维持所选纸张比例；`pageStep()` 读取实际高度和容器的 `row-gap`。不要按已挂载的 SVG 数量推算总页数。

从仓库根目录执行以下检查。Python 用于生成、审计和测试，安装依赖和浏览器时需要联网。

```sh
python -m pip install -r tools/requirements.txt
python -m playwright install chromium
python tools/audit.py
python tests/smoke.py
```

[现有测试](../tests/smoke.py) 会在离线 Chromium 打开本地文件，核对混排、校音、跨页、导出、窄屏以及[评审中的回归场景](review.md)。实际打印机的尺寸和教材字形仍需人工检查。
