# 《潮汐：临湾港》（PortSim）`v2.0.0-alpha.1`（`1.8.0-x1.71` · 2026-12-29 公开预览版）发行说明

> **版本标签**：`v2.0.0-alpha.1`（构建号 `1.8.0-x1.71` · **杂志排印与沉浸决策模式 + 1.5 秒周结昼夜流逝 + 四轨实录质感立体声交互式 OST + 全 9 设施 3D 精模与海港街头微景 + 24 项动态涌现《临湾晨报》微事件 + 四城战役专属法令 + 第四语言日语 `ja` + 免费 Web 序章 Demo 双轨 + 英/日配音降级链路**）  
> **更新日期**：`2026-12-29`  
> **构建主机**：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）  
> **交付性质**：七轨全备 + 六件套 Release（离线单文件 / 线上 PWA / 独立 Web 序章 Demo / itch.io H5 / TapTap H5 / 便携桌面端 / 三目录商店上架与小红书图集包）

---

## 1. 交付产物与校验值（SHA-256）

| 产物 | 路径 | 字节数 | Gzip / 包体 | SHA-256 | 说明 |
| --- | --- | ---: | ---: | --- | --- |
| 离线单文件构建 | `dist/index.html` | `4,984,567 B` | `~2.22 MiB`（gzip） | `964b55c0a58a161d453f7bce64d5bfd62c88ca08364656efa2b7124d6cc39fce` | 内联全部 JS/CSS、4 件 GLB（含升级版全 9 设施 `harbor_craft.glb`）、22 张 Retina WebP、19 段 `20kbps` 离线 MP3 兜底与内联 SVG 灯塔 favicon |
| 线上分包流式 PWA 构建 | `dist-web/`（GitHub Pages） | 入口 `4,920 B` | `2.31 kB`（入口） | 随 `npm run deploy:pages` 同步 | 首屏 JS **`1,434.92 kB`**（距 `1.48 MB` 留出 **`45.1 kB`** 裕量）；**7 个纯按需懒加载分包**（零提前 `modulepreload`） |
| 独立免费序章 Demo 包 | `.local/demo/PortSim-Prologue-Demo.zip`（Release 资产） | `6,640,381 B` | `6.33 MiB` | `bc22fbcd5d6fd307606947ad69330e5bbb15e40782b92ad93ce4d8fe71f5e378` | `PORTSIM_DEMO=1` 独立构建，聚焦六周序章 + 实机短片 + 完整版愿望单/桌面端导流卡 |
| 高码率外挂语音与多轨原声 | `voices/*.mp3`（19 个）+ `audio/*.mp3`（4 个） | `3,344,256 B` + `808,243 B` | — | — | `128kbps` 语音包 + 4 轨相位锁定立体声 OST/Foley（HTTP `200`/`206` Range，支持 `voices/{en,ja}/` 三级降级与离线合成器兜底） |
| 独立发行压缩包 | `PortSim-1.8.0.zip`（Release 资产） | `6,268,857 B` | `5.98 MiB` | `b6010bcd0396d59e91660688b1d62fb073a3051d0becb8b2e93040cecd4a26c7` | 含 `index.html` + `voices/`（19 个 MP3）+ `audio/`（4 轨 OST/Foley） |
| itch.io HTML5 内嵌包 | `.local/itch/PortSim-1.8.0-itch-html5.zip`（Release 资产） | `6,640,253 B` | `6.33 MiB` | `a5b58ab5cc53bcc6abe45474544df1f39cdc797ba07a4f5b51d711f4cc9c5520` | 已通过 `verify:mobile` 沙盒 `<iframe>` `960×640` 实包验收 |
| TapTap H5 合规提审包 | `.local/taptap-h5/PortSim-1.8.0-taptap-h5.zip`（Release 资产） | `6,640,253 B` | `6.33 MiB` | `b6985abe7f8326c85a950d894305f1b9a7eda0c2692e2b5aded3019f0dfa8c84` | `< 10 MiB`，已通过 6 项合规审计 + `verify:mobile` iOS/Android 触控实包验收 |
| 跨平台便携桌面端 ZIP | `.local/desktop-portable/PortSim-1.8.0-desktop-portable.zip`（Release 资产） | `6,643,936 B` | `6.34 MiB` | `e5a2d8e9433c005ea088aafb2b6f6b6e7f3391a06e11747428e21fd91501c04c` | Tauri v2 (`2.0.0-alpha.1`) 脚手架审计通过 + 内置 macOS / Linux / Windows 无边框 `1440×900` 启动器（`--smoke-test` 验证网页/语音/多轨 `200`） |
| 三目录统一商店上架包 | `.local/taptap-xhs-kit/PortSim-TapTap-XHS-Kit.zip`（Release 资产） | `39,717,178 B` | `37.88 MiB` | `9102e1c166415c3758b7ca75089c195843b75e1c5196a8d832acf59f4cc2fc5d` | 含 `01-TapTap上架物料/`、`02-小红书首发图文包/` 与 `03-itch.io上架物料/`（零隐私泄露审计通过） |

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
| `harbor_craft.glb` | `413,780 B` | `x1.49` 全城 25 件零贴图倒角烘焙 AO 精模（9 设施/3 电站/3 信标/4 住宅/船队/风电） |

