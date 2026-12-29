# 《潮汐：临湾港》（PortSim）商店提审与多端上架手册

> 对应版本：`v1.4.3`（`1.8.0-x1.68`）· 全平台零后端、零追踪 SDK、纯离线可玩  
> 本文档提供 **itch.io HTML5 / 桌面便携版** 与 **TapTap H5 / PC 试玩版** 的一键复制文案、参数、合规声明与物料映射。  
> **Mac mini 一键下载**：直接下载 GitHub Release 最新版附加的 `PortSim-TapTap-XHS-Kit.zip`（内含 `01-TapTap上架物料/`、`02-小红书首发图文包/` 与 `03-itch.io上架物料/` 三目录、`cover-630x500.png`、`cover-1260x1000-2x.png` 与 `butler-push.sh`，由 `npm run build:store-kit` 自动打包并通过零隐私泄露审计）。

---

## 1. 直接上传的发行包路径

| 平台 | 文件 | 大小 | 说明 |
| --- | --- | ---: | --- |
| **itch.io HTML5（浏览器直玩）** | `.local/itch/PortSim-1.8.0-itch-html5.zip` | ~`5.54 MiB` | `npm run build:itch` 生成；相对路径 + 19 段离线语音 + 7 懒加载分包 |
| **TapTap H5（移动端/PC Web）** | `.local/taptap-h5/PortSim-1.8.0-taptap-h5.zip` | ~`5.54 MiB` | `npm run build:taptap` 生成；已自动通过 6 项合规审计 + `verify:mobile` 实包真机视口验证 |
| **桌面便携版（macOS / Linux / Windows）** | `.local/desktop-portable/PortSim-1.8.0-desktop-portable.zip` | ~`5.55 MiB` | `npm run build:desktop-kit` 生成；免安装、内置独立启动器与持久化存档目录 |
| **离线单文件典藏包** | `PortSim-1.8.0.zip` | ~`5.18 MiB` | `npm run build` 生成；`index.html` + `voices/` 双文件即开即玩 |
| **宣发图集与物料包** | `.local/taptap-xhs-kit/PortSim-TapTap-XHS-Kit.zip` | `17.26 MB` | 含 Icon、横幅 Banner、5 张实机图与 6 张 3:4 竖图（零身份信息泄露） |

