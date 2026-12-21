# 墨格字帖文档

## [使用与打印 · User guide](https://moge.i-dz.com/guide.html)

[简体中文](usage.md) · [繁體中文](usage.zh-TW.md) · [English](usage.en.md) · [日本語](usage.ja.md) · [한국어](usage.ko.md) · [Español](usage.es.md) · [Français](usage.fr.md) · [Tiếng Việt](usage.vi.md)

## 项目文档

[版本更新记录](changelog.md)

新开发者先读[目录与开发规范](workflow.md)，再按任务查[开发指南](development.md)。[本次项目审计](audit.md)记录当前风险、验收依据与复查方法。

| 要做的事 | 从这里开始 |
|---|---|
| 把课文变成拼音读物、描红纸或默写题 | [使用与打印](usage.md) · [五页样张](../examples.pdf) |
| 修改页面控件、排版或导出 | [开发指南](development.md) |
| 核对已知问题，选择下一项工作 | [优化评审与复现步骤](review.md) · [待办清单](TODO.md) |
| 了解参考网站及技术选型 | [调研记录](ANALYSIS.md) |
| 本地运行、发布 GitHub Pages、了解许可 | [项目首页](../README.md) · [MIT](../LICENSE) |
| 配置首页广告、验证域名和了解隐私要求 | [AdSense 接入方案](adsense.md) · [隐私说明](../privacy.html) |

**本地运行**：下载并解压整个项目，再用 Chrome 或 Edge 打开根目录的 `index.html`。不要只下载一个 HTML 文件，拼音库、字体和脚本都在同一项目中。

**开发入口**：按 `editor.html` 的脚本顺序读代码，用一组容易核对的输入 `银行 行走` 跟踪两次「行」的读音。先看 `assets/editor/layout.js` 如何分配位置，再看 `assets/editor/paper.js` 如何把位置带到纸面，最后看 `assets/editor/app.js` 如何接收校音操作。