### 百炼 Retina 视觉插画（紧凑 WebP data URI，共 22 张）

- **开场主图（`banners.ts` `INTRO_HERO_BANNER`，`960×600`，1 张）**：`128,131` 字符。
- **危机事件与公投横幅（`banners.ts` `BANNERS`，`800×450`，9 张）**：JSON `453,020` 字符（5 次危机 + 4 项公投决议）。
- **街头尾声插画（`banners.ts` `EPILOGUE_BANNERS`，`800×450`，6 张）**：JSON `182,635` 字符（全部 6 篇街头尾声）。
- **主要人物头像（`portraits.ts` `PORTRAITS`，`256×256`，6 张）**：JSON `71,516` 字符（老周、小满、阿棠、唐姨、林岚、林伯）。

### 本地离线原声（`voices.ts` + `art/runtime/voices/*.mp3`，`qwen3-tts-voicedesign`，24 kHz 单声道，共 19 段）

| 分组 | 编号 | 文件 ID | 角色声线 | 时长 | F0 中位数 | `128k` 外挂 | `20k` 内联兜底 |
| --- | :---: | --- | --- | ---: | ---: | ---: | ---: |
| 取证证词 | `0` | `day8_linlan` | `linlan_vd_v1` | `8.0 s` | `183.6 Hz` | `127,488 B` | `15,936 B` |
| 取证证词 | `1` | `day11_elder_auth` | `elder_lin_vd_v1` | `13.5 s` | `106.1 Hz` | `216,576 B` | `27,072 B` |
| 取证证词 | `2` | `day11_bot_withdraw` | `cradle_ai_vd_v1` | `10.5 s` | `188.4 Hz` | `167,808 B` | `20,976 B` |
| 取证证词 | `3` | `day14_keeper` | `station_keeper_vd_v1` | `10.2 s` | `81.3 Hz` | `163,584 B` | `20,448 B` |
| 取证证词 | `4` | `day17_apprentice` | `apprentice_vd_v1` | `8.2 s` | `123.6 Hz` | `131,712 B` | `16,464 B` |
| 取证证词 | `5` | `day18_oldzhou` | `oldzhou_vd_v1` | `10.6 s` | `103.0 Hz` | `169,728 B` | `21,216 B` |
| 背景口述 | `100` | `welcome_harbor` | `linlan_vd_v1` | `26.2 s` | `203.7 Hz` | `418,944 B` | `52,368 B` |
| 三户自述 | `101` | `cast_zhou` | `oldzhou_vd_v1` | `11.1 s` | `91.0 Hz` | `177,024 B` | `22,128 B` |
| 三户自述 | `102` | `cast_tang` | `ahtang_vd_v1` | `7.0 s` | `258.2 Hz` | `112,128 B` | `14,016 B` |
| 三户自述 | `103` | `cast_lin` | `linlan_vd_v1` | `8.3 s` | `209.7 Hz` | `132,864 B` | `16,608 B` |
| 公投交锋 | `104` | `vote_oldzhou` | `oldzhou_vd_v1` | `7.5 s` | `81.8 Hz` | `120,192 B` | `15,024 B` |
| 公投交锋 | `105` | `vote_passenger` | `ferry_passenger_vd_v1` | `3.7 s` | `193.4 Hz` | `58,368 B` | `7,296 B` |
| 幕间旁白 | `106` | `act2_week7` | `linlan_vd_v1` | `11.2 s` | `175.3 Hz` | `179,328 B` | `22,416 B` |
| 幕间旁白 | `107` | `act3_week14` | `linlan_vd_v1` | `11.4 s` | `203.7 Hz` | `182,400 B` | `22,800 B` |
| 《摇篮》契约 | `108` | `cradle_pact_offer` | `cradle_ai_vd_v1` | `12.8 s` | `178.4 Hz` | `204,288 B` | `25,536 B` |
| 《摇篮》警告 | `109` | `cradle_unplug_warn` | `cradle_ai_vd_v1` | `11.9 s` | `201.4 Hz` | `190,464 B` | `23,808 B` |
| 第四幕旁白 | `110` | `act4_week21` | `linlan_vd_v1` | `10.4 s` | `200.2 Hz` | `166,272 B` | `20.3 KB` |
| 第四幕证词 | `111` | `act4_crisis_zhou` | `oldzhou_vd_v1` | `13.4 s` | `96.7 Hz` | `215,040 B` | `26.2 KB` |
| 小满归港独白 | `112` | `epilogue_xiaoman` | `xiaoman_adult_vd_v1` | `13.1 s` | `222.2 Hz` | `210,048 B` | `25.6 KB` |

