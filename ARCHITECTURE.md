# 《潮汐：临湾港》（PortSim）技术架构与性能评估

> 基线版本：`1.8.0`（本地交接标签 `v1.8.0-handover`）  
> 评估环境：X1 Lite（`AMD Ryzen 7 255` + `AMD Radeon 780M Graphics`）  
> 评估日期：`2026-12-19`

---

## 1. 硬件、操作系统与开发环境基线

| 项目 | 实测规格 / 版本 |
| --- | --- |
| 主机 / 型号 | `x1-lite` / Micro Computer (HK) EliteMini Series (`MGF8BSW`) |
| 操作系统 | Fedora Linux 45 (KDE Plasma Desktop Edition), Kernel `7.3.8-300.fc45.x86_64` |
| CPU | `AMD Ryzen 7 255 w/ Radeon 780M Graphics`（8 核 16 线程，最高 4.97 GHz，AVX-512） |
| GPU / 驱动 | `AMD Radeon 780M`（`radeonsi, phoenix, ACO`, Mesa `26.2.7`, OpenGL `4.6` / GLES `3.2`） |
| 显存 / 统一内存 | 专用可见 VRAM `2048 MB`（统一内存架构总可用 `16968 MB`），系统内存 `29 GiB` |
| 磁盘空间 | `/dev/nvme0n1p3` 共 `929G`，可用 `318G` |
| Node.js / npm | `v24.22.3` / `11.19.1` |
| 浏览器 | Google Chrome `158.0.8127.88` |
| 3D / 图像 / 音视频 | Blender `5.3.0`、Python 3 + Pillow `12.3.0`、FFmpeg、`zip`/`unzip` |
| 核心依赖（锁版本） | `three@0.180.0`、`typescript@5.9.3`、`vite@7.3.8`、`vite-plugin-singlefile@2.3.4`、`playwright-core@1.66.1` |
| 待按需补充工具 | `gltfpack` / `@gltf-transform/cli` / `toktx`（当前系统未预装，可在项目内用 Node 24 按需引入） |

---

## 2. 代码结构与模块分工（31 个 TypeScript 模块）

项目采用零后端、纯前端 TypeScript + Three.js + WebGL 2 + Vite 单文件架构，支持离线 `file://` 直接打开运行，保留二维 Canvas 降级模式。

| 分层 | 核心模块 | 职责与边界 |
| --- | --- | --- |
| **六天挑战规则与界面** | `game.ts`、`main.ts`、`replay.ts`、`challenge.ts`、`stories.ts`、`tutorial.ts` | 核心规则（`read`/`build`/`advance`/`parallel`）、本地存档、1080×1440 战报、分享链接 `#port=`、角色短句、世界观图文指南与双模式非遮挡分步教学引导。存档键：`portsim-v1`；教学偏好键：`portsim-tutorial-v1` |
| **标准局、专题与沙盒** | `society.ts`、`governor.ts`、`hazards.ts`、`sites.ts` | 四区 48 格经济/算力/电力/科研/危机/公投（`economy`/`settle`/`tally`/`surface`）、地形加成、气象预警、四城战役与自由沙盒。存档键：`portsim-city-1-0..4` |
| **市民家庭、听证与跟随** | `families.ts`、`family-view.ts`、`council.ts`、`council-view.ts`、`walks.ts`、`follow.ts` | 三户人家账本、三份请愿与罢工/罢市/停研、人物日间/跨日行程与镜头跟随 |
| **三维场景与程序化建模** | `harbor.ts`、`models.ts`、`shop.ts`、`characters.ts`、`landmarks.ts`、`architecture.ts`、`structures.ts`、`coast.ts`、`relief.ts`、`map.ts` | 正交微缩镜头、12 格地块渲染与合批（`Model` + `InstancedMesh`）、**早餐街四店 + 木栈道早市摊位 GLB（`shop.ts`）**、**共用 17 骨骨骼角色与递兔子包（`characters.ts`，零纹理 `COLOR_0`）**、**四大核心地标精模（`landmarks.ts`，零纹理 `COLOR_0`）**、四区天际线与海岸分层礁石高度场（`props.seed = 4099`）、二维兼容模式 |
| **城市动态与音效** | `life.ts`、`street.ts`、`waterfront.ts`、`motion.ts`、`audio.ts` | 分时客流曲线、队列路由与行人避让/张望/交叉轮辐（`street.ts`）、**货轮与双华伦桁架龙门吊/真透明驾驶室/有人集卡 vs 无人 AGV（`waterfront.ts`）**、蒸汽/海鸟/汽笛音效 |
| **材质、光照与后处理** | `finishes.ts`、`daylight.ts`、`optics.ts`、`bounce.ts`、`controls.ts` | 程序化 PBR 材质注入（`onBeforeCompile`）、24 小时光照与离线 HDR PMREM 环境图、平面水面倒影、Kawase Bloom、景深/接触 AO/高度雾/AgX；`bounce.ts` 支持普通 `T.Mesh` 世界 AABB 近地反弹光烘焙。画质偏好键：`portsim-quality`；模型偏好键：`portsim-assets` |

### 构建与发布管线

```text
tsc --noEmit --strict main.ts  ->  vite build (portsim-inline-glb + vite-plugin-singlefile)  ->  dist/index.html  ->  PortSim-1.8.0.zip
```

