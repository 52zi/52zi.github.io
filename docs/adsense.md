# 首页 Google AdSense 接入方案

[返回文档中心](README.md) · [首页](../index.html) · [配置文件](../assets/site/home-sponsor.js) · [隐私说明](../privacy.html)

**当前状态：关闭。** 已指定站点主机名 `moge.i-dz.com`，尚未配置广告账号、广告单元或同意管理平台（CMP）。默认页面不向 Google 请求广告，也不展示空白广告框。上线分成网站审核、同意管理和广告投放三个步骤。

## 1. 页面与位置

[打开广告位预览](https://moge.i-dz.com/?ads=preview#sponsor)，或在本地打开 `index.html?ads=preview#sponsor`。预览只展示示意框，实时标出可用宽高，不会请求真实广告。桌面最大宽 970 px、最小高 90 px；窄屏宽度跟随正文，最小高 100 px。实际广告高度由自适应单元决定。脚本加载失败或广告单元返回 `unfilled` 时，广告区域会收起。

| 页面 | 设计 |
|---|---|
| `index.html` | 使用指南与常见问题之间放一个标有「广告」的自适应展示单元，桌面优先横幅。与导航、下载、开始制作按钮分开。 |
| `editor.html`、打印和导出 | 不引入广告脚本。编辑器只接收模板名，练习原文、姓名和校音信息不传给广告服务。 |
| `privacy.html`、本地文件 | 不请求广告。 |

建议先做单个手动广告位，保持 AdSense 后台的自动广告关闭，避免插屏、锚定或自动插入的额外单元。使用 AdSense 的广告单元报告查看可见度和收入；不要为提高点击率把广告伪装成模板或下载入口。

## 2. 网站审核与 GitHub Pages

1. `52zi/52zi.github.io` 是组织主页仓库，首页位于 `https://moge.i-dz.com/`。能否添加站点以 AdSense 后台为准。
2. 在 [AdSense → 网站](https://support.google.com/adsense/answer/12169212) 添加站点。推荐用后台生成的 [Meta 标签验证](https://support.google.com/adsense/answer/7584263)，放到实际站点首页的 `<head>`，避免在审核阶段提前发起广告请求。确认站点内容和隐私说明可公开访问并申请审核。
3. 按后台提供的内容在仓库根目录发布 [ads.txt](https://support.google.com/adsense/answer/12171612)。部署后检查 `https://moge.i-dz.com/ads.txt` 能直接读到正确的发布商行。
4. 站点状态为 [Ready](https://support.google.com/adsense/answer/12170222) 后，创建名为 `moge_home_guide` 的[自适应展示广告单元](https://support.google.com/adsense/answer/9274025)，记录发布商 ID 和广告位 ID。公开代码只使用这两个公开标识，不需要登录密钥。

## 3. 同意管理与受众

- 先确定站点实际受众和投放地区。涉及面向儿童的内容时，参考 [Google 年龄限制处理](https://support.google.com/adsense/answer/3248194)，在投放前配置适当的站点或请求标记。未完成评估时保持关闭。
- 针对欧洲经济区、英国和瑞士等地区，核对 [Google 认证 CMP 要求](https://support.google.com/adsense/answer/13554116)。根据部署地区接入适用的同意管理服务，提供管理及撤回选择的入口。上线前将实际使用的服务、联系人、用途和选择方式更新到 `privacy.html`。
- 当前脚本只暴露许可后的加载入口，本身不是 CMP。选用能在广告脚本之前独立工作的 CMP，按其文档判断许可。拒绝、状态未知或 CMP 不可用时不调用加载入口。撤回后由 CMP 更新选择并让页面重新加载，避免沿用已经加载的广告脚本。

## 4. 启用与回退

编辑 `assets/site/home-sponsor.js` 顶部的 `config`：

| 字段 | 含义 |
|---|---|
| `host` | 正式站点的精确主机名，例如 `zitie.example.com`，不含协议、端口和路径。 |
| `client` | 后台提供的 `ca-pub-` 加 16 位数字。 |
| `slot` | 展示广告单元的数字字符串 `data-ad-slot`。 |
| `enabled` | 其余配置及同意流程就绪后改为 `true`。 |

让 CMP 的站点适配脚本在 `assets/site/home-sponsor.js` 之后初始化，在首次读取和后续更新同意结果时，仅在确认允许请求广告的分支调用 `window.loadMogeAd?.()`。**只改 `enabled` 不会投放广告**。入口校验域名及 HTTPS，每次打开首页最多加载一次，不自动刷新广告。

用浏览器网络面板核对：本地、测试域名和未授权状态不请求 AdSense；授权成功后只有首页初始化一个广告位；手机宽度下广告不遮挡正文。不要点击自己的广告。需要暂停时将 `enabled` 改回 `false` 并重新部署。

参考：[广告展示位置](https://support.google.com/adsense/answer/1282097) · [自适应参数](https://support.google.com/adsense/answer/9183460) · [AdSense 合作规范](https://support.google.com/adsense/answer/48182)。
