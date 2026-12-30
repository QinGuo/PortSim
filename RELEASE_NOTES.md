# 《潮汐：临湾港》（PortSim）`v2.0.0-alpha.2`（`1.8.0-x1.72` · 2026-12-30 纯简体中文全程语音版）发行说明

> **版本标签**：`v2.0.0-alpha.2`（构建号 `1.8.0-x1.72` · **彻底移除 `i18n` 多语负担 + 58 段全游戏离线中文语音对白（13 位角色声线 + 默认开启「自动语音对白」与实时字幕）+ 杂志排印与沉浸决策模式 + 1.5 秒周结昼夜流逝 + 四轨立体声交互式 OST + 全 9 设施 3D 精模与海港街头微景 + 24 项《临湾晨报》微事件 + 免费 Web 序章 Demo 双轨**）  
> **更新日期**：`2026-12-30`  
> **构建主机**：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）  
> **交付性质**：七轨全备 + 本地全套包体校验完成（离线单文件 / 线上 PWA / 独立 Web 序章 Demo / itch.io H5 / TapTap H5 / 便携桌面端 / 三目录商店上架与小红书图集包；待授权后推送至 GitHub Release 与 Pages）

---

## 1. 交付产物与校验值（SHA-256）

| 产物 | 路径 | 字节数 | Gzip / 包体 | SHA-256 | 说明 |
| --- | --- | ---: | ---: | --- | --- |
| 离线单文件构建 | `dist/index.html` | `5,605,773 B` | `~2.54 MiB`（gzip） | `3d96480a4c74aa1dccc9f395e5269df4dcb5dd100cf76a846a5bceb5de293465` | 内联全部 JS/CSS、4 件 GLB（含升级版全 9 设施 `harbor_craft.glb`）、22 张 Retina WebP、**58 段 `20kbps` 离线中文语音兜底**与内联 SVG 灯塔 favicon |
| 线上分包流式 PWA 构建 | `dist-web/`（GitHub Pages） | 入口 `4,918 B` | `2.31 kB`（入口） | `5472f5891e4f223ed0b934962670aa4a62bfa9626e098680f9826385df028e14` | 首屏 JS **`1,447.24 kB`**（距 `1.48 MB` 留出 **`32.8 kB`** 裕量）；**6 个纯按需懒加载分包**（零提前 `modulepreload`，`voices-inline` 100% 懒加载） |
| 独立免费序章 Demo 包 | `.local/demo/PortSim-Prologue-Demo.zip` | `8,323,112 B` | `7.94 MiB` | `954ec5aac2adc1517db371fed49d641db311147ae640aad6c04c4155e7a20d28` | `PORTSIM_DEMO=1` 独立构建，含全套 58 段中文语音，聚焦六周序章（全 19 分支全程配音）+ 实机短片 + 完整版愿望单/桌面端导流卡 |
| 高码率外挂中文语音与多轨原声 | `voices/*.mp3`（58 个）+ `audio/*.mp3`（4 个） | `4,581,984 B` + `808,293 B` | `4.37 MiB` + `789 KiB` | — | **19 段核心 `96kbps` + 39 段剧情对白 `64kbps`**（24 kHz 单声道）+ 4 轨相位锁定立体声 OST/Foley（HTTP `200`/`206` Range，离线自动回退内联语音与合成器） |
| 独立发行压缩包 | `PortSim-1.8.0.zip` | `7,958,215 B` | `7.59 MiB` | `05271d5e08c23869da1b2f421db37c0c641340150de6fddf261698e33c03e95f` | 含 `index.html` + `voices/`（58 个中文 MP3）+ `audio/`（4 轨 OST/Foley） |
| itch.io HTML5 内嵌包 | `.local/itch/PortSim-1.8.0-itch-html5.zip` | `8,322,989 B` | `7.94 MiB` | `eb8239e78f2d10c10c86c045dc5ca6d1b93e0485bfd871b87c13e31d4b9fa3b1` | 已通过 `verify:mobile` 沙盒 `<iframe>` `960×640` 实包验收 |
| TapTap H5 合规提审包 | `.local/taptap-h5/PortSim-1.8.0-taptap-h5.zip` | `8,322,989 B` | `7.94 MiB` | `36b62183e410b882cfec546144e4d429a75141e007968370d8ce8d90c9c418a5` | **`7.94 MiB < 10 MiB`**（留出 `2.06 MiB` 裕量），已通过全套合规审计（`voices=58`）+ `verify:mobile` iOS/Android 触控与语音 `200+206` 实包验收 |
| 跨平台便携桌面端 ZIP | `.local/desktop-portable/PortSim-1.8.0-desktop-portable.zip` | `8,326,976 B` | `7.94 MiB` | `f28f71baad0b226152bb124bb263639778aec5929a05b307bc16c198100b69bf` | Tauri v2 (`2.0.0-alpha.1`) 脚手架审计通过（`voices=58, stems=4`）+ 内置 macOS / Linux / Windows 无边框 `1440×900` 启动器（`--smoke-test` 验证网页/语音/多轨 `200`） |
| 三目录统一商店上架包 | `.local/taptap-xhs-kit/PortSim-TapTap-XHS-Kit.zip` | `44,765,693 B` | `42.69 MiB` | `de0f1eeb57b6924ef9ab471d87042d89d9f4cb54ad47b5b5fcebb60ba800891b` | 含 `01-TapTap上架物料/`、`02-小红书首发图文包/` 与 `03-itch.io上架物料/`（35 项，零隐私泄露审计通过） |