- **`v1.8.0-handover` 基线产物**：`dist/index.html` `723,255 B`（gzip `221.01 kB`），`PortSim-1.8.0.zip` `215 KB`。
- **`1.8.0-x1.2`（任务 A）产物**：`ah_tang_shop.glb`（`241,328 B`），`dist/index.html` `1,166,689 B`（gzip `396,931 B`）。
- **`1.8.0-x1.3`（任务 B）产物**：`ah_tang_shop.glb`（`471,312 B` / gzip `195,660 B`），`dist/index.html` `1,479,469 B`（gzip `498.68 kB`）。
- **`1.8.0-x1.4`（任务 C）产物**：`vite.config.js` 同步内联 `ah_tang_shop.glb`（`471,312 B`）与 **`harbor_characters.glb`（`111,404 B` / `108.8 KiB`，1 skin / 17 joints / 4 clips / 0 images）**；`dist/index.html` 为 **`1,656,066 B`**（gzip **`554.59 kB`**），构建耗时 `997 ms`。
- **`1.8.0-x1.5`（任务 D）产物**：新增内联 **`harbor_landmarks.glb`（`157,460 B` / `153.8 KiB`，20 节点 / 0 images）**，三份运行 GLB 合计 **`740,176 B`（`723 KB`）**；`dist/index.html` 为 **`1,875,487 B`**（gzip **`600.57 kB`**），构建耗时 `~1.05 s`。
- **`1.8.0-x1.6`（微缩画质登顶专项）产物**：升级 `harbor_landmarks.glb` 至 **5 地标倒角 + 烘焙 AO 合集（`276,464 B` / `270.0 KiB`，24 节点 / 0 images，含八角滨海亭 `Landmark_Pavilion`）**，运行时程序化合成 **`512×512` `microDetailTex`**（`0 B` 包体增量，`+1.33 MB` VRAM）；`dist/index.html` 为 **`2,055,514 B`**（gzip **`667.89 kB`**），构建耗时 `1.05 s`。
- **`1.8.0-x1.7`（WebGL 2 极限与全硬件自适应护航）产物**：新增 `trim-atlas.ts`（离线合成 `1024×1024` 含 mipmap 的 **`S3TC/DXT5`** 四带建筑图集，实机显存 `1.33 MB`，移动端/无 `s3tc` 回退 `RGBA8_512` `1.33 MB`），扩展四档画质（`节能 / 均衡 / 高画质 / 极致`）与自动降档看门狗，启用 `HalfFloat 2×/4× MSAA`、半分辨率双边 GTAO + 10 步接触阴影及比尔-朗伯透明浅海折射；`dist/index.html` 为 **`2,080,021 B`**（gzip **`677.22 kB`**，较上版仅 `+9.33 kB`），构建耗时 `1.02 s`。
- **`1.8.0-x1.8`（远期一 · 谁能停机）产物**：新增 `shutdown.ts` 调查与证据引擎（标准局第 4/8/9/14/15/20 天全链路，旧档标 `待核实`，未查电表不剧透）及 `harbor.ts` 地块 3 三维配电室现场证据柜（`SubstationInspectionKiosk`）；`dist/index.html` 为 **`2,098,943 B`**（gzip **`684.66 kB`**，较上版 `+7.44 kB`），构建耗时 `1.04 s`。
- **`1.8.0-x1.9`（远期四 · 谁还留在岸上）产物**：新增 `epilogues.ts` 街头尾声与四项公投次日回访引擎（《昂贵的自由》《数字附庸》，与 `t.path` 解耦、支持年鉴多地点翻阅、旧档只读回退）及 `harbor.ts` 四件微缩三维道具（`AhTangNewPriceBoard`、`PriorityPowerQueueTerminal`、`ExtensionSealSheet`、`PartitionDualGridMap`）；`dist/index.html` 为 **`2,114,948 B`**（gzip **`690.17 kB`**，较上版 `+5.51 kB`），构建耗时 `1.15 s`。
- **`1.8.0-x1.10`（远期四 · 全六篇街头尾声闭环）产物**：补齐其余四篇街头尾声（《美丽新动物园》《玻璃全景监狱》《赛博九龙城寨》《玻璃棺里的食莲人》）、三户家庭优先路由、两列 `.pairs` 网格切换及 4 件新增三维道具（`SimulatedSeawallPod`、`PublicNoticeAndQueueDispenser`、`BlueprintCrateAndLampWall`、`LateFerryEpisodeShelter`）；`dist/index.html` 为 **`2,129,630 B`**（gzip **`695.20 kB`**，较上版 `+5.03 kB`），构建耗时 `1.04 s`。
- **`1.8.0-x1.11`（实时三维首页航程大厅与宽屏桌面布局）产物**：新增 `home.ts`（`inspectVoyages` / `renderHomeScreen` / `renderModeMenu` / `modeHref`），将根路径 `/` 升级为全屏实时三维海港标题页与航程大厅（按用户指令由「初次直进六天」升级为「首页自选主线/序章/战役/专题/沙盒 + 继续上次航程」），并增加 `>= 980px` 宽屏左栏指挥台；`dist/index.html` 为 **`2,143,562 B`**（gzip **`699.69 kB`**，较上版 `+4.49 kB`），构建耗时 `1.07 s`。
- **`1.8.0-x1.12`（远期二 · 谁能开厂 + 远期三 · 谁能退出）产物**：新增 `foundry.ts`（同图配额/试船/集中赶单、独家调度、图纸处置、租约绑定节点，默认均衡态零增量隔离）与 `treaties.ts`（三城六维取证合同、续约窗口、地图网络透视、低 AI 强制配额锁、旧档 `待核实` 只读回退），并在 `harbor.ts` 新增 `ApprenticeSlipwayCradle` 与 `BayTreatyRelayPost`（默认隐藏保证既有 9 机位 `0.0` 像素漂移）；`dist/index.html` 为 **`2,173,902 B`**（gzip **`711.45 kB`**，较上版 `+30,340 B`），构建耗时 `1.14 s`。
- **`1.8.0-x1.13`（百炼六位主要人物头像系统）产物**：新增 `tools/visual/gen_portraits.py`（调用本机已认证百炼 `qwen-image-3.0-pro` + 概念图 `02.png` 风格参考，原图存 `.gitignore` 的 `art/source/portraits/`）与 `portraits.ts`（内联 6 张 `160×160` WebP，共 **`30,492 B` / `29.8 KiB`**），无缝接入 `replay.ts` / `family-view.ts` / `council-view.ts` / `governor.ts` / `epilogues.ts`；`dist/index.html` 为 **`2,217,401 B`**（gzip **`745.38 kB`**，较上版 `+43,499 B`），构建耗时 `1.13 s`。
- **`1.8.0-x1.14`（远期五收官 + 9 张百炼故事横幅 + 远景隔海三城 3D 天际线）产物**：新增 `legacy.ts`（三类跨季传承与附带义务、`portsim-legacy-v1` 归档、空白新档零增量）、`banners.ts`（经 `bailian-game-art` 生成并审阅定稿 9 张 `480×270` WebP，共 **`164,036 B` / `160.2 KiB`**）及 `distant-cities.ts` / `distant-poses.ts`（北辰 12 冷却塔、星河 28 段莫比乌斯塔、晴沙双水帘瀑布塔，默认视角隐藏零漂移）；`dist/index.html` 为 **`2,450,213 B`**（gzip **`919.83 kB`**，低于 `950 kB` 目标），构建耗时 `1.12 s`。
- **`1.8.0-x1.15`（微距材质精准掩码 + 6 篇街头尾声百炼插画）产物**：升级 `finishes.ts` 至 `ultra-v4-*`（以未扰动线性基色 `baseCol` 精确锁定 `brick = 0xb7583d`、`concreteMask` 低饱和保护及 `coral / bridge-red` 缎面烤漆粗糙度），并在 `banners.ts` 独立导出 `EPILOGUE_BANNERS`（6 张 `480×270` WebP `q=70`，原始合计 **`65,674 B` / `64.1 KiB`**，接入 `epilogues.ts`）；`dist/index.html` 为 **`2,538,672 B`**（gzip **`983.20 kB`**，较上版仅 **`+88,459 B` / `+86.4 KiB`**，低于 `130 KiB` 预算），构建耗时 `1.13 s`。
- **`1.8.0-x1.16`（五次危机完整取证链 + 百炼 `cosyvoice-v3-flash` 离线原声证词）产物**：新增 `tools/visual/gen_voices.py` 与零依赖 `voices.ts`（6 段 `24 kHz 20 kbps` 去静音单声道 MP3，原始合计 **`111,360 B`** / 总时长 `55.7 s`），升级 `audio.ts` 单通道互斥播放/静音关窗截停，并将 `shutdown.ts` 扩展覆盖 `GDD.md 12.2 / 13.1` 全 5 次危机（甲乙街电梯代办反例、Day 11/17/18/20/公投后维修栈桥与五卷卷宗）；`dist/index.html` 为 **`2,701,157 B`**（gzip **`1,093.77 kB`**，较上版 **`+162,485 B` / `+158.7 KiB`**，低于 `175 KiB` 预算），构建耗时 `1.17 s`。
- **`1.8.0-x1.30`（手感音景 + 序章晋升回响 + 四区一屏调度）产物**：升级 `audio.ts`（货轮双音汽笛/盖章/落锁拟音 + 独立偏好键 `portsim-music-v1` 的五声音阶海港微旋律，零静态音频体积），新增 `fx.ts`（建造浮字/涟漪/周结货轮出港条）与 `inspector.ts`（顶栏指标点按明细与四区设施一屏启停/一键定位），于 `tutorial.ts` / `home.ts` 增加 `portsim-prologue-grad-v1` 路线回响晋升简报；`dist/index.html` 为 **`3,101,058 B`**（gzip **`1,336,787 B`**，Vite **`1,339.71 kB`**，较 `x1.29` 仅 **`+8.57 kB`**），构建耗时 `1.26 s`。
- **`1.8.0-x1.31`（本地无损母版直出 Retina 高清包）产物**：新增 `tools/visual/repack_retina_art.py`，从 `art/source/` 无损 PNG 母版重压 15 张横幅至 **`800×450`**（`476,244 B` raw）与 6 张头像至 **`256×256`**（`53,480 B` raw），保持 `INTRO_HERO_BANNER`（`960×600`）不变；`dist/index.html` 为 **`3,460,418 B`**（gzip **`1,611,709 B`**，Vite **`1,611.08 kB`**），构建耗时 `1.32 s`。
- **`1.8.0-x1.32`（冷峻史诗「市长」叙事与三幕纪事）产物**：新增 `narrative.ts`（三幕元数据、可点击顶栏倒计时胶囊、5 次危机倒计时条、`page === "act"` 总纲弹窗及第 7/14 周章节扉页，100% 复用既有 `BANNERS` 与 `PORTRAITS`）；全项目统一 `执政官 → 市长` 并仅重录 `welcome_harbor`（`28.54 s` / `57,072 B`）；`dist/index.html` 为 **`3,477,828 B`**（gzip **`1,618,477 B`**，Vite **`1,618.48 kB`**），构建耗时 `1.32 s`。
- **`1.8.0-x1.33`（教学建造利弊与机制分析弹窗）产物**：新增 `build-coach.ts`（纯规则利弊评估、标准局 `施工预览` 速判卡片、非阻塞 `#buildAnalysisDialog` 与独立偏好键 `portsim-build-coach-v1`）；`dist/index.html` 为 **`3,493,981 B`**（gzip **`1,624,174 B`**，Vite **`1,624.17 kB`**），构建耗时 `1.39 s`。
- **`1.8.0-x1.34`（科技/法典利弊分析 + 幕间纪录片旁白）产物**：`build-coach.ts` 扩展支持序章/主线科技突破（`.kind-tech` 桌面左上 / 窄屏顶部零针脚遮挡停靠）与主线市政法典内联卡片（`.law-analysis-card`，点击法典后 `modal.scrollTop = 0` 防 sticky 遮挡）；`tools/visual/gen_voices.py` 新增 `ACT_CLIPS`（`106` `act2_week7` `12.6 s` / `25,104 B`、`107` `act3_week14` `13.2 s` / `26,496 B`，`voices.ts` `397,598 B`），全项目合计 14 段离线 `cosyvoice-v3-flash` MP3；`dist/index.html` 为 **`3,577,147 B`**（gzip **`1,677,032 B`**，Vite **`1,677.03 kB`**），构建耗时 `1.32 s`。
- **`1.8.0-x1.35`（方案 1：货运 `批→箱` 与产值/就业因果链显性表达）产物**：跨 17 个运行时模块将货运量词统一为 `箱`（保留非量词 `批准/批量/首批` 等），于序章主按钮、标准局底栏/预览/账本/顶栏明细/周报/三幕总纲与 `build-coach.ts` 显性呈现 `货运 → 产值/拨款` 与 `在岗就业 → 收入/消费 → 老街留灯`；零改动经济数学、存档键、3D 与 14 段音频；`dist/index.html` 为 **`3,579,681 B`**（gzip **`1,678,091 B`**，Vite **`1,678.09 kB`**），构建耗时 `1.28 s`。
- **`1.8.0-x1.36`（AI 社会症候诊断 + 四大治港流派法典 + 实时社会形态罗盘）产物**：新增纯只读模块 `sociology.ts`，接入 `governor.ts`（`市政法典` / `沿街走访` / `听证会` / `cmd === "prescribe"`）、`narrative.ts`（`市长总纲`）与 `theatre.ts`（`周报`）；零改动模拟数学、存档键、3D 与 14 段音频；`dist/index.html` 为 **`3,592,311 B`**（gzip **`1,682,244 B`**，Vite **`1,682.24 kB`**），构建耗时 `1.27 s`。
- **`1.8.0-x1.37`（五次危机时代两难六阶层推演 + 六周序章时代追问卡与回放对照）产物**：扩展 `sociology.ts`（`evaluateCrisisDilemma` / `renderCrisisDilemmaCard` / `evaluatePrologueEraQuestion` / `renderPrologueEraQuestionCard` / `renderReplayEraComparison`），接入 `governor.ts`（`page === "issue"`）、`main.ts`（`menu === "result"`）与 `replay.ts`（`article.journal`）；零改动模拟数学、存档键、3D 与 14 段音频；`dist/index.html` 为 **`3,606,429 B`**（`gzip -9c` **`1,684,698 B`**，Vite gzip **`1,687.13 kB`**），构建耗时 `1.27 s`。
- **`1.8.0-x1.38`（终局社会演化答卷卡 + 公投四路平行次周回溯对比）产物**：扩展 `sociology.ts`（`evaluateFinaleGovernanceReport` / `renderFinaleGovernanceAnswerCard` / `renderEpilogueRetrospectiveCard`），接入 `governor.ts`（`page === "vote"` / `page === "result"`）与 `epilogues.ts`（非旧档 `renderEpilogueModal`，零循环依赖）；零改动模拟数学、存档键、3D 与 14 段音频；`dist/index.html` 为 **`3,617,381 B`**（`gzip -9c` **`1,688,781 B`**，Vite gzip **`1,691.26 kB`**），构建耗时 `1.34 s`。
- **`1.8.0-x1.39`（TapTap H5 合规打包加固 + 发行与小红书素材套件）产物**：更新 `index.html` 视口与周制描述、`main.ts` `!("tap" in window)` 容器链接防护、`.gitignore` 忽略 `.local/`，新增 `tools/visual/build_taptap_xhs_kit.mjs` 生成 `.local/taptap-xhs-kit/PortSim-TapTap-XHS-Kit.zip`（`13,658,187 B`）；`dist/index.html` 为 **`3,617,433 B`**（`gzip -9c` **`1,688,824 B`**，Vite gzip **`1,691.30 kB`**），构建耗时 `1.52 s`。
- **`1.8.0-x1.51`（Milestone A · 去弹窗化、模块化拆分与跨系统深度咬合）产物**：新增 `field-ops.ts`（`GDD.md §12.3` 六处 3D 长期街头证物、`#fieldHudCard` 与三幕节奏条）、`gov-views.ts`（拆分自 `governor.ts` 的 5 个模态视图）与 `harbor-stage.ts`（拆分自 `harbor.ts` 的外沿针脚排斥、`HarborBroadcastScreen`、`ManualResetBench`、`DualGridFerryGate` 与四区双网光环）；接入 `foundry.ts`/`treaties.ts`/`families.ts`/`walks.ts` 跨系统联动，惰性化 `ensureDistantCities()` 与 `craft.ts` 解码；`npm test` **`131/131 PASS`**。
- **`1.8.0-x1.52`（Milestone B · 第四幕《潮汐之后》与小满归港）产物**：新增 `act-four.ts`（第 21–26 周四种可玩后公投体制、第 22/25 周体制危机存至 `c.act4.crisis22/25` 保 `c.decisions` 定长 5、`tally` 严格冻结第 20 周日志、以及互动 3D 尾声 `buildXiaoManReturnWalk` / `renderXiaoManMemoryOverlay`）；修复 `governor.ts`（`isIssuePending`）与 `bubbles.ts` 对 `q.e >= 100` 的待决判断；`npm test` **`135/135 PASS`**，`dist/index.html` 为 **`4,487,474 B`**（`gzip -9c` **`1,984,912 B`**，Vite gzip **`1,987.62 kB`**），构建耗时 `2.31 s`，全档贴图显存精确维持 `33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`（`+0.00 MB`）。
- **`1.8.0-x1.55`（`v1.0.0-rc3` · Milestones C + D + E）产物**：当前共 **`78` 个 `.ts` 模块**，`harbor.ts`（`1,685` 行）与 `governor.ts`（`1,786` 行）均已拆至 `< 1,800` 行；新增 `state-digest.ts`（`WeakMap` 摘要）、`glb-source.ts`（内联/HTTP 双模加载）、`npm run build:web`（`dist-web/`）、`npm run deploy:pages`（`tools/deploy-pages.mjs`）及 `docs/ci.workflow.yml` 模板。详见下文第 11 节。