> 注：以上 4 个游戏发行 ZIP 均可直接从 [GitHub Releases 最新版](https://github.com/QinGuo/PortSim/releases/latest) 下载。

---

## 2. itch.io 上架配置（HTML5 + Desktop Download）

- **Title**：`PortSim: Tide of Linwan (潮汐：临湾港)`
- **URL Slug**：`portsim-tide-of-linwan`
- **Short description / tagline**：
  - EN: `A cozy yet sharp 3D harbor-governance sim: balance automated cranes, power grids, and a warm morning breakfast street over 26 weeks.`
  - CN: `在自动化潮汐下治理一座海湾小镇：26 周内权衡无人码头、独立电网与清晨早餐铺的灯火。`
- **Classification / Genre**：`Games` / `Simulation` / `Strategy`
- **Kind of project**：`HTML`（勾选 `This file will be played in the browser`，上传 `PortSim-1.8.0-itch-html5.zip`）
- **Embed options（推荐参数）**：
  - Viewport dimensions：`960` × `600`（最低 `800×540`）
  - Frame options：✅ `Mobile friendly` · ✅ `Automatically start on page load` · ✅ `Fullscreen button`
  - **SharedArrayBuffer support**：⬜ 关闭（本工程纯单线程 WebGL 2，零 COOP/COEP 限制，兼容性最佳）
- **Additional downloads**：上传 `PortSim-1.8.0-desktop-portable.zip` 并勾选 macOS / Linux / Windows，备注为 “Portable Launcher (no installer)”。
- **Tags**（最多 10 个）：`city-builder`, `strategy`, `simulation`, `3d`, `cozy`, `narrative`, `management`, `short`, `singleplayer`, `threejs`
- **Languages**：`Chinese (Simplified)`, `Chinese (Traditional)`, `English`（右上角 `🌐` 一键切换，零首屏加载成本）
- **Long Description（可直接粘贴）**：

```markdown
**PortSim: Tide of Linwan** is a tactile 3D miniature harbor city-builder & civic-dilemma game built in WebGL 2 / Three.js.

- **6-Week Prologue + 20-Week Standard Run + Act IV Epilogue (26 Weeks)**: Guide four distinct coastal wards—Old Port, Academy Bay, South Shore, and East Quay—through heatwaves, typhoons, cloud outages, and the Week 20 *Cradle Protocol* referendum.
- **Four Distinct Act IV Regimes**: *Constant-Temp Custody*, *Self-Rule Foundry*, *Deferred Negotiation*, and *Dual-Grid Coexistence*—plus 6 Bay Mutators, 2 Scenarios, a 4-City Campaign, and an endless Sandbox.
- **People Remember Your Choices**: Follow Old Zhou (night-shift dockworker), Ah Tang (breakfast-stall owner), and Lin Lan (substation engineer) along real street paths with daily household ledgers and offline MP3 voice narration (19 clips).
- **100% Offline & Private**: Zero accounts, zero ads, zero telemetry. Transfer progress anytime with compact `PS1:` save codes or `.json` backups.
- **Built-in Languages**: Simplified Chinese, Traditional Chinese, and English (toggle anytime from the title bar).
```

---

## 3. TapTap H5 / PC 试玩提审配置

- **游戏名称**：`潮汐：临湾港`（副标题：`PortSim · 26 周海湾治理`）
- **包体上传**：`.local/taptap-h5/PortSim-1.8.0-taptap-h5.zip`（`< 10 MiB` 门禁已过；相对路径、`viewport-fit=cover`、零外部 CDN、19 段离线语音均已通过 `taptap-audit.json` 与 `verify:mobile` 实包审计）
- **一句话简介（≤ 40 字）**：`在海雾与自动化浪潮间，守住老街清晨那盏亮着的早餐灯。`
- **类型标签**：`模拟经营` · `策略` · `城市建造` · `剧情` · `单机` · `独立游戏` · `低多边形`
- **横竖屏兼容**：支持竖屏单手浏览/建造（`393×852` / `412×915`）与横屏宽幅沙盘（`844×390` 及桌面 `1440×900`）
- **隐私与合规声明（可直接复制）**：
  - 本作**纯前端离线运行**，无账号登录、无内购充值、无广告 SDK、无第三方统计/埋点、无位置/通讯录/相册等敏感权限调用。
  - 所有存档均仅保存于用户设备本地浏览器 `localStorage`，玩家可自主导出/导入 `PS1:` 存档码或 `.json` 文件，卸载/清空站点数据即完全删除。
- **素材映射（解压 `.local/taptap-xhs-kit/PortSim-TapTap-XHS-Kit.zip`）**：
  - 图标 / Icon：包内方形港湾灯塔 Icon
  - 横幅 Banner：包内宽幅封面 Banner
  - 商店实机图：包内 5 张实机截图（涵盖首页、港口、早餐街、夜景、第四幕）
  - 社区 / 小红书竖图：包内 6 张 3:4 图卡

---

## 4. 提审前自检清单（已通过）

- [x] `npm run build:taptap` 6/6 合规审计（`taptap-audit.json`）
- [x] `npm run build:itch` 打包完成（`5.54 MiB`）
- [x] `DISPLAY=:0 npm run verify:mobile` 实包验证：
  - iOS iPhone 15 Pro (`393×852@3x`)：零溢出、触控切三语、`voices/welcome_harbor.mp3` `HTTP 200` + `206` Range、Web Audio 可用
  - Android TapTap WebView (`412×915` 竖屏 + `844×390` 横屏)：零溢出、双指缩放与拖动稳定、`grid_aging` 提前预警可见
  - itch.io 沙盒 `<iframe>` (`960×640`)：Canvas 满幅渲染、可开局、零跨域/控制台报错
- [ ] 待你手动操作：在 itch.io / TapTap 开发者后台上传对应 ZIP 与图片并点击发布（平台审核需账号本人操作）。