校验命令（Linux / macOS）：

```bash
sha256sum dist/index.html PortSim-1.8.0.zip
# macOS: shasum -a 256 dist/index.html PortSim-1.8.0.zip
```

---

## 2. 启动方式

1. **线上即玩（GitHub Pages）**：打开 [https://qinguo.github.io/PortSim/](https://qinguo.github.io/PortSim/)（经 `npm run deploy:pages` 发布 `dist-web/` 至 `gh-pages`，首次加载二进制 `.glb` 与分包 JS/CSS，缓存友好；CI 自动部署模板已备于 `docs/ci.workflow.yml`）。
2. **零安装离线直玩**：双击打开 `dist/index.html`，或解压 `PortSim-1.8.0.zip` 后打开其中的 `index.html`（需支持 WebGL 2 的现代浏览器；无 WebGL 2 或上下文丢失时支持降级至全新二维地图 `<canvas>`）。
3. **局域网 / HTTP 预览**（推荐跨设备或避免部分浏览器对 `file://` 的存储限制）：
   ```bash
   python3 -m http.server 18826 --bind 0.0.0.0 --directory dist
   ```
   浏览器访问 `http://127.0.0.1:18826/`（或局域网 / Tailscale 地址）。更新版本后请在 Mac/桌面端按 `Cmd + Shift + R` / `Ctrl + Shift + R` 强制刷新。
3. **跨设备续玩与调试提示**：
   - 浏览器本地存档绑定来源（Origin）与文件路径。可在首页「选择模式」或暂停菜单点击「💾 存档备份与跨端续玩」，使用 `PS1:` 存档码或 `.json` 备份文件在电脑、手机与新浏览器间离线迁移进度。
   - 调试参数仅在 URL 查询串显式携带时生效（例如 `?guide=1`、`?seed=42`），默认正常游玩保持随机事件与标准体验。

---

## 3. 本版内容范围（`GDD.md` 09 & 11–14 全闭环 + `x1.26–x1.42` 演进）

### 六种可玩航程（实时三维首页航程大厅）

| 模式 | `mode` | 规模 / 时长 | 定位 | 存档键 |
| --- | :---: | --- | --- | --- |
| 临湾港的六周 | `-1` | 单港区 12 格 · 6 周 | 新手首推 · 五分钟教学序章（含 `1/5–5/5` 交互引导、平行回放、时代追问、战报分享） | `portsim-v1` |
| 二十周标准局 | `0` | 四港区 48 格 · 20 周 | 完整主线（市长引导 `intro + 1/4–4/4`、法典四流派、灾害预警、三户账本、听证会、五次危机取证链与两难推演、公投四路回溯与 6 篇街头尾声） | `portsim-city-1-0` |
| 云端断供 | `1` | 四港区 48 格 · 8 周 | 专题挑战（外城公共云停云前守住医院接诊） | `portsim-city-1-1` |
| 就业转型 | `2` | 四港区 48 格 · 8 周 | 专题挑战（自动化浪潮下兼顾居民收入 ≥85 与 4 家老店） | `portsim-city-1-2` |
| 四城战役 | `3` | 4 章 × 10 周（共 40 周） | 临湾市 → 北辰城 → 星河洲 → 晴沙港连续远航委托 | `portsim-city-1-3` |
| 自由沙盒 | `4` | 四港区 48 格 · 无限周数 | 1800 初始资金，自由补款与科技开关，无强制公投 | `portsim-city-1-4` |

### 已闭合里程碑

- **画质重制任务 A–D 与自适应护航（`GDD.md` 第 09 节 / `x1.6–x1.7`）**：阿棠早餐铺精模、四铺差异化与三种早晨营业状态、17 骨共用骨架人物通勤、全城地标精模、`512²` 微表面 PBR、`DXT5_1024` Trim Atlas、HalfFloat `2×/4×` MSAA、半分辨率 GTAO + 10 步接触阴影、隔海三城 3D 天际线与四档画质低帧率自动降档看门狗。
- **远期一至五全部闭环（`GDD.md` 第 14 节，5/5）**：五次危机完整取证链与 6 段证词原声、社区算力配额与学徒工坊试船、三城六维合同证据与退出锁、六篇街头尾声插画与 3D 现场物件、三类跨季传承。
- **剧场化叙事、选址直觉与双轨气泡（`x1.22–x1.24`）**：3 秒精简战报与 `🎥 去街上看这一幕`（`返回战报`）、选址微角标与零重烘 3D 正交弧线 + 跨区 `试放` 条、AI 主动提案与街头双轨微气泡。
- **极简菜单、市长主线、社会形态罗盘与终局回溯（`x1.26–x1.41`）**：
  - 全局角色/时间/货运量词统一为 **`市长` / `周` / `箱`**（`1 箱 = 10 产值`），显性展示产值分配与就业→老街留灯因果链；
  - 极简主菜单、`960×600` 高清开场简报、三幕主线与第 7/14 周自动幕间旁白（`106` / `107`）；
  - 教学建造/科技/法典利弊分析（`portsim-build-coach-v1`）、Web Audio 海港拟音与微旋律（`portsim-music-v1`）、序章晋升回响（`portsim-prologue-grad-v1`）；
  - AI 社会症候诊断、四大治港流派法典、六大社会形态罗盘、五次危机两难推演、终局答卷卡与公投四路平行回溯；
  - `1.8.0-x1.41` 移除冗余手动口述卡片/文字稿与重复按钮，进入序章或主线 `intro` 直接自动播报开场口述（`WELCOME_VOICE_ID = 100`）。
- **临湾市四城区辨识度与二维环湾海岬大地图（`x1.43–x1.45`）**：
  - `x1.43` 重构旧港、学园湾、南岸、东堤四套主题、水体、植被、海角信标与 2D 兜底图差异化；
  - `x1.44` 上线四区同屏实时设施挂载、`全`/`M` 全城总览鸟瞰、带座数城区浮标与顺滑飞掠切区；
  - `x1.45` 将直线排布重构为二维马蹄形环湾海岬大地图（`112×96`，四城区各异朝向环绕中心深水内海，弧形跨河铁路、环湾西路公园道、红钢斜拉跨海大桥与环湾渡轮相连），彻底替换共享矩形背板与 4× 复制高架为四套异构街区肌理（中央港区裁剪差异 `85.52%–92.03%`，首页与序章 9 机位 SxS 全 `0.0%`）。
- **五大游戏性支柱与悬浮战术直控舱（`x1.46` · `apex.ts` / `tide.ts`）**：
  - 6 大空间连携阵型（配 3D 阵型光环与成阵预览提示）、四区异构专精与跨湾 3D 能量/交通动脉（台风封桥时东堤需双独立电网海底互备）；
  - 7 类可选限时远洋船期订单与 4 项市长急令（含 `工坊连夜扩建` 同周二建与 `机房液冷超频`）；
  - 《摇篮》AI 3 份糖衣炮弹契约与委托棘轮耦合度（凭《独立审计》/《人工演练》低价无阵痛合法接管，永久 `+5` 自主权）；
  - 右栏 `⚡` / 快捷键 `T` 展开非模态悬浮 `<div id="sandboxDeck">` 战术直控舱；
  - 5 大市长出身宪章、种子化动态潮汐灾害日历、`四城战役` 四章专属法则与独立持久化 8 枚勋章墙（`portsim-medals-v1`）。默认均衡态保持精确零数值增量，`119/119` 单测与 9 机位 SxS `0.0%` 全部通过。

### `1.8.0-x1.42` 移动端体验加固、无障碍字幕与跨端存档（Package 1 + 2）

- **双指捏合缩放（`gestures.ts` / `harbor.ts`）**：多点触控中点锚定捏合缩放（`1.0×–4.8×`），抬起单指时自动重锚防止视角跳变，并设置 `260 ms` 捏合后防误点击保护窗口。
- **WebGL 上下文丢失恢复与二维降级（`daylight.ts` / `optics.ts` / `harbor.ts` / `main.ts`）**：监听 `webglcontextlost` / `webglcontextrestored`，丢失时暂停帧循环并弹出恢复提示条，恢复时重建 4 张 HDR PMREM 天空目标、失效化光学/反射/阴影贴图并重绘；支持一键点击「切换二维简图」挂载全新 2D `<canvas>` 绘制。
- **顶层浮动自动口述字幕 `CC`（`voices.ts` / `audio.ts` / `index.html` / `style.css`）**：`#voiceCaption[popover="manual"]` 仅在音频播放时显现（`pointer-events: none`，零 `<button>`/`<img>`/`<aside>`），随进度分句切换（`welcome_harbor` 采用三段切分，其余按句长比例切分），暂停菜单可独立开关（`portsim-cc-v1`）。
- **无冲突桌面端快捷键（`shortcuts.ts` / `main.ts` / `governor.ts`）**：支持 `1–4`、`R`、`H`/`0`、`+`/`=`、`-`/`_`、`V`、`L`、`Z`/`Ctrl+Z`/`Cmd+Z`、`Space`（仅无交互元素聚焦时）与 `?`，绝不劫持 `Tab`、`Escape` 或浏览器刷新/重做组合键，输入框与弹窗期间自动禁用。
- **零后端离线存档备份与迁移（`save-transfer.ts` / `home.ts` / `main.ts` / `governor.ts`）**：导出/导入 `PS1:<base64url>` 存档码与 `.json` 备份文件，严格白名单（含各模式存档、序章晋升记录、跨季传承与上次模式），损坏或非法数据严格拒绝且不改动现有 `localStorage`。
- **分层硬件 GPU 校验脚本（`tools/verify-gpu.mjs` / `package.json`）**：新增 `npm run verify:fast`（5 套核心与 x42 回归）与 `npm run verify:gpu`（21 套全量 GPU 回归），非侵入式注入 Radeon 780M ANGLE OpenGL 参数。

---

## 4. 内置资产清单

### 三维运行资产（`art/runtime/`，Blender 5.3 导出）

| 文件 | 原始大小 | 内容 |
| --- | ---: | --- |
| `ah_tang_shop.glb` | `471,312 B` | 阿棠早餐铺及 4 铺样板（`L0/L1/L2`、卷帘门/雨棚/招牌/蒸汽） |
| `harbor_characters.glb` | `111,404 B` | 17 骨共用骨架人物（老周/阿棠/住户）及递袋动画 |
| `harbor_landmarks.glb` | `276,464 B` | 住宅退台、电站、算力站、灯塔、八角滨海亭等地标精模 |
| `harbor_craft.glb` | `465,360 B` | 全城 25 件零贴图倒角烘焙 AO 精模（全 9 可建造设施精模拉齐/3 电站/3 信标/4 住宅/船队/风电） |

### 百炼 Retina 视觉插画（紧凑 WebP data URI，共 22 张）

- **开场主图（`banners.ts` `INTRO_HERO_BANNER`，`960×600`，1 张）**：`128,131` 字符。
- **危机事件与公投横幅（`banners.ts` `BANNERS`，`800×450`，9 张）**：JSON `453,020` 字符（5 次危机 + 4 项公投决议）。
- **街头尾声插画（`banners.ts` `EPILOGUE_BANNERS`，`800×450`，6 张）**：JSON `182,635` 字符（全部 6 篇街头尾声）。
- **主要人物头像（`portraits.ts` `PORTRAITS`，`256×256`，6 张）**：JSON `71,516` 字符（老周、小满、阿棠、唐姨、林岚、林伯）。

### 本地离线中文原声（`voices.ts` + `art/runtime/voices/*.mp3`，`Qwen3-TTS-12Hz-1.7B-VoiceDesign`，24 kHz 单声道，共 58 段 · 13 位角色声线）

| 分组 | 编号范围 | 段数 | 码率档位 | 覆盖场景 |
| --- | :---: | ---: | --- | --- |
| 取证证词 | `0..5` | `6` | `96 kbps` 外挂 + `20k` 内联 | 第 8 / 11 / 14 / 17 / 18 周五次危机现场取证证词（林岚、林伯、《摇篮》、站长、学徒、老周） |
| 开场口述与三户自述 | `100..103` | `4` | `96 kbps` 外挂 + `20k` 内联 | 开场港湾总述（`welcome_harbor`，三段实测字幕切分 `[0.31, 0.73, 1.01]`）+ 三户沿街走访自述（老周/阿棠/林岚） |
| 公投交锋与三幕/摇篮/第四幕 | `104..112` | `9` | `96 kbps` 外挂 + `20k` 内联 | 第 20 周公投交锋、第 7/14 周转场旁白、《摇篮》契约与断连警告、第 21 周第四幕旁白、老周渡口证词与小满归港独白 |
| 序章全分支对白 | `200..218` | `19` | `64 kbps` 外挂 + `20k` 内联 | 100% 覆盖 `stories.ts` 六周序章全部 19 条简报/科技/周报/终局/平行回放分支（含少年小满、唐姨、阿棠、老周、林岚） |
| 市民听证请愿 | `220..222` | `3` | `64 kbps` 外挂 + `20k` 内联 | 100% 覆盖老周夜班培训、阿棠街坊客流、林岚独立审计三份市民请愿陈述 |
| 双市民冲突听证与地图冲突点 | `230..237` | `8` | `64 kbps` 外挂 + `20k` 内联 | 100% 覆盖 4 组双市民正反辩论与地图冲突现场（含陈老板等新增角色声线） |
| 主线剧情补全对白 | `240..242` | `3` | `64 kbps` 外挂 + `20k` 内联 | 第 4 周早班渡轮危机陈情（`crisis0_ferry`）、第 20 周公投《摇篮》发言（`vote_cradle_call`）、第四幕体制 0 穹顶广播（`act4_cradle_dome`） |
| 街头尾声朗读 | `250..255` | `6` | `64 kbps` 外挂 + `20k` 内联 | 100% 覆盖《昂贵的自由》至《数字附庸》全部 6 篇街头尾声 |

> 外挂中文语音包总计 **`4,581,984 B`（`4.37 MiB`）**，全 58 段 `20 kbps` 离线兜底合集在 `dist-web/` 中按需懒加载（`0 B` 首屏成本），离线单文件 `dist/index.html` 中直接内联支持无网播放。原始高采样 WAV 保留在本地 `.gitignore` 忽略目录 `art/source/voices/` 中。

---

## 5. 自动化测试与画质验收矩阵（Radeon 780M 实机）

- **单元测试（`npm test`，Node `24.22.3`）**：**`171/171 PASS`**（含 `v2.1` 58 段中文全程语音与零 `i18n` 不变量校验、20 局快速蒙特卡洛冒烟、第四幕语音/声景及 `PB1-` 校验）。
- **蒙特卡洛平衡性巡检（`npm run verify:balance`）**：**`360` 局 `9,360` 周**（`11.05 s`），**`0` 崩溃 / `0` NaN / `0` 软锁 / `360/360` 第 20 周公投账本不可变**。
- **全套打包构建（`build` / `build:web` / `build:demo` / `build:itch` / `build:taptap` / `build:desktop-kit` / `build:store-kit`）**：**全部 PASS**（`tsc --strict` 零错误；`dist-web/` 首屏 JS `1,447,237 B < 1.48 MB`，6 个懒加载分包零 `modulepreload`；TapTap H5 / Demo / itch.io / 便携桌面端均 **`7.94 MiB < 10 MiB`**，Linux `--smoke-test` 与 0-PII 商店包审计全过）。
- **Radeon 780M GPU 实机回归（`DISPLAY=:0`）**：`ga-v100-soak-check`（**`58/58` 中文语音 `HTTP 200+206`**、`homeFps=55.6`、4 移动端视口零溢出）、`v2-apex-leap-check`（6 视图+4 轨 OST `200/206`+58 语音+Demo CTA 实测）、`x59-apex-four-pillars-check`、`forensic-voice-check`、`tutorial-check`、`verify:mobile`（iOS `393×852@3x` / Android / itch `<iframe>` 实包验收）、`verify:playtest`（跨 6 模式 `geometries=111 / textures=23` 零泄漏）、`verify:fast` 及全 9 机位 SxS（`size_mismatch: 0.0`, `luma_diff -0.1..+0.1`）**全部 PASS**。

---

## 6. 浏览器本地存储（`localStorage`）键清单

| 键名 | 所属模块 | 是否纳入 `PS1:` / `.json` 备份 | 用途 | 清理/重置说明 |
| --- | --- | :---: | --- | --- |
| `portsim-v1` | `main.ts` / `home.ts` | ✅ | 六周序章存档（含旧 `72 箱` 兼容） | 重开或清除浏览器站点数据 |
| `portsim-city-1-0` … `portsim-city-1-4` | `governor.ts` / `home.ts` | ✅ | 标准局、两项专题、四城战役与自由沙盒独立存档（含 `act4` / `evo` / `fieldOps` / `apex` / `cradleOps` / `civic` / `storylets` 子对象深度校验） | 各模式互不覆盖 |
| `portsim-last-mode` | `home.ts` | ✅ | 首页「继续旅程」记录 | 随切换航程自动更新 |
| `portsim-prologue-grad-v1` | `main.ts` / `governor.ts` | ✅ | 序章晋升路线回响记录 | 独立于主线存档数值 |
| `portsim-legacy-v1` | `legacy.ts` | ✅ | 远期五跨季传承归档 | 空白新档零影响，支持手动清除 |
| `portsim-medals-v1` | `tide.ts` | ✅ | 9 枚市长勋章墙解锁记录（含隐藏勋章 `烛火守夜`） | 纳入备份与严格校验 |
| `portsim-campaign-fleet-v1` | `campaign-voyage.ts` | ✅ | 四城战役跨章舰队与传承特权 | 纳入备份与严格校验 |
| `portsim-quality` | `controls.ts` | — | 画质档位偏好（`0` 节能 / `1` 均衡 / `2` 高画质 / `3` 极致） | 本机设备硬件偏好 |
| `portsim-assets` | `shop.ts` | — | 早餐铺精模 / 回退模型偏好 | 独立于游戏存档 |
| `portsim-tutorial-v1` | `tutorial.ts` | — | 新手引导完成与跳过偏好 | 独立于游戏存档 |
| `portsim-build-coach-v1` | `build-coach.ts` | — | 教学期建设/科技/法典分析弹窗开关 | 暂停菜单「重新开启引导」自动恢复 |
| `portsim-music-v1` | `audio.ts` | — | 自适应配乐与海港声景开关 | 独立于人声静音 |
| `portsim-cc-v1` | `audio.ts` | — | 顶层浮动语音字幕 `CC` 开关（默认开启，`"0"` 为关闭） | 可在暂停菜单随时切换 |
| `portsim-autovoice-v1` | `audio.ts` | — | **全程自动语音对白**开关（默认开启，`"0"` 为关闭） | 可在序章与标准局暂停菜单一键切换 |
| `portsim-immersion-v1` | `immersion.ts` | — | 沉浸推演模式开关（隐藏精确公式与一键处方，默认关闭） | 可在危机/法典页头或暂停菜单切换 |

> `PS1:` 存档码与 `.json` 备份仅导出白名单内通过校验的进度槽位（不包含本机画质、音效或字幕偏好）。

---

## 7. `1.0` 正式版（GA）放行门槛

在将本 `v1.0.0-rc3` 构建升级为正式 `v1.0.0` 前，尚需完成以下**外部人工验收项**（见 [外部试玩与多端验收包](docs/PLAYTEST_KIT.md)，绝不以自动化测试替代或伪造真人数据）：

1. **5 名真人双盲判读测试**：使用已生成的 `.local/playtest/three-mornings-blind-sheet.png` 在未见标签条件下完成判读，核对营业店数、停业店定位与夜班/住户客流辨识率。
2. **新手首玩理解与节奏校准**：观察 3–5 名新玩家在不看文档情况下完成六周序章（目标 `3–5 min`）与进入二十周标准局首周（目标 `15–20 min` 全程节奏）的卡点。
3. **多平台与移动端 10 分钟真机压测**：覆盖 macOS Safari/Chrome、iOS Safari、Android Chrome 及微信/小红书内置 WebView 的 WebGL 2 加载、双指捏合缩放、切后台恢复/二维降级、真机温升/发热降频、低帧率自动降档看门狗与全部 **16 段离线 MP3** + 浮动字幕 `CC` 解码播放。

> 若以上三项无阻塞性缺陷，即可零改动或经微调后升格为 `v1.0.0` 正式版。

## 关联文档

- 玩家打印速查卡：[QUICK_REFERENCE.md](docs/QUICK_REFERENCE.md)
- 外部试玩与多端验收包：[PLAYTEST_KIT.md](docs/PLAYTEST_KIT.md)
- 完整策划交接书：[GDD.md](GDD.md)
- 版本与回归历史：[CHANGELOG.md](CHANGELOG.md)