---

## 3. 实时渲染管线分析（WebGL 2）

当前每一帧在 `optics.ts` + `harbor.ts` 中依次执行以下渲染通道：

1. **静态近地遮蔽与反弹光烘焙（`bounce.ts`）**：仅在建筑布局变化时执行一次，生成 `224×224` `harborBounce` 数据贴图，注入 `finishes.ts` 模拟近地 AO 和暖色反弹光。
2. **阴影贴图 Pass（PCFShadowMap）**：`768` / `1536` / `2048`，随水面反射周期刷新（`interval = 0.22s / 0.10s / 0.065s`），并非每帧重绘。
3. **平面水面倒影 Pass**：渲染镜像正交相机至 `reflected` RT（比例 `0.23` / `0.38` / `0.58`），同步触发阴影刷新。
4. **主场景 HDR Pass**：开启 `EXT_color_buffer_float` 时渲染至 `HalfFloatType` RT（附带 `DepthTexture`）；不支持时退回 `UnsignedByteType` + `samples: 2`。
5. **多级 Dual-Filter Kawase Bloom**：按画质档位执行 `2 / 3 / 4` 级降采样与升采样；`prefilterMat` 钳制 `vec3(3.6)`、`knee = 0.38`、阈值 `0.88 - 0.20 * min(1, night*0.85 + gold*0.45)`。
6. **全屏合成 `grade` Pass**：热浪折射、**紧凑黄金角 Vogel 圆盘 `4 / 6 / 8` 采样 Bokeh 景深 + 双尺度深度接触 AO**（任务 D 自 `5 / 10 / 14` 优化）、线性 HDR Bloom 叠加（`.19 + .17*night + .11*gold + .11*rain`）、世界空间高度雾、雨丝、暗角、AgX 色调映射、色彩分级与抖动。

---

## 4. X1 Lite 实测性能基线（`tools/visual/bench.mjs`）

数据采样于 `2026-12-19`，原始记录位于本地 `.sxs/bench-baseline.json`（不入库）。

