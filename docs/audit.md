# 项目审计 · 2026-12-20

[文档中心](README.md) · [后续开发流程](workflow.md)

基线 `8526d55`。检查发布结构、生成链、资源引用、存储与外部脚本、数据完整性和部分浏览器行为。按影响列出后续工作。

## 需要跟进

1. **中：第三方统计与编辑区共用执行环境。** `assets/shared/analytics.js` 在正式域加载百度脚本，关闭自动事件并按 canonical 上报。第三方脚本仍可访问当前页 DOM 和同源存储。是否限制统计页面范围需单独决定。下方的模拟检查不能证明第三方脚本运行后的行为。
2. **中：旧资源引用。** 路径迁移后，旧 HTML 缓存或第三方直接引用原根目录脚本可能出现 404；公开页面 URL 保持原样。发布后复查页面实际引用及响应。
3. **低：教材和实体打印仍需抽检。** 轮廓摘要只能证明数据一致。组合示意不等于教材校核字形，A4 PDF 不代表打印机实际缩放。按[清单](TODO.md)保留实物测量记录。

## 已处理和复查依据

- 2026-12-21：`python tests/analytics.py` 在 Chromium 内模拟正式域的 10 个页面和本地编辑器。9 页请求百度脚本，工坊和本地编辑器未请求。统计队列只提交规范路径，拦截到的外部请求未携带测试查询参数或合成正文。测试用空脚本响应，未向外部发送数据。Site audit 新增独立 Windows Chromium 作业，含此检查。

- 更正：`tools/build_extra_strokes.py` 原本就按 `BLOBS` 校验简繁两份 Git blob。初审漏看了加上 Git 对象头再计算摘要的判断。后续审查按下载、验证、解析、写入顺序逐个核对，并用失败样本验证。
- `tools/build_unihan.py` 已固定 Unicode 17.0 压缩包及许可证的 SHA-256。实取官网数据在临时目录构建，`unihan.js`（844,210 字节）和 `unihan.LICENSE`（1,995 字节）均与 `6e57269` 逐字节一致。`python tests/unihan.py` 覆盖压缩包变动、许可证变动、缺字三种失败，均保留旧输出。两个文件分别替换，不保证系统中断时同时完成。
- [Site audit](../.github/workflows/audit.yml) 在干净检出中检查静态站点及字库异常处理。运行结果见 [Actions](https://github.com/52zi/52zi.github.io/actions/workflows/audit.yml)。该检查独立于 Pages 部署。

- 根目录 29 个自有 JS/CSS 按五类迁移，原 `docs/` 的六个 Python 工具统一归入 `tools/`。调研和待办归入 `docs/`。保留站点验证文件。275 个数据文件对照基线，规范化换行后仅生成器路径注释不同。
- 旧 `tests/strokes.py` 的限速对照只从旧提交读取四个文件，余下请求可能引用当前版本。现在从旧页面提取脚本、样式与字体并加载同一修订；缺失资源返回 404。`python tests/strokes.py --network` 验证 9,574 字摘要、离线渲染、重试、SVG/PNG 和两版加载。5 Mbps / 80 ms 单次测量旧版 23.50 秒、当前 1.81 秒，不能归因于本次目录调整。
- `python tests/learn.py` 离线查字、复习本、11 个模板、A4 PDF 通过。`assets/` 秘密扫描唯一告警位于 `shared/practice.js:74`，对应汉字范围判断，按误报处理。扫描不覆盖历史提交或外部服务。
- 开发指南已更正可选草稿的保存范围。`assets/editor/app.js` 使用 `sessionStorage`，`assets/learn/dictionary.js` 使用 `localStorage`，共享设备需分别处理。
- `python tools/audit.py` 核对两个地图、页面 canonical、静态资源大小写、CSS 字体、Markdown 相对路径，在临时目录重建六页并比较。它不检查外链可用性、锚点、JS 动态加载和实际排版。相应行为需选用[专项回归](workflow.md)。
