# 目录与开发规范

[文档中心](README.md) · [排版与导出原理](development.md) · [项目审计](audit.md)

## 第一次修改

从根目录双击 `editor.html`，输入「银行 行走」，确认两处读音可以分别调整。站点是普通 HTML、CSS 和经典脚本，浏览器执行时不需要构建。开发工具以 Python 3.12 验证，在仓库根目录执行：

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r tools/requirements.txt
python -m playwright install chromium
python tools/audit.py
```

已有可用 Chromium 时，可用 `$env:PLAYWRIGHT_EXECUTABLE` 指定浏览器可执行文件绝对路径。只做静态审计需要 `markdown-it-py`，不启动浏览器。若脚本激活受限，直接用 `.\.venv\Scripts\python.exe` 替代 `python`。

## 文件放在哪里

- 根目录：公开 HTML、`mark.svg`、`examples.pdf`、地图与站点验证文件。`CNAME`、`.nojekyll` 和站长验证文件保留原名。发布根目录公开可读，勿提交本地数据、会话或凭据。
- `assets/editor/`：`app.js` 管交互与草稿，`layout.js` 生成分页模型，`paper.js` 绘制，`import.js` 解析表格，`schoolbook.js` 放教材索引。`school.js` 也被工坊引用。
- `assets/learn/`：`learn.js` 管哈希路由、模板注册和打印，`learn-*.js` 管各类纸面内容，`dictionary.js` 管字典和复习本。
- `assets/shared/`：导航、语言切换、偏好、统计、练习数据和笔顺播放器。`assets/site/` 放首页样式和赞助位，`assets/i18n/` 放各入口词典。
- `vendor/`：第三方脚本、字体、数据和许可证。`tools/`：可复用的生成、审计和发布工具。`tests/`：按行为划分的回归脚本。`docs/`：指南源稿、研发文档和历史调研。临时实验放本机 `scratch/`。

## 修改规则

1. 使用 UTF-8；新资源名用小写英文和连字符。JS 延续两空格缩进，Python 四空格。用中文注释解释毫米换算、异步竞态等约束。避免整文件格式化和无关数据更新。
2. HTML 和动态 `script.src` 从页面位置解析，CSS `url()` 从样式表位置解析。例如 `assets/editor/style.css` 引用 `../../vendor/`。保持经典脚本的 `defer` 依赖顺序；不要依赖服务器重写或根绝对路径。修改共享资源时检索所有消费页及生成器，同步更新缓存版本。
3. 新编辑器模式用唯一 `type`，核对 `modes`、草稿恢复、`sync()`、分页与导出；新工坊模板登记 `modules` 和 `#id`。两者都要检查 `assets/shared/navigation.js`、相应词典、窄屏和后退。新增独立页面同时更新 canonical、`sitemap.txt`、`sitemap.xml`。
4. 用户输入优先用 `textContent`；拼 HTML 时逐项转义。练习正文不进 URL、日志或统计。草稿默认关闭，字典历史与偏好独立持久化。改变保存范围时同步更新隐私页、说明和恢复测试。

## 哪些文件要重建

- 修改 `editor.html` 或工具页元数据后运行 `python tools/build_tools.py`，一并提交 `excel.html`、`math.html`、`pinyin.html`、`pen.html`、`blank.html` 的变化。不要单改派生页。
- 修改 `docs/usage*.md` 或指南模板后运行 `python tools/build_guide.py` 并提交 `guide.html`。保留各语言首段链接格式。
- 仅更新字库时联网运行对应工具。`build_unihan.py` 和 `build_strokes.py` 分别准备字典和本字轮廓，再依次运行 `build_extra_strokes.py`、`build_stroke_order.py`。脚本都在 `tools/`，会改写 `vendor/`；复查来源、版本、许可证、缺字数量及分片缓存版本。更新固定摘要前先解释数据变化。

## 验收与发布

推送到 `main`、发起或更新 PR 时，[Site audit](../.github/workflows/audit.yml) 在 Ubuntu 上运行 `python tools/audit.py` 和 `python tests/unihan.py`，在 Windows 上独立运行 Chromium 回归。也可在 GitHub Actions 手动运行。工作流只读，不发布站点。若本地通过但远端失败，先核查漏提交的文件、路径大小写和生成页。涉及用户行为、兼容性或维护流程的变化，按日期倒序补充[更新记录](changelog.md)。

Windows 作业依次运行 `analytics.py`、`drafts.py`、`navigation.py`、`lessons.py`、`learn.py`、`strokes.py`、`smoke.py`。从仓库根目录用 `python tests/脚本名.py` 复现失败步骤。全字典遍历和历史限速对比仍按需手动运行。

Unihan 重建出现 `SHA-256 mismatch` 时按错误中的 URL 区分压缩包与许可证。核对 Unicode 官方版本和许可变化，审查新旧数据差异后才更新 `tools/build_unihan.py` 中对应摘要。不要直接采用异常响应的摘要。`tests/unihan.py` 使用模拟响应，不访问网络。

先运行 `python tools/audit.py`。按改动选择单个脚本，例如 `python tests/navigation.py`，逐项执行并记录结果：

- `navigation.py`：菜单、搜索、跨页及按需加载。`learn.py`：字典、工坊和 A4 PDF。
- `smoke.py`：编辑器导入、排版与导出。`lessons.py`：选课与综合字帖。`drafts.py`：刷新恢复和关闭清理。
- `strokes.py`：分片摘要、重试、过期请求和导出；`--network` 额外需要旧提交历史。`dictionary_audit.py`：逐字检查基本区。

提交前查 `git status -sb`、`git diff --cached --stat` 和 `git diff --cached --check`，确认源码、派生页和新增资源都已纳入。发布目标为 `origin/main`。发布后核对 [官网](https://moge.i-dz.com/) 的页面和实际引用路径，检查网络面板 404、手机菜单、编辑器预览和 PDF 页数。若线上仍旧，先比较远端提交、Pages 部署和 CDN 响应。需要回退时用 `git revert` 针对问题提交生成逆向提交，重新验证再发布，避免重写共享历史。