### 4.1 渲染设备与冷启动加载时间

| 运行方式 | WebGL 2 渲染器（`UNMASKED_RENDERER_WEBGL`） | 浮点 RT | 首次交互耗时 | `DOMContentLoaded` | 首次 WebGL 绘制 | 初始纹理 / 缓冲 / JS 堆 |
| --- | --- | :---: | ---: | ---: | ---: | --- |
| **硬件 GPU (`DISPLAY=:0`)** | `ANGLE (AMD, AMD Radeon 780M Graphics (radeonsi phoenix ACO), OpenGL ES 3.2)` | 是 | **816 ms** | 685 ms | 107 ms | `14.99 MB` (16 张) / `3.59 MB` (463 个) / `35.57 MB` |
| **默认无头 Playwright** | `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)` | 是 | **6,127 ms** | 672 ms | 64 ms | `14.99 MB` (16 张) / `3.59 MB` (463 个) / `31.57 MB` |

### 4.2 各画质与场景实测帧率、耗时、三角面与显存

> 注：`uncappedForceRedrawGpuStats` 使用 `gl.readPixels(0,0,1,1)` 强制同步 GPU 管线完成，测量**最坏情况全通道强制重绘**（含阴影 + 平面倒影 + 主 HDR + Kawase Bloom + 全屏景深/AO）的真实端到端 GPU 耗时。

| 场景（渲染器） | 画布分辨率 (MP) | 实机帧率 (`shippedFps`) | 帧间隔 P50 / P95 | CPU 提交 P50 | 强制全绘 GPU P50 / P95 (`readPixels`) | 理论上限 FPS | 平均 DC / 三角面（峰值刷新帧） | WebGL 纹理 | AMD DRM 显存增量 (总占用) |
| --- | --- | ---: | --- | ---: | --- | ---: | --- | ---: | ---: |
| 桌面 `1280×800` · 节能 · 全景清晨 (780M) | `634×549` (0.35) | **17.3** | 58.3 / 59.7 ms | 2.7 ms | 9.3 / 10.5 ms | ~107.5 | 278 / 1.34M | 6.29 MB | +174.3 MB (875.9 MB) |
| 桌面 `1280×800` · 均衡 · 全景清晨 (780M) | `780×675` (0.53) | **24.6** | 40.1 / 41.0 ms | 2.6 ms | 10.8 / 11.6 ms | ~92.6 | 316 / 1.53M | 14.99 MB | +212.8 MB (914.3 MB) |
| 桌面 `1280×800` · 高画质 · 全景清晨 (780M) | `1040×900` (0.94) | **24.2** | 40.4 / 41.2 ms | 3.1 ms | 14.4 / 14.9 ms | ~69.4 | 377 / 1.83M | 26.70 MB | +249.9 MB (951.4 MB) |
| 桌面 `1280×800` · 高画质 · 早餐街 (780M) | `2433×1520` (3.70) | **25.0** | 39.6 / 40.7 ms | 2.5 ms | **18.3 / 21.2 ms** | ~54.6 | 207 / 1.74M | **55.64 MB** | **+441.3 MB** (1142.8 MB) |
| 桌面 `1280×800` · 高画质 · 码头雨夜 (780M) | `2433×1520` (3.70) | **25.4** | 39.1 / 39.6 ms | 2.0 ms | **17.8 / 19.2 ms** | ~56.2 | 272 / 1.68M | **55.64 MB** | **+440.3 MB** (1141.8 MB) |
| 手机 `390×844` · 均衡 · 竖屏 (780M) | `585×741` (0.43) | **24.3** | 40.5 / 41.3 ms | 2.7 ms | 10.9 / 12.0 ms | ~91.7 | 293 / 1.52M | 14.09 MB | +207.5 MB (909.1 MB) |
| 桌面 `1280×800` · 节能 (SwiftShader) | `634×549` (0.35) | **2.6** | 283.3 / 449.9 ms | 1.8 ms | 450.5 / 450.5 ms | ~2.2 | 296 / 1.52M | 6.29 MB | — |
| 桌面 `1280×800` · 均衡 (SwiftShader) | `780×675` (0.53) | **1.5** | 583.3 / 583.3 ms | 2.4 ms | 584.2 / 584.2 ms | ~1.7 | 552 / **2.74M** | 14.99 MB | — |

### 4.3 阶段 A 混合 GLB 管线落地后性能对照（`.sxs/bench-task-a.json`）

采样环境同为 X1 Lite `AMD Radeon 780M`（`DISPLAY=:0`，`--frames 30`）：

| 指标 | `v1.8.0-handover` 基线 | 任务 A（`1.8.0-x1.2`） | 变化说明 |
| --- | ---: | ---: | --- |
| 首次交互耗时 `wallToInteractiveMs` | `816 ms` | `1,232 ms` | `+416 ms`（含异步 Meshopt GLB 解码与上传） |
| 首次 WebGL 绘制 `firstWebglDrawMs` | `107 ms` | `88 ms` | `-19 ms` |
| 初始缓冲 / 纹理 / JS 堆 | `3.59 MB / 14.99 MB / 35.57 MB` | `3.65 MB / 23.99 MB / 40.15 MB` | 缓冲 `+0.06 MB`、纹理 **`+9.00 MB`**（3 × `768×768` RGBA8+mipmap）、JS 堆 `+4.58 MB` |
| 桌面高画质 · 早餐街 (`2433×1520`) 实机 FPS | `25.0` | `24.6` | `-0.4`（受硬限帧主导） |
| 早餐街强制全绘 GPU P50 / P95 | `18.3 / 21.2 ms` | `18.6 / 21.9 ms` | **`+1.6%` / `+3.3%`** |
| 早餐街平均 DC / 三角面 | `207.0 / 1,740,728` | `231.6 / 1,743,861` | `+24.6 / +3,133` |
| 早餐街 AMD DRM 显存增量 | `+441.3 MB` | `+455.1 MB` | `+13.8 MB` |
| 桌面节能 · 全景清晨 GPU P50 / 三角面 | `9.3 ms / 1,343,770` | `10.0 ms / 1,340,354` | 全景启用 `92` 面 `Shop_LOD2`，总三角面略降 |
| 桌面均衡 · 全景清晨 GPU P50 / 三角面 | `10.8 ms / 1,526,123` | `11.9 ms / 1,522,245` | 同上 |
| 桌面高画质 · 全景清晨 GPU P50 / 三角面 | `14.4 ms / 1,830,174` | `15.4 ms / 1,828,237` | 同上 |
| 手机 `390×844` · 均衡 · 竖屏 FPS / GPU P50 | `24.3 / 10.9 ms` | `24.6 / 11.0 ms` | **`+0.3 / +0.9%`** |

> **贴图带宽与显存结论**：GLB 内三张 `768×768` WebP 贴图仅占约 `76.8 KB` 磁盘体积，但在 WebGL 上解压为未压缩 RGBA8 + mipmaps 后占用 **`+9.00 MB`** 显存。单间样板完全可控，但确认了阶段 D 全城高精度贴图推广前应启用 **KTX2（UASTC/BC7/ETC1S）**。

### 4.4 阶段 B 四店合集 + 木栈道摊位落地后性能三代对照（`.sxs/bench-task-b.json`）

采样环境同为 X1 Lite `AMD Radeon 780M`（`DISPLAY=:0`，`--frames 30`）：