> `welcome_harbor` 三段字幕边界由实测波形静音谷自动标定为 `[0.31, 0.73, 1.01]`。原图与原始 WAV 仅保留在本地 `.gitignore` 忽略目录 `art/source/{textures,portraits,banners,voices}/` 中。

---

## 5. 自动化测试与画质验收矩阵（Radeon 780M 实机）

- **单元测试（`npm test`，Node `24.22.3`）**：**155/155 PASS**（`839.6 ms`，新增 `x1.58` 第四幕语音/声景/四变体清晨小景与 `PB1-` 只读快照往返及篡改拦截单测）。
- **双模式构建与 Pages 发布（`npm run build && npm run build:web && npm run deploy:pages`）**：**PASS**（`tsc --strict` 零错误；离线单文件 `dist/index.html` `4,732,692 B` + `PortSim-1.8.0.zip` `5,389,041 B`；线上分包 `dist-web/index.html` `4,918 B` + 首屏 JS `1,460,230 B` + 懒加载 `tang-shop` / `tang-film` / `voices-inline` 零多余 `modulepreload` + 19 个 `128kbps` MP3）。
- **Radeon 780M GPU 回归与性能（`DISPLAY=:0`）**：`x58-all-improvements-check.mjs`（并入 `tools/verify-gpu.mjs` `full` 档共 **34 套脚本**）**PASS**（`tangNightFps=55.3`、`posterDims=1080×1440`、`pbCodeLen=68`、`mobileOverflow=0`）；`npm run verify:fast` **5/5 PASS**（`191.2 s`）；14 套定向 GPU 回归 **14/14 PASS**（含 `rc3-release-x55-check`、`shop-check`、`forensic-voice-check`、`coach-act-voice-x34-check`、`act4-x52-check`、`bubbles-check`、`placement-check`、`cohesion-x51-check`、`apex-gameplay-x46-check`、`apex-check` `Bloom 0.0003% / 0.0076%`、`节能 25.6 / 均衡 51.2 / 高画质 55.6 / 极致 55.6 FPS`、`tang-film-check`、`third-door-check`、`camera-layout-check`、`CHECK_SHARE=1 smoke.mjs`）；9 机位 SxS `size_mismatch: 0.0`（`早餐街 2.33%` / `斑马线 2.35%` / `全景夜晚 0.36%`）。
- **盲测与宣发物料**：已刷新无标签 3 张早晨街景盲测图 `.local/playtest/three-mornings-blind-sheet.png`（`2796×812`）并经人工读图复核四店招牌檐口清晰可辨。

---

## 6. 浏览器本地存储（`localStorage`）键清单

| 键名 | 所属模块 | 是否纳入 `PS1:` / `.json` 备份 | 用途 | 清理/重置说明 |
| --- | --- | :---: | --- | --- |
| `portsim-v1` | `main.ts` / `home.ts` | ✅ | 六周序章存档（含旧 `72 箱` 兼容） | 重开或清除浏览器站点数据 |
| `portsim-city-1-0` … `portsim-city-1-4` | `governor.ts` / `home.ts` | ✅ | 标准局、两项专题、四城战役与自由沙盒独立存档（含 `act4` / `evo` / `fieldOps` / `apex` / `cradleOps` / `civic` 子对象深度校验） | 各模式互不覆盖 |
| `portsim-last-mode` | `home.ts` | ✅ | 首页「继续旅程」记录 | 随切换航程自动更新 |
| `portsim-prologue-grad-v1` | `main.ts` / `governor.ts` | ✅ | 序章晋升路线回响记录 | 独立于主线存档数值 |
| `portsim-legacy-v1` | `legacy.ts` | ✅ | 远期五跨季传承归档 | 空白新档零影响，支持手动清除 |
| `portsim-medals-v1` | `tide.ts` | ✅ | 8 枚市长勋章墙解锁记录 | `x1.55` 起纳入备份与严格校验 |
| `portsim-campaign-fleet-v1` | `campaign-voyage.ts` | ✅ | 四城战役跨章舰队与传承特权 | `x1.55` 起纳入备份与严格校验 |
| `portsim-quality` | `controls.ts` | — | 画质档位偏好（`0` 节能 / `1` 均衡 / `2` 高画质 / `3` 极致） | 本机设备硬件偏好 |
| `portsim-assets` | `shop.ts` | — | 早餐铺精模 / 回退模型偏好 | 独立于游戏存档 |
| `portsim-tutorial-v1` | `tutorial.ts` | — | 新手引导完成与跳过偏好 | 独立于游戏存档 |
| `portsim-build-coach-v1` | `build-coach.ts` | — | 教学期建设/科技/法典分析弹窗开关 | 暂停菜单「重新开启引导」自动恢复 |
| `portsim-music-v1` | `audio.ts` | — | 程序化海港微旋律开关 | 独立于人声静音 |
| `portsim-cc-v1` | `audio.ts` | — | 自动口述浮动字幕 `CC` 开关（默认开启，`"0"` 为关闭） | 可在暂停菜单随时切换 |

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