| 指标 | `v1.8.0` 基线 | Task A（单角铺） | Task B（`1.8.0-x1.3`） | 相对 Task A |
| --- | ---: | ---: | ---: | ---: |
| 首次交互耗时 `wallToInteractiveMs` | `816 ms` | `1,232 ms` | `1,257 ms` | `+25 ms` |
| 初始缓冲 / 纹理 / JS 堆 | `3.59 / 14.99 / 35.57 MB` | `3.65 / 23.99 / 40.15 MB` | `3.74 / 30.99 / 40.15 MB` | `+0.09 / +7.00 / 0 MB` |
| 桌面节能 · 全景清晨 GPU P50 / 三角面 | `9.3 ms / 1,343,770` | `10.0 ms / 1,340,354` | `10.0 ms / 1,332,000` | **`0.0%`** |
| 桌面均衡 · 全景清晨 GPU P50 / 三角面 | `10.8 ms / 1,526,123` | `11.9 ms / 1,522,245` | `11.5 ms / 1,512,854` | **`-3.4%`** |
| 桌面高画质 · 全景清晨 GPU P50 / 三角面 | `14.4 ms / 1,830,174` | `15.4 ms / 1,828,237` | `15.7 ms / 1,819,443` | `+1.9%` |
| 桌面高画质 · 早餐街 (`2433×1520`) 实机 FPS | `25.0` | `24.6` | `24.7` | `+0.1` |
| 早餐街强制全绘 GPU P50 / DC / 三角面 | `18.3 ms / 207 / 1,740,728` | `18.6 ms / 231.6 / 1,743,861` | `20.9 ms / 273.8 / 1,737,344` | `+2.3 ms`（`+42.2 DC`，`-6,517 tris`） |
| 早餐街 AMD DRM 显存增量 | `+441.3 MB` | `+455.1 MB` | `+455.1 MB` | **持平** |
| 桌面高画质 · 码头雨夜 GPU P50 / DRM ΔVRAM | `17.8 ms / +440.3 MB` | `18.2 ms / +456.1 MB` | `18.9 ms / +456.1 MB` | `+3.8%` / 持平 |
| 手机 `390×844` · 均衡 · 竖屏 FPS / GPU P50 | `24.3 / 10.9 ms` | `24.6 / 11.0 ms` | `24.7 / 11.6 ms` | `+0.1 / +5.5%` |

> **关键发现**：全街 4 店共享单一 `1024×1024` 图集后，AMD DRM 显存增量与 Task A 完全持平（`+455.1 MB`），三角面全线下降；早餐街 GPU P50 上涨 `+2.3 ms` 主要来自 `+42.2` 个 submesh Draw Call，已于任务 D（`1.8.0-x1.5`）通过解锁硬限帧与 Vogel 圆盘优化压回 `17.0 ms`。

### 4.5 阶段 D 解锁 60 FPS 与四大核心地标性能对照（`.sxs/bench-task-d.json`）

采样环境同为 X1 Lite `AMD Radeon 780M`（`DISPLAY=:0`，`--frames 36`）：

| 场景 | Task C 实机 FPS | **Task D 实机 FPS** | Task C GPU P50 | **Task D GPU P50** | 平均三角面 | DRM ΔVRAM |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 桌面 `1280×800` · 节能 · 全景清晨 | ~17 | **24.7** *(24.4)* | ~10.0 ms | **10.4 ms** | `1,203,729` | `+189.5 MB` |
| 桌面 `1280×800` · 均衡 · 全景清晨 | ~25 | **49.4** *(51.2)* | ~11.5 ms | **12.1 ms** | `1,198,288` | `+223.6 MB` |
| 桌面 `1280×800` · 高画质 · 全景清晨 | ~24 | **51.8** *(58.7)* | ~15.7 ms | **16.0 ms** | `1,360,477` | `+270.2 MB` |
| 桌面 `1280×800` · 高画质 · 早餐街 (`2433×1520`) | `24.7` | **53.3 (`+116%`)** | `20.6 ms` | **17.0 ms (`-3.6 ms`)** | `1,306,315` | `+470.9 MB` |
| 桌面 `1280×800` · 高画质 · 码头雨夜 (`2433×1520`) | `25.4` | **53.5 (`+111%`)** | `17.9 ms` | **17.6 ms (`-0.3 ms`)** | `1,244,812` | `+470.9 MB` |
| 手机 `390×844` · 均衡 · 竖屏 | `24.7` | **48.6 (`+97%`)** | `11.7 ms` | **11.8 ms** | `1,248,622` | `+196.6 MB` |

- **冷启动耗时**：`wallToInteractiveMs = 1,557 ms`（`firstWebglDrawMs = 101 ms`，`DOMContentLoaded = 707 ms`）。
- 括号内斜体为 `taskd-check.mjs` 独立实时 `bindFramebuffer(null)` 交付帧率采样。

### 4.6 微缩画质登顶专项性能对照（`.sxs/bench-ultra.json`）

采样环境同为 X1 Lite `AMD Radeon 780M`（`DISPLAY=:0`，`--frames 36`）。首轮因 8 团非索引 `Icosahedron(1,2)` 树冠导致平均三角面飙升至 `7.33M`（早餐街 P50 `22.5 ms`），优化为 **6 团索引 `SphereGeometry(1,8,6)` + 10 段索引松冠 + `Icosahedron(0.52,1)` 雕塑礁岩** 后直降 `-61%`：

| 场景 | `1.8.0-x1.5` FPS | **`1.8.0-x1.6` FPS** | `1.8.0-x1.5` GPU P50 | **`1.8.0-x1.6` GPU P50** | 平均三角面 | DRM ΔVRAM |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 桌面 `1280×800` · 节能 · 全景清晨 | `24.7` | **24.4** *(25.0)* | `10.4 ms` | **14.3 ms** | `2.61M` | `+191.2 MB` |
| 桌面 `1280×800` · 均衡 · 全景清晨 | `49.4` | **49.2** *(50.6)* | `12.1 ms` | **18.7 ms** | `2.73M` | `+227.2 MB` |
| 桌面 `1280×800` · 高画质 · 全景清晨 | `51.8` | **51.9** *(50.6)* | `16.0 ms` | **17.5 ms** | `2.95M` | `+273.2 MB` |
| 桌面 `1280×800` · 高画质 · 早餐街 (`2433×1520`) | `53.3` | **51.8** | `17.0 ms` | **18.9 ms** | `2.84M` | **`+440.8 MB`** |
| 桌面 `1280×800` · 高画质 · 码头雨夜 (`2433×1520`) | `53.5` | **51.7** | `17.6 ms` | **18.6 ms** | `2.76M` | **`+440.8 MB`** |
| 手机 `390×844` · 均衡 · 竖屏 | `48.6` | **48.2** | `11.8 ms` | **16.5 ms** | `2.71M` | `+195.4 MB` |

- **冷启动耗时**：`wallToInteractiveMs = 1,784 ms`（`firstWebglDrawMs = 165 ms`，`DOMContentLoaded = 804 ms`）。
- 括号内斜体为 `ultra-check.mjs` 独立实时 `bindFramebuffer(null)` 交付帧率采样。

### 4.7 WebGL 2 极限与全硬件自适应护航性能对照（`.sxs/bench-apex.json`）

采样环境同为 X1 Lite `AMD Radeon 780M`（`DISPLAY=:0`，`--frames 36`；`DXT5_1024`，`maxSamples = 8`）：

| 场景 | 画布 (MP) | **`1.8.0-x1.7` 实机 FPS** | **GPU P50 / P95** | 平均三角面 | WebGL 纹理 (数量) | 备注 |
| --- | --- | ---: | --- | ---: | ---: | --- |
| 桌面 `1280×800` · 节能 · 全景清晨 | `634×549` (0.35) | **25.1** *(24.4)* | **13.6 / 14.5 ms** | `2.76M` | `29.10 MB` (22) | `0× MSAA`，零 GTAO/接触阴影 |
| 桌面 `1280×800` · 均衡 · 全景清晨 | `780×675` (0.53) | **49.3** *(50.0)* | **12.8 / 16.1 ms** | `2.77M` | `37.80 MB` (24) | `0× MSAA`，零额外光线步进 |
| 桌面 `1280×800` · 高画质 · 全景清晨 | `1040×900` (0.94) | **51.6** *(49.4)* | **12.9 / 15.6 ms** | `3.11M` | `49.36 MB` (26) | `2× HDR MSAA` + 6 步接触阴影 |
| 桌面 `1280×800` · 高画质 · 早餐街 | `2297×1436` (3.30) | **53.1** | `24.8 ms` *(并发采样抖动)* | `3.01M` | `73.70 MB` (26) | `2× HDR MSAA` + 6 步接触阴影 |
| 桌面 `1280×800` · 高画质 · 码头雨夜 | `2297×1436` (3.30) | **48.6** | `21.7 ms` *(并发采样抖动)* | `2.94M` | `73.70 MB` (26) | `2× HDR MSAA` + 6 步接触阴影 |
| **桌面 `1280×800` · 极致 · 全景清晨** | `1222×1057` (1.29) | **59.9** *(48.7)* | **18.9 / 19.7 ms** | `3.22M` | `65.13 MB` (28) | **`4× HDR MSAA` + 半分辨率 GTAO + 10 步接触阴影** |
| **桌面 `1280×800` · 极致 · 早餐街** | `2465×1541` (3.80) | **52.9** | **24.4 / 26.0 ms** | `3.31M` | `96.99 MB` (28) | **`4× HDR MSAA` + 半分辨率 GTAO + 10 步接触阴影** |
| 手机 `390×844` · 均衡 · 竖屏 | `585×741` (0.43) | **51.9** | **17.7 / 18.7 ms** | `2.75M` | `36.90 MB` (24) | 触屏默认不启用 `极致` 档 |

- **冷启动耗时**：`wallToInteractiveMs = 2,210 ms`（`firstWebglDrawMs = 166 ms`，`DOMContentLoaded = 1,135 ms`，含离线 `1024²` DXT5 压缩编码）；括号内斜体为 `apex-check.mjs` 独立实时 `bindFramebuffer(null)` 交付帧率。
- 注：基准脚本运行期间前段 `高画质` 与 `taskd-check` 短暂并发导致 `P95` 抖动，后续独立运行 `taskd-check.mjs` 实测 `高画质 51.2 FPS`。

---

## 5. 关键性能瓶颈与工程风险

1. **硬限帧定时器导致 60Hz VSync 量化掉帧**（`main.ts:454` + `daylight.ts:48,57,66`）  
   `ms: 49 / 32 / 32` 在 60Hz（`16.67 ms`）节奏下实际落点为 **~58 ms（17.3 FPS）** 与 **~40 ms（24.2–25.4 FPS）**，完全浪费了 Radeon 780M `9.3–14.4 ms` 的真实余量。
2. **三倍几何放大（阴影 + 倒影 + 主场景）**（`optics.ts:401-419`）  
   每次倒影刷新会同时重绘阴影贴图与镜像场景，单帧 draw call 峰值达到 `552`、总三角面高达 `2.74M`（约主相机可见几何的 3 倍）。
3. **高分辨率全屏 `grade` 带宽瓶颈**（`optics.ts:289-314`）  
   高画质近景 `2433×1520`（`3.70 MP`）下，全屏 `14` 次循环每次做 3–4 次纹理采样（Bokeh DOF + 双尺度深度接触 AO），将最坏 GPU 耗时推升至 **`18.3 ms` P50**（略高于 60 FPS 的 `16.67 ms` 预算），并占用 **`55.64 MB` WebGL RT 纹理 / `+441.3 MB` AMD 专用显存**（逼近 2048 MB 专用池一半）。
4. **每帧 CPU 状态序列化与动态实例化开销**（`harbor.ts:759`、`street.ts:18-24`）  
   `harbor.ts` 每帧执行 `JSON.stringify(s.city)` 判断变更；`street.ts` 每帧在 CPU 侧重算最多 `4,210` 个动态子部件矩阵（行人、车轮、车灯、雨伞）。
5. **无头 CI 软渲染 CPU 饱和**  
   Linux 下 Playwright 默认启动 `swiftshader-webgl`，单帧耗时 `450–584 ms` 且占用 12+ 个 CPU 核心，导致带实时动画的 `lighting.mjs` 触发 6 秒超时。在 X1 Lite 自动化验收时应显式启用 Radeon 780M（`DISPLAY=:0` + ANGLE OpenGL），同时保留无头兼容。

---

## 6. 文档与现行代码差异记录

| 序号 | 主题 | 文档描述（`GDD.md` / `README.md`） | `1.8.0` 源码实际情况 | 处理策略 |
| --- | --- | --- | --- | --- |
| 1 | 帧率目标 | GDD 第 08 节试验预算为 `30 / 45 / 60 FPS` | `daylight.ts` 与 `main.ts:454` 硬限制 `49 / 32 / 32 ms`，实测 `17.3 / 24.6 / 24.2–25.4 FPS` | 在阶段 D（或专项性能优化）中改为可配置帧调度 |
| 2 | 色彩参考 | 概念图设定建议 `#F3EBDD / #C95732 / #23635A / #21374D / #F5B552 / #74CECA` | `models.ts` 中使用 `coral: 0xd16d4b`、`ink: 0x344e60`、`mint: 0x71b7af`、`amber: 0xecab59` 且经 AgX 曝光偏移 | 阶段 A 制作正式 PBR 材质时以实机 AgX 后画面标定 |
| 3 | 早餐街排布与状态耦合 | 概念图 `03.png` 为一排四铺；GDD 要求每间店独立映射卷帘门、灯、蒸汽与客群 | `models.ts:369-513` 保持两排两列 `j=0..3`；`open = j < s` 简单按数量开关，烟囱/蒸笼与店面外观尚未拆分为可替换独立资产 | 保留两排两列布局，阶段 A/B 引入独立门店控制器与客群状态映射 |
| 4 | 单文件离线运行与外部资产 | GDD 第 09 节建议 `art/source/` 与 `art/runtime/` 分离并评估 GLB/Meshopt/KTX2 | 当前 `vite-plugin-singlefile` 将全部代码内联至单一 `dist/index.html`，`file://` 下直接 `fetch("./xxx.glb")` 会被浏览器 CORS 拦截 | **任务 A 已落地验证**：通过 `portsim-inline-glb` 内联 Meshopt GLB，保留程序化回退与 `portsim-assets` 开关 |
| 5 | 历史版本对照脚本 | `README.md` 列出 `walks/council/families/resilience/sites.mjs` | 这些脚本依赖 `.sxs/*/v12..v16.html` 历史离线包，交接包未随附旧版 HTML | 保留脚本不改；相关逻辑已由 `tests.mjs` 43 项单测与 `standard.mjs` / `verify-extra.mjs` 覆盖 |

---

## 7. Blender 5.3 → Three.js 资产管线评估与选型

### 7.1 为什么暂不更换引擎

现有 TypeScript + Three.js + WebGL 2 架构已具备完整玩法、43 项单元测试、24 小时昼夜系统、AgX HDR 后处理与 `816 ms` 冷启动能力，在 Radeon 780M 上性能余量充足。更换引擎（如 Godot/Unity）会导致大量重写并丢失单文件网页即点即玩优势。**结论：保留现有架构，按阶段逐步升级资产管线与渲染瓶颈。**

### 7.2 专业资产方案评估

| 技术选型 | 评估结论 | 理由 |
| --- | --- | --- |
| **Blender 5.3 (`art/source/`)** | **立即采用** | X1 Lite 已预装 Blender 5.3.0，支持无界面 Python 脚本化导出、Principled BSDF、倒角修改器、烘焙 AO/法线与 GLTF 2.0 导出 |
| **GLB (glTF 2.0 Binary)** | **立即采用** | Three.js `GLTFLoader` 原生支持，结构化保留门轴/出餐口/蒸汽口/灯笼/排队点等空物体锚点 |
| **PBR + 自定义着色注入** | **立即采用** | 保留 `MeshStandardMaterial`（albedo/normal/ORM），通过 `onBeforeCompile` 接入既有 `harborBounce`、`weather`、`lamps` 与 AgX 管线，避免与旧程序化资产光照割裂 |
| **3 档 LOD (`L0/L1/L2`)** | **立即采用** | 按相机 `zoom` 与距离切换：近景 `L0`（室内细节/倒角/铜管），中景 `L1`（门窗/雨棚），全景 `L2`（剪影/色块，保障阴影与倒影 pass 轻量化） |
| **Meshopt (`meshoptimizer`)** | **阶段 A 引入** | 几何压缩比极高（通常 60%–80%），解码器 JS/WASM 极小且无系统依赖，非常适合单文件包与移动端 |
| **KTX2 (`KHR_texture_basisu`)** | **实测暂缓启用** | 阶段 D 评估结论：当前三份运行 GLB 总计 `740,176 B`（`723 KB`），角色与四大核心地标全部采用零贴图 `COLOR_0`（**`+0.00 MB` 纹理显存**），仅 `ah_tang_shop.glb` 含 3 张共享 `1024×1024` WebP（`+16 MB` VRAM）；未达 `4 MB` 高精度贴图阈值。待未来推广多区高精度 PBR 图集时再统一启用 KTX2（UASTC/BC7/ETC1S） |

### 7.3 离线 `file://` 兼容与回退策略

- `art/source/` 存放 `.blend` 与高分源贴图（不进运行包）。
- `art/runtime/` 存放导出并经压缩的 `.glb` 运行资产。
- **阶段 A（阿棠早餐铺，已落地）**：`art/runtime/ah_tang_shop.glb`（`241,328 B`，Meshopt+WebP）由 `vite.config.js` 的 `portsim-inline-glb` 虚拟模块以 Base64 内联打包，运行时经 `shop.ts` 异步解码；在 `☀` 照明面板提供 `"精模店面"` / `"原版方块"` 切换（独立保存至 `localStorage["portsim-assets"]`，不污染玩法存档）。**载入失败（`?shop=fail`）、断网或无 WebGL 2 时无缝回退至程序化 `Model.market()`，绝不阻断开局或影响存档**。

---

## 8. `1.8.0-x1.48` 渲染优化与驱动适配记录

- **着色器降耗（零贴图显存增量）**：`finishes.ts`（`ultra-v6-*`）将 `nearestWardLocal` 由片元循环迁至顶点着色器（`vWLoc` varying）并去除冗余 `sampleTrim(1.)` 采样；`optics.ts` `waveH()` 由 4 点差分 × 5 噪声精简为 3 点前向差分 × 3 项（`20 → 9` 次 `noise()/px`），并消除 `pow(neg, 2.)` / `pow(0., 4.)` 未定义边界。
- **Mesa `radeonsi` OpenGL ES 3.2 MSAA 隔离**：实机定位 `HalfFloat` `target` 在 `samples > 0` 时会于旧港西侧陡崖产生 1px 细点双椭圆 resolve 伪影（SwiftShader 软件渲染下零出现）；仅在 `/radeonsi/i.test(unmaskedRenderer)` 时将 `maxSafeSamples` 设为 `0`（高画质/极致仍以 `2297×1436` / `2465×1541` 超采样运行），Mac mini / Metal / NVIDIA / Intel 保持原生 MSAA。
- **X1 Lite（Radeon 780M）实测对比（`bench-x47-baseline.json` → `bench-x48-final.json`）**：`load` `2493 → 2476 ms`、`jsHeapMB` `42.63 → 35.57 MB`、全档 `textureMB` 零增长；`高画质 全景` `54.5 → 55.0 FPS`（GPU P50 `24.6 → 21.6 ms`，GTT `-84.2 MB`）；`极致 全景` **`42.7 → 54.7 FPS`（GPU P50 `31.8 → 25.0 ms`，GTT `755.5 → 553.8 MB`）**；`极致 早餐街` `48.9 → 53.3 FPS`（`24.7 → 22.3 ms`）；`手机 竖屏` `52.0 → 53.7 FPS`。
- **最新产物**：`dist/index.html` **`3,825,135 B`**（`gzip -9c` **`1,791,192 B`**，Vite gzip **`1,793.58 kB`**，SHA-256 `e91ce27991676b879abbe588988fad09ed3f9aabe79bca620d65b590053fddb1`）；`PortSim-1.8.0.zip` **`4,485,791 B`**（SHA-256 `743b9e7527bd4deec32e733a9d20432199e0a4cc8479d1becc2bb2cdd98eb6ac`）。

---

## 9. `1.8.0-x1.49` 全城 25 件零贴图精模资产包（`harbor_craft.glb` + `craft.ts`）

- **资产与管线**：`art/source/build_craft.py` 导出 **`art/runtime/harbor_craft.glb`**（**`413,780 B` Meshopt** / `609,140 B` raw / **`images: 0`** / `rootCount: 25` / `nodeCount: 144`），经 `vite.config.js` 的 `virtual:harbor-craft.glb` Base64 内联打包，四份运行时 GLB 总计 `1,272,960 B`（除早市四店共享 `1024²` WebP 外其余全部零贴图 `COLOR_0`，**`+0.00 MB` 贴图显存**）。
- **运行时隔离与释放**：`craft.ts`（`SCALE = 1 / 4.5`）使用 Mesa 安全 `n2 * n2` 三平面法线与 `uPaused` 停机暗窗 uniform，通过 `Map<string, SlotRecord>` 与 `clearCraftSlot` / `clearCraftPrefix` 精细管理克隆材质释放；与 `landmarks.ts` 分工互补（`area <= 0` 灯塔、`area === 3` 电站、`area === 2` Lot 11 滨海亭留在 `harbor_landmarks.glb`），统一响应 `精模店面 ↔ 原版方块` 开关与 `?craft=fail` 回退。
- **X1 Lite（Radeon 780M）实测对比（`bench-x48-final.json` → `bench-x49-final.json`）**：`wallToInteractiveMs` `2,476 → 2,582 ms`、全档 `textureMB` 精确零增长（`33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`）；`节能` `24.6 → 24.9 FPS`（`P50 20.6 ms`）、`均衡` `50.3 → 48.3 FPS`（`P50 19.4 ms`，GTT `343.7 MB`）、`高画质 全景 / 早餐街 / 码头雨夜` `53.3 / 53.0 / 54.8 FPS`、`极致 全景 / 早餐街` `54.0 / 52.9 FPS`（`P50 26.0 / 22.3 ms`）、`手机 竖屏` `50.3 FPS`（`P50 17.3 ms`）。
- **最新产物**：`dist/index.html` **`4,391,727 B`**（`gzip -9c` **`1,976,775 B`** / `1.885 MiB`，Vite gzip **`1,954.57 kB`**，SHA-256 `7ed81716553a0f0bf02f750c5fd473d868b58c91b0c4b30713ad231e1d07040b`）；`PortSim-1.8.0.zip`（SHA-256 `00c78641b98e5c4861797ead7a995db531232f58c1022c8dc43f26914b88a7fa`）。

---

## 10. `1.8.0-x1.50` G1–G5 玩法跃迁模块与性能记录

- **新增 5 个零默认漂移 TS 模块**（合计 `2,076` 行 + GPU 验收脚本 `full-upgrade-x50-check.mjs` `284` 行）：
  - `bay-life.ts`（G1，`360` 行）：3 条跨区供应链（`campus_fab` / `ferry_fresh` / `heavy_slipway`）与 `wardShops` 活力；配合 `audio.ts` 零资产 Web Audio 环境声景与 `harbor.ts` `NeighborDockRig`（共享几何/24 团蒸汽着色器）。
  - `evolution.ts`（G2，`520` 行）：10 项二级专精改造（`RETROFIT_SPECS`）、付费重构（`REDEVELOP_COST = 30`）与 `#tileHudCardHost` 非模态浮卡；状态存 `c.evo.retrofits`，保持 `c.grid` 严格 `-1..13` 兼容 `save-transfer.ts`。
  - `cradle-ai.ts`（G3，`355` 行）：4 项主动提议、目标漂移追踪、`vetoCradleDrift` 审计否决及 0–4 架 `cradleDroneGroup` 3D 巡检无人机。
  - `civic-clash.ts`（G4，`355` 行）：全 6 群体信任映射与 4 组双市民冲突听证（显式 `resolveClash` 后生效）。
  - `campaign-voyage.ts`（G5，`486` 行）：`mode=3` 专属章节事件/色调与独立 `localStorage["portsim-campaign-fleet-v1"]` 跨章传承，`mode=4` `🧪 造景工坊`（`freeBuild`、`weatherOverride` 接入 `hazards.ts`、预设与全法典）。
- **X1 Lite（Radeon 780M）实测对比（`bench-x49-final.json` → `bench-x50.json`）**：全档 `textureMB` 精确持平（`33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`），`jsHeapMB` `51.02 → 40.15 MB`，`wallToInteractiveMs` `2,582 → 3,010 ms`；`节能` `24.9 → 24.7 FPS`（`P50 20.6 → 18.0 ms`）、`均衡` `48.3 → 50.5 FPS`（`P50 19.4 → 17.5 ms`，GTT `343.7 → 259.9 MB`）、`高画质 全景 / 早餐街 / 码头雨夜` `54.8 / 54.9 / 54.7 FPS`、`极致 全景` `48.9 FPS`（`intervalStats.p50Ms = 17.3 ms`，单次 `100 ms` 抖动；`GPU P50 27.0 ms`）、`极致 早餐街` `60.8 FPS`（`GPU P50 26.2 ms`）、`手机 竖屏` `51.6 FPS`（`GPU P50 17.8 ms`）。
- **最新产物**：`dist/index.html` **`4,442,917 B`**（Vite gzip **`1,975.74 kB`** / `gzip -9c` **`1,971,907 B`** / `1.881 MiB`，SHA-256 `d686bdb188dbf70d3924760f36af26c39a1be2be2acb838fbedabcbc43fe182a`）；`PortSim-1.8.0.zip` **`4,667,645 B`**（SHA-256 `fcc02681ac3657106708de5e204aac08ae5662e40118a398817fb6fb40b47a28`）。

---

## 11. `1.8.0-x1.55`（`v1.0.0-rc3`）巨石模块拆分、流式分包与洁净基准

### 11.1 模块化拆分与行数映射（全项目 `78` 个 `.ts` 模块）

| 领域 | 入口模块 | 拆分后子模块与行数 | 职责边界 |
| --- | --- | --- | --- |
| **3D 港口引擎** | `harbor.ts`（`3,503 → 1,685` 行） | `harbor-ambient.ts`（`498`）、`harbor-props.ts`（`666`）、`harbor-city.ts`（`487`）、`harbor-bubbles.ts`（`363`）、`harbor-stage.ts`（`293`） | 主循环保留相机/光线/烘焙/引脚/`updateLife` 协调；风电/信标/浮标/帆船/列车/水池、剧情道具与遥测、四区动脉与邻区码头、DOM 双轨气泡、现场锚点与双网闸机各自成模块并明确销毁顺序（`cityRig.dispose()` 先于 `ambientRig.dispose()`） |
| **二十周主线治理** | `governor.ts`（`2,810 → 1,786` 行） | `gov-modals.ts`（`898`）、`gov-views.ts`（`203`） | `governor.ts` 负责状态机、事务级 `undo`/`redevelopLot` 回滚与副作用（`saveArchivedLegacy` / `recordUnlockedMedals`）；`gov-modals.ts` 负责纯函数式 HUD chrome 与弹窗正文渲染 |
| **性能优化与加载** | `state-digest.ts`（`141` 行）、`glb-source.ts`（`28` 行） | — | `WeakMap` 结构化摘要替代 `JSON.stringify(s.city)`；统一支持单文件 Base64 同步解码与分包模式 HTTP `fetch()` 二进制 `.glb` |

### 11.2 双模式构建与 Pages 发布（`vite.config.js` / `tools/deploy-pages.mjs` / `docs/ci.workflow.yml`）

- **`npm run build`（离线单文件）**：`dist/index.html` **`4,496,973 B`**（Vite gzip **`1,995.42 kB`**，SHA-256 `53da475c9659b7c948c9edf3bf5615ba9a9a876a82e02876b65304e715a8c75d`）、`dist/voices/*.mp3`（16 个）、`PortSim-1.8.0.zip` **`4,686,910 B`**（SHA-256 `7eeb4115f49ba88153250bee3d815bd62581a5d7ef13df181ba6c6d9adcfd08c`）。
- **`npm run build:web`（`PORTSIM_WEB_SPLIT=1` 线上流式 PWA 分包，`1.8.0-x1.56` Milestone G）**：`dist-web/index.html` **`4.92 kB`**（gzip **`2.31 kB`**）、`.nojekyll`、`manifest.webmanifest`、`sw.js`（HTML Network-First / 哈希资产 Cache-First / `Range` 音频透传）、4 枚品牌/OG PNG（`icon-192/512.png`、`apple-touch-icon.png`、`og-cover.png`）、16 段 `128kbps` MP3、4 个哈希二进制 `.glb`、22 个哈希 `.webp`（原 `836.75 kB` `media-art` 分包已移除）、首屏 JS **`1,407.84 kB`**（`index` `751.69 kB` + `vendor-three` `656.15 kB`，gzip **`461.60 kB`**，较 `rc3` **`-1,292 kB`**）、按需懒加载 `voices-inline`（`459.33 kB`，无 `modulepreload`）与 CSS `96.39 kB`。
- **`npm run deploy:pages` & `docs/ci.workflow.yml`**：通过 `tools/deploy-pages.mjs` 在临时 worktree 将 `dist-web/` 发布至 `origin/gh-pages`（`https://qinguo.github.io/PortSim/`）；完整 Node 24 GitHub Actions 工作流模板归档于 `docs/ci.workflow.yml`，待 OAuth token 具备 `workflow` scope（`gh auth refresh -h github.com -s workflow`）后移入 `.github/workflows/ci.yml` 即可启用自动部署。

### 11.3 X1 Lite（Radeon 780M）洁净基准（`.sxs/bench-x55.json`）

> 对比说明：`x1.52` 采集期间存在 ~12.7 GB 系统 GTT 并发占用导致 `wallToInteractiveMs 5,202 ms`；本次于无并发 GPU 负载条件下重新采样，全档 `textureMB` 零增长（`33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`），`wallToInteractiveMs 3,116 ms`、`firstWebglDrawMs 319 ms`、`jsHeapMB 48.07 MB`。

| 场景（780M `DISPLAY=:0`） | `shippedFps` | `interval P50` | `GPU P50` | 三角面 | `textureMB` | GTT 增量 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 桌面 `1280×800` · 节能 · 全景清晨 | **24.8** | `39.8 ms` | `18.4 ms` | `2.75M` | `33.89 MB` | `181.4 MB` |
| 桌面 `1280×800` · 均衡 · 全景清晨 | **49.1** | `18.4 ms` | `24.1 ms` | `2.87M` | `52.51 MB` | `278.5 MB` |
| 桌面 `1280×800` · 高画质 · 全景清晨 | **62.0** | `16.3 ms` | `26.7 ms` | `2.99M` | `73.70 MB` | `397.6 MB` |
| 桌面 `1280×800` · 高画质 · 早餐街 | **83.8** | `10.3 ms` | `25.9 ms` | `2.66M` | `73.70 MB` | `395.1 MB` |
| 桌面 `1280×800` · 高画质 · 码头雨夜 | **54.9** | `18.2 ms` | `28.8 ms` | `2.82M` | `73.70 MB` | `390.6 MB` |
| 桌面 `1280×800` · 极致 · 全景清晨 | **54.3** | `18.2 ms` | `36.5 ms` | `3.44M` | `96.99 MB` | `479.0 MB` |
| 桌面 `1280×800` · 极致 · 早餐街 | **73.0** | `10.4 ms` | `28.5 ms` | `2.90M` | `96.99 MB` | `470.0 MB` |
| 手机 `390×844` · 均衡 · 竖屏 | **50.5** | `19.5 ms` | `13.6 ms` | `2.86M` | `36.22 MB` | `192.8 MB` |

---

## 12. `1.8.0-x1.58`（Milestones H + I · 四变体清晨小景、懒加载分包、19 段配音与只读海湾快照）

- **模块规模（共 `90` 个 `.ts` 模块）**：`governor.ts` **`1,798`** 行、`harbor.ts` **`1,743`** 行（均保持 `< 1,800` 行上限）。新增 `tang-variants.ts`、`tang-neighbors.ts`、`bay-share.ts` 与 `x58-all-improvements-check.mjs`。
- **线上分包零预加载（`dist-web/`）**：移除 `tang-film.ts` 对 `TANG_FILM_META` 的运行时导入（改 `import type` + 本地 `ARIA_LABELS`），`dist-web/index.html`（`4,918 B`）仅保留 `index-DFQE0pka.js`（`798,492 B`）与 `vendor-three-DcuZpo8m.js`（`661,738 B`）共 **`1,460,230 B`** 首屏 JS；`tang-shop-C3PD_Kpd.js`（`33,319 B`）、`tang-film-R-spfyQM.js`（`35,296 B`）与 `voices-inline-Cn96s4pe.js`（`557,976 B`）全部改为按需动态加载（零 `modulepreload`）。
- **离线单文件与音频包**：`dist/index.html` **`4,732,692 B`**（Vite gzip **`2,120.00 kB`**，SHA-256 `8e985709fb4e9c4db1d37d0293afe750f9dfc25532632cb868f85a647f9a8d86`）；`PortSim-1.8.0.zip` **`5,389,041 B`**（SHA-256 `637bb244be589b7a0e393897158ff4077931f6ae25e161bac46aa515f37c6712`）；`dist/voices/*.mp3` 共 **`19`** 个文件（`3,344,256 B`，新增 `#110 act4_week21`、`#111 act4_crisis_zhou`、`#112 epilogue_xiaoman`）。
- **GPU 与渲染表现（Radeon 780M `DISPLAY=:0`）**：`tang-lens.ts` 半分辨率 `bokehRt`（4 邻域 CoC 膨胀 + 20 采样 Vogel + 6 采样深度 AO，保持 `radeonsi` MSAA 关闭），`x58-all-improvements-check.mjs` 实测 `tangNightFps=55.3`、`posterDims=1080×1440`、`pbCodeLen=68`、`mobileOverflow=0`；`apex-check.mjs` 实测 `Bloom 0.0003% / 0.0076%`、`节能 25.6 / 均衡 51.2 / 高画质 55.6 / 极致 55.6 FPS`；9 机位 SxS `size_mismatch: 0.0`（`早餐街 2.33%` / `斑马线 2.35%` 精准落于三家邻铺檐口招牌与蒸汽）。
