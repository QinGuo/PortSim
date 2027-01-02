# 版本记录（CHANGELOG）

## [2.0.0-alpha.2+visual] - 2027-01-02

### 3A 级 Three.js 港湾昼夜光影、海面质感与事件电影运镜跃升
- **昼夜暴雨体积光氛与海面质感（`daylight.ts` / `optics.ts` / `waterfront.ts`）**：强化晨昏冷暖对比与 PMREM 天空柔光箱，新增 `stormAtmosphereMix(rain, closed)` 驱动暴雨动态风浪/白帽、有机双频雨滴涟漪、礁浪域扭曲、帆船/小艇环波、暖灯波纹反光带、灯塔扫海光斑与三层视差雨幕/云影/远空弱电闪，深化多层丁达尔光束（`textures=23` 零贴图显存增量）。
- **港湾微动态与双级建造特效（`harbor-ambient.ts` / `harbor-ghost.ts`）**：重做灯塔体积光束与灯室星芒，新增双冷却塔蒸汽羽流、柔化浮标波纹、对齐龙门吊顶 `(1.32, 2.88, 4.20)` 与风机/灯塔红琥珀脉动航标灯（按城区自动显隐）、72 粒晴雨自适应浮尘/飞沫粒子；建造落地升级为双环扩散冲击波 + 瞬时金光柱 + 12 团旋升烟尘金星。
- **事件电影运镜与界面氛围反馈（`harbor-cinema.ts` / `harbor.ts` / `apex.ts` / `theatre.ts` / `governor.ts` / `main.ts` / `style.css`）**：抽出独立模块 `harbor-cinema.ts`（`harbor.ts` 降至 `1,795` 行），实装跨区抛物线拉高平移、施工落位微推微震、危机冷绯张力脉冲、阵型/专精暖金庆典脉冲与周结出港呼吸拉远弧（适配 `prefers-reduced-motion`）；新增 `resolveApexCinemaBeat` 及日报 `.custody-meter` 与灾情/罢工/搬迁情绪边框；单测增至 **`176/176 PASS`**，Radeon 780M 稳态 **`57.0 FPS`**（`0` WebGL 错误）。

## [2.0.0-alpha.2+qa] - 2027-01-02

### 全量回归与平衡性蒙特卡洛自检补齐
- **边界波动与数值闭环修复（`tide.ts` / `hazards.ts` / `storylets.ts` / `society.ts`）**：将动态潮汐第 3 窗口由 `[11, 13]` 收敛为 `[11, 12]` 以避免与第 13 周固定热浪叠加，同时在 `hazards.ts` 对第 10 周及以前的早期台风统一按 2 座独立电网封顶（`day <= 10 ? 2 : 3`）；修复《临湾晨报》微事件 `flood_flour_coop` 因绑定第 11 周危机日而无法触发的缺陷（改由第 10 周及动态灾后第 12–13 周触发）；使 `plan(c)` 采用 `mandateGoals(c).cargo + 5` 兼容高货运出身目标。
- **蒙特卡洛巡检与确定性回归补齐（`tools/monte-carlo-balance.mjs` / `tests.mjs`）**：修复轮转变局词缀固定只命中 `silver_ferry` 与双变局长期锁死配对的缺陷，补齐 `dual_grid_coexistence` 分区策略并接入连携/船期/微事件/对质听证，新增 `runSubsystemMatrixAudit()` 覆盖 5 大出身 × 动静态潮汐（`360 + 30` 局 0 崩溃 / 0 NaN / 0 软锁 / 全账本不可变）；在 `tests.mjs` 新增 4 组确定性回归用例（`175/175 PASS`）。

## [2.0.0-alpha.2 / 1.8.0-x1.72] - 2026-12-30

### `v2.0.0-alpha.2` 彻底移除多语言 `i18n` 与全程中文离线语音对白（58 段全覆盖）
- **移除全部 `i18n` 逻辑与英/日多语资产（删除 `i18n.ts` / `i18n-dict.ts` / `art/runtime/voices/{en,ja}` / `art/source/voices/{en,ja}`）**：移除 `home.ts` / `main.ts` / `governor.ts` / `gov-modals.ts` / `audio.ts` / `voices.ts` / `style.css` / `vite.config.js` 与各打包脚本中的多语字典、DOM 实时翻译观察器、语言切换按钮（`🌐 简/繁/EN/日`）及 `?lang=en|ja` 路由，全项目聚焦纯净简体中文体验（`dist-web/` 缩减至 6 个纯按需懒加载分包）。
- **58 段全游戏离线中文语音合成（`tools/visual/gen_voices.py` / `art/runtime/voices/*.mp3` / `voices.ts`）**：使用 `Qwen3-TTS-12Hz-1.7B-VoiceDesign`（`bfloat16` + 6 线程）在保留既有 19 段已试听母带基础上新增 **39 段剧情对白**（新增少年小满、陈老板、唐姨 3 条专属声线，共 13 位角色声线），完整覆盖序章全部 19 条分支与六周平行回放（`200..218`）、全部 5 次主线危机与 6 段取证原声（`0..5, 240`）、全部 3 份市民请愿（`220..222`）、全部 4 组双市民冲突听证与地图冲突点位（`230..237`）、第 20 周公投三方交锋（`104, 105, 241`）、全部 6 篇街头尾声（`250..255`）、沿街走访三户自述（`101..103`）及三幕/第四幕/小满归港（`100, 106..112, 242`）；采用 `19×96kbps + 39×64kbps`（24 kHz 单声道）外挂总计 **`4.37 MiB`**，并保留全部 58 段 `20kbps` 离线内联兜底（在线分包 100% 懒加载）。
- **全程自动语音对白开关与实景字幕接入（`audio.ts` / `portraits.ts` / `stories.ts` / `replay.ts` / `main.ts` / `civic-clash.ts` / `council-view.ts` / `field-ops.ts` / `epilogues.ts` / `gov-modals.ts` / `governor.ts` / `style.css`）**：新增 `portsim-autovoice-v1`（默认开启，暂停菜单可一键关闭/开启「自动语音对白」）与统一 `playVoiceById()` 播放链路；为全游戏所有剧情对白、听证、危机、公投、回放与尾声接入内联播放/停止按钮、自动触发播报及底部实时字幕 `#voiceCaption`。
- **全套测试、GPU 复验与多轨产物**：`npm test` **`171/171 PASS`**；`npm run verify:balance` **`360` 局 `9,360` 周** **`0` 崩溃 / `0` NaN / `0` 软锁 / `360/360` 账本不可变**；Radeon 780M `forensic-voice-check`、`tutorial-check`、`x59`、`ga-v100-soak`（**`58/58` 语音 `200+206`** / `homeFps=55.6` / `initialJsBytes=1,447,237 < 1.48 MB`）、`v2-apex-leap`、`verify:mobile`、`verify:playtest`（`geometries=111 / textures=23` 零泄漏）、`verify:fast` 与 9 机位 SxS（`size_mismatch: 0.0`）全部 **PASS**；刷新 `dist/index.html`（`5.35 MiB`）、`PortSim-1.8.0.zip`（`7.59 MiB`）、TapTap H5 / Demo / itch.io / 便携桌面端（均 **`7.94 MiB < 10 MiB`**）与 `42.69 MiB` 统一商店物料包，`:18826` 预览服已同步就绪（本地提交待授权推送）。

## [2.0.0-alpha.1 / 1.8.0-x1.71] - 2026-12-29

### `v2.0.0-alpha.1` 全量发布（全 9 设施精模与海港微景、Web 序章 Demo 双轨、英/日配音管线、Tauri v2 校验与 `40/40` GPU 全量通过）
- **全 9 设施 3D 精模与海港街头生活微景（`art/source/build_craft.py` / `architecture.ts` / `models.ts` / `craft-x49-check.mjs`）**：全面升级剩余 8 座高频可建造设施（大学、工坊、工厂、文创、研究院、公寓、合作社、供销社骑楼），补足建筑窗肋、遮阳百叶、屋顶光伏/太阳能、阳台晾衣绳与空调外机、集尘管、骑楼木百叶与米桶等细节，`harbor_craft.glb` 仅 `465,360 B <= 500 KB`（`images: 0`, `rootCount: 25`, `nodeCount: 144`，`+0.00 MB` 贴图显存）；在 `architecture.ts` 新增零 `rand()` 扰动的 `coastalStreetProps()`（交叉口海港路名牌、木栈道海景长椅与花箱）。
- **免费 Web 序章 Demo 双轨与愿望单 CTA（`demo.ts` / `home.ts` / `main.ts` / `vite.config.js` / `tools/package-demo.mjs` / `style.css`）**：新增 `npm run build:demo`（`PORTSIM_DEMO=1` -> `dist-demo/` + `.local/demo/PortSim-Prologue-Demo.zip` `6.33 MiB`）与 `?demo=1` 预览参数，聚焦开放六周序章与实机短片，在模式一览与序章终局展示完整版愿望单与下载 CTA 卡（自动适配 `window.tap` 宿主，源码零个人身份信息残留）。
- **英/日多语言配音管线与 Tauri v2 桌面端校验（`tools/visual/gen_voices.py` / `voices.ts` / `audio.ts` / `vite.config.js` / `tools/package-desktop-kit.mjs`）**：`gen_voices.py` 支持 `--lang zh|en|ja` 与 6 段旗舰英/日角色台词（`bf16` 优化）；`voices.ts` / `audio.ts` 实现 `./voices/<lang>/<id>.mp3 -> ./voices/<id>.mp3 -> 懒加载 20kbps 内联` 三级无感降级与字幕自动同步翻译；`package-desktop-kit.mjs` 升至 `2.0.0-alpha.1`，便携版 Linux `--smoke-test` 同步校验 `audio/stem_harbor_warm.mp3` `HTTP 200` 与 4 轨母带完整性。
- **杂志排印与「沉浸决策模式」（`immersion.ts` / `lot-icons.ts` / `gov-modals.ts` / `theatre.ts` / `style.css`）**：统一自定义温润墨色细滚动条，上线《临湾晨报》报头、`市议会急件 · 现场卷宗` 红色公文头、`临湾市公投选票` 印章横幅与 8 枚零 `<text>` 矢量 UI 图腾；新增可切换「沉浸推演模式」（`portsim-immersion-v1`）隐藏精确公式剧透与一键处方，并在颁布《独立审计》后解锁「审计初判」定性风向。
- **1.5 秒周结昼夜流逝演出与矢量快捷蓝图托盘（`harbor.ts` / `placement.ts` / `governor.ts`）**：周结算触发非阻塞 1.5 秒 24 小时昼夜光影扫掠（遵循 `reducedMotion`）；试放条升级建筑 SVG 图标并支持悬停合规空地实时投射 3D 全息幽灵模型。
- **四轨实录质感交互式 OST 与 3D 缩放声景（`tools/audio/build_stems.py` / `adaptive-score.ts` / `audio.ts` / `vite.config.js`）**：生成并接入 4 首无缝循环立体声 MP3（`stem_harbor_warm` / `stem_cradle_glass` / `stem_storm_tension` / `foley_harbor_bed`，总计 `789.3 KiB`），在线/桌面版按局势实时相位锁定混音与缩放距离低通衰减，单文件离线无外挂目录时无缝回退 Web Audio 合成器（首屏 JS `+0 B`）。
- **24 项条件涌现《临湾晨报》微事件、四城战役专属法令与结构化 `t()` + 日语 `ja`（`storylets.ts` / `campaign-voyage.ts` / `society.ts` / `apex.ts` / `save-transfer.ts` / `i18n.ts` / `i18n-dict.ts`）**：标准局非危机周在晨报副刊动态涌现状态响应街坊微抉择（零默认漂移，已纳入 `PS1:` 校验）；四城战役 4 章各增专属互动章节法令；新增 Key-based `t(key, vars)` 接口与第四语言 **日本語（`ja`）**（`?lang=ja` 与暂停菜单切换，兼容既有 3 语循环测试）。
- **全量验证与发行**：`npm test` **`174/174 PASS`**、`360` 局蒙特卡洛 **`0` 崩溃 / `0` 软锁 / `360/360` 账本不可变**，Radeon 780M **`npm run verify:gpu` 全量 `40/40 PASS`（`992.8s`）**（`ga-v100-soak` `52.3 FPS` / `initialJsBytes=1,434,921`，`x58` `55.8 FPS`，`verify:playtest` `geometries=111 / textures=23` 零显存泄漏），9 机位 SxS 全部 `size_mismatch: 0.0`；同步推送 `origin/main`、`origin/gh-pages` 并发布 GitHub Release **`v2.0.0-alpha.1`**（六件套 ZIP 含 `PortSim-Prologue-Demo.zip`）。

## [1.4.4 / 1.8.0-x1.69] - 2026-12-29

### `v1.4.4` 隐藏挑战勋章 `🕯 烛火守夜`（「无微电网过台风」）、战术舱实时追踪与第四幕勋章墙
- **隐藏挑战勋章 `blackout_survivor`（`tide.ts` / `apex.ts` / `governor.ts` / `gov-modals.ts` / `i18n-dict.ts`）**：勋章墙扩展至 **9 枚**，`blackout_survivor` 未解锁时以 `？？？ · 无微电网过台风` 隐藏呈现；新增 `isZeroMicrogridRun`（检查当前 48 格与全历史 `log.action` 防拆建作弊）与 `didPassActFourFinale`（同源无环校验）；在战术舱第 1 页签显示实时 `data-zero-grid-badge="1"` 徽标；在第四幕终章页持久化并展示勋章墙；补齐全部 9 枚勋章、预告与徽标的 `EN_EXACT` 英文翻译（零残留汉字）。
- **验证与发行**：`npm test` **`167/167 PASS`**；`360` 局蒙特卡洛证实 `adversarial_grid_stress` **`100%`（`60/60`）解锁**、常规四流派 `0%` 零误触发；Radeon 780M `apex-gameplay-x46-check`、`act4-x52-check`、`verify:mobile`、`verify:fast`（`5/5`）、`verify:playtest` 全 **PASS**；发布 GitHub Release **`v1.4.4`**（五件套 ZIP）。

## [1.4.3 / 1.8.0-x1.68] - 2026-12-29

### `v1.4.3` `silicon_embargo`/零微电网引导、三目录统一商店上架包与五件套 Release
- **`silicon_embargo` 河岸算力引导与零微电网高危提醒（`bubbles.ts` / `build-coach.ts` / `society.ts` / `i18n-dict.ts` / `tools/monte-carlo-balance.mjs`）**：新增 `ai-silicon-river` 气泡引导至学园湾 `1/5` 号河岸地（`+4` 算力且省 `2` 电）、建造教练红利/提示与零微电网高危警告、`plan(c)` 成本感知优先级及 6 条 `EN_EXACT` 英文翻译。`360` 局 `9,360` 周蒙特卡洛（新手线同步响应无人港算力引导）：`silicon_embargo` **`0% → 56.3%`**、`heuristic_new_player` **`35% → 91.7%`**、`grid_aging` **`8.8% → 20%`**、`beichen_triage` **`31.3% → 62.5%`**、`maker_wave` **`25% → 62.5%`**、`0` 崩溃 / `0` NaN / `0` 软锁 / `360/360` 账本不可变。
- **统一三目录商店上架包（`tools/package-store-kit.mjs` / `npm run build:store-kit`）**：更新 `01-TapTap上架物料/` 最新 H5 包，保留 `02-小红书首发图文包/`，新增 `03-itch.io上架物料/`（`cover-630x500.png`、`cover-1260x1000-2x.png`、最新双 ZIP、截图、`butler-push.sh` 与文案），通过零路径/零 IP/零邮箱泄露审计（`35.51 MiB`，`35` 文件）。
- **验证与发行**：`npm test` **`166/166 PASS`**、`verify:mobile` **`PASS`**、`verify:fast` **`5/5 PASS`**、`verify:playtest` **`PASS`**；发布 GitHub Release **`v1.4.3`**（挂载 5 ZIP 资产含商店物料包）并同步 `origin/gh-pages`。

## [1.4.2 / 1.8.0-x1.67] - 2026-12-29

### `v1.4.2` 高难词缀/热浪前夕电网预警、实包移动端/商店审计（第 39 套）与提审手册
- **提前一周电网预警与 AI 参谋（`society.ts` / `bubbles.ts` / `build-coach.ts` / `i18n-dict.ts`）**：`plan(c)` 与 `computeAiBubble` 提前 1 周识别第 4/13 周热浪（`-12W`/`-16W`）与 `grid_aging`/`austerity` 低余电风险并推荐独立电网，同步增加 20 周货运追赶策略与建造教练提示；补齐 8 条精确英文翻译（零残留汉字）。360 局蒙特卡洛：`heuristic_new_player` **`15% → 35%`**（平均货运 `268 → 313.6`）、`beichen_triage` **`6.3% → 31.3%`**、`maker_wave` **`12.5% → 25%`**、`grid_aging` **`3.8% → 8.8%`**、`silver_ferry` **`65.2% → 71.2%`**，`0` 崩溃 / `0` NaN / `0` 软锁 / `360/360` 公投账本不可变。
- **实包移动端/商店 `<iframe>` 审计与上架手册（`tools/mobile-store-check.mjs` / `tools/verify-gpu.mjs` / `docs/STORE_SUBMISSION.md`）**：注册为 `verify-gpu` `full` 档第 **39** 套脚本（`npm run verify:mobile`），实测解压后的 TapTap H5 与 itch.io ZIP（iOS `393×852@3x` 触控+音频 `200/206`、Android `412×915`/`844×390` `hasGridWarning: true`、itch.io `<iframe>` `960×640` 满幅零报错）；产出 `docs/STORE_SUBMISSION.md` 双语提审手册。
- **验证与发行**：`npm test` **`165/165 PASS`**、`bubbles-check.mjs` **`PASS`**、`coach-act-voice-x34-check.mjs` **`PASS`**、`verify:fast` **`5/5 PASS`**、`verify:playtest` **`PASS`**；发布 GitHub Release **`v1.4.2`**（四 ZIP 资产）并同步 `origin/gh-pages`。

## [1.4.1 / 1.8.0-x1.66] - 2026-12-29

### `v1.4.1` 极端供电软锁根除、360 局高压蒙特卡洛巡检与 CI 无头设备码授权升级
- **极端供电软锁兜底（`society.ts` / `tests.mjs`）**：在 `economy(c)` 增加市政应急备用电兜底——仅当全部 9 类可暂停耗电建筑已全部停机（`activePowerSites === 0`）且未启用第四幕体制 `3` 主动向外输电（`gridTransfer !== 1`）时将负余电钳位至 `0`；有在运耗电设施或正在主动输电时数值 **100% 零漂移**。新增单元测试覆盖第 25 周台风+体制 `0`+紧缩+电网老化+职业培训、第 4 周热浪+紧缩+老化、及第 3 体制外输电防遮蔽校验（`npm test` **`164/164 PASS`**）。
- **360 局高压蒙特卡洛验证（`tools/monte-carlo-balance.mjs`）**：新增 `adversarial_grid_stress` 极端缺电高压线（60 局禁建微电网 + `austerity` + `grid_aging` + 优先研发耗电科技 + 强制第四幕体制 `0`），修正 `resolveBlockerSafely` 优先暂停算力站 `k=0`；**`360` 局 `9,360` 周** **`0` 崩溃、`0` NaN、`0` 软锁、`360/360` 公投账本不可变**（四结局 `167/73/95/25`，第四幕胜场 `107/73/95/25`）。
- **CI 激活工具升级与回归发布（`tools/enable-github-ci.mjs`）**：支持 `--auth` 无头 `GH_BROWSER=echo` 设备码授权与 `--push` 仓库本地身份幂等提交。`verify:fast` **`5/5 PASS`**、`verify:playtest` **`PASS`**（`geometries=111 / textures=23` 零泄漏）；同步刷新全套 5 项交付包并发布 GitHub Release **`v1.4.1`**。

## [1.4.0 / 1.8.0-x1.65] - 2026-12-29

### `v1.4.0` 全量 `38/38` GPU 验收、9 机位 SxS、300 局蒙特卡洛巡检、便携桌面端与 CI/Desktop 自动化工具
- **CI/Pages 与跨平台桌面构建矩阵（`docs/ci.workflow.yml` / `docs/desktop-release.workflow.yml` / `tools/enable-github-ci.mjs` / `tools/sync-github.mjs`）**：补齐含 `verify:balance` / `build:itch` / `build:taptap` 的 CI/Pages 模板及 macOS/Linux/Windows Tauri v2 矩阵模板，新增 `npm run ci:enable`（自动校验 `workflow` scope 与模板）和 `npm run sync:github`（本地全套门禁 + 推送与 Pages 部署）。
- **26 周蒙特卡洛平衡性巡检（`tools/monte-carlo-balance.mjs` / `npm run verify:balance` / `tests.mjs`）**：跑满 5 大执政流派 × 60 种子 = **`300` 局 `7,800` 周**（`7.92 s`，`0` 崩溃、`0` NaN、`300/300` 第 20 周公投账本不可变，四结局 `108/72/95/25`，第四幕胜场 `48/72/95/25`）；单测扩至 **`163/163 PASS`**。
- **零安装跨平台便携桌面端（`tools/package-desktop-kit.mjs`）**：在 Tauri v2 脚手架之外同步产出 `.local/desktop-portable/PortSim-1.8.0-desktop-portable.zip`（`5.55 MiB`，SHA-256 `d7f3de03480af849b142ce992650cd9751844949dc09ed61eb22aa7b09c97322`），内置 macOS `.command`、Linux `.sh`/`.desktop`（通过 `--smoke-test`）与 Windows `.bat` 无边框 `1440×900` 启动器。
- **全量回归与物料刷新**：`npm run verify:gpu` **`38/38 PASS`（`731.2s`，首页稳态 `57.5 FPS`）**；9 机位 SxS 全 **`size_mismatch: 0.0`**（`luma_diff` `-0.2..+0.5`）；`tools/playtest-bot.mjs` 新增首页三语实时切换与第四幕第 21→22 周实机结算验证；刷新 `.local/taptap-xhs-kit/PortSim-TapTap-XHS-Kit.zip`（`17,264,007 B`）；发布 GitHub Release **`v1.4.0`**（四 ZIP 资产）。

## [1.3.0 / 1.8.0-x1.64] - 2026-12-29

### `v1.3.0` Milestone J 全闭环：TapTap H5 合规包、Tauri v2 桌面脚手架与全模式 GPU 自动化试玩机器人
- **TapTap H5 提交包与自动合规审计（`tools/package-taptap-h5.mjs` / `npm run build:taptap`）**：打包 `.local/taptap-h5/PortSim-1.8.0-taptap-h5.zip`（`5.54 MiB`，SHA-256 `c8df4e7de4e29c2ccb6f543c3983f0e1434780c2fb7965442ae3c8ff9ab6077d`）并校验相对路径、`viewport-fit=cover`、零外部 CDN、零懒加载提前 `modulepreload` 与 19 段离线语音。
- **Tauri v2 桌面端工程脚手架（`tools/package-desktop-kit.mjs` / `npm run build:desktop-kit`）**：一键生成并校验 `.local/desktop-tauri/`（离线 CSP `connect-src 'self'`、`1440×900` 窗口配置、同步 `dist-web/` `36` 项资源与 `19` 段语音）。
- **全模式 GPU 自动化试玩与显存泄漏机器人（`tools/playtest-bot.mjs` / `npm run verify:playtest`）**：注册为 `verify-gpu` `full` 档第 **38** 套脚本，在 Radeon 780M 上遍历序章、标准局第四幕（`regime=3`）、两专题、四城战役与自由沙盒，实测零报错且跨模式 `geometries=111 / textures=23` 恒定零泄漏。
- **发布**：更新 `ROADMAP.md` 标记 Milestone J 全部完成，同步 `origin/main`、`v1.3.0` 标签、`origin/gh-pages`，并发布 GitHub Release **`v1.3.0`**（挂载离线单文件 ZIP、itch.io HTML5 ZIP 与 TapTap H5 ZIP 三件套）。

## [1.2.0 / 1.8.0-x1.63] - 2026-12-29

### `v1.2.0` 全界面长尾 `en` / `zh-Hant` 本地化完备化（`0 B` 首屏成本）
- **懒加载词典全量扩充（`i18n-dict.ts`）**：`42.09 kB → 72.30 kB`（零首屏 JS 增量），覆盖序章/标准局全部引导卡、全部 AI/街头地图气泡、建造/科技/法典利弊分析弹窗、第四幕 4 体制/8 次危机/24 选项与小满归港、以及战术舱 6 项连携/4 港区动脉/8 船期/4 法令/3 协定；补齐状态图标前缀识别与 `zh-Hant` 缺失繁体字（`闸`/`锚`/`筹`/`签`/`违`/`阈`/`齐` 等）。
- **验证与发布**：`npm test` **`162/162 PASS`**；`ga-v100-soak-check` **`PASS`**（`initialJsBytes=1400275`、`headroom=79725`、`homeFps=52.6`）；`dist/index.html` **`4,834,980 B`**（SHA-256 `b62b233f3158e76d97b83e2c2a4336b60d9f5b019be050f397cf63006f648a0a`）。

## [1.1.0 / 1.8.0-x1.62] - 2026-12-29

### `v1.1.0` Milestone J 渲染引擎优化：48 格满建脏标记合批、`24×24` 空间分块与双视锥 OBB 裁剪
- **48 格满建脏标记摘要与双视锥 OBB 裁剪（`harbor-cull.ts` / `harbor.ts` / `harbor-city.ts`）**：新增 `harbor-cull.ts`（`harbor.ts` 保持 `1,784 < 1,800` 行），通过 `computeWardStateDigest` 跳过未变非焦点港区的 `wState` 构造与 12 格键扫描，并以 8 顶点定向包围盒（OBB）同时检测主正交视锥与 `y = -0.63` 水面反射视锥，自动剔除屏外港区/地块及邻区船吊 CPU 动画，鸟瞰（`zoom < 0.52`）无损恢复 `4W/48C` 全显。
- **全域海岸静态实例 `24×24` 空间分块与真实 3D 渲染遥测（`models.ts` / `coast.ts` / `optics.ts`）**：`Model.finish(chunkSize)` 在保持 PRNG 序列 100% 比特级一致的前提下将四区海岸植被/山石/礁石切分为 `24×24` 紧致包围球 `InstancedMesh`；`optics.ts` 导出后处理前的真实 3D 主通道/镜面通道 Draw Call、三角面与显存资源计数（`window.__PORTSIM_CULL_STATS__`）。
- **验证与发布**：`npm test` **`161/161 PASS`**；新增第 37 套 GPU 脚本 `cull-48lot-x62-check.mjs`，在 Radeon 780M 上 48 格满建实测三角面削减 **`33.2%–63.7%`**（旧港 `-46.6%`、学园湾 `-33.2%`、南岸 `-52.8%`、东堤 `-63.7%`），四区冻结帧像素差 **`0%`**；`verify:fast` **`5/5 PASS`**；`dist/index.html` **`4,804,755 B`**（SHA-256 `ec2dd2c08fbb22c4f9e3edd401626fcdd6bd37d6927d4c98fc221400bab7dede`），`dist-web/` 首屏 JS **`1,400.28 kB`**（`< 1,480 kB`）。

## [1.0.1 / 1.8.0-x1.61] - 2026-12-28

### `v1.0.1` 正式版：盲测人群 `100%` 可读性精修、深层叙事英语全量化与 GitHub Releases 发行
- **住户集市人群可读性精修（`characters.ts` / `street.ts`）**：无损重着色 `Char_Resident` 顶点色（亮黄草帽→海风薄荷绿帽、亮橙上衣→梅子粉开衫，零重建 GLB / 零 VRAM 增量）；移除背景行人 `palette[1]` 工程黄与琥珀公文包，去黄帽改头巾/发髻，新增直立红色格纹「买菜小拉车」并微调前排队列站位 `z = -2.29`。5 席零上下文盲测复验：**人群区分度 `15/15 (100%)`**（`样本甲` 居民 `5/5`，`样本乙` 工人 `5/5`，`样本丙` 无人 `5/5`）、开/关店 **`14/15 (93.3%)`**、冷热对比 **`5/5 (100%)`**。
- **深层叙事英语化（`i18n-dict.ts` / `tests.mjs`，`0 B` 首屏成本）**：懒加载词典（`42.09 kB`）补齐 14 项设施描述、12 项科技、10 项法典、全部 5 次危机与 15 选项、全部 3 份市民请愿与听证表、周报卡片/三户每日手记、6 篇街头尾声与 4 项公投次周回访卡，支持智能引号与书名号递归转译。
- **验证与发布**：`npm test` **`159/159 PASS`**；`dist/index.html` **`4,800,788 B`**（SHA-256 `e61c109829ee0a71403966338427f5f9db4156f148cc058267e84a4f44a49940`）；`PortSim-1.8.0.zip` **`5,419,504 B`**（SHA-256 `140702ea7e7944f397cecc78b737c94592525bf550c0253bec5c416db3a5d2e0`）；`.local/itch/PortSim-1.8.0-itch-html5.zip` **`5.53 MiB`**；首屏 JS **`1,396,319 B`**（裕量 `83,681 B`）；`shop-check`、`ga-v100-soak-check`（`55.6 FPS`）、`x59`、`verify:fast`（`5/5`）、`third-door-check`、`taskc-check` 全 **PASS**；刷新 TapTap + 小红书物料包（`17.25 MB`）；发布 GitHub Releases `v1.0.0` 与 `v1.0.1`（含双 ZIP 资产）并同步 `origin/gh-pages`。

## [1.0.0 / 1.8.0-x1.60] - 2026-12-28

### `v1.0.0` GA 正式版封板：首屏 `governor` 懒加载瘦身、英语二轮润色、5 席盲测审计与多端压测
- **首屏 JS 瘦身 `-79.2 kB`（`main.ts` / `vite.config.js`）**：按需动态导入 `governor.ts`（含 `pendingGovPick` 早期点击缓冲，且由 `home.ts` 直接导出 `renderModeMenu`），`dist-web/` 首屏 JS 降至 **`1,395,614 B`**（较 `1.48 MB` 门禁留出 **`84,386 B`** 裕量），全部 **7 个懒加载分包**零提前 `modulepreload`（`governor` 保留在 `sw.js` `SHELL_ASSETS` 确保离线可用）。
- **英语模式二轮润色与单行按钮（`i18n-dict.ts` / `style.css` / `tests.mjs`）**：修复 `.mutator-head button` 换行；补齐状态符号递归保留、全角空格归一化、`#weekSailBanner` 三节点分片翻译、全部 6 枚海湾变局词缀、5 项开局宪章、开场简报、10 项法典与地块编号规则（`i18n-dict` `20.75 kB`，零首屏体积成本）。
- **5 席零上下文盲测审计 + 多端压测（`ga-v100-soak-check.mjs` / `tools/verify-gpu.mjs` / `docs/PLAYTEST_KIT.md`）**：刷新 `.local/playtest/three-mornings-blind-sheet.png`，5 席零上下文评估代理营业/停业与最热闹/最冷清判定 **`5/5 (100%)`**（`样本甲` 住户黄帽混淆已记入后续优化项）；新增第 36 套 GPU 脚本 `ga-v100-soak-check.mjs`，实测全量 `19/19` 语音 `HTTP 200+206`、英语全流程+`PS1:` 往返、4 组设备/TapTap H5 视口零溢出及首页稳态 `52.4 FPS`。
- **验证与发布**：`npm test` **`158/158 PASS`**；`dist/index.html` **`4,778,728 B`**（SHA-256 `773bb2ccdc6162eb7a3df1d10226db02ff53f194b0d3201bacfa313b89fb1eae`）；`PortSim-1.8.0.zip` **`5,408,856 B`**（SHA-256 `ee44af4b3ed362fed803ce451997bccdaa1056075703d625ec4c981124c152b8`）；`x59`、`x58`、`rc3`、`verify:fast`（`ux-guard-x42` 重跑全过）与 `:18826` 预览核验全通过；打标 `v1.0.0` 并同步 `origin/main` 与 `origin/gh-pages`。

## [1.8.0-x1.59] - 2026-12-28

### 四大冲顶支柱升级：原位 3D 建造抽屉、微缩底座/路沿精修与出港动画、自适应和声配乐与纪实排印、海湾变局词缀与无损三语 `i18n` 及多平台发行包
- **支柱一 · 原位 3D 触感建造与画布降噪（`harbor-ghost.ts` / `harbor.ts` / `governor.ts` / `gov-modals.ts` / `shortcuts.ts` / `style.css`）**：`lot` / `preview` / `report` 弹窗改为透明背景靠边抽屉（保持 `showModal()` 兼容回归，零模糊遮挡三维港口）；悬停建造卡片实时在目标地块投射 `0..13` 半透明全息幽灵与取景角标，建造完成触发弹簧落地冲击波与 8 团扬尘粒子；静态建筑名牌降噪为 `.pin.named.pin-calm` 微胶囊；`harbor.ts`（`1,770` 行）与 `governor.ts`（`1,773` 行）均保持 `< 1,790` 行。
- **支柱二 · 微缩底座/路沿精修、动态货场与 1.5 秒周结出港（`models.ts` / `architecture.ts` / `waterfront.ts` / `fx.ts` / `game.ts` / `state-digest.ts`）**：序章空地与旧港接缝升级为海岸草甸、石灰岩踏步石、木护栏、测绘桩与花岗岩碎石护裙，街角补齐倒角花岗岩路缘石、雨水箅与柔和标线；码头前沿新增 8 组周货运驱动的动态集装箱堆垛（`yardBonusContainers`）；周结算触发 1.5 秒货轮出港尾迹与 `#weekSailBanner`。
- **支柱三 · 零资产三层自适应和声配乐与纪实排印（`adaptive-score.ts` / `audio.ts` / `style.css`）**：新增懒加载 `adaptive-score.ts`（`2.06 kB`），随昼夜与态势在 `dawn_major` / `cradle_glass` / `storm_minor` 三套 Web Audio 和声层平滑演进并增强 `build`/`day` 拟音；档案与公投弹窗接入 `--font-editorial` 衬线杂志排版。
- **支柱四 · 海湾变局词缀、无损三语 `i18n` 与多平台发行包（`bay-mutators.ts` / `i18n.ts` / `i18n-dict.ts` / `mayor-poster.ts` / `save-transfer.ts` / `home.ts` / `tools/package-itch.mjs` / `docs/DESKTOP_TAURI.md`）**：新增 6 枚可选不对称「海湾变局词缀」（默认空选零漂移）；上线基于 `WeakMap` 备份与 `MutationObserver`（`takeRecords()` 防环）的无损 `🌐 简 / 繁 / EN` 实时切换（懒加载 `i18n-dict.ts` `12.18 kB`）；拆出 `mayor-poster.ts`（`2.75 kB`）确保首屏 JS 低于 `1.48 MB`；精修英文首页顶栏保证 `Tide: Linwan Harbor` 单行零重叠；新增 `npm run build:itch`（`5.51 MiB` HTML5 包）与 `docs/DESKTOP_TAURI.md`。
- **验证**：`npm test` **`157/157 PASS`（`554.5 ms`）**；`npm run build && npm run build:web && npm run build:itch` **PASS**（`dist/index.html` **`4,769,812 B`**，SHA-256 `98f86bb67f5498e662ac8de215f5dc9c1463ff726e74c197dc6e743bee193b69`；`PortSim-1.8.0.zip` **`5,404,775 B`**，SHA-256 `9e02359d9cf02b568911f0d0773aac9c355796fc5036907cdef87c0795dc7760`；首屏 JS **`1,474,807 B`**，6 个懒加载分包零提前 `modulepreload`）；`x59-apex-four-pillars-check.mjs`（并入 `verify-gpu` `full` 档共 **`35`** 套）、`verify:fast` **`5/5`**、`x58`、`rc3`、`placement`、`apex`（`均衡 55.5 / 高画质 54.4 / 极致 51.8 FPS`）全 **PASS**；9 机位 SxS 全 `size_mismatch: 0.0`；`:18826` 预览服确认 `HTTP 200`。

## [1.8.0-x1.58] - 2026-12-27

### 全量 8 项改进：四变体清晨小景、四店近景与懒加载、第四幕离线原声（19 段）、渐进 HUD 与市长海报/只读海湾快照（Milestones H + I）
- **四变体 15 秒清晨小景（`tang-variants.ts` / `tang-shop.ts` / `tang-model.ts` / `tang-actors.ts` / `tang-film.ts`）**：新增 `nightshift / shuttered / market / xiaoman` 反应式变体及 `#atang=*` 直达；补齐半落卷帘与撤单红斜条、薄荷绿便签与提篮街坊、潮汐时刻牌与成年小满归港（旧船票挂坠与阿棠银丝）；柔化东侧铜管/手轮材质夜间高光；移除 `tang-film.ts` 对 `TANG_FILM_META` 的运行时导入，彻底消除 `dist-web/index.html` 对 `tang-shop` / `tang-film` 的提前 `modulepreload`。
- **半分辨率散景、四店近景、蒸汽对齐、懒加载与鸟瞰减负（`tang-lens.ts` / `tang-neighbors.ts` / `shop.ts` / `waterfront.ts` / `street.ts` / `optics.ts` / `harbor.ts` / `vite.config.js`）**：`tang-lens.ts` 改用半分辨率 4 邻域 CoC 膨胀 + 20 采样 Vogel 预通道并融合全分辨率前景与 6 采样深度 AO（`radeonsi` 关 MSAA）；新增 `tang-neighbors.ts` 为三家邻铺提供高分招牌、釉面滴水檐与黄铜吊灯；`shop.ts` 在 `hd` / `quality>=1` / `zoom>=2.2` 时按需动态加载近景模块，`waterfront.ts` 精准对齐笼屉蒸汽；`street.ts` 与 `optics.ts` 在 `zoom < 0.62` 鸟瞰下节流约 `20 Hz` 重建并拉长反射间隔 `×1.45`；`harbor.ts` 懒加载 `tang-film.ts`（`1,743` 行）。
- **Milestone H · 第四幕离线原声（`16 → 19`）与四体制声景（`tools/visual/gen_voices.py` / `voices.ts` / `audio.ts` / `act-four.ts` / `apex.ts` / `gov-modals.ts` / `governor.ts`）**：离线合成 `act4_week21`（`10.4s`）、`act4_crisis_zhou`（`13.4s`）、`epilogue_xiaoman`（`13.1s`，`xiaoman_adult_vd_v1`），保留 `ACT_VOICE_CLIPS.length === 2` 与懒加载内联兜底；`audio.ts` 接入 `act4Regime?: 0 | 1 | 2 | 3` 环境音微调与四变体小景音效。
- **Milestone I · 渐进披露 HUD、`1080×1440` 市长海报与 `PB1-` / `#bay=` 只读快照（`bay-share.ts` / `main.ts` / `governor.ts` / `gov-modals.ts` / `style.css`）**：支持导出 `1080×1440` 市长治港海报（含四轴社会罗盘与阿棠回响）、带 16-bit FNV-1a 校验和的 `PB1-` 二进制快照与 `#bay=` 只读访客漫游（零写回 `localStorage`），并优化移动端 `<= 520px` 紧凑 `.build-lens-bar`（`governor.ts` `1,798` 行）。
- **验证与发布**：`npm test` **`155/155 PASS`（`839.6 ms`）**；`npm run build && npm run build:web` **PASS**（`dist/index.html` **`4,732,692 B`**，SHA-256 `8e985709fb4e9c4db1d37d0293afe750f9dfc25532632cb868f85a647f9a8d86`；`PortSim-1.8.0.zip` **`5,389,041 B`**，SHA-256 `637bb244be589b7a0e393897158ff4077931f6ae25e161bac46aa515f37c6712`；首屏 JS **`1,460,230 B`**）；`x58-all-improvements-check.mjs`（并入 `verify-gpu` `full` 档共 **`34`** 套）`PASS`（`tangNightFps=55.3`、`posterDims=1080×1440`、`pbCodeLen=68`、`mobileOverflow=0`）；`verify:fast` **`5/5 PASS`**、14 套定向 GPU 回归 **`14/14 PASS`**（`apex-check` `均衡 51.2 / 高画质·极致 55.6 FPS`）；9 机位 SxS 复核通过（`早餐街 2.33%` / `斑马线 2.35%` / `size_mismatch: 0.0`），盲测图已刷新。

## [1.8.0 · 阿棠早点审核精修] - 2026-12-27

- **俯视近景受光与水牌避让（`tang-shop.ts` / `tang-props.ts` / `tang-model.ts` / `shop.ts`）**：`lite` 档补齐后排木层板、灯带与温暖内壁发光板并接入昼夜 `detailedLampMat` 及 `hookHarborLighting`（保持 `NUM_POINT_LIGHTS === 1`）；外移 `activeCounterLight` 位置以缓解阿棠早点与临湾云吞交界墙面的夜间过曝亮斑；俯视档将左侧盆栽与「今早现蒸」A 字水牌移至人行道外侧避让排队顾客与货车；统一标记 `sharedAsset = true` 至几何体、材质与贴图。
- **15 秒清晨小景打磨与声景（`tang-lens.ts` / `tang-street.ts` / `audio.ts` / `tang-film.ts` / `harbor.ts` / `main.ts`）**：前景散景改为 4 邻域前景扩散 + 32 采样黄金角 Vogel 收集，减轻竖屏高亮噪点；街景树木改为双层平滑球冠与贴合花瓣，消除碎散感；新增 `beginMorningFilm()` 零资产晨间拟音（远航汽笛、掀笼蒸汽、纸袋摩擦与温暖五度尾音），统一从首页/观景栏/`#atang` 截停播报旁白并在退出时无损恢复原声景（`#atang` 冷启不抢建 `AudioContext`）。
- **回归与验证**：新增 1 项小景声景单测（`npm test` **`153/153 PASS`**），`tang-film-check.mjs` 增加观景入口清 `activeVoice` 断言，`tools/verify-gpu.mjs` `full` 档纳入 `camera-layout-check.mjs` / `third-door-check.mjs` / `tang-film-check.mjs`（共 **`33`** 套）；`verify:fast` `5/5`、`apex-check.mjs`（`Bloom 0.0003% / 0.0076%`、`极致 55.0 FPS`）及 9 机位 SxS 复核全部通过。

## [未发布 / 阿棠早点的清晨] - 2026-12-27

- 三维早餐街里，营业中的阿棠早点在近距离换上新的瓦顶、灯具、店招、软篷、绿砖柜台和竹蒸笼。远景、节能档、关门状态和载入失败时沿用原有模型或后备方案。
- 首页和观景模式新增 15 秒取餐小景。可看到清晨街口、兔子包出笼、阿棠递出纸袋和老周接袋点头。可暂停、拖动、重播和退出。竖屏重新取景，减少动态效果时等待手动播放。
- 镜头在原有 WebGL 画布渲染，关闭后释放近景资源并恢复港区视角。经营与存档规则不变。新增 `node tang-film-check.mjs` 用于离线交互回归。

## [未发布 / 第三扇门] - 2026-12-27

- 六周序章用阿棠的取餐单串起首周、撤班、末周与结局。点早餐街能看预计订单。周结前提示暂停与撤销，周结后讲清重开铺面与恢复岗位的区别。
- 第五周按当前供给和建设机会比较两条路线。第六周可试选住宅旁集市，确认前可取消。回看第三扇门可在确实可行时独立切换第六周集市方案。示例路线另行标明。
- 二维、三维使用同一份店铺与客流状态。第五、六周统一清晨机位，补充卷帘声、取餐顾客、营业蒸汽和订单条。宽屏回放并排展示街景与记录。
- 科技分析默认展示收益、代价与重选操作，支持展开详情。短横屏改用右侧经营栏。交接说明标准局的独立存档和正式排班。
- 保留原有货运、供给、营业与达标规则，未增加存档字段。新增五项单测与 `node third-door-check.mjs`。

## [未发布 / 1.8.0-x1.57 本地修订] - 2026-12-27

- **PS-01**　序章最后一周同时预估装运与营业数，失败时给出缺口和可行的补救操作。无人码头与智能排泊浮窗显示本周实际增量及累计预估，集市和节能冷却说明改为具体电力影响。
- **PS-02**　分别显示电力与算力缺口，只推荐调度界面确实可用、执行后供给平衡的操作。
- **PS-03**　修复桌面短屏中回全景、光照、观景按钮超出地图的问题。
- **PS-04**　更正科技教学、建设分析及研究院提示。标准局科技固定在第 3、7、11、15 周解锁，科研产出影响财政和投票。
- **PS-05**　条件变化时，原选渡轮方案改为失效状态，显示交通算力和调度入口。恢复条件可继续原选项，也可在失效时改选。

## [未发布 / 1.8.0-x1.57] - 2026-12-26

### 体验打磨 · 地块建设清单、施工预览、已建浮卡与资源栏内联 SVG 图标可视化
- **新增 [lot-icons.ts](file:///home/x1-lite/agy/PortSim/lot-icons.ts)**：内置 14 套海港风格设施 SVG 图标、12 套资源/指标迷你 SVG 图标（零外链、零 WebGL VRAM、零 `<text>` 标签）、邻接图标胶囊 `renderNeighborTag`，以及对齐 `sites.ts` / `c.tech` / `c.laws` 规则的 `getStandardBlockResourceChips`（山坡护坡费、河岸省电、`高效芯片`、`海上风电`、`无人化生产`、`四天工作制`、`合成实验` 实时联动）。
- **接入地块与资源界面（`gov-modals.ts` / `evolution.ts` / `main.ts` / `style.css`）**：重构 `page === "lot"`（顶部实时 `资金 / 余电 / 算力` 状态条 + 邻接图标徽章 + 14 类设施图文卡片 + 彩色供需胶囊）、`page === "preview"`（标题图标 + 10 项对比行资源图标及增减高亮 + 确认按钮资金图标）、`#tileHudCard` / 二阶改造按钮、标准局顶栏 `.stats` 与六周序章底栏 4 张 `.cards`（窄屏 `<= 365px` 自动收起装饰图标保持 `320×640` 零溢出，选中态序章卡片图标衬浅米底保高对比）。
- **验证（`tests.mjs` / SxS / Radeon 780M）**：`npm test` **`142/142 PASS`（`847.4 ms`）**；`npm run build && npm run build:web` **PASS**（`dist/index.html` **`4,516,552 B`** / Vite gzip `2,000.47 kB` / SHA-256 `d2571350f6a49638f2290328e0a48997691103ea2d9c4fdb77b567526490833f`；`PortSim-1.8.0.zip` **`4,692,028 B`** / SHA-256 `71259a9c4fcdc57ca22cc1b8af0af641b7e6ee6f99c144e25b8401b030abc5a9`；`dist-web/` 首屏 JS `1,421,522 B`）；9 机位 SxS 全 `0.0%` 漂移；`verify:fast` **`5/5 PASS`**、`placement-check` / `economy-clarity-x35` / `full-upgrade-x50` / `rc3-release-x55` 全 **PASS**；`:18826` 预览服确认 `HTTP 200`（gzip `2,000,471 B`）。

## [未发布 / 1.8.0-x1.56] - 2026-12-26

### Milestone G · 线上流式首屏瘦身（`-1,292 kB`）、按需兜底音频、PWA 离线缓存与 OG 社交卡片
- **补打 `v1.0.0-rc3` 标签**：于提交 `e5bc674` 补打 annotated tag `v1.0.0-rc3` 并推送至 `origin`。
- **Web 分包首屏瘦身（`vite.config.js` / `voices.ts` / `audio.ts`）**：`PORTSIM_WEB_SPLIT=1` 下将 `banners.ts`（16 张）与 `portraits.ts`（6 张）WebP 外置为 `./assets/{banner,portrait}-<hash8>.webp`（移除 `836.75 kB` `media-art` 分包）；新增 `registerInlineVoiceLoader` / `loadVoiceInlineFallback` 与 `virtual:portsim-voices-inline` 动态懒加载（移除 `<link rel="modulepreload">`），**首屏 JS 由 `2,699.89 kB` 降至 `1,407.84 kB`（`1,407,839 B`，gzip `461.60 kB`，`-47.9%`）**。
- **品牌图标、OG 封面与可安装离线 PWA（`index.html` / `tools/visual/build_web_icons.py` / `art/runtime/web/` / `vite.config.js`）**：替换 `index.html` 空 favicon 为内联 SVG 红白灯塔；生成 `icon-512.png`（`184.0 KiB`）、`icon-192.png`（`31.0 KiB`）、`apple-touch-icon.png`（`27.3 KiB`）与 `og-cover.png`（`1200×630`、`270.0 KiB`）；`dist-web/` 注入 OG/Twitter/Apple PWA 标签，生成 `manifest.webmanifest` 与版本化 `sw.js`（HTML Network-First、静态资源 Cache-First、`Range` 音频透传、`?sw=0` 开关、WebDriver 默认跳过除非 `?sw=1`）。
- **验证（`tests.mjs` / `rc3-release-x55-check.mjs`）**：`npm test` **`141/141 PASS`（`577.7 ms`）**；`npm run build && npm run build:web` **PASS**（`dist/index.html` **`4,496,973 B`** / SHA-256 `53da475c9659b7c948c9edf3bf5615ba9a9a876a82e02876b65304e715a8c75d`；`PortSim-1.8.0.zip` **`4,686,910 B`** / SHA-256 `7eeb4115f49ba88153250bee3d815bd62581a5d7ef13df181ba6c6d9adcfd08c`）；`rc3-release-x55-check` **PASS**（`lazyInline=ok`、`swOffline=ok`）；`npm run verify:fast` **`5/5 PASS`**、`CHECK_SHARE=1 smoke.mjs` & `forensic-voice-check.mjs` **PASS**。注：`gh` token 当前缺 `workflow` scope，CI 模板保留于 `docs/ci.workflow.yml`。

## [Unreleased] - 2026-12-26

### 文档 · Post-RC3 路线图与进度基线收口（零运行时/二进制变更）
- **`ROADMAP.md`**：更新第三节已闭环说明（`GDD.md` 第 11–14 节与 `x1.45–x1.55` 扩展均已完成），新增第四节 **Post-RC3 后续里程碑规划（Milestone F `v1.0.0` GA → Milestone J `v1.3–v2.0`）**。
- **`PROGRESS.md`**：清理文末遗留的 `1.8.0-x1.24` 过时汇总块（`92/92` 单测、`10` 段语音与重复标题），对齐至 `1.8.0-x1.55`（`v1.0.0-rc3`：`140/140` 单测、`16` 段离线 MP3、`30` 套 GPU 脚本与 `.sxs/bench-x55.json` 干净基准）。

## [v1.0.0-rc3 / 1.8.0-x1.55] - 2026-12-26

### Milestones C + D + E · P0/P1 修复、第四幕生态补齐、双模式流式构建、巨石模块拆分与 CI/Pages 自动化
- **Milestone C · 关键缺陷修复与第四幕闭环**：
  - 事务级 `undo` 回滚（`governor.ts` / `evolution.ts` / `apex.ts` / `bay-life.ts`）：撤销当周新建同步退回同周二阶改造与 `lastRetrofitDay`、撤销失效连携/区专精奖励并剪除失效跨湾链；`#tileHudCard` 与完整地块面板对当周新建渲染 **`↩ 撤销新建`**；`redevelopLot` 在 `c.used === loc` 时清理 `used: -1, paid: 0` 并在 `governor.ts` 回接 `reconcileApexAfterUndo` / `pruneIneligibleSupplyChains` 返回值。
  - 听证会《摇篮》接管锁联动（`council.ts` / `council-view.ts`）：导出 `isCradleLockBlockingL2(c)`，锁定期间禁用回退并拦截 `respond(c, 21)`；解锁后高耦合无审计回退触发 `changeAiWithRatchet` 交接阵痛。
  - 旧港 3D 道具分区门控（`harbor-stage.ts` / `harbor.ts`）：`HarborBroadcastScreen`、`ManualResetBench`、`DualGridFerryGate` 与 `__PORTSIM_ACT4_3D__.gateVisible` 严格门控于 `skylineArea === 0`。
  - 第四幕全生态补齐（`act-four.ts` / `society.ts` / `narrative.ts` / `tide.ts` / `civic-clash.ts` / `apex.ts` / `council.ts`）：防重复扣款护栏、第 23 周活跃行人、`ACT IV` 四幕纪事总览（修复 `bannerKey: "vote3_partition"`）、第 25 周 `"双网边界台风"`、请愿与冲突窗口延至第 26 / 24 周及 `post_tide_convoy`（`潮后跨湾补给船`）船期订单。
  - 存档备份与校验扩展（`save-transfer.ts`）：新增 `portsim-medals-v1` 与 `portsim-campaign-fleet-v1`，并为 `act4` / `evo` / `fieldOps` / `apex` / `cradleOps` / `civic` 子对象补充原子结构校验。
- **Milestone D · `WeakMap` 摘要、流式分包与巨石模块拆分**：
  - 新增 `state-digest.ts`（`WeakMap` 缓存的 `digestCityView` / `digestPinHints` / `digestBubbles` 替代 `JSON.stringify(s.city)`）与 `glb-source.ts`；移除 4 处冗余本地 `base64ToArrayBuffer`。
  - `vite.config.js` 支持 `PORTSIM_WEB_SPLIT=1`（`npm run build:web`）生成 `dist-web/`（入口 `2,624 B` / gzip `1.52 kB`、`.nojekyll`、4 个 SHA-256 二进制 `.glb`、4 个 JS 分包 + CSS 与 16 段 `128kbps` MP3），同时完整保留单文件离线 `dist/index.html`。
  - 拆解 `harbor.ts` **`3,503 → 1,685`** 行（`harbor-ambient.ts` / `harbor-props.ts` / `harbor-city.ts` / `harbor-bubbles.ts` + `harbor-stage.ts`）与 `governor.ts` **`2,810 → 1,786`** 行（`gov-modals.ts` + `gov-views.ts`）；回归中抓出并修复 `harbor.ts` `paint()` 缺失的 `film.shipYaw/shipPose`、`film.animateCoast` 与 `updateLife(s, t)`。
- **Milestone E · CI/Pages、盲测物料与 RC3 回归**：
  - 新增 `tools/deploy-pages.mjs`（`npm run deploy:pages` 临时 worktree 发布 `dist-web/` 至 `gh-pages`）、`docs/ci.workflow.yml`（GitHub Actions Node 24 CI + Pages 模板，待 `workflow` scope 授权后启用）、`rc3-release-x55-check.mjs`（并入 `tools/verify-gpu.mjs` `full` 档共 `30` 套）与 `tools/visual/build_blind_sheet.mjs`（生成无标签 `.local/playtest/three-mornings-blind-sheet.png`）；修复 `tools/visual/build_taptap_xhs_kit.mjs` 硬编码个人路径并刷新套件；`tools/visual/capture.mjs` 支持有 `DISPLAY` 时自动启用硬件 ANGLE OpenGL。
  - `npm test` **`140/140 PASS`（`458.7 ms`）**；`npm run verify:fast` **`5/5 PASS`**；专项 GPU 回归 **`12/12 PASS`**；9 机位 SxS `size_mismatch === 0.0`；`dist/index.html` **`4,496,168 B`**（Vite gzip **`1,995.22 kB`**，SHA-256 `e25840146724f0fc412b036bd22752b756d433649851f8526f10fb3280940692`），`PortSim-1.8.0.zip` **`4,686,265 B`**（SHA-256 `05f140d349b7342c6a8c1f190058fa555c8d8fec8b5b7f85f618796019995a3c`）。
  - 干净 Radeon 780M 基准（`.sxs/bench-x55.json`）：零额外贴图显存（`33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`），`wallToInteractiveMs 3,116 ms`、`firstWebglDrawMs 319 ms`、`jsHeapMB 48.07 MB`、`节能 24.8 / 均衡 49.1 / 高画质 62.0 / 极致全景 54.3 / 极致早餐街 73.0 / 手机 50.5 FPS`。

---

## [未发布 / 1.8.0-x1.52] - 2026-12-26

### Milestone B · 第四幕《潮汐之后》（四种后公投可玩体制、双网 3D 裂变与《多年后：小满归港》互动尾声）
- **后公投可玩第四幕（`act-four.ts` / `society.ts` / `apex.ts` / `governor.ts` / `style.css`）**：新增第 21–26 周四种可玩后公投体制（`0/1/2/3` 对应专属治理目标与战术直控舱杠杆，含双网购电与渡轮互通月票补贴）；仅在 `c.act4?.active === true` 时将 `duration(c)` 扩至 `26` 并切片 `c.log.slice(0, 20)` 冻结第 20 周公投计票；新增第 22 / 25 周体制危机（`e: 100 / 101`）存至 `c.act4.crisis22` / `crisis25`，保持 `c.decisions` 定长 `5` 兼容 `save-transfer.ts`。
- **修复 `q.e >= 100` 待决判定与双网 3D 表现（`governor.ts` / `bubbles.ts` / `harbor.ts` / `follow.ts`）**：在 `governor.ts` 抽取共享 `isIssuePending(city, q)` 覆盖渲染与 `cmd === "next"` 分支，并同步更新 `bubbles.ts` 危机气泡判定，修复第 22/25 周推进时跳过提案弹窗的隐患；环湾鸟瞰渲染淡青托管区 / 暖黄自治区双网光环与渡口闸机，第 26 周终章答卷接入互动 3D 尾声 **《多年后：小满归港》**（`buildXiaoManReturnWalk` 与四阶段记忆浮层）。
- **测试、性能与验收（`tests.mjs` / `act4-x52-check.mjs` / `tools/verify-gpu.mjs` / `bench-x52.json`）**：
  - 零默认经济/票数漂移与零额外贴图显存（`33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`）；Radeon 780M：`节能 28.2 FPS`、`均衡 46.5 FPS`、`高画质 54.9 / 53.1 / 51.8 FPS`、`极致 48.7 / 55.8 FPS`（P50 `16.8 / 16.7 ms`）、`手机 54.1 FPS`、`firstWebglDrawMs 374 ms`、`jsHeapMB 45.2 MB`、`wallToInteractiveMs 5,202 ms`。
  - `npm test` **`135/135 PASS`**（`692 ms`）；`npm run build` **PASS**（`dist/index.html` **`4,487,474 B`** / Vite gzip **`1,987.62 kB`** / `gzip -9c` **`1,984,912 B`**，SHA-256 `688669fabf714084523f70a1499905a13fb861030ecbb9f4f38ca7d2e02999b2`；`PortSim-1.8.0.zip` **`4,680,309 B`**，SHA-256 `ac6613b2b56f9ec81d367a51526118929dbc30799b8f990958c0fe1c99ad4ff4`）。
  - `act4-x52-check.mjs`（纳入 `verify-gpu.mjs`）、`verify:fast` **`5/5`** 及专项 GPU 回归 **`8/8`**（`cohesion-x51`、`full-upgrade-x50`、`apex-gameplay-x46`、`craft-x49`、`foundry-treaty`、`shutdown`、`epilogue`、`finale-retro-x38`）全部 **PASS**；预览服 `:18826` 校验 `HTTP 200`（gzip）及 `/voices/welcome_harbor.mp3` `HTTP 200`。

---

## [未发布 / 1.8.0-x1.51] - 2026-12-26

### Milestone A · 去弹窗化与深度咬合（3D 现场证物浮卡、分幕节奏、模块化拆分与跨系统联动）
- **3D 现场证物与三幕节奏条（`field-ops.ts` / `harbor-stage.ts` / `narrative.ts` / `style.css`）**：实装 `GDD.md §12.3` 六处长期街头证物锚点（`EVIDENCE_SPECS`）、非模态 `#fieldHudCard` 与一键处置；新增外沿 Waterfront `.field-spot-layer` 与两轮屏幕空间针脚排斥防重叠；上线三幕渐进节奏条 `renderActPacingStrip`。
- **模块化拆分与冷启动优化（`gov-views.ts` / `harbor-stage.ts` / `harbor.ts` / `craft.ts`）**：自 `governor.ts` 拆出 `gov-views.ts`（5 个核心模态视图），自 `harbor.ts` 拆出 `harbor-stage.ts`（现场锚点、广播大屏、人工复位台、渡口闸机与光环）；将 `ensureDistantCities()` 与 `craft.ts` 资源加载改为惰性初始化。
- **跨系统咬合（`foundry.ts` / `treaties.ts` / `families.ts` / `walks.ts`）**：二阶改造联动工坊试船与人工复位台，`grid_micro` 将退约费由 `25` 降至 `15`，跨湾供应链联动家庭账本薪资/手记与行程终点。
- **验收**：`npm test` **`131/131 PASS`**；新增 `cohesion-x51-check.mjs`（纳入 `verify-gpu.mjs` `full` 档），`verify:fast` **`5/5`** 与 5 项专项 GPU 回归全部 **PASS**。

---

## [未发布 / 1.8.0-x1.50] - 2026-12-26

### G1–G5 全面玩法跃迁（鲜活海湾供应链与声景、二级专精与浮卡、《摇篮》无人机、六派冲突听证、四城战役与造景工坊）
- **G1 · 鲜活海湾与自适应声景（`bay-life.ts` / `audio.ts` / `harbor.ts` / `main.ts`）**：新增 3 条跨区供应链（`campus_fab` / `ferry_fresh` / `heavy_slipway`）、区级商业活力（`wardShops`）、邻区实时码头 `NeighborDockRig`（共享几何货轮/吊臂/24 团蒸汽）与跨海桥/轻轨/渡轮脉冲流光；在 `audio.ts` 新增零资产 Web Audio 环境声景（`surfFilter` / `shopGain` / `servoGain` 与 `bellSuppressed` 钟声门控），由 `main.ts` 同步 `view.audioContext()`。
- **G2 · 建筑二级专精与非模态浮卡（`evolution.ts` / `governor.ts` / `harbor.ts` / `style.css`）**：为 5 类基础建筑新增 10 项二级专精改造（`RETROFIT_SPECS`）与付费重构（`REDEVELOP_COST = 30`）；改造状态存至 `c.evo.retrofits` 保持 `c.grid` 严格 `-1..13`；已建地块点击改为 `#tileHudCardHost` 非模态浮卡并挂载 `createRetrofitAccent` 3D 辨识环与 `★ ` 图钉前缀。
- **G3 · 《摇篮》AI 主动提议、审计否决与巡检无人机（`cradle-ai.ts` / `apex.ts` / `bubbles.ts` / `harbor.ts`）**：新增 4 项情境化提议（`CRADLE_OFFERS`）、周结目标漂移与 `vetoCradleDrift` 否决权，接入 `#sandboxDeck` 页签 `🌊 四区·摇篮` 与 `ai-cradle-drift` 气泡；在 `activeStage` 新增 0–4 架低模巡检无人机（`cradleDroneGroup`）。
- **G4 · 六派议会与双市民冲突听证（`civic-clash.ts` / `council-view.ts` / `bubbles.ts`）**：信任表扩至全部 6 个公投群体（新增 `青年学生` / `老年居民`）；新增 4 组双市民冲突听证（`CLASH_SPECS`）与 `street-clash-*` 气泡（仅在显式裁决 `resolveClash` 后生效，措辞调整为 `"核准自动化快泊"` 以避开 `x1.35` 量词检查）。
- **G5 · 四城史诗战役与造景工坊沙盒（`campaign-voyage.ts` / `hazards.ts` / `apex.ts` / `governor.ts` / `harbor.ts`）**：`mode=3` 新增第 1–3 章专属事件、前置至 `light()` 的区域大气色调与独立 `localStorage["portsim-campaign-fleet-v1"]` 跨章传承；`mode=4` 在 `#sandboxDeck` 增加第 4 页签 `🧪 造景工坊`（无限同周 `freeBuild`、实时 `weatherOverride`、造景预设、清区与全法典）。
- **测试、性能与验收（`tests.mjs` / `full-upgrade-x50-check.mjs` / `tools/verify-gpu.mjs` / `bench-x50.json`）**：
  - 零默认经济/票数漂移与零额外贴图显存（全档 `textureMB` 持平 `x1.49`：`33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`）；Radeon 780M：`节能 24.7 FPS`、`均衡 50.5 FPS`（GTT `259.9 MB`）、`高画质 54.8 / 54.9 / 54.7 FPS`、`极致 48.9 / 60.8 FPS`（全景 P50 帧间隔 `17.3 ms`）、`手机 51.6 FPS`、`jsHeapMB 40.15 MB`、`wallToInteractiveMs 3,010 ms`。
  - `npm test` **`128/128 PASS`**（`437.5 ms`）；`npm run build` **PASS**（`dist/index.html` **`4,442,917 B`** / Vite gzip **`1,975.74 kB`** / `gzip -9c` **`1,971,907 B`** / `1.881 MiB`，SHA-256 `d686bdb188dbf70d3924760f36af26c39a1be2be2acb838fbedabcbc43fe182a`；`PortSim-1.8.0.zip` **`4,667,645 B`**，SHA-256 `fcc02681ac3657106708de5e204aac08ae5662e40118a398817fb6fb40b47a28`）。
  - `full-upgrade-x50-check.mjs`（纳入 `verify-gpu.mjs` `full` 档）、`verify:fast` **`5/5`** 及专项 GPU 回归 **`7/7`**（`bigmap-x44`、`district-identity-x43`、`apex-gameplay-x46`、`craft-x49`、`polish-x30`、`shutdown`、`bubbles`）全部 **PASS**；隐私扫描 `0` 匹配，根目录零残留 PNG。

---

## [未发布 / 1.8.0-x1.49] - 2026-12-26

### 「建模拉到顶」全城 25 件 Blender `5.3` 零贴图精模资产包（`harbor_craft.glb` + `craft.ts`）
- **新增 25 件倒角 + 烘焙 AO + Meshopt 精模（`art/source/build_craft.py` / `art/runtime/harbor_craft.glb`）**：
  - 体积 **`413,780 B` Meshopt**（`609,140 B` raw，`images: 0`，`+0.00 MB` 贴图显存，`rootCount: 25`，`nodeCount: 144`），输出 5×5 审阅图板 [harbor_craft_sheet.png](file:///home/x1-lite/agy/PortSim/art/docs/harbor_craft_sheet.png)。
  - 覆盖 9 座可建设施（大学/医院/工坊/工厂/创意楼/研究院/住宅楼/合作社/供销社）、3 座城区电站（旧港/学园湾/南岸，保留南缘 `SubstationInspectionKiosk` 净空）、3 座城区海岬信标（学园湾八角铜顶灯塔/南岸双檐珊瑚宝塔信标/东堤 VTS 雷达塔，透镜 `Z = 11.565 m`）、4 座滨海住宅（旧港钟楼红砖仓/学园湾观测穹顶院落/南岸樱花露台/东堤双塔生态舱）、远洋货轮（含 `ShipRadar` 独立枢轴与齐平 `Z = 4.185 m` 岸吊集装箱托底）、双层客运渡轮、3D 弧面鼓帆帆船、木质钓艇及 3 座海上风电机组（塔筒 + 旋翼）。
  - 修复初版 `*_Accent` 无顶点色材质合并偏色问题，将多色屋顶/烟囱/桅杆/船体迁回 `body`（`*_Accent` 仅留作 9 座设施城区饰带与帆船吃水线/前帆滚边）；薄窗带改用单面 `DoubleSide` `win_strip`、移除埋底面并精简细小分段。
- **运行时精模管线与场景集成（`craft.ts` / `vite.config.js` / `art/runtime/glb.d.ts` / `models.ts` / `waterfront.ts` / `structures.ts` / `harbor.ts`）**：
  - `craft.ts` 接入 `virtual:harbor-craft.glb` 与 `MeshoptDecoder`，采用 Mesa 安全 `n2 * n2` 三平面法线、`harborBounce` / `archTrim` / `microDetail` / 雨湿及带 `uPaused` 停机熄灯控制的 `INTERIOR_WINDOW_GLSL`；保留 `landmarks.ts`（`area <= 0` 灯塔、`area === 3` 电站、`area === 2` Lot 11 滨海亭）及 `LandmarkStats` 不变量，支持 `"精模店面" ↔ "原版方块"` 实时切换与 `?craft=fail` 优雅回退。
  - `structures.ts` 升级跨海大桥接驳巴士细节（圆柱车轮/挡风玻璃/前照灯/尾灯/后视镜/车顶空调舱）；`models.ts` 为 `shapes[0,1,2,3,4,7]` 补充柔和垂直 `aShade` 接触渐变。
- **测试、性能与验收（`tests.mjs` / `craft-x49-check.mjs` / `bench-x49-final.json`）**：
  - 零额外贴图显存；Radeon 780M `节能 24.9 FPS`、`均衡 48.3 FPS`（GTT `343.7 MB`）、`高画质 53.3 / 53.0 / 54.8 FPS`、`极致 54.0 / 52.9 FPS`、`手机 50.3 FPS`、`wallToInteractiveMs 2,582 ms`。
  - `npm test` **`121/121 PASS`**；`npm run build` **PASS**（`dist/index.html` **`4,391,727 B`** / `gzip -9c` **`1,976,775 B`** / `1.885 MiB`，SHA-256 `7ed81716553a0f0bf02f750c5fd473d868b58c91b0c4b30713ad231e1d07040b`；`PortSim-1.8.0.zip` SHA-256 `00c78641b98e5c4861797ead7a995db531232f58c1022c8dc43f26914b88a7fa`）。
  - `craft-x49-check.mjs`、`verify:fast` **`5/5`** 及专项 GPU 回归 **`9/9`** 全部 **PASS**；SxS 9 机位与 4 城区诊断图读图通过，隐私扫描 `0` 匹配。

---

## [未发布 / 1.8.0-x1.48] - 2026-12-26

### 大屏实景观赏画质冲顶（`ultra-v6-*` 四城区旋转 PBR/夜灯池、水波/大气映画调校、几何缺陷根治与零 VRAM 性能反超）
- **四城区旋转本地坐标系 PBR 与夜灯池（`finishes.ts` `ultra-v6-*`）**：将护岸砌缝、柚木栈道板缝、雨夜水洼及街灯/码头/早茶街/门廊暖光池迁移至顶点着色器计算的城区本地坐标 `vWLoc`，一次点亮四城区夜景与雨夜；移除容器冗余 `sampleTrim(1.)` 采样，并将三平面权重改为 `n2 * n2` 消除 `pow(0., 4.)` 未定义风险。
- **水体、雨夜与大气光学调校（`optics.ts` / `daylight.ts` / `waterfront.ts` / `harbor.ts`）**：`waveH()` 精简为 3 点前向差分（`20 → 9` 次 `noise()/px`），改为各向同性交叉域扭曲波浪并收敛远海高光、加深蓝宝石吸收与近岸平静倒影；雨纹改为 `r1d*r1d` 高斯软环（消除 `pow(neg, 2.)`），细化双层斜雨丝；Tyndall 光束改为 `smoothstep(.52, .16, night)` 并按 `viewScale` 衰减消除蓝调/鸟瞰斜条纹；校准黎明/清晨/蓝调光比、灯塔光束、蒸气双色边缘光与池塘活水暗边；在 `optics.ts` 中仅对存在 `HalfFloat` MSAA resolve 椭圆伪影的 Mesa `radeonsi` 驱动置零 `maxSafeSamples`（Mac mini / Metal / NVIDIA / Intel / 软件渲染保留原生 MSAA）。
- **四城区几何修复与景观精修（`relief.ts` / `structures.ts` / `models.ts` / `architecture.ts` / `harbor.ts`）**：平滑东堤 `windIslet` 桥廊水下过渡（`bridgeFloor = -0.78 + ss(16.6, 18.0, l3x) * 1.2`）并重塑四钢柱玻璃候车亭/露台/长椅/暖灯、接驳车半径收至 `4.18`；加固旧港信号站岩崖与贴坡松林，新增渡轮实时开尔文尾流 `ferryWake`；修复集装箱撞色棕肋为同色肋条 + 铭牌 + 角锁并收敛桩帽尺寸；修复学园湾翼楼欧拉扭斜屋顶 Z-fighting 为阶梯铜顶曼萨德屋顶，落地清渠活水 `canalWater` 与日晷步道；柔化南岸花架/草丘并升级仓库暗基座/视差暖窗与东堤光伏玻璃铝肋。
- **测试、性能与验收（`apex-check.mjs` / `bench-x48-final.json`）**：
  - 零额外贴图显存；`极致 全景` **`42.7 → 54.7 FPS`**（GPU P50 **`31.8 → 25.0 ms`**，GTT **`-201.7 MB`**），`极致 早餐街` **`48.9 → 53.3 FPS`**，`高画质 全景` **`54.5 → 55.0 FPS`**，`手机 竖屏` **`52.0 → 53.7 FPS`**，`jsHeapMB` `42.63 → 35.57 MB`。
  - `npm test` **`120/120 PASS`**；`npm run build` **PASS**（`dist/index.html` **`3,825,135 B`** / `gzip -9c` **`1,791,192 B`**，SHA-256 `e91ce27991676b879abbe588988fad09ed3f9aabe79bca620d65b590053fddb1`；`PortSim-1.8.0.zip` **`4,485,791 B`**，SHA-256 `743b9e7527bd4deec32e733a9d20432199e0a4cc8479d1becc2bb2cdd98eb6ac`）。
  - `verify:fast` **`5/5 PASS`**；专项 GPU 回归 `10/10 PASS`（`district-identity-x43`、`bigmap-x44`、`shop-check`、`apex-gameplay-x46`、`lighting`、`districts`、`taskd`、`ultra`、`apex-check` [`Bloom 0.0003% / 0.0076%`]、`finale-check`）；同步更新 `apex-check.mjs` 对 Mesa `radeonsi` 下 `maxSamples === 0` 的断言。

---

## [未发布 / 1.8.0-x1.47] - 2026-12-26

### 全角色本地离线 `Qwen3-TTS VoiceDesign` 配音重铸、`128kbps` 外挂语音包与《摇篮》双语音实装
- **重构离线合成与双码率打包管线（`tools/visual/gen_voices.py` / `art/runtime/voices/*.mp3` / `voices.ts`）**：
  - 全角色统一采用本地离线 **`Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign`**（`model: "qwen3-tts-voicedesign"`），移除所有个人绝对路径与云端依赖，复用用户盲听选定的 6 段原声母带并按 F0/时长/响度护栏新合成其余 10 段。
  - **补齐 2 段 `x1.46`《摇篮》AI 语音**：`108` `cradle_pact_offer`（`12.77s / 178.4 Hz`）与 `109` `cradle_unplug_warn`（改用中性低平控制词压回 **`11.90s / 201.4 Hz`**，`>250 Hz` 占比 `11.3%`）；`welcome_harbor` 单次整段生成（`26.18s / 203.7 Hz`）并按实测波形静音谷自动标定 `ORAL_STORY_CUES = [0.31, 0.73, 1.01]`。
  - 同步输出 16 个 `24 kHz` 单声道 `128kbps` 外挂 MP3（`2,752,896 B`）至 `art/runtime/voices/`，并在 `voices.ts` 保留轻量 `20kbps` 内联 `dataUri` 兜底（`344,112 B`）与新增 `CRADLE_VOICE_BASE_ID` / `CRADLE_VOICE_CLIPS` / `renderCradleVoiceButton`。
- **智能双层音频加载器与竞态修复（`audio.ts` / `vite.config.js` / `package.json`）**：
  - 在线环境优先加载 `./voices/<id>.mp3`（`activeVoiceTier === "hq"`），离线或外部文件 `404` 时无缝回退至内联 `20kbps` `dataUri`（`activeVoiceTier === "inline"`）且不中断 `#voiceCaption`；新增 `playAttempt` 递增令牌修复 `onerror` 与旧 `play().catch` 异步竞态。
  - `vite.config.js` 新增 `portsim-voice-pack` 插件在 dev 与构建阶段同步 `dist/voices/*.mp3`；`package.json` 构建脚本同步打入 `PortSim-1.8.0.zip`。
- **战术直控舱与调度弹窗接入（`apex.ts` / `governor.ts` / `style.css`）**：
  - `#sandboxDeck` 第三页签（`🌊 四区·摇篮`）及调度弹窗锁态接入 `playCradle0` / `playCradle1` 按钮，并在 `acceptPact`、`forceUnplug` 及降级被锁拦截时自动播报对应原声。
- **测试与校验（`tests.mjs` / `forensic-voice-check.mjs` / `apex-gameplay-x46-check.mjs`）**：
  - `npm test` **`120/120 PASS`**（更新模型/音量/字幕断言并新增 `x1.47` 外挂包与直控舱测试）；`npm run build` **PASS**（`dist/index.html` **`3,819,254 B`** / `gzip -9c` **`1,788,528 B`**，Vite gzip **`1,790.86 kB`**，SHA-256 `39930e48eddca8a46ca660b2b3a90300bf3c27f02f5e3775be7d3741b0a068da`；`PortSim-1.8.0.zip` **`4,482,862 B`**，SHA-256 `621e8989700462f549cebef6e488a53d55f65eb47bd67d8c01c6b52c2dbd4385`）。
  - 在线 `:18826` `/voices/welcome_harbor.mp3` `HTTP 206`（`tier: "hq"`）与 `404` 无缝回退（`tier: "inline"`）校验通过；`verify:fast` **`5/5 PASS`（`94.8 s`）**；`CHECK_SHARE=1 smoke.mjs`、`forensic-voice-check.mjs`、`coach-act-voice-x34-check.mjs`、`theatre-check.mjs`、`apex-gameplay-x46-check.mjs` 及竞态修复后复测 `ux-guard-x42-check.mjs` 全部 **PASS**。

---

## [未发布 / 1.8.0-x1.46] - 2026-12-25

### 五大游戏性支柱全景升级（空间连携、跨湾动脉、远洋船期、急令、《摇篮》棘轮、战术直控舱与重玩矩阵）
- **新增核心玩法模块 `apex.ts` 与重玩矩阵模块 `tide.ts`（零默认增量设计）**：
  - 默认均衡态（`origin === "standard"`、`dynamic === false`、无已激活阵型/专精/船期/急令/契约）下，`economy(c)` 与 `tally(c)` 与无 `apex`/`tide` 字段的旧存档保持 100% 精确一致。
  - **6 大空间连携阵型（`COMBO_SPECS`）**：`三连智算簇`、`智造修船港`、`全天候生命线`、`烟火共富街`、`海湾创客园`、`零碳风电走廊`；`placement.ts` 支持成阵预览提示，`bubbles.ts` 新增建后 `ai-combo-ready` 提示气泡（置于 `ai-trade-discover` 之后避免遮蔽既有发现气泡），`harbor.ts` 在 `cityStage` 渲染脉冲阵型光环。
  - **四区异构专精与跨湾 3D 动脉（`WARD_SPECS` / `harbor.ts`）**：旧港渡轮、学园湾轻轨、南岸生态带、东堤斜拉跨海桥；每区建满 2 座匹配在运设施即可授牌领奖并点亮跨湾流动光球；台风封桥周若东堤与内湾缺双独立电网海底互备，跨海输电物理中断。
  - **7 类限时远洋船期订单 & 4 项市长急令**：自愿签约限时船期冲刺波峰奖惩（`#goal` 紧凑呈现进度，含 2 类动态潮汐池订单，`破产港务接盘侠` 奖金 `+35%`）；4 项急令覆盖 `机房液冷超频`（次周散热 −2 算力）、`环湾夜渡专班`、`工坊连夜扩建`（重置 `c.used` 支持同周二建，并清空 `undo` 防止回滚异常）与 `独立电网应急并网`。
  - **《摇篮》AI 糖衣炮弹契约与委托棘轮**：3 份救火契约（`港务托管补贴`、`云端算电调峰`、`恒温民生消费券`）立即救场但锁死最低 AI 等级并提升耦合度（`0..6`）；无审计/演练冷拔插头或高耦合降级引发 1 周交接阵痛，凭《独立审计》或《人工演练》可低价无阵痛合法拔插头并永久获 `+5` 自主权。
  - **5 大市长出身宪章、动态潮汐、异构四城战役与 8 枚勋章墙**：第 1 周开场简报可折叠选择 5 种出身与种子化动态灾害日历（`hazards.ts` 读取 `getActiveHazardCalendar`）；`mode=3` 四城战役四章分别接入《母港大潮》《极夜余热供暖》《莫比乌斯竞价潮》《暖瀑补贴与时间争夺》法则；独立持久化 `portsim-medals-v1` 8 枚勋章墙（不改动 `save-transfer.ts` 槽位数）。
- **非模态悬浮「战术直控舱」（`governor.ts` / `shortcuts.ts` / `harbor.ts` / `style.css`）**：
  - 右栏新增 `⚡` 按钮（`area === -1` 首页与序章严格隐藏）与快捷键 `T`；采用独立样式隔离的 `<div id="sandboxDeck">`（`z-index: 12`、`flex` 内部滚动、不遮挡 3D 旋转缩放），三页签直控算力/委托/设施、船期/急令/阵型与四区专精/《摇篮》棘轮；地块面板置顶阵型授牌与 `连夜扩建` 入口。
  - 修复初版图板审查发现的 `<aside>` 标签继承全局侧栏圆形按钮样式的问题（改为 `<div>` 并增加按钮复位样式），以及 `320×640` 屏宽下 8 枚侧栏按钮紧致间距。
- **测试与校验（`tests.mjs` / `apex-gameplay-x46-check.mjs` / `tools/verify-gpu.mjs`）**：
  - 新增 8 项 `x1.46` 单元测试与 Radeon 780M 端到端脚本 `apex-gameplay-x46-check.mjs`（纳入 `verify-gpu.mjs` `full` 档）。

### 验收与性能
- `npm test` **`119/119 PASS`**（`524 ms`）。
- `npm run build` **PASS**（`dist/index.html` **`3,744,072 B`** / `gzip -9c` **`1,733,311 B`**，Vite gzip **`1,736.81 kB`**，SHA-256 `1656f081e1371944bae079a49f15f10c12e3a74ea4bc10b1e69cd3fc6eb4e2e7`；`PortSim-1.8.0.zip` **`1,737,713 B`**，SHA-256 `f21db47473b5ee149a12720fdc1a9030dceee6e33fc9845f3a927a80c255a859`，`unzip -l` 仅含 `index.html`）。
- `apex-gameplay-x46-check.mjs` **PASS**（`.sxs/apex-x46/gameplay-apex-plate.png` 实机复核全绿）；`verify:fast` **`5/5 PASS`**（最终产物复核通过）；`bigmap-x44` / `district-identity-x43` / `bubbles` / `placement` / `foundry-treaty` / `shutdown` / `social-compass-x36` / `finale-retro-x38` **8/8 PASS**。
- 9 机位同后端无头 SxS（首页与序章 `area === -1`，vs `.sxs/before`）：**全部 9 机位精确 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`、`size_mismatch: 0.0`**。

---

## [未发布 / 1.8.0-x1.45] - 2026-12-25

### 临湾市二维马蹄形环湾海岬大地图与四城区异构街区肌理（打破直线共线与四倍复制）
- **二维非共线环湾地貌与跨海交通体系（`relief.ts` / `coast.ts` / `structures.ts` / `distant-cities.ts` / `distant-poses.ts`）**：
  - 将 `WARD_X = [-36, -12, 12, 36]` 重构为 `WARD_POSES` 四朝向环湾布局：`0 旧港 (-26, -1, +0.44)`、`1 学园湾 (-1, -21, -0.16)`、`2 南岸 (0, +19, +0.20)`、`3 东堤 (+29, +2, -0.44)`；导出 `wardToWorld`、`worldToWard`、`nearestWard(x, z)`、`CITY_RAIL_POINTS`、`BAY_CAPE` 与 `ISLAND_LANDING`。
  - `elevationCity()` 升级为 `112×96`（`416×352` 网格、`417×353` 海岸掩码）有机海湾：西山嶙峋岩峰（信号塔按 `elevationCity` 实测高度立于峰顶）并柔化西北挡土台地接缝、北麓丘陵与东北海岬桥头、西岸半岛颈、南岸金沙沙咀、蜿蜒清河峡谷、中心深水内海与 360° 东水道（边缘柔和入海）。
  - `interWardConnectors(m, land)` 新增弧形跨河铁路高架（配切线转向列车与东北山洞口）、环湾西路滨海公园道（含连桥八角观景亭）、21 单位红钢斜拉跨海大桥（双塔拉索与往返接驳车）及环湾双层客运渡轮；隔海三城外移至 `(-68, -58)`、`(22.5, 60.5)`、`(76, 5.5)`。
- **四套异构城区街区肌理（`architecture.ts` / `models.ts`）**：
  - 新增 `districtBackdrop(m, area)`，在 `area >= 0` 下完全移除共享 `23×6.2` 矩形背板、11 连排 `skylineBlock` 与 4× 复制直高架：旧港为 L 型砖砌台地/老仓烟囱/高台钟楼/货运铁路支线与突堤；学园湾无高架，配清渠林荫步行道、三座拱桥、低阶梯绿草坪半圆剧场、铜顶圆厅图书馆与带坡顶铜瓦/暖窗/对齐柱廊的对称学馆翼楼及亲水石阶；南岸无高架，配榕树三角梅花廊、三座斜坡绿丘别墅岛与柚木沙滩露台；东堤为 360° 深玄武岩切角沉箱人工岛，配消浪块、高密度摩天楼簇、`H` 直升机坪与跨海桥闸门。
- **旋转场景图、姿态感知 GI/海面与 2D 兜底图（`harbor.ts` / `bounce.ts` / `finishes.ts` / `landmarks.ts` / `shop.ts` / `street.ts` / `optics.ts` / `map.ts`）**：
  - 将 `bounceCenter` 升级为 `bouncePose`（`vec4(cx, cz, cosY, sinY)`），同步更新 `bake(..., originX, originZ, yaw)` 与 5 处着色器；`optics.ts` 恢复 `PlaneGeometry(200, 200)` 并在 `area === 99` 时 `scale = 1.8`，补齐 `shipYaw` / `wardPoses[4]`，让序章与首页重回全机位精确 `0.0%`；`harbor.ts` 对齐四城区旋转朝向、3D `pick()`、鸟瞰 `(1, 0.48, -1)` 与 `stops`/`山海`/`follow`/`travel()`；`map.ts` 替换为简洁 C 形环湾徽章。
- **测试与校验（`tests.mjs` / `bigmap-x44-check.mjs` / `district-identity-x43-check.mjs`）**：
  - 更新 `x1.45` 单测校验非共线三角面积、最小间距、中心海湾与 360° 东水道及 4 套异构 `districtBackdrop` 签名；更新 `bigmap-x44-check.mjs` 校验二维屏幕跨度（`spreadX > 260`、`spreadY > 200`）与零浮标重叠。

### 验收与性能
- `npm test` **`111/111 PASS`**（`802.78 ms`）。
- `npm run build` **PASS**（`dist/index.html` **`3,699,297 B`** / `gzip -9c` **`1,717,516 B`**，Vite gzip **`1,721.40 kB`**，SHA-256 `9cf1484ee24913f75869e421900b791d6716d9a12199812455fadcf97693982e`；`PortSim-1.8.0.zip` **`1,722,263 B`**，SHA-256 `26c17e91f578e05e8d7959e7cf84ecf21070f0abd77cf90a5364a982fb02de55`，`unzip -l` 仅含 `index.html`）。
- `bigmap-x44-check.mjs` **PASS**（`zoom = 0.284`、`spreadX = 416px`、`spreadY = 285px`、`旧港1座 / 学园湾1座 / 南岸1座 / 东堤2座`、顺滑飞掠与旋转地面直点、序章隔离、`390×844` / `320×640` 零溢出零重叠）；`district-identity-x43-check.mjs` **PASS**（中央港区裁剪差异 `> 12` 达 **`85.52%–92.03%`**、`> 8` 达 **`90.16%–94.88%`**）。
- Radeon 780M `npm run verify:fast` **`5/5 PASS`（`185.2 s`）**；`districts.mjs`、`shop-check.mjs`、`placement-check.mjs`、`bubbles-check.mjs`、`finale-check.mjs` 全部 **PASS**（根目录无残留 PNG）。
- 9 机位同后端无头 SxS（首页与序章 `area === -1`，vs `.sxs/before`）：**全部 9 机位精确 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`、`size_mismatch: 0.0`**。

---

## [未发布 / 1.8.0-x1.44] - 2026-12-25

### 临湾市四城区无缝连续海岸线大地图、全城总览鸟瞰与顺滑飞掠切区（方案 B · 阶段 1）
- **统一 `132×44` 连续海岸地形与跨区交通廊道（`relief.ts` / `structures.ts` / `coast.ts` / `architecture.ts` / `models.ts`）**：
  - 保留 `elevation()` 原貌不变；新增 `WARD_X = [-36, -12, 12, 36]`、`nearestWard(x)` 与 `elevationCity(x, z)`，以西→东自然平滑过渡拼接四区高度场并渐变收束北麓山脊（`z < -13.2` 淡出至 `-21.6`），消除北缘直断崖。
  - `coast.ts` 新增 `area === 99`（`shorelineCity()`）统一 `448×160` 地形网格与 `449×161` 海岸掩码；`structures.ts` 支持 `offsetX` 并新增 `interWardConnectors(m)`（清河木拱桥引道、海岬滨海绿廊、内湾箱梁栈桥 `z = -2.37`、西山铁路隧道与东端延伸）；`districtViaduct` / `city()` 支持 `spanHalf = 12` 拼接无重叠全程 128 单位高架铁路与列车。
- **四区真实玩家设施同屏挂载与光影适配（`harbor.ts` / `finishes.ts` / `bounce.ts` / `shop.ts` / `street.ts` / `landmarks.ts` / `optics.ts` / `distant-cities.ts` / `distant-poses.ts` / `waterfront.ts` / `characters.ts`）**：
  - 拆分 `activeStage`（定位至 `WARD_X[area]`）与 `cityStage`（同步挂载 `cityWards[0..3]` 真实玩家已建/升级/停机设施与邻区边缘光晕）；`BreakfastStreetHD` 仅挂载于当前聚焦城区以保持 `NUM_POINT_LIGHTS === 1`（`shop=4`）；`waterfront.ts` / `street.ts` / `characters.ts` 放宽挂点至 `T.Object3D`。
  - `finishes.ts` / `bounce.ts` / `shop.ts` / `street.ts` / `landmarks.ts` 新增 `bounceCenter` 与 `cityMap` 世界坐标偏移 GI 采样；`optics.ts` 加宽海面至 `360×320` 并按 `localX` 过渡四区水色与浪涌，切区不重建地形，鸟瞰下按 `viewScale = orthoHalf.x / 13.5` 缩放景深/雾效防止外区虚化；隔海三城外移至大地图外侧（北辰城 `(-42, -35)`、星河洲 `(18.5, 33.5)`、晴沙港 `(74, 5.5)`）。
- **全城总览鸟瞰、`全` 按钮/`M` 键、城区浮标与顺滑飞掠切区（`harbor.ts` / `governor.ts` / `game.ts` / `society.ts` / `shortcuts.ts` / `main.ts` / `map.ts` / `style.css`）**：
  - 多城区模式下解锁 `minZoom = 0.21`（滚轮、双指捏合、右栏 `全` 按钮 `data-birdseye` 与快捷键 `M`），动态计算 `camBack` 与 `sun.shadow.camera` 视锥消除近裁切；新增 `cityCamInit` 守卫防止异步加载地标/早餐铺重建 `skylineArea` 时将鸟瞰 `zoom` 重置回 `1`。
  - 鸟瞰模式（`zoom < 0.62`）隐藏 12 枚局部图钉与气泡，呈现 4 枚带在建数量角标的 `.ward-pill` 城区浮标（`z-index: 2` 确保不拦截 `.lighting` 面板点击）；点击浮标、直接点击画布 3D 地面（`pick()` 返回 `100..103`）或左栏/快捷键 `1–4` 均可沿海岸顺滑 `flyTo`（`prefers-reduced-motion` 即时到位）；支持 `focus.x ∈ [-48, +48]`、`focus.z ∈ [-11, +11]` 自由拖拽浏览。
  - `map.ts` 2D 兜底图补充西/东延续标识；`area === -1`（首页与六周序章）严格保持 `minZoom = 1`、隐藏 `全` 按钮与 `cityStage`。
- **测试与校验（`tests.mjs` / `bigmap-x44-check.mjs` / `district-identity-x43-check.mjs` / `tools/verify-gpu.mjs`）**：
  - 新增 `x1.44` 连续高度场、24 单位高架桥跨与 `M` 键单测；新增 `bigmap-x44-check.mjs`（加入 `verify-gpu.mjs` `full` 档）并更新 `district-identity-x43-check.mjs` 对齐统一四区坐标。

### 验收与性能
- `npm test` **`111/111 PASS`**（`437.97 ms`）。
- `npm run build` **PASS**（`dist/index.html` **`3,686,516 B`** / `gzip -9c` **`1,711,983 B`**，Vite gzip **`1,715.36 kB`**，SHA-256 `b01a66c1eada16d9acfeb83f4845760dc5c073afdf4d725eee1d036bb1fffc64`；`PortSim-1.8.0.zip` **`1,716,331 B`**，SHA-256 `3d341748413651a851979278d234deb8b2f4c0746c129985ef0b0e351312cea5`，`unzip -l` 仅含 `index.html`）。
- `bigmap-x44-check.mjs` **PASS**（清晨/夜晚鸟瞰 `zoom = 0.212`、四区实时建筑 `旧港1座 / 学园湾1座 / 南岸1座 / 东堤2座`、顺滑飞掠与 3D 地面直点、序章隔离、`390×844` / `320×640` 零溢出）；`district-identity-x43-check.mjs` **PASS**（中央港区裁剪差异 `> 12` 为 **`79.84%–86.04%`**、`> 8` 为 **`85.24%–88.20%`**，`shop=4`，降级与 2D 兜底全过）。
- Radeon 780M `npm run verify:fast` **`5/5 PASS`（`83.9 s`）**；`districts.mjs`、`shop-check.mjs`、`placement-check.mjs`、`bubbles-check.mjs`、`finale-check.mjs`、`shutdown-check.mjs`、`foundry-treaty-check.mjs`、`epilogue-check.mjs` 全部 **PASS**（根目录无残留 PNG）。
- 9 机位同后端无头 SxS（vs `.sxs/before`）：`ui-portrait` / `breakfast-street` / `crosswalk` / `harbor-dock` / `bay` **5 机位精确 `0.0%`**；4 组全景机位仅因 `360×320` 加宽海面网格浮点插值出现 **`changed_pct: 0.02%`、`mean_delta: 0.03`、`luma_diff: 0.0`、`size_mismatch: 0.0`**（零视觉回归）。

---

## [未发布 / 1.8.0-x1.43] - 2026-12-25

### 临湾市四城区 3D 建筑、地形、植被、基建、色调与 2D 地图差异化
- **四套城区主题与建筑/景观重构（`architecture.ts` / `models.ts`）**：
  - 导出 `DISTRICT_THEMES`、`districtWaterKind()`、`districtTree()`、`districtEmptyLot()`、`districtBuiltPark()`、`districtPowerPlant()`、`districtShopsApron()`、`districtHeadlandBeacon()` 与 `districtViaduct()`，为 `0` 旧港、`1` 学园湾、`2` 南岸、`3` 东堤赋予完全独立的材质、植被、水体、高架桥墩与海角信标造型；补齐 `glass = 0x416e7e` 并移除 `models.ts` 未使用的 `commons` 导入。
  - 修复三处地块水体池沿（`well` 八角红砖井圈、`oasis` 12 段珊瑚象牙椭圆池沿、`mirror` 深板岩围边），确保水面完整外露且无破缝/闪烁。
  - 严格隔离地标挂载（`Landmark_Lighthouse` 仅 `area === 0`、3 台风车仅 `area === 3`、`Landmark_Pavilion` 仅 `area === 2`、`Landmark_Power` 仅 `area === 3`）；并修复 `models.ts` 港口顶排 3 只集装箱在 `area === -1` 下误用 `cPalette[(a + 1) % 4]` 的回归，确保首页与 6 周序章 100% 保持原貌。
- **水域渲染、南岸帆船与 UI 城区指示条（`harbor.ts` / `governor.ts` / `style.css`）**：
  - 新增矩形无裁切水面 `rectWaterGeo`/`rectWaterMat` 与南岸专属双帆船 `southShoreSails`；按城区切换 `film.tint` 水色调并在离开 `area <= 0` 时调用 `clearLighthouseLandmark()`。
  - `<main data-area="0..3">` 为当前选中城区按钮显示 3px 主题色底线。
- **2D 兜底地图同步区分四城区（`map.ts`）**：
  - 仅在 `s.city` 存在时按城区切换波纹色、岸外地标（西山脊与望塔 / 清河木桥 / 金色沙滩与遮阳伞 / 斜拉桥与风车）、岸墙/道路/地块底色、吊机/集装箱色及四类电站轮廓；`!s.city` 保持完全不变。
- **校验与测试（`tests.mjs` / `district-identity-x43-check.mjs` / `tools/verify-gpu.mjs`）**：
  - 新增 `x1.43 四城区主题、水体分类与建筑几何签名两两区分` 单测；新增 `district-identity-x43-check.mjs`（加入 `verify-gpu.mjs` `full` 档），验证 6 组中央港区 `[15%..85%]` 裁剪差异 `>= 30%`、地标/早餐街门控、回退降级、窄屏零溢出及 2D 兜底 4 哈希互异；并将 NotoSansCJK-VF 置顶确保拼图中文标题清晰。

### 验收与性能
- `npm test` **`110/110 PASS`**（`906.15 ms`）。
- `npm run build` **PASS**（`dist/index.html` **`3,670,014 B`** / `gzip -9c` **`1,706,066 B`**，Vite gzip **`1,709.64 kB`**，SHA-256 `4691965f0c2728faed145f696fc5240b439db15d4f9b10622e1bbe8ef7d95283`；`PortSim-1.8.0.zip` **`1,710,610 B`**，SHA-256 `9532bc6b9142028fff74fc5efae56280ebdb15dbbb69b46082b880b5c0cf0783`，`unzip -l` 仅含 `index.html`）。
- `district-identity-x43-check.mjs` **PASS**：`0-1: 73.58%`、`0-2: 78.69%`、`0-3: 74.46%`、`1-2: 70.87%`、`1-3: 72.03%`、`2-3: 78.76%`（`> 12` 阈值，`> 8` 为 `75.92%–81.01%`）；`shop=4` 全城区成立；`3 -> 0` 往返恢复灯塔；`?landmarks=fail` / `?shop=fail` 4/4 通过；`320×640` / `390×844` 零溢出；2D 兜底 4 哈希互异。
- Radeon 780M `npm run verify:fast` **`5/5 PASS`（`181.2 s`）**（`smoke.mjs` `38.4 s`、`standard.mjs` `35.5 s`、`home-check.mjs` `26.7 s`、`tutorial-check.mjs` `38.2 s`、`ux-guard-x42-check.mjs` `42.5 s`）。
- 9 机位同后端无头 SxS（vs `.sxs/before`）：**全部 9 机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`、`size_mismatch: 0.0`**。
- 前序同批（仅差 `models.ts` `area === -1` 顶排 3 只集装箱 1 行修复）已通过 `districts.mjs`、`shop-check.mjs`、`shutdown-check.mjs`、`foundry-treaty-check.mjs`、`epilogue-check.mjs`、`placement-check.mjs`、`bubbles-check.mjs` 全部 7 项专项 GPU 回归。

---

## [未发布 / 1.8.0-x1.42] - 2026-12-25

### 移动端捏合缩放、WebGL 恢复、浮动字幕 `CC`、快捷键、跨端存档与文档同步
- **双指捏合缩放与防跳变/防误触（`gestures.ts` / `harbor.ts`）**：
  - 新增纯函数 `computePinchZoom`（`1.0×–4.8×`）；替换单指拖拽为多指针追踪表，支持双指中点锚定捏合缩放、单指抬起自动重锚防视角跳变、`260 ms` 捏合后防误点击窗口及 `setPointerCapture` 容错。
- **WebGL 上下文丢失恢复与二维降级（`daylight.ts` / `optics.ts` / `harbor.ts` / `main.ts`）**：
  - `studioSky` 追踪并暴露 `.rebuild()`（释放旧 RT 并重建 4 张 HDR PMREM 天空目标）；`optics` 暴露 `.invalidate()`（重置阴影/光学/反射目标）。
  - `harbor.ts` 监听 `webglcontextlost` / `webglcontextrestored`，弹出 `.webgl-guard-banner` 提供一键「切换二维简图」（`main.ts` 替换全新 2D `<canvas>` 并重绘），并暴露 `__PORTSIM_CAMERA__`、`__PORTSIM_WEBGL_GUARD__` 与 `zoomBy` / `rotateQuarter` / `resetCamera` / `togglePhoto` / `cameraState` / `dispose`。
- **顶层浮动自动口述字幕 `CC`（`voices.ts` / `audio.ts` / `index.html` / `style.css`）**：
  - 新增 `ALL_VOICE_CLIPS`、`findVoiceClip` 与 `voiceSubtitleAt`（`welcome_harbor` 三段切分，其余按句长比例分配）；
  - 新增 `#voiceCaption[popover="manual"]` 顶层字幕条（`pointer-events: none`，零 `<button>`/`<img>`/`<aside>`），仅在播音期间显现，并在暂停菜单新增独立 `portsim-cc-v1` 开关。
- **桌面端快捷键（`shortcuts.ts` / `main.ts` / `governor.ts` / `tutorial.ts`）**：
  - 新增纯函数 `resolveHarborKeyCommand`，支持 `1–4`、`R`、`H`/`0`、`+`/`=`、`-`/`_`、`V`、`L`、`Z`/`Ctrl+Z`/`Cmd+Z`、`Space`（仅无交互元素聚焦时）与 `?`，不劫持 `Tab`、`Escape` 或浏览器组合键，弹窗与输入聚焦期间自动避让。
- **零后端离线存档备份与跨端续玩（`save-transfer.ts` / `home.ts` / `main.ts` / `governor.ts`）**：
  - 支持 `PS1:<base64url>` 存档码与 `.json` 备份文件导出/导入，白名单覆盖各模式存档、`portsim-prologue-grad-v1`、`portsim-legacy-v1` 与 `portsim-last-mode`，严格槽位校验确保损坏数据零污染原 `localStorage`；`home.ts` 保留 6 个 `.sail` 模式入口。
- **分层硬件 GPU 校验与文档同步（`tools/verify-gpu.mjs` / `package.json` / `README.md` / `RELEASE_NOTES.md` / `docs/QUICK_REFERENCE.md` / `docs/PLAYTEST_KIT.md` / `PROGRESS.md`）**：
  - 新增 `npm run verify:fast`（5 套）与 `npm run verify:gpu`（21 套），非侵入式注入 Radeon 780M ANGLE OpenGL 启动参数。
  - 将全部说明与验收文档同步至 `1.8.0-x1.42`（统一 `市长`/`周`/`箱`、14 段离线 MP3 清单、双指捏合/WebGL 恢复/`CC` 字幕/快捷键/`PS1:` 存档备份）。

### 验收与性能
- `npm test` **`109/109 PASS`**（新增 `voiceSubtitleAt`、`computePinchZoom`、`save-transfer.ts` 与 `resolveHarborKeyCommand` 4 项单测）。
- `npm run build` **PASS**（`dist/index.html` **`3,645,664 B`** / `gzip -9c` **`1,698,163 B`**，Vite gzip **`1,701.26 kB`**，SHA-256 `f45e134b560c2c319c896d16b7b157f5e6c5b12dc4e8b679edc1f5d8bbab18b5`；`PortSim-1.8.0.zip` **`1,702,468 B`**，SHA-256 `5906f1e5d32bc5dde878124162581f74203add7ad9c63b0a41e8e37bb11ae627`，`unzip -l` 仅含 `index.html`）。
- Radeon 780M GPU 回归：`npm run verify:fast` **`5/5 PASS`（`131.0 s`）**（`smoke.mjs` `25.6 s`、`standard.mjs` `21.2 s`、`home-check.mjs` `21.3 s`、`tutorial-check.mjs` `32.4 s`、`ux-guard-x42-check.mjs` `30.4 s`）；`CHECK_SHARE=1` `smoke.mjs` **PASS**；`social-compass-x36-check.mjs` / `crisis-prologue-theme-x37-check.mjs` / `finale-retro-x38-check.mjs` **PASS**；同轮前序 `polish-x30-check.mjs` / `portrait-check.mjs` / `coach-act-voice-x34-check.mjs` **PASS**。
- 9 机位同后端无头 SxS（vs `.sxs/before`）：**全部 9 机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`、`size_mismatch: 0.0`**（注：跨后端直接对比 Radeon 780M ANGLE OpenGL 与旧 SwiftShader 仅见 `0.6%–1.87%`、`luma_diff +0.2–+0.4` 抗锯齿与玻璃模糊微差）。

---

## [未发布 / 1.8.0-x1.41] - 2026-12-22

### 精简冗余 UI 与直接自动口述
- **开场背景与幕间旁白改为直接自动口述（`audio.ts` / `main.ts` / `governor.ts`）**：
  - `audio.ts` 新增零 UI 根属性 `document.documentElement.dataset.activeVoice` 状态同步及冷启动一次性手势兜底（仅在浏览器拦截自动播放且未静音、非点击按钮/链接/`Escape` 时补播）。
  - 进入序章或主线 `intro` 背景简报（含新游戏直跳、重开与暂停菜单重看）直接自动播放林岚开场口述（`WELCOME_VOICE_ID = 100`）；关闭弹窗、点击链接或静音立即中断。
- **移除冗余手动语音卡片、文字稿折叠条与重复入口（`tutorial.ts` / `narrative.ts` / `main.ts` / `governor.ts`）**：
  - 从序章/主线开场简报、晋升简报和 `玩法指南` 移除 `.oral-story-card`（`听林岚口述故事背景` 按钮 + 折叠文字稿）；保留 `玩法指南` 内的三户自述试听按钮。
  - 从教学引导卡 `.tutorial-coach` 移除 `🔊 听背景`（`coachStory`）按钮及字幕条，精简为 `[？指南]` 与 `[收起 ×]`。
  - 从第 7/14 周幕间扉页 `.act-chapter-card` 移除 `.act-voice-row` 播放按钮栏（继续自动播报，`三幕纪事` 总览弹窗仍保留回听入口）。
  - 移除序章与主线 `intro` 简报底部重复的 `📖 查看规则与指标图解` 按钮，仅保留唯一主 CTA（`开始第 1 周 ›` / `出任市长`）；暂停菜单将 `worldGuide` 文案改为 `🧭 玩法与指标指南`，与 `📖 重看故事背景` 明确区分。
  - 清理无用的 `.oral-transcript` 展开态恢复与 `syncOralStoryDom` 引用。
- **更新测试契约（`tests.mjs` / `tutorial-check.mjs` / `coach-act-voice-x34-check.mjs`）**：断言精简后的简报、引导卡与幕间扉页不再包含冗余语音/文字稿按钮，同时验证进入 `intro` 与第 7/14 周幕间扉页直接自动播报（`100` / `106` / `107`）且关闭/静音即时停播。

### 验收与性能
- `npm test` **`105/105 PASS`**（`0.34 s`）。
- `npm run build` **PASS**（`dist/index.html` **`3,621,466 B`**，Vite gzip **`1,691.18 kB`**，SHA-256 `aa06b2f20677a2d79ccc1e1375662d2fbe33a1a573f5102db69946da6123cecb`；`PortSim-1.8.0.zip` SHA-256 `3fab91c423e01e246ca7d35176ca3d10fb3eaa967bdf231f28e0b0e0342b0be9`）。
- Radeon 780M GPU 回归：`tutorial-check` / `coach-act-voice-x34-check` / `polish-x30-check` / `home-check` / `social-compass-x36-check` / `crisis-prologue-theme-x37-check` / `finale-retro-x38-check` 全绿；HTTP `:18826` 实机点击 `▶ 新游戏` 与 `二十周标准局` 均确认 `dataset.activeVoice === "100"` 自动起播、`playWelcome`/`worldGuide`/`.oral-transcript`/`coachStory` 为 `0`、点击 `开始第 1 周 ›` 立即停播；9 机位 SxS（vs `.sxs/before`）**全部 9 机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。

---

## [未发布 / 1.8.0-x1.40] - 2026-12-22

### 全流程试玩 UI 与玩法清晰度打磨
- **修复弹窗 `<section>` 整屏空白拉伸（`style.css`）**：将 6 处视口级 `section` 规则收窄为 `main > section` / `.replaying > section` 等直接子代选择器，消除 `<dialog>` 内 `.social-diagnosis` / `.social-compass` / `.crisis-dilemma` 等卡片在桌面端被强制拉成 `100dvh` 空白框的问题。
- **行动优先的弹窗排版（`council-view.ts` / `sociology.ts` / `governor.ts` / `style.css`）**：
  - `市民听证会` 将老周/阿棠/林岚的请愿原话与答复按钮置顶，AI 症候诊断下移至请愿之后（无请愿时仍置顶）。
  - `市政法典` 使用紧凑版 `renderSocialCompassCard(c, true)` 并精简 `.sd-calm-copy`，让首屏直接显示法典流派与开关按钮。
- **法典显式开关与左栏操作层级（`governor.ts` / `style.css`）**：为法典按钮增加 `✓ 已启用` / `○ 未启用` 胶囊状态；左栏按 `gov-core` / `gov-pact` / `gov-ref` 区分核心操作与查阅工具，为待调度/协定窗口添加 `.has-cue` 零占位圆点；在 `算力调度` 中将 `⚓ 《谁能开厂》配额与学徒试船` 前置至 `AI 委托` 上方。
- **文案与新手引导纠偏（`main.ts` / `tutorial.ts` / `governor.ts`）**：序章终局去重次级按钮为 `选择其他模式`（保留 `data-id="modes"`）；`computeStandardCoachStep` 新增可选参数 `blockedReason`，准确区分 `本周提案`、`预算超支` 与 `供给不足`。
- **算力与科研透明化 + 发现性气泡（`governor.ts` / `build-coach.ts` / `inspector.ts` / `bubbles.ts` / `style.css`）**：六大算力部门行内新增实时微提示并锁定 `-` / `+` 按钮同行对齐；`技术突破` 与 `算力明细` 显性说明科研产出转化规则；`bubbles.ts` 建后分支新增 `ai-tech6-traffic` / `ai-idle-compute` / `ai-foundry-discover` / `ai-trade-discover` 四枚只读引导气泡。
- **《昂贵的自由》动态回溯文案（`sociology.ts`）**：根据本局是否启用《全民分红》/《居民持股》与终局决议（`分区共存` / `否决协议`）动态输出无矛盾回溯解释，严格保留非剧透与零 `执政` 约束。

### 验收与性能
- `npm test` **`105/105 PASS`**（`0.37 s`，新增 `x1.40` 全量行为单测）。
- `npm run build` **PASS**（`dist/index.html` **`3,623,714 B`** / `gzip -9c` **`1,690,468 B`**，Vite gzip **`1,693.59 kB`**，SHA-256 `b9061806379065ea79728f2807878e74a7c647b32c2fdb29f2f95c70e94bb63f`；`PortSim-1.8.0.zip` **`1,694,836 B`**，SHA-256 `655bbd711f412729140223880d468ca01682fdeb2d675121db28868ebbbbba3f`）。
- Radeon 780M 实机回归：`home-check` / `tutorial-check` / `bubbles-check` / `coach-act-voice-x34` / `social-compass-x36` / `crisis-prologue-theme-x37` / `finale-retro-x38` + 6 周双线与 20 周标准局全流程（含第 16 周过热、分区共存、重返街头、切沙盒）全绿；`1280×800` 与 `320×640` 弹窗零溢出、法典开关首屏可见、`市民听证会` 请愿置顶、调度 `-`/`+` 同行零折行；9 机位 SxS（vs `.sxs/before`）**全部 9 机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。

---

## [未发布 / 1.8.0-x1.39] - 2026-12-21

### TapTap H5 合规打包加固与 TapTap / 小红书匿名首发物料包
- **容器与隐私加固（`index.html` / `main.ts` / `.gitignore`）**：
  - `index.html` 视口标签新增 `maximum-scale=1,user-scalable=no` 对齐 TapTap H5 WebView 规范，并将 `<meta name="description">` 更新为「二十周标准局、五分钟六周序章」。
  - `main.ts` 战报卡在检测到 TapTap 容器（`"tap" in window`）时隐藏 `复制挑战链接` 按钮，避免内部宿主 URL 泄露。
  - `.gitignore` 新增 `.local/` 隔离生成的发行图片与压缩包。
- **匿名发行物料生成器（`tools/visual/build_taptap_xhs_kit.mjs`）**：
  - 基于 Radeon 780M `极致` 画质一键生成 `01-TapTap上架物料/`（H5 ZIP、`512×512` 直角 Icon、`1920×1080` 仅含游戏标题的落日海港 Banner、`5` 张 `540×960 @ 2×` Retina 移动排版 `1080×1920` 实机图及合规填写指南）与 `02-小红书首发图文包/`（`6` 张 `1080×1440` `3:4` 零外链/零二维码/零水印轮播图 + 3 套文案与防掉马指南），并打总包 `PortSim-TapTap-XHS-Kit.zip`（`13,658,187 B`）。
- **下载画廊（`:18826/kit/`）**：升级 `serve_portsim_web.py` 在保留 `/` 游戏试玩的同时提供素材预览、ZIP/单图下载与兼容非 HTTPS LAN 的文案一键复制。

### 验收与性能
- `npm test` **`104/104 PASS`**（`0.44 s`，新增 `x1.39` 视口元数据及源码/清单零个人身份信息扫描单测）。
- `npm run build` **PASS**（`dist/index.html` **`3,617,433 B`** / `gzip -9c` **`1,688,824 B`**，Vite gzip **`1,691.30 kB`**，SHA-256 `ca3d8b498039c5fa10164ac7d33013526a94186c52d50c33c9a2482fa6e40c73`；`PortSim-1.8.0.zip` **`1,692,816 B`**，SHA-256 `e893afd26d46d2e558c98e1b04a03515c0fcb6905a33f66b081f01e5d7ed3db7`）。
- Radeon 780M 实机回归：`smoke.mjs` / `home-check.mjs` / `crisis-prologue-theme-x37-check.mjs` / `finale-retro-x38-check.mjs` 全绿；9 机位 SxS（vs `.sxs/before-x1.29`）**全部 8 个三维机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。

---

## [未发布 / 1.8.0-x1.38] - 2026-12-21

### 终局社会演化答卷卡与公投四路平行回溯对比
- **扩展纯只读模块 `sociology.ts`**：
  - **终局社会演化答卷卡（`evaluateFinaleGovernanceReport` / `renderFinaleGovernanceAnswerCard`）**：汇聚全城前期→终局社会形态演化轨迹、六维罗盘、五次危机两难立场轨迹（`制度破局 / 民生兜底 / 效率妥协 / 未触发`）、四大治港法典流派投入、一句话自动化社会总判，以及四项公投决议（`批准托管 / 否决协议 / 延期谈判 / 分区共存`）基于 `morning()` 实算的次周清晨平行对照。
  - **街头尾声「公投后回溯对比与改写路径」卡（`renderEpilogueRetrospectiveCard`）**：针对全部六篇街头尾声与平稳结局输出专属制度改写路径、四路公投次周对照与一行治港足迹胶囊（旧版 pre-1.8 存档严格省略；零 `<button>` / `<img>` / `<aside>` / `.pairs` / 剧透词，无循环依赖）。
- **接线与样式（`governor.ts` / `epilogues.ts` / `style.css`）**：
  - 在 `page === "vote"` 补充 `.sc-inline` 社会演化走向提示，在 `page === "result"`（`mode !== 4`）接入终局答卷卡，在 `renderEpilogueModal` 非旧档分支接入尾声回溯对比卡；`320×640` 竖屏单列自适应零横向溢出。
  - 零改动经济/计票数学、存档键（`portsim-v1`、`portsim-city-1-*`）、3D 场景与 14 段离线配音。

### 验收与性能
- `npm test` **`103/103 PASS`**（`0.34 s`，新增演化轨迹切换、危机立场计数、四路 `morning()` 数值一致、6 尾声+平稳结局改写文本区分及最小旧档安全单测）。
- `npm run build` **PASS**（`dist/index.html` **`3,617,381 B`** / `gzip -9c` **`1,688,781 B`**，Vite gzip **`1,691.26 kB`**，SHA-256 `bcb002ede8eee308e6c5f6d9c645b8282f9ea6f54db5bb61cf7993fdb8366003`；`PortSim-1.8.0.zip` **`1,692,797 B`**，SHA-256 `e52c2f8bf481d66ac6c56038459892eb7b0c2589325eab8cd7f9bb2a4225c046`）。
- Radeon 780M 实机回归：**`21/21` 全绿**（新增 `finale-retro-x38-check.mjs` + `epilogue-check` / `material-epilogue-check` / `finale-check` 及 17 套既有回归全通过）。
- 9 机位 SxS 对照（Radeon 780M vs `.sxs/before-x1.29`）：**全部 8 个三维机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。

---

## [未发布 / 1.8.0-x1.37] - 2026-12-21

### 五次主线危机时代两难推演与六周序章时代追问卡
- **扩展纯只读模块 `sociology.ts`**：
  - **五次主线危机「时代两难与六阶层立场推演卡」（`evaluateCrisisDilemma` / `renderCrisisDilemmaCard`）**：覆盖第 4/8/11/14/17 周五次主线危机，提炼核心 AI 社会两难命题与方案 A/B/C 的受益/代价阶层；基于 `economy()` 实时计算资金、周收支、货运箱与产值、医疗、自主权、在岗人数、创企、民意及六阶层托管意愿变化；第 8 周 `本地切换` 未解锁时准确预览其无妥协结果并保留 `🔒 待解锁` 提示（严格零剧透、零 `<button>`、零 `<img>`、零 `<aside>`，保持 `resolve0..2` 按钮唯一性）。
  - **6 周序章结局与平行回放「第一道时代追问与主线解法预告卡」（`evaluatePrologueEraQuestion` / `renderPrologueEraQuestionCard` / `renderReplayEraComparison`）**：在 `menu === "result"` 依结局与 `parallel(history)` 实算反差生成 `保留夜班`（例：`86 vs 106` 少运 `20 箱`）、`无人码头`（例：`103 vs 78` 多运 `25 箱`）或 `失衡困局` 追问卡，并预告二十周主线四大治理工具流派；在 6 周平行回放 `article.journal` 新增紧凑单行 `<p class="replay-era-note">`（零 `<blockquote>`、零 `<button>`）。
- **接线与样式（`governor.ts` / `main.ts` / `replay.ts` / `style.css`）**：零改动经济数学、存档键（`portsim-v1`、`portsim-city-1-*`）、3D 场景与 14 段离线配音；窄屏 `320×640` 自适应单列零横向溢出。

### 验收与性能
- `npm test` **`102/102 PASS`**（`0.34 s`，新增五次危机两难量化/非剧透、六周序章三路线追问卡及回放单行对照单测）。
- `npm run build` **PASS**（`dist/index.html` **`3,606,429 B`** / `gzip -9c` **`1,684,698 B`**，Vite gzip **`1,687.13 kB`**，SHA-256 `c4dfd00b77265cee0885eb5fd9441895b121451bf79d47348b045db032730697`；`PortSim-1.8.0.zip` **`1,689,329 B`**，SHA-256 `f6a739ac84d2e10d425ea79aa5e7a7b8f6f1320d3f0f9074e2173a09bef5cdf9`）。
- Radeon 780M 实机回归：**`17/17` 全绿**（新增 `crisis-prologue-theme-x37-check.mjs` + 16 套回归全通过，含 `320×640` `issue / result / journal` 零横向溢出及回放退出后文本严格一致）。
- 9 机位 SxS 对照（Radeon 780M vs `.sxs/before-x1.29`）：**全部 8 个三维机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。

---

## [未发布 / 1.8.0-x1.36] - 2026-12-21

### AI 社会症候诊断、四大治港流派法典与实时社会形态罗盘
- **新增纯只读模块 `sociology.ts`**：
  - **实时「城市社会形态罗盘」（`evaluateSocialCompass` / `renderSocialCompassCard` / `renderSocialCompassInline`）**：将原本隐藏至终局结算的六大社会演化形态（`超级企业 / 共享繁荣 / 超级个体 / 自主共同体 / 科研加速 / 智能托管`）实时展示在 `市政法典`、`市长总纲`、`周报` 与 `沿街走访`，支持检测并高亮 **`本周转向 → ...`**。
  - **实时「AI 社会症候诊断与处方」（`diagnoseAutomationSyndromes` / `renderSocialDiagnosisCard`）**：依据实时经济与治理指标诊断四大自动化社会症候（**机器替代与夜班撤岗 / 产值与民生脱节 / 算法越权与黑箱隐患 / 云端依附与退出短板**），并列出带诚实副作用的一键处方签（使用独立 `data-cmd="prescribe*"`，不重复 `law*` 选择器，零 `<img>` 保障 `portrait-check.mjs` 头像计数）。
  - **四大现实治港流派分组法典（`LAW_SCHOOLS` / `renderGroupedLaws`）**：将 10 条平铺法典重组为 **💰 机器红利再分配 / 🛠 岗位护航与技能转型 / 🔍 算法透明与个体赋能 / 🔌 物理兜底与退出主权**，每条 `law0..9` 严格只渲染一次。
- **接线与样式（`governor.ts` / `narrative.ts` / `theatre.ts` / `style.css`）**：
  - 在 `市政法典`（保留 `.law-analysis-card` 紧贴 `.policy-preview` 下方）、`沿街走访`（补充六群体投票动因 `.stat-sub`）、`市民听证会`、`市长总纲` 与 `周报` 集成；点击处方签 `cmd === "prescribe"` 一键颁布法典、跳回 `市政法典` 顶部并弹出利弊分析卡。
  - 零改动经济数学、存档键（`portsim-v1`、`portsim-city-1-*`）、3D 渲染与 14 段离线配音。

### 验收与性能
- `npm test` **`101/101 PASS`**（`0.33 s`，新增六大流派判定、`shiftingThisWeek`、四大症候诊断、`law0..9` 唯一渲染及零 `<img>`/`执政` 约束单测）。
- `npm run build` **PASS**（`dist/index.html` **`3,592,311 B`** / gzip **`1,682,244 B`**，Vite `1,682.24 kB`，SHA-256 `91c0a927d865b9fbd9423925aa358fac9ba30032387f4b8bf654aaf263a0a7dd`；`PortSim-1.8.0.zip` **`1,684,031 B`**，SHA-256 `46d6c113e464464d2e13f5af75815c093e889c8432f94907ff7403bf40e01a0c`）。
- Radeon 780M 实机回归：**`16/16` 全绿**（新增 `social-compass-x36-check.mjs` + `economy-clarity-x35-check` / `coach-act-voice-x34-check` / `build-coach-check` / `narrative-x32-check` / `portrait-check` / `placement-check` / `polish-x30-check` / `standard` / `smoke` / `shutdown-check` / `theatre-check` / `tutorial-check` / `shop-check` / `home-check` / `bubbles-check`）。
- 9 机位 SxS 对照（Radeon 780M vs `.sxs/before-x1.29`）：**全部 8 个三维机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。

---

## [未发布 / 1.8.0-x1.35] - 2026-12-21

### 方案 1 · 货运量词 `批 → 箱` 与「产值/拨款」「就业→留灯」因果链显性表达
- **全局去行话（`批 → 箱`）**：跨 `placement.ts` / `fx.ts` / `bubbles.ts` / `main.ts` / `governor.ts` / `society.ts` / `inspector.ts` / `theatre.ts` / `narrative.ts` / `build-coach.ts` / `tutorial.ts` / `challenge.ts` / `replay.ts` / `home.ts` / `legacy.ts` / `epilogues.ts` / `council.ts` / `council-view.ts` / `families.ts` / `hazards.ts` 将抽象货运量词统一为与 3D 龙门吊一致的 **`箱`**，并严格保留非量词汉语（`批准` / `批量` / `首批` / `同批` / `下一批诊断` / `第一批远洋货船`）。
- **显性打通「货运 → 产值 / 拨款」**：
  - 序章主按钮改为 **`结束本周 · +13箱 · 拨款+40`**（`style.css` 窄屏适配，`320×640` 实测单行 `39 px` 零溢出）；`资金明细` 与 `build-coach.ts` 明确区分运货目标与固定拨款 `+40`。
  - 标准局底栏（`.stat-sub` 在 `<= 420px` 自动收起）、`施工预览`、`资金与周收支明细`、`一箱货的钱去了哪里`、周报与三幕总纲同步显示 **`装运箱数 → 港务产值（1 箱 = 10 产值） → 工资 / 企业利润 / 税收`**。
- **显性打通「就业 / 夜班裁撤 → 收入 / 消费 → 民生留灯」**：
  - 标准局 `施工预览`、周报 `.report-pills`（`民生留灯 X / 3 家` | `在岗 X 人` | `收入 X`）、`♥ 民意、就业与老街留灯明细` 与 `build-coach.ts` 直接展示全城在岗就业人数、夜班裁撤冲击与早餐铺开关核算，明确定位早餐铺为「就业与民生晴雨表 / 温度计」。
- 零改动经济数学、存档键（`portsim-v1`、`portsim-city-1-*`）、3D 场景与 14 段离线配音。

### 验收与性能
- `npm test` **`100/100 PASS`**（`0.33 s`，新增全仓库零残留量词 `批` 扫描及产值/就业因果链单测）。
- `npm run build` **PASS**（`dist/index.html` **`3,579,681 B`** / gzip **`1,678,091 B`**，Vite `1,678.09 kB`，SHA-256 `de79bea3c63f1cea151f8240ea29b1a8853fce26f15d92e7dbd030b24b426823`；`PortSim-1.8.0.zip` **`1,679,925 B`**，SHA-256 `9721c992d2a79d80d3bdddcb8016a5b62d77a9b9bc6a0dabd994b98e9958a618`）。
- Radeon 780M 实机回归：**`14/14` 全绿**（新增 `economy-clarity-x35-check.mjs` + `coach-act-voice-x34-check` / `build-coach-check` / `narrative-x32-check` / `placement-check` / `polish-x30-check` / `standard` / `smoke` / `shutdown-check` / `theatre-check` / `tutorial-check` / `shop-check` / `home-check` / `bubbles-check`）。
- 9 机位 SxS 对照（Radeon 780M vs `.sxs/before-x1.29`）：**全部 8 个三维机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。

---

## [未发布 / 1.8.0-x1.34] - 2026-12-21

### 科技突破 & 市政法典利弊分析 + 第 7/14 周幕间纪录片旁白
- **教学利弊分析扩展至科技突破（`build-coach.ts` / `main.ts` / `governor.ts` / `style.css`）**：
  - 新增 `analyzePrologueTechChoice`（序章第 3 周 `t0..t2`）与 `analyzeStandardTechChoice`（标准局 `tech0..11`），选中后弹出 **`#buildAnalysisDialog.kind-tech`**，展示利、弊、机制点拨与一键 **`↩ 重选科技`**。
  - 精确避让所有 **12 枚 `[data-tile]` 针脚**：桌面 `>= 980px` 停靠左上安全区（`334×224`），窄屏 `<= 420px` 紧贴顶部（`top: 6px; max-height: 174px;`），实测 `320×640` 屏 `13 px` 针脚净空且底栏/侧栏零重叠。
- **教学利弊分析扩展至市政法典（`build-coach.ts` / `governor.ts` / `style.css`）**：
  - 新增 `analyzeStandardLawChoice` 与 `renderLawAnalysisCard`，在标准局 `市政法典`（`page === "laws"`）弹窗内联渲染 **`.law-analysis-card`**（含实时 **`本周托管意愿 X% → Y%`** 变化、已颁布/已撤销状态、`↩ 撤回此项变更`、`明白了` 与 `教学期不再自动弹出`）。
  - 点击法典后自动执行 `render(); modal.scrollTop = 0;`，确保 sticky `.policy-preview` 不遮挡新出现的利弊卡片。
- **两段三幕转场纪录片旁白（`tools/visual/gen_voices.py` → `voices.ts` / `narrative.ts` / `theatre.ts` / `governor.ts`）**：
  - 经本机百炼 `cosyvoice-v3-flash`（`longanli_v3`, `rate: 0.98`, `20k` 去静音归一化）新合成 `ACT_VOICE_CLIPS`：`106` `act2_week7`（`12.6 s` / `maxDb=-5.6` / `25,104 B`）与 `107` `act3_week14`（`13.2 s` / `maxDb=-4.9` / `26,496 B`）；既有 12 段全命中 `[CACHE]`，保持 `VOICE_CLIPS.length === 6`。
  - 在第 7/14 周转场扉页及 `市长总纲`（`c.day >= 7` / `>= 14` 解锁）渲染播放开关按钮；`cmd === "next"` 跨入第 7/14 周时自动播放（尊重静音、压低配乐、关窗截停）。

### 验收与性能
- `npm test` **`99/99 PASS`**（`0.37 s`，新增幕间旁白与科技/法典分析单测）。
- `npm run build` **PASS**（`dist/index.html` **`3,577,147 B`** / gzip **`1,677,032 B`**，Vite `1,677.03 kB`，SHA-256 `b3e1f4ed03f051f78c52c49613ce566a9c9195979a63ac71279ef1ffe78d9cf1`；`PortSim-1.8.0.zip` **`1,678,794 B`**，SHA-256 `5320116630f2e19909fb21b99ebd2c113fc9f23d23a37354b343608e341c08ba`）。
- Radeon 780M 实机回归：**`11/11` 全绿**（新增 `coach-act-voice-x34-check.mjs` + `build-coach-check` / `narrative-x32-check` / `standard` / `smoke` / `shutdown-check` / `theatre-check` / `tutorial-check` / `shop-check` / `home-check` / `bubbles-check`）。
- 9 机位 SxS 对照（Radeon 780M vs `.sxs/before-x1.29`）：**全部 8 个三维机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。

---

## [未发布 / 1.8.0-x1.33] - 2026-12-21

### 教学模式建造选择利弊与机制分析弹窗
- **新增纯规则分析与非阻塞弹窗模块 `build-coach.ts`**：
  - 在 **六周序幕（`mode === -1`）** 与 **二十周标准局（`mode === 0`）** 教学引导开启期间，确认建设后自动弹出 **`#buildAnalysisDialog`**（`role="dialog" aria-modal="false"`），给出结论评级、**✅ 利（本次收益）**、**⚠ 弊（代价与隐患）** 和 **💡 机制点拨**。
  - 支持 **一键 `↩ 撤销重选（退 X）`**（零邻接空地或余电/算力超配时高亮为主按钮）、`明白了，保留建设` 及 **`教学期不再自动弹出`**（独立偏好键 `portsim-build-coach-v1`，零污染存档 JSON；暂停菜单「重新开启引导」自动恢复）。
  - 捕获阶段监听外部点击与 `Escape` 键自动关闭弹窗，不拦截 `撤销 / 结束本周 / 切换光照 / 地块` 等任何操作。
- **标准局 `施工预览` 内置 `参谋利弊速判` 卡片（`governor.ts`）**：确认施工前即可在 9 行数字表上方先看懂白话利弊与联动机制。
- **实机捕获与修复的 3 项细节**：
  - 修复标准局 `山坡` 地块 `tone: "cost"` 警示角标被误当成正向加成的评级偏差（仅 `tone !== "cost"` 计入优势）。
  - 将 `施工预览` 速判卡片容器从 `<aside>` 改为 `<div role="region">`，避免继承全局浮窗 `aside` 绝对定位遮挡 `确认建设` 按钮。
  - 将 `#buildAnalysisDialog` 提升至 `z-index: 20` 并在弹出期间隐藏 `.fx-layer` / `.bubble-layer`，同时针对窄屏沉底 `<aside>` 采用 `top: 8px; bottom: 42px;`，`320×640` 实测全零遮挡。

### 验收与性能
- `npm test` **`98/98 PASS`**（`0.32 s`，新增序章与标准局全分支利弊分析及静音键隔离单测）。
- `npm run build` **PASS**（`dist/index.html` **`3,493,981 B`** / gzip **`1,624,174 B`**，Vite `1,624.17 kB`，SHA-256 `46a0a42f53141a34cc9ddd0d232a44e97dc6a36b741b6194ca30a84a04c22a55`；`PortSim-1.8.0.zip` **`1,625,135 B`**，SHA-256 `eee713d247d92e6cdced3100f863a141c1ec320894454657f7ae3878d9f5e84a`）。
- Radeon 780M 实机回归：**`10/10` 全绿**（新增 `build-coach-check.mjs` + `smoke` / `standard` / `tutorial-check` / `shop-check` / `polish-x30-check` / `home-check` / `bubbles-check` / `placement-check` / `narrative-x32-check`）。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `87.44%` 体现冷峻史诗首页）。

---

## [未发布 / 1.8.0-x1.32] - 2026-12-21

### 冷峻史诗「市长」总纲 + 三幕纪事与公投倒计时 + 第 7/14 周章节扉页
- **统一玩家称谓（`执政官` → `市长`）与冷峻史诗北极星总使命（`home.ts` / `tutorial.ts` / `governor.ts` / `bubbles.ts` / `society.ts` / `main.ts`）**：
  - 全项目 9 个运行时模块零残留 `执政` 文案（含 `市长引导 1/4–4/4`、`临湾港：故事背景与市长指南`、`林岚 · 市长参谋`、`市长办公室`）。
  - 首页与序幕/主线简报直立时代大考：**「二十周后，超级 AI《摇篮协议》将交付全城公投——表决是否交出 98% 能源电网，由机器永久托管人类。」**
  - 将裸指标升维为两大铁证：**海港复兴（装运 `≥ 82 / 320` 批）** + **老街留灯（保住 `≥ 3` 家早餐铺）**，并在 6 周序幕直接挂钩 20 周终局公投。
- **新增三幕纪事模块 `narrative.ts`（100% 复用现有美术资源）**：
  - 将二十周标准局明确划分为 **`第一幕·潮起`（1–6 周）/ `第二幕·暗涌`（7–13 周）/ `第三幕·终局`（14–20 周）**。
  - `#goal` 顶部目标胶囊嵌入可点击 `.goal-act-chip`（`320×640` 保持 `275×27 px` 单行零溢出），点击或从 `市长办公室` / `城市年鉴` 可随时打开独立 **`《摇篮协议》二十周倒计时`** 总纲与「双电网 · 分区共存」核查弹窗。
  - **第 7 周与第 14 周章节转场扉页**：复用 `BANNERS.event1_silence` 与 `BANNERS.event3_pedal`（`800×450`）渲染冷峻深青 `.act-chapter-card`，保留 `上周 · ...` 与单键推进按钮（零双弹窗卡阻）；5 次主线危机弹窗顶部加入 **`.crisis-act-bar`** 幕次与公投倒计时。
- **仅重录林岚开场口述 `welcome_harbor`（`tools/visual/gen_voices.py` → `voices.ts`）**：
  - 其余 11 段原声全命中 `[CACHE]`；新口述采用 `cosyvoice-v3-flash` / `longanli_v3`（`28.54 s`，`maxDb=-4.5`，`57,072 B`），改称 `市长` 并同步升级三分句实时字幕。

### 验收与性能
- `npm test` **`97/97 PASS`**（`0.31 s`，新增 `narrative.ts` 边界/扉页/危机条与全项目零残留 `执政` 扫描）。
- `npm run build` **PASS**（`dist/index.html` **`3,477,828 B`** / gzip **`1,618,477 B`**，Vite `1,618.48 kB`，SHA-256 `3c46a414aa7ccf01a0cc9719eff1c6b36084b7e8a0f4842f0ba36bdf0eb5c78f`；`PortSim-1.8.0.zip` **`1,619,047 B`**，SHA-256 `ea534bf8999653f86ca9a7cf92ace9f8b98fc230743fcdcae649fe161dbb22c4`）。
- Radeon 780M 实机回归：**`11/11` 全绿**（新增 `narrative-x32-check.mjs` + `standard` / `smoke` / `home-check` / `tutorial-check` / `theatre-check` / `polish-x30-check` / `bubbles-check` / `placement-check` / `forensic-voice-check` / `finale-check`）。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `87.44%` 体现冷峻史诗首页）。

---

## [未发布 / 1.8.0-x1.31] - 2026-12-21

### 本地无损母版直出 Retina 高清包（`800×450` 横幅 ×15 + `256×256` 头像 ×6）
- **新增确定性本地重压管线（`tools/visual/repack_retina_art.py`）**：直接读取本机 `art/source/` 下的无损 PNG 母版（横幅 `1280×720`、头像 `1024×1024`），采用 `Pillow LANCZOS` + 轻度 `UnsharpMask` + `WebP method=6` 重新压制，零联网、零 AI 超分涂抹伪影，并自动生成 `2×` Retina 放大改前/改后对比板。
- **9 张危机 / 公投横幅与 6 张街头尾声横幅升级（`banners.ts`）**：由 `480×270` 升级至 **`800×450`（`2.78×` 像素，WebP `q=62`）**；9 张危机/公投原始合计 `339,466 B`，6 张尾声原始合计 `136,778 B`；开场主图 `INTRO_HERO_BANNER`（`960×600`）原样保留。
- **6 张角色头像升级（`portraits.ts` / `tools/visual/gen_portraits.py`）**：由 `160×160` 升级至 **`256×256`（`2.56×` 像素，WebP `q=76`）**，原始合计 `53,480 B`；保持 `avatarImg` 显示尺寸属性 `44×44` 不变以防布局漂移。

### 验收与性能
- 同步更新 `tests.mjs`、`finale-check.mjs`、`material-epilogue-check.mjs`、`portrait-check.mjs` 中的尺寸与体积断言。
- `npm test` **`96/96 PASS`**（`0.31 s`）；`npm run build` **PASS**（`dist/index.html` **`3,460,418 B`** / gzip **`1,611,709 B`**，Vite `1,611.08 kB`，SHA-256 `261e106f2072ed2fdc56026332722cc9ef28680ceaa7bd1a1c13d6545c3c905b`；`PortSim-1.8.0.zip` **`1,611,850 B`**，SHA-256 `ff560246b569401358fd05a9eb0bea1521355731410fc9b68b662245f3a6e468`）。
- Radeon 780M 实机回归：**`16/16` 全绿**（`portrait-check` / `finale-check` / `material-epilogue-check` / `tutorial-check` / `polish-x30-check` / `home-check` / `standard` / `smoke` / `theatre-check` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `placement-check` / `bubbles-check` / `shop-check` / `districts`）。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `88.64%` 体现纯净主菜单）。

---

## [未发布 / 1.8.0-x1.30] - 2026-12-21

### 手感音景 + 序章直通主线晋升回响 + 顶栏指标明细与四区一屏调度
- **修复 `x1.29` 转义引号问题**：全面修复 8 个模块（`council.ts` / `council-view.ts` / `family-view.ts` / `follow.ts` / `foundry.ts` / `governor.ts` / `theatre.ts` / `treaties.ts`）共 17 处 `"第 \" + ... + \" 周"` 字符串拼接，确保全部动态周数正常插值。
- **Web Audio 海港物理拟音与程序化环境微旋律（`audio.ts` / `fx.ts`）**：
  - 升级 `click / build / undo / toggle / stamp / tech / day / win / warn`（新增打桩低音、龙门吊落锁、盖章拟音、货轮双音低频汽笛与账本钟声）。
  - 新增五声音阶轻柔海港环境微旋律（独立偏好键 `portsim-music-v1`，首页顶栏与暂停菜单可独立开关，人声口述/取证播放期间自动闪避压低）。
  - 新增建造地块浮字与扩散涟漪（`.fx-layer`）、标准局 `380 ms` 3D 弹性升起动画（`erectedTile`）及同步周结货轮出港条（`.week-sail-strip`）。
- **序章 → 二十周主线无缝晋升简报（`tutorial.ts` / `home.ts` / `main.ts` / `governor.ts`）**：
  - 通关六周序章后于独立键 `portsim-prologue-grad-v1` 记录通关路线（`night_shift` / `unmanned_port`）与成绩；通过结算页或首页顶置按钮晋升进入主线时，展示专属 **`试用期满 · 正式接管四港区`** 简报（老周 / 阿棠 / 林岚针对序章选择给出专属回响），避免重复弹出新手背景。
- **顶栏指标点按明细与全城四区设施一屏启停（`inspector.ts` / `governor.ts` / `main.ts` / `style.css`）**：
  - 顶栏 `资金 / 余电 / 算力 / 民意` 零高度变化升级为可点按 `.stat-cell`，展开精确供需/加减分构成明细（`余电` / `算力` 支持页内启停与一键恢复）。
  - 升级 `全城四区设施总览` 并在 `算力调度` 内嵌可折叠四区矩阵（余电/算力赤字或存在停机设施时自动展开，支持 `一键恢复全部停机` 与 `⌖` 一键切区定位）。

### 验收与性能
- 新增 4 项单元测试（`tests.mjs`）与全新 Radeon 780M 实机校验脚本 `polish-x30-check.mjs`（含 `320×640` 全弹窗零溢出与 `2×2` 验收图）。
- `npm test` **`96/96 PASS`**（`0.31 s`）；`npm run build` **PASS**（`dist/index.html` **`3,101,058 B`** / gzip **`1,336,787 B`**，Vite `1,339.71 kB`，较 `x1.29` 仅 `+8.57 kB`，SHA-256 `0ac1a41a0f5f7d884520238bf29195af633bd6e6bf140fa5e882ccf2a829f7d1`；`PortSim-1.8.0.zip` **`1,336,928 B`**，SHA-256 `ca9a980b98621056a5e1c1eda32eab9c46bac59a4ea8b686de62d918b43721fc`）。
- Radeon 780M 实机回归：**`14/14` 全绿**（`polish-x30-check` / `home-check` / `tutorial-check` / `standard` / `smoke` / `shop-check` / `placement-check` / `bubbles-check` / `theatre-check` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `finale-check` / `districts`）。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `88.64%` 体现纯净主菜单）。

---

## [未发布 / 1.8.0-x1.29] - 2026-12-21

### 视觉与世界观升级（`960×600` Retina 开场插画 + 全游戏「周」制时间尺度）
- **高清开场主图（`banners.ts` / `tutorial.ts` / `style.css`）**：
  - 将官方概念图 `docs/concepts/harbor/02.png`（`1536×1024`，清晨阿棠递热兔子包给下夜班老周）裁剪压制为 **`960×600`（`16:10`）WebP `q=54`（`96,080 B`）** 导出为 `INTRO_HERO_BANNER`，接入序章简报、标准局就任简报与玩法指南；危机事件小图 `BANNERS.event0_ferry` 保持原样供事件卡片使用。
- **全游戏时间单位由「天 / 日」升级为「周」（24 个 `.ts` 模块，存档 100% 兼容）**：
  - 序章升级为 **`临湾港的六周`**，主线升级为 **`二十周标准局`**，专题为 `8 周`，四城战役为 `4 章 × 10 周`，沙盒为 `无限周数`；全面同步 HUD、气泡、听证会、三户账本、气象预警、战报、尾声与教学文案为 `周 / 本周 / 上周 / 下周 / 结束本周 / 周结 / 周收支 / 周费`。
  - 保留内部字段与 `localStorage` 键零改动，确保旧档无损续玩；精确保留 `四天工作制`、`早餐铺半日营业`、`仅本地日诊`、`18.4 kWh/日`、`天气/天际线/落日` 等现实非回合用语。
- **百炼原声同步重录（`tools/visual/gen_voices.py` / `voices.ts`）**：
  - 仅用同音色 `cosyvoice-v3-flash / longanli_v3` 重录 `welcome_harbor`（“二十天后” → **“二十周后”**，`26.74 s`、`71,319 chars`），其余 11 段原声复用缓存零改动。

### 验收与性能
- 同步更新 `tests.mjs`（含 `INTRO_HERO_BANNER` 断言）、`standard.mjs`、`home-check.mjs`、`tutorial-check.mjs`（断言 `naturalWidth === 960 && naturalHeight === 600`）、`theatre-check.mjs`、`foundry-treaty-check.mjs`、`shutdown-check.mjs`、`forensic-voice-check.mjs`。
- `npm test` **92/92 PASS**（`0.30 s`）；`npm run build` **PASS**（`dist/index.html` **`3,072,935 B`** / gzip **`1,328,273 B`**，Vite `1,331.14 kB`，SHA-256 `9252c18300bee3b2a8338931b06f446e53b77e55a30f19d11cf7a691d2801d6d`；`PortSim-1.8.0.zip` **`1,328,414 B`**，SHA-256 `792d0958297a57f8bc4cd1a36bedab95db6cf3d0c8452d826b7e9265b63a2e97`）。
- Radeon 780M 实机回归：**`13/13` 全绿**（`home-check` / `tutorial-check` / `standard` / `smoke` / `shop-check` / `placement-check` / `bubbles-check` / `theatre-check` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `finale-check` / `districts`）。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `88.82%` 体现纯净主菜单）。

---

## [未发布 / 1.8.0-x1.28] - 2026-12-21

### 体验优化（纯净主菜单 + 开始新游戏后介绍背景）
- **首页进一步纯化（`home.ts`）**：移除 `#homeScreen` 内联口述框 `.home-brief`，首页仅保留标题、意境句、经典主菜单按钮栈（`继续旅程` / `新游戏` / `选择模式` / `玩法指南`）及底部 `海湾漫游` / `昼夜与画质`。
- **新游戏故事背景简报（`tutorial.ts` / `main.ts` / `style.css`）**：
  - 新增 `newGameHref`（`?mode=-1&guide=1&intro=1`）与 `renderPrologueIntroBriefing`，为六天序章与二十日标准局共用精炼的两段式背景导语 `.intro-story`（老周、阿棠、无人码头与执政官使命）。
  - 点击 **`▶ 新游戏`** 或从「开始新游戏」二选一弹窗进入时，立即弹出 **`出任临湾港执政官 · 故事背景`**（渡口插画、背景导语、一键林岚口述 `28.7s` + 实时字幕与折叠文字稿、目标卡与 **`开始第 1 天 ›`**）；序章暂停菜单同步新增 **`📖 重看故事背景`**。

### 验收与性能
- 同步更新 `tests.mjs`、`tutorial-check.mjs`、`smoke.mjs` 及 `shop-check.mjs`。
- `npm test` **92/92 PASS**（`0.30 s`）；`npm run build` **PASS**（`dist/index.html` **`2,949,799 B`** / gzip **`1,235,456 B`**，Vite `1,237.70 kB`，SHA-256 `ef8150080ea5e213f82d91f3bca83be01e5d3d7ae0725c139b5f73a17de0a6f5`；`PortSim-1.8.0.zip` **`1,235,597 B`**，SHA-256 `470ddbcdb46edd2f49139129d9c3327151cac0c6b9227287d3810767eb6b5a6e`）。
- Radeon 780M 实机回归：`home-check` / `tutorial-check` / `standard` / `smoke` / `shop-check` / `placement-check` / `bubbles-check` / `theatre-check` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `finale-check` / `districts` **13/13 全绿**。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `88.82%` 体现纯净主菜单）。

---

## [未发布 / 1.8.0-x1.27] - 2026-12-21

### 界面重塑（经典极简主菜单：隐藏 `航程目录`，仅保留 `继续旅程 / 新游戏 / 选择模式 / 玩法指南`）
- **隐藏顶栏 `航程目录` 并去术语化（`home.ts` / `tutorial.ts` / `main.ts`）**：
  - 首页顶栏移除 `航程目录 ﹀`，仅保留徽标、标题与 `音效/静音` 按钮；将 `航程目录` / `返回游戏首页 · 航程大厅` / `六种航程怎么选？` / `切换其他航程` 统一改为 `选择模式` / `返回主菜单` / `六种模式怎么选？` / `切换其他模式`。
  - 保持 `data-id="modes"` 唯一挂载在主菜单 `🧭 选择模式` 按钮上，完全兼容 `standard.mjs`。
- **经典垂直主菜单与真正从第 1 天重开（`home.ts` / `tutorial.ts` / `main.ts` / `governor.ts` / `style.css`）**：
  - 首页卡片替换为 1 行意境句 + 紧凑 `🔊 听林岚口述故事背景（29s）` 胶囊（实时字幕仅播放时展开）+ 经典垂直 `.home-menu`（有存档置顶 **`▶ 继续旅程`**；无存档 1 键直入序章 **`▶ 新游戏`**，有存档弹出二选一 **`开始新游戏`** 对话框；**`🧭 选择模式`**；**`📖 玩法指南`**）+ 低干扰底部 `海湾漫游` / `昼夜与画质`。
  - 桌面端悬浮主菜单收窄至 `368px` 并改为贴合内容高度（`bottom: auto`），释放约 **85%** 无遮挡实时三维微缩海港视野。
  - 新增 `freshHref` 与 `fresh=1` URL 参数：点击 `开始新游戏` 中的序章或二十日主线仅重置所选模式进度并保留静音偏好与其他模式存档，加载后自动清理 `guide`/`fresh` 查询串。

### 验收与性能
- 同步更新 `tests.mjs`、`home-check.mjs`、`tutorial-check.mjs`、`smoke.mjs` 及 `shop-check.mjs` 中的首页选择器与新断言。
- `npm test` **92/92 PASS**（`0.30 s`）；`npm run build` **PASS**（`dist/index.html` **`2,948,427 B`** / gzip **`1,235,051 B`**，Vite `1,237.34 kB`，SHA-256 `ebae48ebdc7e32e620cf270d774f9ab5942bda13131d7062d8e250aad66195af`；`PortSim-1.8.0.zip` **`1,235,192 B`**，SHA-256 `1715baddd6a59f3166fa00fc447bb74d4874e1b5d50b85db66afc43c99ded221`）。
- Radeon 780M 实机回归：`home-check` / `tutorial-check` / `standard` / `smoke` / `placement-check` / `bubbles-check` / `theatre-check` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `finale-check` / `districts` **12/12 全绿**。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `87.47%` 体现极简主菜单重塑）。

---

## [未发布 / 1.8.0-x1.26] - 2026-12-21

### 优化与简化（极简首页与零阅读阻力引导）
- **极简一屏首页（`home.ts` / `tutorial.ts` / `style.css`）**：
  - 移除重复的 `①②③` 卡片网格、重复的教学条、冗余眉标与介绍段落；将「四城战役 / 云端断供 / 就业转型 / 自由沙盒」折叠进 `<details class="home-more-fold">`（存在进行中存档时自动展开）。
  - 全新玩家首屏置顶唯一暖金主卡 **`🎓 开始游戏 · 临湾港的六天`**（`data-home-mode="-1" data-home-tutorial="1"`），桌面端玻璃面板收窄至 `404px`（多释放 `64px` 实时海港），`1280×800` 首屏零滚动条完整呈现。
  - 语音重绘期间保留 `.home-more-fold` 展开状态；底部工具按钮弱化为轻盈线框幽灵态。
- **一句话动作引导与局内降噪（`tutorial.ts` / `main.ts` / `governor.ts`）**：
  - 将六天序章 `1/5–5/5` 与二十日标准局 `1/4–4/4` 引导精简为 `👉` 单呼吸可执行指令；标准局 `intro` 压缩为 2 条底线并将主按钮前置为 **`开始第 1 天 ›`**。
  - 六天序章在引导显示且未选中地块时去掉重复标题与说明段落，手机画布高度显著提升（`390×844`：`391 → 440 px` **`+49 px`**；`320×640`：`200 → 256 px` **`+56 px`**）；标准局第 1–2 天引导期启用 `data-calm-hud="1"` 温和柔化次要工具栏（`opacity: 0.56`，悬停/聚焦恢复 `1.0`）。

### 验收与性能
- `npm test` **92/92 PASS**（`0.31 s`）；`npm run build` **PASS**（`dist/index.html` **`2,946,747 B`**，较上版 **`-67 B`**；gzip **`1,235,072 B`**，**`-725 B`**；`PortSim-1.8.0.zip` **`1,235,213 B`**，SHA-256 `9062e7fb63675732bd82a9bf4a6c551ce6d324daac0415f4d8a86e46c10ba003`）。
- Radeon 780M 实机回归：`tutorial-check` / `home-check` / `bubbles-check` / `placement-check` / `theatre-check` / `standard` / `smoke` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `finale-check` / `districts` **12/12 全绿**。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `39.11%` 体现极简首页升级）。

---

## [1.0.0-rc2 / 1.8.0-x1.25] - 2026-12-20

### 发布候选冻结与外部试玩包升级（零源码改动、零重新构建）
- **二进制产物零差异冻结**（完全沿用 `1.8.0-x1.24` 实机全绿构建，创建本地带注释标签 `v1.0.0-rc2`）：
  - `dist/index.html`：`2,946,814 B` / gzip `1,235,797 B`（SHA-256：`175dd8ebddd8d69628b62dfba05f8cc747f5ec00e09073511f3919e925ba2e5d`）。
  - `PortSim-1.8.0.zip`（未入库，`unzip -l` 仅含 `index.html`）：`1,235,938 B`（SHA-256：`5eb0b049964c6bd4a4c323fa200b1a923c985492a9cdf0f20b3d990ac229877d`）。
- **发行说明与测试文档对齐（`RELEASE_NOTES.md` / `README.md`）**：升级标题与构建号至 `1.0.0-rc2`（`1.8.0-x1.25`），汇总 `1.0.0-rc1 → 1.0.0-rc2`（`x1.21–x1.24`）体验跃升，更新校验指标为 **`92/92` 单测 + `22/22` GPU E2E + 8/8 三维 SxS `0.0%` 漂移**（注明历史对照脚本 `families.mjs`/`resilience.mjs`/`walks.mjs` 缺少外部基线 HTML）。
- **外部试玩验收包与速查卡升级（`docs/PLAYTEST_KIT.md` / `docs/QUICK_REFERENCE.md`）**：Part B 新增 `9–12` 项观察节点（选址角标与「试放」条、双轨气泡点击直达、3 秒战报与切镜现场、公投双原声交锋），Part C 新增手机竖屏叠加层（`.pin.hintBadge` / `.build-lens-bar` / `.map-bubble`）无遮挡核验项；速查卡「每日三步循环」同步融入气泡、试放与 3 秒战报操作。

---

## [未发布 / 1.8.0-x1.24] - 2026-12-20

### 新增与升级（专项 C · AI 主动提案与街头微气泡联动）
- **只读双轨气泡引擎（`bubbles.ts` / `game.ts`）**：
  - `State` 类型扩展仅视图层可选 `bubbles` 字段，零污染 `start()` 与 `portsim-city-1-*` 存档 JSON。
  - AI/参谋轨 `computeAiBubble` 按真实优先级推送：`余电/算力缺口 > 无人港缺 8 算 > 台风/洪水/过热防灾 > L5 自建无人港⚠（高于可选集群扩建，避免遮蔽撤夜班警告）> 三连集群差 1 站 > 每日 plan(c) 提案（区分 L0..L5）> 建后 L1 配额 / L3+ 缺审计提醒`。
  - 街头轨 `computeStreetBubble`（严格隔离于 `mode === 0`）按 `罢工 > 请愿倒计时 > 今日危机提案 > 配电室新记录 > 老周待业 > 搬合租房 > 早餐街缩水 > 清晨日常` 实时发声。
- **三档防重叠 SVG 引线层与零重烘悬停（`harbor.ts` / `style.css`）**：
  - 在 `<section>` 预建 `.bubble-layer`（`pointer-events: none` 容器 + 2 枚 `data-cmd="bubble0|1"` 按钮，不碰撞 `data-tile` 与既有命令），不增加页脚高度；在 `layer > 0`、`试放`、`协定透视`、`观景`、`首页`、`跟拍`、`走访` 与结局时自动隐藏。
  - 支持 `wide`（双行卡片 + 二次贝塞尔虚线引线与屋顶锚点）、`mid`、`tiny` 三档自适应避让 `#goal`、`#hint`、`aside`、全部 12 枚可见图钉与对方气泡；悬停气泡仅刷新 3D 弧线与 `.bubble-target` 光环（零几何重建、零 AO 烘焙）。
- **一键动作与规划弹窗升级（`governor.ts`）**：
  - 点击气泡直达 `施工预览` / `算力调度` / `市民听证` / `调查卷宗` / `家庭账本` / `街头跟拍`（顶栏 **`返回港区`** 直返地图）。
  - `今日规划` 弹窗随 `L0..L5` 切换发言人（林岚 / AI 辅助 / AI 托管 / AI 全权），提示撤夜班、自动落实与每日托管意愿 `+5%/级`。
- `tests.mjs` 新增 3 项单测（合计 **`92/92`**）；新增 Radeon 780M 实机验证与 2×2 拼图脚本 `bubbles-check.mjs`。

### 验收与性能
- `npm test` **92/92 PASS**（`0.30 s`）；`npm run build` **PASS**（`dist/index.html` **`2,946,814 B`** / gzip **`1,235,797 B`**，较上版 **`+20,295 B` / `+19.82 KiB`**；`PortSim-1.8.0.zip` **`1,235,938 B`**，SHA-256 `5eb0b049964c6bd4a4c323fa200b1a923c985492a9cdf0f20b3d990ac229877d`）。
- Radeon 780M 实机回归：`bubbles-check` / `placement-check` / `theatre-check` / `tutorial-check` / `home-check` / `standard` / `smoke` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `finale-check` / `districts` **12/12 全绿**；`390×844`（`495px`）与 `320×640`（`214px`）全图钉与气泡零重叠、零页面溢出。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `25.19%` 体现 `x1.21` 轻文字首页）。

---

## [未发布 / 1.8.0-x1.23] - 2026-12-20

### 新增与升级（专项 B ·「一眼爽快」地图选址直觉角标与正交邻接连线）
- **规则精确的纯函数选址评估器（`placement.ts` / `game.ts`）**：
  - `State` 类型扩展仅视图层可选字段（`pinHints`、`hintLinks`、`hoverLinks`），完全不修改 `start()` 返回对象与 `portsim-v1` / `portsim-city-1-*` 存档 JSON。
  - 实现六天序章 `evaluateProloguePlacement` / `attachPrologueHints`（`+3批+1店`、`+3批`、`+1店`、`+5批`、`+12电`）及标准局 `evaluateStandardLotOption` / `evaluateStandardPlacement`（港运 `+3批` 不双算、三连集群 `+3/+9算` 对齐 `economy()`、河岸 `省2/3电`、沙湾 `+4民/+6消`、第 10 天 `防洪`、山坡 `坡-20/免坡`、桥头 `+2批`、工厂 `+24产`、创意社区与医院 `可离线`）。
- **零重烘 3D 悬停弧线与统一角标（`harbor.ts` / `map.ts`）**：
  - 新增委托式 `pointerover`/`pointerout` 悬停监听，仅调用 `rebuildLinks` 与 `film.draw(true)`（不修改 `lot.key`、不触发几何重建或 AO 烘焙），并按 `${source}-${tIdx}` 对 3D 贝塞尔连线去重。
  - `pinLabel()` 统一兼容标准局（`layer === 0 && !mark`，保留 `dataMark`/`layer6`/`layer7`）与六天序章；同步补齐 `map.ts` 二维降级角标胶囊。
- **跨区保留「试放」条、一键预览与 `✦` 实效标签（`main.ts` / `governor.ts` / `style.css`）**：
  - 标准局新增单行 `.build-lens-bar`（`算力站 / 集市 / 公园 / 住宅 / 研究院 / 清除`），切换 `area0..3` 保留试放，在建造/换日/看街/切图层/重开时自动归位；激活试放点击可建空地一键直达 `施工预览` 并点亮 3D `hintLinks`。
  - 未试放打开地块菜单时在选项按钮内显示 `✦` 实效标签；修复 `320×640` 下 `8:住宅` 与 `9:+3批+4薪` 的 5×9 px 角部重叠（`@media (max-width: 440px)` 紧凑角标上移 `margin-top: -7px`、`height: 15px`、`font-size: 8.5px`）。
- `tests.mjs` 新增 2 项单测（合计 **`89/89`**）；新增 Radeon 780M 实机验证与 2×2 拼图脚本 `placement-check.mjs`（使用 `NotoSansCJK-VF.ttc` 渲染清晰中文图注）。

### 验收与性能
- `npm test` **89/89 PASS**（`0.29 s`）；`npm run build` **PASS**（`dist/index.html` **`2,926,519 B`** / gzip **`1,229,027 B`**，较上版 **`+10,299 B` / `+10.06 KiB`**；`PortSim-1.8.0.zip` **`1,229,168 B`**，SHA-256 `a81e2ca7d32bb8411fa7b21aea3150a8d7b3f5dbe9f281332e30c9c0306f4053`）。
- Radeon 780M 实机回归：`placement-check` / `theatre-check` / `tutorial-check` / `home-check` / `standard` / `smoke` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `finale-check` / `districts` **11/11 全绿**；`390×844`（`392px`）与 `320×640`（`214px`）12 图钉零重叠、零页面溢出。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `25.19%` 体现 `x1.21` 轻文字首页）。

---

## [未发布 / 1.8.0-x1.22] - 2026-12-20

### 新增与升级（专项 A ·「看得见的命运」剧场化叙事包）
- **3 秒精简战报与焦点卡（`theatre.ts` / `governor.ts` / `style.css`）**：
  - 将标准局每日结算 `report` 重塑为「双目标进度条 + 单张街头焦点卡（搬迁 > 罢工 > 夜班变局 > 灾情 > 清晨街角）+ 1 行可点击三户结余胶囊 + 1 行明日预告」，同时完整保留 `[9, 12, 15, 18]` 回访卡、船坞回访、续约窗口、听证入口与 `/昨日灾情/` 兜底条。
- **`🎥 去街上看这一幕` 一键切镜跟随（`walks.ts` / `follow.ts` / `governor.ts`）**：
  - `Walk` 新增可选 `returnLabel` 与 `initialPhase`；日报焦点卡按钮直达对应街区 3D 实时跟随，顶栏返回按钮动态显示 **`返回战报`** 并回到日报。
- **全程《摇篮协议》托管风向微反馈（`theatre.ts` / `governor.ts`）**：
  - `computeCustodyPulse` 以只读方式在日报（前日涨跌、变动最大群体与分区准备 3 胶囊）、`市政法典`（开关实时变化）、`算力调度`（标明 AI 委托 `+5%/级`）与危机提案弹窗中持续展示托管意愿。
- **第 20 天公投双原声交锋（`tools/visual/gen_voices.py` / `voices.ts` / `theatre.ts`）**：
  - 复用 `cosyvoice-v3-flash` 合成 `vote_oldzhou`（`longanyun_v3`，`4.92 s` / `9,840 B`）与 `vote_passenger`（`longyumi_v3`，`3.31 s` / `6,624 B`）（`index: 104..105`），以 `.vote-duel` 对峙卡片呈现，支持互斥播停及表决/关窗/静音瞬时截停。
- `tests.mjs` 新增 3 项单测（合计 **`87/87`**）；新增 Radeon 780M 实机验证与 2×2 拼图脚本 `theatre-check.mjs`。

### 验收与性能
- `npm test` **87/87 PASS**（`0.29 s`）；`npm run build` **PASS**（`dist/index.html` **`2,916,220 B`** / gzip **`1,225,148 B`**，较上版 **`+36,057 B` / `+35.21 KiB`**；`PortSim-1.8.0.zip` **`1,225,247 B`**，SHA-256 `74c2d1db8afdd03bcc480a208bd39878639809d0eeb34d94f99a5d5492d0c1f6`）。
- Radeon 780M 实机回归：`theatre-check` / `standard` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `finale-check` / `tutorial-check` / `home-check` / `smoke` **9/9 全绿**；公投双 MP3 解码峰值 `0.489 / 0.532`，`320×640` 日报/公投零溢出。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `25.19%` 反映 `x1.21` 轻文字首页）。

---

## [未发布 / 1.8.0-x1.21] - 2026-12-20

### 新增与升级（口述故事背景、实时分句字幕与低文字新手引导）
- **百炼 `cosyvoice-v3-flash` 故事背景口述（`tools/visual/gen_voices.py` / `voices.ts`）**：
  - 修复 `welcome_harbor` 文本变更时旧缓存不失效问题（新增 `welcome_harbor_raw.txt` 校验），重新合成 `28.7 s` 完整背景口述（`longanli_v3`、`maxDb=-4.1 dB`、`24 kHz 16 kbps` 单声道 MP3、`57,408 B` / Base64 `76,567` 字符），涵盖清晨老周与阿棠、无人码头与外城算力浪潮、第 20 天 AI 托管公投与执政官双底线。
  - 新增 `ORAL_STORY_CUES`、`oralStoryCueAt` 与零闪烁 `syncOralStoryDom`，并将欢迎按钮文案更新为 `🔊 听林岚口述故事背景` / `⏹ 停止背景口述`。
- **音频进度钩子（`audio.ts`）**：新增 `voiceProgress()` 与 `ontimeupdate` 回调，停播/结束/异常时自动清理。
- **全入口去长文 & 一键听背景（`tutorial.ts` / `home.ts` / `main.ts` / `governor.ts` / `style.css`）**：
  - 首页移除 4 行长段落，替换为林岚头像 + `data-home-act="storyVoice"` 一键口述条、实时字幕/进度条与单行双底线提示条；开听后点击「📖 图解指南」可无缝接力播放。
  - 图解指南弹窗与标准局首日 `intro` 移除多段长文，改为「一、三句话看懂背景与底线」视觉条与折叠 `<details class="oral-transcript">` 文字稿兜底（保留展开态）；精简四大指标/每日三步/三户简介；`mode === 0` 移除重复 `recap`/`portraitQuote`。
  - 局内引导条内置独立 `coachStory` 按钮（不碰撞 `playWelcome`）与实时字幕。
- 同步更新 `RELEASE_NOTES.md`、`docs/PLAYTEST_KIT.md` 校验值与 `welcome_harbor` 元数据。

### 验收与性能
- `npm test` **84/84 PASS**（`0.28 s`）；`npm run build` **PASS**（`dist/index.html` **`2,880,163 B`** / gzip **`1,207,375 B`**，较 `1.8.0-x1.20` **`+49,563 B` / `+48.40 KiB`**；`PortSim-1.8.0.zip` **`1,207,516 B`**，SHA-256 `a1a062ddbdb508ad8efd33fa55330354aab136210b1d1d1ef26284a12e6ac68b`）。
- Radeon 780M 实机回归：`tutorial-check` / `home-check` / `smoke` / `standard` / `finale-check` / `forensic-voice-check` **6/6 全绿**；`390×844` 画布 `391/420 px`、`320×640` 画布 `200/242 px`，三视口 6 标题全单行零溢出。
- 9 机位 SxS 对照：**全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**；仅 `ui-portrait`（`25.19%`）体现新版轻文字首页。

---

## [1.0.0-rc1 / 1.8.0-x1.20] - 2026-12-20

### 发布候选整备（零源码改动）
- **发行说明与产物校验（`RELEASE_NOTES.md`）**：整理离线/HTTP 启动方式、6 种航程、`GDD.md` 09 & 11–14 全闭环清单、内置资产清单（3 GLB + 21 WebP + 10 段 `cosyvoice-v3-flash` MP3）、10 个 `localStorage` 键清单及 `1.0` GA 放行门槛。
  - `dist/index.html`：`2,830,600 B` / gzip `1,173,717 B`（SHA-256：`a17e0317cb0a9b829fceeea4c336f2aea955a1faba9d79a0070637b4a06389f6`）。
  - `PortSim-1.8.0.zip`（未入库，`unzip -l` 仅含 `index.html`）：`1,173,858 B`（SHA-256：`32a02d8786d238532f86fa83f97ad6f46c65261b5f59a96b73b4b68659ef457d`）。
- **一页纸玩家速查卡（`docs/QUICK_REFERENCE.md`）**：汇总身份与双底线、顶栏四大指标、每日三步、正交邻接与四区地形、新手三坑及镜头/光照/画质/声音操作。
- **外部试玩与多端验收包（`docs/PLAYTEST_KIT.md`）**：提供 Part A（`three-mornings-blind-sheet.png` 5 人双盲判读表与 `<details>` 折叠答案）、Part B（新手首玩 `3–5 min` / `15–20 min` 节奏表）及 Part C（多端 10 分钟发热压测与 10 段离线 MP3 核验清单）。
- **文档对齐（`README.md`）**：顶部新增 3 份 `1.0.0-rc1` 文档入口，并按 `daylight.ts` 实值补齐四档画质表（`节能 / 均衡 / 高画质 / 极致`）。
- 创建本地附注标签 **`v1.0.0-rc1`**（未推送远程）。

### 验收与校验
- `npm test` **84/84 PASS**（`0.29 s`）；`npm run build` **PASS**（`1.19 s`）；`sha256sum -c` 双产物 **OK**；`http://127.0.0.1:18826/` **`HTTP 200`**（`Content-Length: 2830600`）。
- Radeon 780M 实机复跑 **`smoke.mjs` / `standard.mjs` / `tutorial-check.mjs` 3/3 PASS**（零源码改动复用 `1.8.0-x1.19` 其余 16 套 GPU E2E 与 9 机位 `0.0%` SxS，合计 **19/19 全绿**）。

---

## [未发布 / 1.8.0-x1.19] - 2026-12-20

### 新增与升级（图文指南防孤行排版、六航程对比表与三户原声自述）
- **零孤行自适应排版（`tutorial.ts` / `style.css`）**：
  - 指南弹窗独立包裹于 `.world-guide`，新增 `dialog:has(.world-guide)` 宽窄屏自适应边距；主标题精简为单行 `临湾港：故事背景与执政指南`，全部 5 个分节 `<h3>` 收敛至单行，配合 `text-wrap: balance/pretty` 消除手机端单字孤行。
- **可折叠「🧭 六种航程怎么选？」对比表（`tutorial.ts` / `main.ts` / `governor.ts`）**：
  - 新增 `<details class="guide-modes">` 涵盖全部 6 种航程（定位徽章 + 一句话玩法 + 直达链接），在切换语音触发弹窗重绘时保留展开状态与滚动位置。
- **三户无剧透原声自述（`tools/visual/gen_voices.py` / `voices.ts`）**：
  - 复用 `cosyvoice-v3-flash` 合成 `cast_zhou`（`longanyun_v3`，`8.69 s` / `17,376 B`）、`cast_tang`（`longxiaochun_v3`，`8.35 s` / `16,704 B`）、`cast_lin`（`longanli_v3`，`9.84 s` / `19,680 B`），独立导出 `CAST_VOICE_BASE_ID = 101`、`CAST_VOICE_CLIPS` 与 `renderCastVoiceButton`，不改变既有 `VOICE_CLIPS` 6 段取证数组与 `WELCOME_VOICE_CLIP`。
- `tests.mjs` 新增 2 项单测（合计 **`84/84`**）。

### 验收与性能
- `npm test` **84/84 PASS**（0.29 s）；`npm run build` PASS（`dist/index.html` **`2,830,600 B`** / gzip **`1,174.02 kB`**，较上版 **`+76,786 B` / `+74.99 KiB`**）。
- 9 机位 SxS 对照（vs `1.8.0-x1.18`）：**全部 9 个视角 `changed_pct: 0.0`、`luma_diff: 0.0`**。
- `tutorial-check.mjs`：**4 段开场/人物 MP3 解码与互斥播停**、`1280×800` / `390×844` / `320×640` 三视口 **7 个标题 100% 单行零孤行零溢出**；其余 18 套 Radeon 780M GPU 套件合计 **19/19 全绿**；`apex-check` 实测 `25.0 / 49.3 / 59.4 / 46.2 FPS`。

---

## [未发布 / 1.8.0-x1.18] - 2026-12-20

### 新增与升级（百炼 `cosyvoice-v3-flash` 开场欢迎导语 + `standard.mjs` 确定性回归种子）
- **开场欢迎导语（`tools/visual/gen_voices.py` / `voices.ts` / `tutorial.ts` / `main.ts` / `governor.ts`）**：
  - 复用 `cosyvoice-v3-flash`（`longanli_v3`）合成 `welcome_harbor`（`11.81 s`、`maxDb=-3.8 dB`、`24 kHz 20 kbps` 单声道 MP3、原始 `23,616 B` / Base64 `31,511` 字符），原文件存 `.gitignore` 的 `art/source/voices/`。
  - 新增 `WELCOME_VOICE_ID`、`WELCOME_VOICE_CLIP` 与 `renderWelcomeVoiceButton`，保持原 `VOICE_CLIPS` 6 段取证数组不变；接入首页/游戏内「📖 背景与玩法图解」及二十日标准局首日 `intro` 简报，重按停止、静音、关窗、`Escape` 与链接跳转瞬时截停。
  - 弹窗内切换语音播放时保留当前滚动位置（初次打开仍复位 `scrollTop = 0`）。
- **`standard.mjs` 确定性种子（`governor.ts` / `standard.mjs`）**：
  - 经 1,000 种子模拟定位 `59/1000` 个种子会在 Day 7 医院施工处触发 `82 < 85` 资金差额超时；新增可选 `window.__PORTSIM_SEED__` / `?seed=<正整数>` 覆盖（正常游玩保持随机），`standard.mjs` 注入 `seed = 42` 并通过 5 次连跑。
- `tests.mjs` 新增 2 项单测（合计 **`82/82`**）。

### 验收与性能
- `npm test` **82/82 PASS**（0.28 s）；`npm run build` PASS（`dist/index.html` **`2,753,814 B`** / gzip **`1,121.58 kB`**，较 `1.8.0-x1.17` 增量 **`+32,685 B` / `+31.92 KiB <= +40.00 KiB`**）。
- 9 机位 SxS 对照（vs `1.8.0-x1.17`）：**全部 9 个视角 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。
- `standard.mjs` **连续 5/5 PASS**；`tutorial-check.mjs`（含 `welcome_harbor` Web Audio 解码 `11.81 s` / 峰值 `0.646`、播停/关窗/静音截停）+ 其余 17 套 GPU 套件合计 **19/19 全绿**；`apex-check` 实测 `25.0 / 50.5 / 53.1 / 46.9 FPS`。

---

## [未发布 / 1.8.0-x1.17] - 2026-12-20

### 新增与升级（世界观背景介绍、图文指南弹窗与双模式交互式教学引导）
- **独立教学引导引擎（`tutorial.ts`）**：
  - 使用独立本地键 `portsim-tutorial-v1` 保存跳过偏好，**零污染**游戏存档 `portsim-v1` 与 `portsim-city-1-*`；`tutorialHref` 支持 `?mode=-1&guide=1` / `?mode=0&guide=1` 并保留调试参数。
- **首页执政官速览与图文指南弹窗（`home.ts` / `main.ts`）**：
  - 首页新增 `.home-brief`（明确 **临湾市执政官** 身份、装运指标 + **留住至少 3 家早餐铺** 双重底线、每日三步循环胶囊及 `🎓 第一次玩？进入 5 分钟手把手教学序章` 直达入口，不碰撞 `data-home-mode`）。
  - 新增「📖 背景与玩法图解」弹窗（内嵌渡口横幅、顶栏四大指标速查、每日三步与三户街坊双头像）；修复 `dialog.showModal()` 默认聚焦底部 `<a>` 导致的自动滚到底部问题（`<h2>` 添加 `tabindex="-1" autofocus` 并在 `showModal()` 后复位 `scrollTop = 0`）。
- **双模式非遮挡交互式引导（`main.ts` / `governor.ts` / `style.css`）**：
  - **六天序章（`新手引导 1/5 → 5/5`）**：高亮 `试选港边` 与地图 `6` 号地 → 邻接预览确认 → 撤销与日结 → 第 2 天电站升级 vs 无人码头分岔 → 第 3 天住宅旁补建集市（高亮 `4` 号地）、第 4 天热浪超载调度、第 5 天重启设施提醒；第 3 天科技弹窗附选技提示。
  - **二十日标准局（`intro` 执政官简报 + `执政引导 1/4 → 4/4`）**：首日 `intro` 升级图文简报（渡口横幅 + 二十日委托/每日三步/《摇篮协议》公投）；入局左栏提供可收起/暂停重开的非遮挡引导卡。
- `tests.mjs` 新增 4 项单测（合计 **`80/80`**）；新增 `tutorial-check.mjs` 实机验收与 2×2 拼图脚本。

### 验收与性能
- `npm test` **80/80 PASS**（0.31 s）；`npm run build` PASS（`dist/index.html` **`2,721,129 B`** / gzip **`1,100.50 kB`**，较上版 **`+19,972 B` / `+19.5 KiB`**）。
- 9 机位 3D SxS 对照（vs `1.8.0-x1.16`）：**全部 8 个三维机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**；仅 `ui-portrait` 体现新版首页速览。
- `tutorial-check.mjs`（含 `scrollTop=0` 断言）+ 18 套既有 Radeon 780M GPU 回归合计 **19/19 全绿**；`390×844` 与 `320×640` 竖屏零溢出且画布可用高度 **`200–420 px`**。

---

## [未发布 / 1.8.0-x1.16] - 2026-12-20

### 新增与升级（`GDD.md 12.2 / 13.1` 五次危机完整取证链 + 百炼 `cosyvoice-v3-flash` 离线原声证词）
- **百炼高性价比语音管线（`tools/visual/gen_voices.py` / `voices.ts` / `audio.ts`）**：
  - 核查实盘 `cn-beijing` 价格后选用 **`cosyvoice-v3-flash`（`1.0 元/万字符`，64 内置系统音色）**，一次合成全 6 段证词（`longanli_v3 / longlaobo_v3 / longyingjing_v3 / longtian_v3 / longyingxun_v3 / longanyun_v3`，约 260 字 / ~`0.026 元`）。
  - 经 `ffmpeg silenceremove` 去首尾静音压制为通用 `24 kHz 20 kbps` 单声道 MP3（原文件存 `.gitignore` 的 `art/source/voices/`，总时长 `55.7 s`、原始 `111,360 B` / Base64 `148,618` 字符），兼容 Mac mini Safari、iOS/WebView 与 Chrome。
  - `audio.ts` 新增单通道 `HTMLAudioElement` 播放控制，支持重按停止、静音与关窗/切页瞬时截停。
- **五次危机完整取证链（`shutdown.ts` / `epilogues.ts` / `governor.ts` / `style.css`）**：
  - **第 11 天《十万份意见》+ `12.2` 甲乙街电梯代办撤单反例**：抽检机房批量提交 vs 语音代理长者授权，对照甲街三号楼（`18.4 kWh/日` 本人验收）与乙街七号楼（`0.2 kWh/日` 坐席 `#0419` 批量撤单、电梯仍停在一楼），支持切换「要求本人复核并排人工窗口 / 沿用平台自动归档」，联动第 12 天回访与第 20 天公投前可复核意见占比披露。
  - **第 17 天《不必上班的一代》+ `13.1` 维修栈桥实操回访**：核查线上通过率 vs 陌生故障手动复位及 `19:30–21:00` 观影双倍奖励撞期，支持错峰实操排班，联动第 18 天与公投次日维修栈桥独立值班。
  - 《谁能停机》调查卷宗扩展为 **卷一至卷五**（统一嵌入 `playVoice0..5`）；修复 `shutdown.ts` 三处正文 `<strong>` 改为 `<b>` 消除块级冒号换行。
- `tests.mjs` 新增 4 项单测（合计 **`76/76`**）；新增 `forensic-voice-check.mjs` 实机验收脚本。

### 验收与性能
- `npm test` **76/76 PASS**（0.28 s）；`npm run build` PASS（`dist/index.html` **`2,701,157 B`** / gzip **`1,093.77 kB`**，较上版 **`+162,485 B` / `+158.7 KiB`**，低于 `175 KiB` 预算）。
- 9 机位 3D SxS 对照（vs `1.8.0-x1.15`）：**全部 9 个视角 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。
- `forensic-voice-check.mjs` + 其余 **17 套** Radeon 780M GPU 套件（合计 **18/18**）**全绿**；`apex-check` 实测节能 **`24.4`** / 均衡 **`50.0`** / 高画质 **`48.7`** / 极致 **`45.0 FPS`**，Bloom 过曝 **`0.0003% / 0.0076%`**；`320×640` 竖屏 **`doc: 0, dlg: 0`** 零溢出。

---

## [未发布 / 1.8.0-x1.15] - 2026-12-20

### 新增与升级（微距材质精准掩码 + 全 6 篇街头尾声百炼插画）
- **微距材质精准掩码（`finishes.ts`）**：
  - 缓存键升级至 `ultra-v4-*`，在 `vShade / freckle / tile` 扰动前锁存未扰动线性基色 `vec3 baseCol = diffuseColor.rgb;`。
  - `brick` 掩码精确锁定 `0xb7583d` 红砖砌体（`smoothstep(.024,.036)`），彻底消除龙门吊支腿、集装箱（`0xd16d4b`）、木长椅（`0xbf7d47`）与树干上的误伤灰缝，同时 100% 保留旧港红砖仓库与对岸天际线砖缝。
  - `concreteMask` 增设低饱和保护 `step(baseCol.r * 0.62, baseCol.b)`，避免高饱和工业构件误带拉结孔压痕。
  - 零额外采样复用 `mTap.b` 为 `coral`（`0xd16d4b`）与跨海桥红（`0xd75638`）赋予柔和缎面烤漆粗糙度（`0.36–0.68`）。
- **全 6 篇《街头尾声》百炼 16:9 微缩黏土插画（`banners.ts` / `epilogues.ts` / `bailian-game-art` skill）**：
  - 使用 `qwen-image-3.0` 生成并经人工审阅重绘 `costly_freedom`（消除挂牌文字/数字杂字）后定稿全部 6 篇（《昂贵的自由》《美丽新动物园》《玻璃全景监狱》《赛博九龙城寨》《玻璃棺里的食莲人》《数字附庸》），原图存 `.gitignore` 的 `art/source/banners/epilogues/`，压缩为 `480×270` WebP `q=70`（原始合计 **`65,674 B` / `64.1 KiB`**）。
  - 独立导出 `EPILOGUE_BANNERS` 与 `epilogueBannerImg`（保持原 `BANNERS` 9 键契约不动），支持 `.pairs` 多地点即时换图与旧档/未触发档干净省略。
- `tests.mjs` 新增 2 项单测（合计 **`72/72`**）；新增 `material-epilogue-check.mjs` 实机验收与对照图脚本。

### 验收与性能
- `npm test` **72/72 PASS**（0.26 s）；`npm run build` PASS（`dist/index.html` **`2,538,672 B`** / gzip **`983.20 kB`**，较上版 **`+88,459 B` / `+86.4 KiB`**，低于 `130 KiB` 预算）。
- 9 机位 SxS 对照（vs `.sxs/before` `x1.14`）：变更精准锁定龙门吊/集装箱/长椅（`harbor-dock` `5.11%` / `+0.2`），其余 8 机位 `luma_diff: 0.0`。
- `material-epilogue-check.mjs` + 其余 **16 套** Radeon 780M GPU 套件（合计 **17/17**）**顺序全绿**；`apex-check` 实测节能 **`25.0`** / 均衡 **`48.7`** / 高画质 **`50.6`** / 极致 **`47.5 FPS`**，Bloom 近白过曝 **`0.0003% / 0.0076%`** 零反弹；`320×640` 竖屏 **`doc: 0, dlg: 0`** 零溢出。

---

## [未发布 / 1.8.0-x1.14] - 2026-12-20

### 新增与升级（远期五《下一代带走什么》+ 9 张百炼故事横幅 + 远景隔海三城 3D 天际线）
- **远期五 · 下一代带走什么（`legacy.ts` / `society.ts` / `families.ts` / `foundry.ts` / `treaties.ts` / `governor.ts`）**：
  - 二十日标准局通关后写入独立存档键 `portsim-legacy-v1`，允许选择 **公开船体总图**（旧港 #7 工坊 + 公开船图；日维护 −3 + 锁死独家调度）、**跨城长约与互通月票备忘录**（最高级合约 + 预付贸易款 +35；第 7 天前不可退约，立《迁移与退出》除外）或 **老周与小满的维修栈桥班底**（技工 +6 + 电网效率 +2/+1 + 老周自带技能；每日轮岗与夜校津贴 −4）带入下一季；第 1 天开场提供切换与 **`改用空白新档开局`**，空白新档与其余模式保持绝对零增量。
  - 至此 **`GDD.md` 第 14 节远期五部曲 `5 / 5` 全部完成**。
- **9 张百炼故事横幅插画（`banners.ts` / `bailian-game-art` skill）**：
  - 调用 `qwen-image-3.0` 生成并经视觉 QA 重绘 4 张（`event1_silence / event3_pedal / vote0_custody / vote3_partition`），覆盖 5 次危机提案与 4 项公投决议；原图存 `.gitignore` 的 `art/source/banners/`，运行时压缩为 `480×270` WebP（共 **`164,036 B` / `160.2 KiB`**）内联；同步为第 1 天开场 `林岚 · 值班工程师` 提示卡接入百炼头像。
- **远景隔海三城 3D 天际线（`distant-cities.ts` / `distant-poses.ts` / `harbor.ts`）**：
  - 实装 **西北 · 北辰城**（铜顶敲钟尖塔 + 12 座双曲线冷却塔与白汽）、**东北 · 星河洲**（三岛链红桥 + 28 段半扭转莫比乌斯竞价塔 + 旋转金环）与 **正东 · 晴沙港**（暖红垂直瀑布塔 + 正面朝海 2 道动态青白水帘与水池），从 `外交` 一键 `隔海远眺` 切换镜头与阴影中心，默认视角隐藏保证 9 机位 `0.0` 漂移与零额外性能代价。
- `tests.mjs` 新增 5 项单测（合计 **`70/70`**）；新增 `finale-check.mjs` 实机验收与双展示拼图脚本。

### 验收与性能
- `npm test` **70/70 PASS**（0.26 s）；`npm run build` PASS（`dist/index.html` **`2,450,213 B`** / gzip **`919.83 kB`**）。
- 9 机位 SxS 对照（vs `.sxs/before-x1.13`）：**全部 9 个视角 `changed_pct: 0.0`、`luma_diff: 0.0`**。
- `finale-check.mjs` + 其余 **15 套** Radeon 780M GPU 套件（合计 **16/16**）**顺序全绿**；`apex-check` 实测节能 **`25.0`** / 均衡 **`50.6`** / 高画质 **`50.6`** / 极致 **`47.5 FPS`**；`320×640` 终局与横幅 **`doc: 0, dlg: 0`** 零溢出。

---

## [未发布 / 1.8.0-x1.13] - 2026-12-20

### 新增与升级（百炼生图六位主要人物头像系统）
- **百炼风格一致性生成管线（`tools/visual/gen_portraits.py`）**：复用本机 `shu` 已认证的百炼 CLI（`qwen-image-3.0-pro`），基于概念图 `docs/concepts/harbor/02.png` 裁剪参考图一次生成全 **6 位主要人物与家属**（老周、阿棠、林岚、小满、唐姨、林伯）的手工微缩黏土风半身头像；`art/source/portraits/` 已加入 `.gitignore`，运行时压缩为 `160×160` WebP（6 张共 **`30,492 B` / `29.8 KiB`**）内联至 `portraits.ts`。
- **全游戏人物入口无缝接入（`replay.ts` / `family-view.ts` / `council-view.ts` / `governor.ts` / `epilogues.ts` / `style.css`）**：接入六天序章全部引用卡/简报/日报/结局/平行回放、标准局「三户人家」主副叠合双头像、「家庭手记」双头像抬头、「市民听证会」请愿卡、街区人物卡、港湾电台及六篇街头尾声抬头；所有头像设 `alt="" aria-hidden="true"`，零改动既有可见文本与选择器。
- `tests.mjs` 新增 2 项单测（合计 **`65/65`**）；新增 `portrait-check.mjs` 实机头像解码、移动端零溢出与 2×2 验收图脚本。

### 验收与性能
- `npm test` **65/65 PASS**（0.27 s）；`npm run build` PASS（`dist/index.html` **`2,217,401 B`** / gzip **`745.38 kB`**）。
- 9 机位 SxS 对照（vs `.sxs/before-x1.12`）：**全部 9 个视角 `changed_pct: 0.0`、`luma_diff: 0.0`**。
- `portrait-check.mjs` + 全部 **14 套** Radeon 780M GPU 套件（合计 **15/15**）**顺序全绿**；`apex-check` 实测 `25.0 / 50.0 / 54.9 / 46.9 FPS`；`320×640` 双页面 `doc: 0, dlg: 0` 零溢出。

---

## [未发布 / 1.8.0-x1.12] - 2026-12-20

### 新增与升级（远期二 · 谁能开厂 + 远期三 · 谁能退出）
- **远期二 · 谁能开厂（`foundry.ts` / `society.ts` / `families.ts` / `governor.ts` / `harbor.ts`）**：
  - 在二十日标准局（`mode === 0`）实现同图可切换的四种投入方向：`常规均衡 / 社区算力配额 / 学徒工坊试船 / 集中科研赶单`，并支持叠加 `独家调度`（省 2 电 / 科研 +3 / 财政 +4 / 自主 −4，断供时影响面放大且可由本地电网/独立电网/演练缓解）。
  - 严格保持默认均衡态零增量隔离（不改动既有经济、公投及 6 天挑战数值）。
  - 结算前预览延迟订单、三户家庭影响、最早重分配日与两路断供补救；试船结算产出 `hull_ready`（支持 `公开图纸` / `收授权费 +24` / `交给合作社`）或保留 `empty_cradle` 失败记录，次日复位均衡态并新增旧港船坞现场巡查模式；实现 `旧港 · 渡口合租房` 租约绑定节点提示。
  - `harbor.ts` 在 `(-0.68, 0.062, 6.18)` 新增三维船架 `ApprenticeSlipwayCradle`（含 `trialWorkRig` / `finishedPrototypeHull` / `emptyCradleTarp` 与公开图纸旗，暴露 `window.__PORTSIM_FOUNDRY_3D__`）。
- **远期三 · 谁能退出（`treaties.ts` / `society.ts` / `governor.ts` / `harbor.ts`）**：
  - 用统一六维合同证据模型覆盖 **北辰城（跨海夜诊）**、**星河洲（“牧群”算力与远洋单）** 与 **晴沙港（观影补贴与民生单）**，列明受益地块、实际受益者、实际付款者、数据带走范围、终止权人、接替设施与中断保底及签/拒理由。
  - 保留原 `[data-cmd="deal00..22"]` 与 `c.contracts` 原收益/日费；新增第 7/13 天续约窗口、签约/续约/迁移/退约/拒签全周期记录与旧档 `待核实` 只读回退。
  - 支持地图网络透视区分相邻同类建筑归属（如 `本地双网·不断诊` vs `北辰单网·退约先停`），左栏指挥台显示活动透视状态与一键关闭；检出 **`星河洲` 在低 AI 委托（L0）下仍可因退约后余算为负触发强制配额锁**（`GDD.md:284`）。
  - `harbor.ts` 在 `(7.38, 0.062, -2.38)` 新增三向海缆中继站 `BayTreatyRelayPost`（暴露 `window.__PORTSIM_TREATY_3D__`）。
- **UI 排版打磨**：修复桌面 `.visiting #hint` 位置（`bottom: 164px`）消除浮动底栏遮挡；六项合同证据核查改为堆叠 `<blockquote>` 消除窄列竖折。
- `tests.mjs` 新增 6 项单测（合计 **`63/63`**）；新增 `foundry-treaty-check.mjs` 实机 GPU E2E 与 2×2 证据图脚本。

### 验收与性能
- `npm test` **63/63 PASS**（0.25 s）；`npm run build` PASS（`dist/index.html` **`2,173,902 B`** / gzip **`711.45 kB`**）。
- 9 机位 SxS 对照（vs `.sxs/before-x1.11`）：**全部 9 个视角 `changed_pct: 0.0`、`luma_diff: 0.0`**。
- 全部 **14 套** Radeon 780M GPU 套件（`foundry-treaty`、`home`、`epilogue`、`shutdown`、`apex` `24.4 / 50.0 / 49.4 / 46.9 FPS`、`shop`、`taskc`、`smoke`、`CHECK_SHARE`、`standard`、`lighting`、`stills`、`views`、`districts`）**顺序全绿**；`320×640` 双弹窗 `doc: 0, dlg: 0` 零溢出。

---

## [未发布 / 1.8.0-x1.11] - 2026-12-20

### 新增与升级（游戏级首页航程大厅与宽屏指挥台体验打磨）
- **实时三维首页航程大厅（`home.ts` / `index.html` / `main.ts`）**：按用户要求将根路径 `/` 入口升级为全屏实时动画的三维海港标题页与航程大厅（`#port=` 分享链接与 `?mode=` 直达参数行为保持不变），清晰区分 **主线推荐 · 二十日标准局**、**五分钟序章 · 临湾港的六天** 及 **四城战役 / 云端断供 / 就业转型 / 自由沙盒**，实时读取独立存档进度并置顶 **「继续上次航程」**，内置 **海湾巡礼漫游** 与 **昼夜与四档画质** 快捷按钮。
- **往返与流程衔接（`governor.ts` / `main.ts`）**：动态设置 `document.title`；`modeMenu()` 与双暂停菜单增加 **`⌂ 返回游戏首页`** 与实时存档天数/章节徽章（保留精确 6 个 `.sail` 顺序）；六天序章结局新增醒目 **`进入主线 · 二十日标准局（四港区） ›`** 引导按钮。
- **Mac mini 宽屏桌面布局与排版精修（`style.css`）**：`>= 980px` 采用 `420px` 左侧指挥栏 + 全高 `100dvh` 右侧实时海港（消除黑边，`重返街头` / `人物跟随` 同步全屏化）；桌面 `1280×800` 首页一屏无滚动条；`.sail` 模式条目改为标题与进度副标堆叠；`390×844` / `320×640` 手机竖屏零溢出。
- 同步更新 `smoke.mjs` 与 `shop-check.mjs` 的新首页进入步骤；`tests.mjs` 新增 2 项单测（合计 **`57/57`**）；新增 `home-check.mjs` 验收与 2×2 拼图脚本。

### 验收与性能
- `npm test` **57/57 PASS**（0.23 s）；`npm run build` PASS（`dist/index.html` **`2,143,562 B`** / gzip **`699.69 kB`**）。
- 9 机位 SxS 对照：全部 8 个 3D 场景视角 **`luma_diff = 0.0`**（零渲染漂移）；`home-check.mjs` 全绿（`1280×800` 宽屏画布 `860×800` 全 pin 净空、`390×844` / `320×640` 零溢出）；全部 **12 套** Radeon 780M GPU 套件（`epilogue`、`shutdown`、`apex` `24.4 / 50.0 / 64.4 / 46.1 FPS`、`shop`、`taskc`、`smoke`、`CHECK_SHARE`、`standard`、`lighting`、`stills`、`views`、`districts`）**顺序全绿**。

---

## [未发布 / 1.8.0-x1.10] - 2026-12-20

### 新增与升级（远期四 · 谁还留在岸上：全六篇街头尾声闭环）
- `epilogues.ts` 补齐 `GDD.md` 13.3 其余四篇街头尾声，完成全六篇闭环：**《美丽新动物园》**（批准托管无返回通道）、**《玻璃全景监狱》**（公共影像善意收益与删除申请积压并存）、**《赛博九龙城寨》**（开放工具接远洋/平台订单但客户关系不可迁移）、**《玻璃棺里的食莲人》**（补贴保住三户原住处但文娱奖励挤占培训与末班船）。
- 全部 6 篇均与 `t.path` 解耦并具备 3 段动态叙事与 3 组 **「玩家决定 → 可查结果」** 堆叠追溯卡；扩展三户家庭（老周 / 阿棠 / 林岚）优先路由；多篇并存（`> 2`）自动启用两列 `.pairs` 网格，`320×640` 手机竖屏零溢出。
- `harbor.ts` 新增 4 件微缩三维道具并校准海堤步道净空（零穿模）：`SimulatedSeawallPod`（`(-3.75, 0.062, 6.18)`）、`PublicNoticeAndQueueDispenser`（动态目标地块南沿）、`BlueprintCrateAndLampWall`（动态工坊东巷沿，三排琥珀/青光候单灯墙）、`LateFerryEpisodeShelter`（`(-1.75, 0.062, 6.18)`），扩展 `window.__PORTSIM_EPILOGUE_3D__` 遥测。
- `tests.mjs` 新增 4 项单测（合计 **`55/55`**）；升级 `epilogue-check.mjs` 输出 3×2 全六篇三维验收图与 2×2 多篇 UI / 手机竖屏验收图。

### 验收与性能
- `npm test` **55/55 PASS**（0.23 s）；`npm run build` PASS（`dist/index.html` **`2,129,630 B`** / gzip **`695.20 kB`**）。
- `epilogue-check.mjs`（全六篇 3D + 4 篇 `.pairs` + `320×640` `271 <= 271` + 旧档回退）、`shutdown-check.mjs`、`apex-check.mjs`（`节能 25.0 / 均衡 50.0 / 高画质 66.2 / 极致 46.2 FPS`、`DXT5_1024`、过曝 `0.0003% / 0.0076%`）及全部 7 套 Radeon 780M E2E 脚本 **全部顺序 PASS**。

---

## [未发布 / 1.8.0-x1.9] - 2026-12-20

### 新增与升级（远期四 · 谁还留在岸上：首批两篇街头尾声与公投次日回访）
- 新增独立模块 `epilogues.ts`：实现 `GDD.md` 13.2/13.3/14 首批两篇可回访街头尾声——**《昂贵的自由》**（保住 `独立电网` 与 `迁移与退出`、未永久托管且实际承担维护/分区成本 → 阿棠铺口新价目牌与旧价餐券抽屉）与**《数字附庸》**（依赖外城普通合约或无独立电网兜底、放弃优先恢复次序 → 学校/医院/配电终端优先接电申请表与排队凭证打印机）。
- 严格与六种发展方向（`t.path`）解耦；提供堆叠卡片式 **「玩家决定 → 可查结果」** 追溯链、表决前 **「同意与反对各自押上了什么」** 核对卡、覆盖全部四项决议（`批准托管 / 否决协议 / 延期谈判 / 分区共存`）的回访卡（显式区分 **「二十日实际账目」** 与 **「公投次日估算」**），以及多篇尾声按回访家庭优先选择、年鉴多地点翻阅、无匹配回到普通街景、旧档缺失 `families` 记录时只读回退现行结局。
- `governor.ts` / `society.ts` / `game.ts`（仅类型）：接通结局尾声预览、街头尾声弹窗、`走到这件物品前`（`visitObject`）、年鉴多地点翻阅及 `重返街头` 底栏 cue 与按钮（保持 `<dialog>` 在 `visit` 期间关闭，零干扰 `standard.mjs`），**零改动经济、自主权、信任与公投计票公式**，且严格隔离于 `mode === 0`。
- `harbor.ts`：新增 4 件轻量级三维微缩道具（仅 `mode === 0 && c.final >= 0` 显示）并发布 `window.__PORTSIM_EPILOGUE_3D__`：`AhTangNewPriceBoard`、`PriorityPowerQueueTerminal`（青灯脉冲 + 纸条微晃）、`ExtensionSealSheet` 与 `PartitionDualGridMap`。
- `tests.mjs` 新增 4 项单测（合计 **`51/51`**）；新增 `epilogue-check.mjs` GPU 端到端与 2×2 证据图脚本。

### 验收与性能
- `npm test` **51/51 PASS**（0.22 s）；`npm run build` PASS（`dist/index.html` **`2,114,948 B`** / gzip **`690.17 kB`**）。
- `epilogue-check.mjs`（~9 s）、`shutdown-check.mjs`、`apex-check.mjs`（`节能 25.0 / 均衡 50.0 / 高画质 52.5 / 极致 45.0 FPS`、`DXT5_1024`、过曝 `0.0003% / 0.0076%`）及全部 7 套 Radeon 780M E2E 脚本 **全部顺序 PASS**。

---

## [未发布 / 1.8.0-x1.8] - 2026-12-20

### 新增与升级（远期一 · 谁能停机）
- 新增独立模块 `shutdown.ts`：在二十日标准局（`mode === 0`）串起第 4 天渡轮、第 8 天夜诊与吊机值班表（含「复电时间」空白标记与共用馈线港区）、第 9 天变电站回访、第 14 天变电站电表核验（11 分钟降载延迟、低委托强制并网负载识别）与三院会签手册（可选择「维持三院会签」或「修订本地停机权」，明确误停接诊方与赔付承担方）、第 15 天配电室封条回访及第 20 天公投/`重返街头` 三卷《谁能停机》调查卷宗。
- 严格遵循 `GDD.md` 约束：未查电表时绝不剧透「十一分钟」；旧档缺记录标为 **`待核实`** 且预览不写回；`mode = 1..4` 与六天挑战完全隔离；**零改动经济、自主权、信任与公投计票公式**。
- `families.ts` 与 `walks.ts`：林岚第 9/15 天手记与行程目的地（`变电站 · 复核值班表` / `配电室 · 停机封条巡检`）联动真实证据，不改账目与路线坐标。
- `harbor.ts`：在 `power` 地块 3 西南角 `(4.58, 0.062, -2.38)` 实装三维配电室现场证据柜 `SubstationInspectionKiosk`（仅标准局显示），实时联动值班表、第 14 天红灯闪烁/电表走字（`desync_alert`）、第 15 天刀闸断开/绿灯隔离（`isolated_safe`）、独立审计封条与人工演练绝缘 T 型扳手，发布 `window.__PORTSIM_SHUTDOWN_3D__`。
- `tests.mjs` 新增 4 项单测（合计 `47/47`），新增 `shutdown-check.mjs` 端到端与 2×2 证据图脚本。

### 验收与性能
- `npm test` **47/47 PASS**（0.21 s）；`npm run build` PASS（`dist/index.html` **`2,098,943 B`** / gzip **`684.66 kB`**）。
- `shutdown-check.mjs`、`apex-check.mjs`（`节能 27.5 / 均衡 50.5 / 高画质 52.5 / 极致 46.2 FPS`）及全部 7 套 Radeon 780M E2E 脚本 **全部 PASS**。

---

## [未发布 / 1.8.0-x1.7] - 2026-12-19

### 新增与升级（WebGL 2 极限画质冲顶与全硬件自适应护航专项）
- **四档画质隔离与自适应守护（`daylight.ts` / `controls.ts` / `harbor.ts` / `style.css` / `shop.ts`）**：新增第 4 档 **`极致`**（`pixels: 880k / 2.05M / 3.30M / 3.80M`、`shadow: 768 / 1536 / 2048 / 2560`、`samples: 0 / 0 / 2 / 4`）；实现 `state.locked` 用户锁档保护、移动端/低内存识别、软件 WebGL 自动降级、`?autoguard=slow` 确定性看门狗与 `window.__PORTSIM_QUALITY_GUARD__` 遥测。
- **硬件块压缩 `DXT5_1024` 四带建筑 PBR Trim Atlas（`trim-atlas.ts` / `finishes.ts` / `landmarks.ts`）**：零外部贴图离线合成釉青瓦筒瓦、波纹集装箱钢、清水混凝土拼缝/拉结孔与铆接船壳钢四带图集，内联 DXT5 (BC3) 块压缩（`1.33 MB` VRAM，无 `s3tc` 时回退 `RGBA8_512` `1.33 MB`）；在 `normal_fragment_maps` 末端加入 Kaplanyan 几何高光 AA（`dFdx(normal)/dFdy(normal)`）。
- **HDR `2× / 4× MSAA`、半分辨率双边 GTAO 与屏幕空间太阳接触阴影（`optics.ts`）**：开启 `target.resolveDepthBuffer = true`；`节能/均衡` 零额外开销；`高画质` 启用 6 步接触阴影；`极致` 懒分配半分辨率 `aoRawRT / aoBlurRT` 执行 4 方向×3 步 GTAO + 10 步接触阴影 + 3×3 深度双边降噪。
- **比尔-朗伯透明浅海与 3D 泡沫圈（`coast.ts` / `finishes.ts` / `optics.ts` / `harbor.ts`）**：海床保留至 `y > -1.42` 并投影 3D 焦散；`shore` 升级为 `225×225 RGBAFormat` 障碍距离场；水体叠加波浪折射、动态弧首货轮 `shipHullSDF` 泡沫圈与深海/外海不透明封边。
- **微缩合金车模、圆润行人、集装箱锁件、货轮与列车（`street.ts` / `waterfront.ts` / `models.ts` / `harbor.ts`）**：`street.ts` 升级 PBR `MeshStandardMaterial`、扩容缓冲加越界保护、圆柱四肢与圆角鞋、斜窗/后视镜/格栅/涂装腰线车模（受 `精模店面 / 原版方块` 切换）；集装箱补齐角件/门锁杆/箱号条；货轮增白色水线条/锚链孔/驾驶翼护栏/旋转雷达；列车增双色腰线与首尾 LED 牌。
- 新增 `apex-check.mjs`、`tools/visual/capture-apex.mjs` 与 `tools/visual/make_apex_plates.py`，更新 `tools/visual/bench.mjs` 增加两项 `极致` 基准场景。

### 验收与性能
- `npm test` **43/43 PASS**（0.19 s）；`npm run build` PASS（`dist/index.html` **`2,080,021 B`** / gzip **`677.22 kB`**）。
- `apex-check.mjs`（`DXT5_1024`, `maxSamples=8`, 过曝 **`0.0003% / 0.0076%`**, `?autoguard=slow` 与锁档保护）、`ultra/taskd/taskc/shop-check.mjs` 与全部 7 套 Radeon 780M E2E 脚本 **全绿**；零着色器错误、零 `GL_INVALID_OPERATION` 反馈环。
- Radeon 780M GPU 基准（`.sxs/bench-apex.json`）：冷启 `2,210 ms`；`节能 25.1`（`13.6 ms`）/ `均衡 49.3`（`12.8 ms`）/ `高画质 51.6`（`12.9 ms`）/ **`极致全景 59.9 FPS`**（`18.9 ms`）/ **`极致早餐街 52.9 FPS`**（`24.4 ms`, `3.80 MP`）/ `手机竖屏 51.9 FPS`。

### 变更范围说明
- 本轮 **未改动任何游戏规则（`game.ts` / `society.ts`）、经济数值与 `portsim-v1` / `portsim-city-1-*` 存档格式**。

---

## [未发布 / 1.8.0-x1.6] - 2026-12-19

### 新增与升级（微缩画质登顶专项 · Ultra Miniature Polish）
- `finishes.ts`：程序化合成无缝 **`512×512` `microDetailTex`**（`RG` 微法线、`B` 木纹/拉丝、`A` 孔隙粗糙度，`0 B` 包体增量、`+1.33 MB` VRAM），加入 `aShade` 顶点腔体 AO、三平面微法线与 Mikkelsen `grooveBump`（花岗岩岸壁含湿润潮线与海苔水线、石材铺装砖广场、柚木栈道、雨水反光沥青、拉丝金属、樱花/叶片 SSS 逆光透射）；新增共用 **`INTERIOR_WINDOW_GLSL` 三维正交视差假室内**（修复末尾换行以确保 `MeshStandardMaterial` 编译零报错）。
- `art/source/build_landmarks.py` & `landmarks.ts`：新增快速接触/悬挑/邻域缝隙 AO 烘焙；升级前 4 座地标（24 段圆滑灯塔+黄铜扶手+粉色海堤绣球花+救生圈、倒角退台公寓樱花阳台、24 段带竖肋+黄铜/薄荷蒸汽管汇与珊瑚阀轮的双曲线电站、倒角算力站）；新增第 5 座核心地标 **东南八角双层釉青瓦滨海亭 `Landmark_Pavilion`**（修正戗脊倾角，含石桌茶凳/望远镜/8 盏暖灯笼）。`harbor_landmarks.glb` 升级为 **`276,464 B`**（`images: 0`，24 节点）；精模住宅与守塔人小屋窗景接入三维假室内。
- `models.ts` / `coast.ts` / `harbor.ts`：升级宫崎骏风 **6 团索引球瓣 `softCrown`** + **3 层 10 段扇形 `softPine`** + 空间哈希樱花粉/银杏金点缀（严格保留 `m.rand()`）、**`sculptedRock`**（`Icosahedron(0.52,1)` 沉积层理与劈裂面）；码头增加连续花岗岩压顶石与重型橡胶防撞轮胎护舷；地形材质接入湿润潮汐沙滩与陡坡岩层肌理；地块 11 挂载 `Landmark_Pavilion` 并支持统一 `精模店面 / 原版方块` 切换与 `?landmarks=fail` 回退。
- `optics.ts`：水体叠加双频毛细微法线、`pow(N·H, 340)` 碎钻阳光闪烁与双尺度细胞蕾丝泡沫；8 采样 Vogel 圆盘微染冷天光缝隙 AO；晨昏（夜间严格归零）叠加柔润丁达尔体积光束（God-Rays）。
- 新增 `ultra-check.mjs` 与 `tools/visual/capture-ultra.mjs`（10 机位改前改后对照），并更新 `taskd-check.mjs` 兼容 5 地标 `276 KB` 契约。

### 验收与性能
- `npm test` **43/43 PASS**（0.20 s）；`npm run build` PASS（`dist/index.html` **`2,055,514 B`** / gzip **`667.89 kB`**）。
- `ultra-check.mjs`、`taskd-check.mjs`、`taskc-check.mjs`、`shop-check.mjs` 及全部 7 套 Radeon 780M E2E 脚本全部 **PASS**；WebGL 着色器编译与控制台报错 **`0`**；夜间近白过曝全景 **`0.0005%`**、早餐街 **`0.0247%`**。
- Radeon 780M GPU 基准（`.sxs/bench-ultra.json`）：优化索引树冠与礁岩后平均三角面直降 **`-61%`（`7.33M → 2.84M`）**；冷启 `1,784 ms`；高画质早餐街 **`51.8 FPS`** / GPU P50 **`18.9 ms`**（DRM ΔVRAM **`+440.8 MB`**）；码头雨夜 **`51.7 FPS`** / `18.6 ms`；高画质全景 **`51.9 FPS`** / `17.5 ms`；均衡全景 `49.2 FPS`（实时 `50.6`）；手机竖屏 **`48.2 FPS`** / `16.5 ms`。

### 变更范围说明
- 本轮 **未改动任何游戏规则（`game.ts` / `society.ts`）、经济数值与 `portsim-v1` / `portsim-city-1-*` 存档格式**。

---

## [未发布 / 1.8.0-x1.5] - 2026-12-19

### 新增与升级（阶段三任务 D · 光照/Bloom 校准、解锁 60 FPS 与四大核心地标推广）
- 新增 Blender `5.3.0` 脚本 `art/source/build_landmarks.py` → `art/source/harbor_landmarks.blend`、`art/runtime/harbor_landmarks.glb`（**`157,460 B` / `153.8 KiB`**，`images: 0` 纯顶点色 `COLOR_0` 零额外纹理显存，20 节点）、设定图 `art/docs/harbor_landmarks_sheet.png` 与规范文档 `art/docs/harbor_landmarks_spec.md`。修复 Blender `5.3` `bmesh BYTE_COLOR` 双重线性化问题（改用 `hex_srgb` 写入顶点色），精确对齐 `models.ts` 柔和海港色板。
- 新增 `landmarks.ts` 并在 `vite.config.js` / `art/runtime/glb.d.ts` / `models.ts` / `harbor.ts` 内联 `virtual:harbor-landmarks.glb`，挂接四大核心地标：`Landmark_Lighthouse`、`Landmark_Home`、`Landmark_Power`（单一共享 `Power_Towers`，`scale.y = 0.68 / 1.0` 切换常规/升级）与 `Landmark_Compute`（在运青光 / 暂停熄灯联动）。接入 `精模店面 / 原版方块` 全局开关与 `?landmarks=fail` 回退。
- 解锁 `daylight.ts` 硬限帧（`节能 ms:28 / 均衡 ms:14 / 高画质 ms:0`），优化 `optics.ts` `grade` Bokeh DOF + 双尺度接触 AO 为紧凑 **黄金角 Vogel 圆盘（`4 / 6 / 8` 采样）**。
- 校准夜间 Bloom 与清晨主光：`optics.ts` `prefilterMat` 钳制 `3.6`、`knee = 0.38`、阈值 `0.88 - 0.20*min(...)`，Bloom 权重 `.19 + .17*night + .11*gold + .11*rain`；`street.ts` 夜间车灯改温润琥珀光锥（`night > 0.24`）；`harbor.ts` 早餐街精模灯笼光晕 `0.48 → 0.34`；微调 `finishes.ts` 与 `daylight.ts` 清晨 `7.5` 主光。
- 自然海岸与船舶尾流升级：`optics.ts` 新增水下礁台/焦散增强/礁边碎浪泡沫；`coast.ts` 使用独立 `props.seed = 4099` 在岬角与外湾铺设分层玄武岩礁石群（避让航道及 `(-0.25, 10.45)` 停泊小木船）；`waterfront.ts` 升级 `8.8 × 3.2` 开尔文 V 波与船艉双桨泡沫尾迹。
- 新增 `taskd-check.mjs` 与 `tools/visual/capture-taskd.mjs`，完成 8 机位改前改后对照与 KTX2/显存评估（当前三份 GLB 共 `740,176 B`，暂不强制启用 KTX2）。

### 验收与性能
- `npm test` **43/43 PASS**（0.20 s）；`npm run build` PASS（`dist/index.html` `1,875,487 B` / gzip `600.57 kB`）。
- `taskd-check.mjs`、`taskc-check.mjs`、`shop-check.mjs` 及全部 7 套 Radeon 780M E2E 脚本全部 **PASS**；夜间近白过曝：全景 `0.0006% → 0.0005%`、早餐街 `0.0277% → 0.0248%`。
- Radeon 780M GPU 基准（`.sxs/bench-task-d.json`）：冷启 `1,557 ms`；高画质早餐街 **`24.7 → 53.3 FPS`（`+116%`）**、GPU P50 **`20.6 → 17.0 ms`（`-3.6 ms`）**；码头雨夜 **`25.4 → 53.5 FPS`** / `17.6 ms`；均衡全景 `49.4 FPS`（`51.2` 实时）；高画质全景 `51.8 FPS`（`58.7` 实时）；手机竖屏 **`24.7 → 48.6 FPS`（`+97%`）**。

### 变更范围说明
- 本轮 **未改动任何游戏规则（`game.ts` / `society.ts`）、经济数值与 `portsim-v1` / `portsim-city-1-*` 存档格式**。

---

## [未发布 / 1.8.0-x1.4] - 2026-12-19

### 新增与升级（阶段三任务 C · 共用骨骼角色、递兔子包、斑马线净空与有人/无人同光港口）
- 新增 Blender `5.3.0` 脚本 `art/source/build_characters.py` → `art/source/harbor_characters.blend`、`art/runtime/harbor_characters.glb`（`111,404 B` / `108.8 KiB`，`1` skin `HarborHuman_Rig`、`17` joints、`4` NLA 动作 `Idle`/`Walk`/`ServeBag`/`ReceiveBag`、`0` images 纯线性 `COLOR_0` 零额外纹理显存）、设定图 `art/docs/harbor_characters_sheet.png` 与规范文档 `art/docs/harbor_characters_rig.md`。实现无损 `float32` 冗余动画通道裁剪（`204 → 36` 条运动通道）。
- 新增 `characters.ts` 并在 `vite.config.js` / `art/runtime/glb.d.ts` 内联 `virtual:harbor-characters.glb`：实现阿棠窗口递兔子包交互（`!lost` 为老周夹头盔、`lost` 为草帽提篮住户、`Prop_BunnyBag` 连续转移、`stores=2` 自动隐藏），标准局 `跟随` 启用锁步防滑 `Walk`，支持 `?chars=fail` 与 `精模店面 / 原版方块` 同步回退。
- 修复 `models.ts` 公园西南花圃与西侧树丛侵占斑马线转角人行道的问题（严格保留 `m.rand()` 调用次数）；`street.ts` 增加等灯行人左右张望转头、被跟随主角前方车辆刹车让行、十字交叉铝合金轮辐与轮毂螺母，以及窗口队列避让对齐。
- 升级 `models.ts` `Model.crane`（钢轨、转向架轮组、世界 `z = 4.57` 钢制暂存托架修复货箱浮空、开敞华伦桁架、滑轮组及**三面真透明玻璃驾驶室**）与 `waterfront.ts`（有人模式暖灯坐姿操作员+珊瑚集卡平板车 vs 无人模式**严格零驾驶室人影**+浅青 `0x74ceca` 定位灯/激光雷达+双低矮 AGV 与引导灯带，发布 `window.__PORTSIM_PORT_STATS__`）。
- 优化 `shop.ts`：对 `Frame`/`Shutter` 次要构件关闭 `castShadow`；修复 `harbor.ts` 在 `onAhTangShopReady` / `onCharactersReady` 中未重置 `stateKey` 导致减少动态效果下双 GLB 并行解码后漏挂接的竞态缺陷。
- 新增 `taskc-check.mjs` 与 `tools/visual/capture-taskc.mjs` 覆盖 8 机位改前改后抓取、同光港口对照、递袋连续性与 38 s 航运周期零瞬移校验。

### 验收与性能
- `npm test` **43/43 PASS**（0.19 s）；`npm run build` PASS（`dist/index.html` `1,656,066 B` / gzip `554.59 kB`）。
- `taskc-check.mjs`、`shop-check.mjs` 及全部 7 套 Radeon 780M E2E 脚本全部 **PASS**（`handGap = 0.0326`，实时递袋 `maxStep = 0.0490`，760 采样 38 s 周期 `maxHandoverStep = 0.0736`）。
- Radeon 780M GPU 基准（`.sxs/bench-task-c.json`）：早餐街高画质 GPU P50 **`20.9 → 20.6 ms`（`-0.3 ms`）**、码头雨夜 **`18.9 → 17.9 ms`（`-1.0 ms`）**、DRM ΔVRAM **`-5.6 MB`**（`+449.5 MB` / `+450.5 MB`）、手机竖屏 `11.7 ms`。

### 变更范围说明
- 本轮 **未改动任何游戏规则（`game.ts` / `society.ts`）、经济数值与 `portsim-v1` / `portsim-city-1-*` 存档格式**。

---

## [未发布 / 1.8.0-x1.3] - 2026-12-19

### 新增与升级（阶段三任务 B · 同一条街的三个早晨）
- 将 `art/source/build_ah_tang_shop.py` 与 `art/runtime/ah_tang_shop.glb` 升级为统一 **4 间早餐铺 + 木栈道早市摊位**合集（共享单一 `1024×1024` WebP q=72 + Meshopt PBR 图集，55 个必选节点，`471,312 B` / gzip `195,660 B`），含 `海风粥铺`（`j=0`）、`潮音豆浆`（`j=1`）、`阿棠早点`（`j=2`）、`临湾云吞`（`j=3`，配复古薄荷摩托）与 `临湾早市` 三色木轮车；`NotoSansCJK-VF.ttc` 切换 Bold 字重，显著提升 5 块中文字牌与「今日店休」铭牌清晰度。
- 新增资产合集技术图 `art/docs/breakfast_street_ensemble.png` 并同步更新 `art/docs/ah_tang_shop_materials.md`。
- 升级 `shop.ts`、`models.ts`、`harbor.ts` 支持全街 4 店与地块 8 外侧木栈道摊位（`stores=5..7`），共用单个 `PointLight`（维持 `NUM_POINT_LIGHTS === 1`），按东/西/南三侧临街朝向对齐灯笼光晕；`精模店面 / 原版方块` 切换同步覆盖地块 1 与地块 8。
- 升级 `life.ts`（新增实时 `marketOn`/`groupBuyOn`/`homeHubOn`/`crowdKind` 信号）与 `street.ts`（严禁停业铺排队，溢出客流导向木栈道摊位；清晰区分藏蓝工装黄安全帽夜班工人、草帽竹篮住户及浅青团购居民，发布 `window.__PORTSIM_QUEUE_STATS__`）。
- `.gitignore` 新增 `*.blend1` 并移除已追踪的 `art/source/ah_tang_shop.blend1`。
- 扩充 `shop-check.mjs` 与 `tools/visual/capture-shop.mjs`，覆盖 GDD 第 06 节全部四种状态、读档一致性、六日平行回放与 3 座溢出摊位；生成随机排序无界面 3 联盲测刺激图组待真人测试。

### 验收与性能
- `npm test` **43/43 PASS**（0.19 s）；`npm run build` PASS（`dist/index.html` `1,479,469 B` / gzip `498.68 kB`）。
- Radeon 780M 全套 8 套 E2E PASS：`shop-check.mjs`、`smoke.mjs`（12.79 s）、`CHECK_SHARE=1 smoke.mjs`（13.61 s）、`standard.mjs`（10.06 s）、`lighting.mjs`（7.37 s）、`stills.mjs`（3.95 s）、`views.mjs`（9.23 s）、`districts.mjs`（11.12 s）。
- 9 机位 SxS 对照（`.sxs/latest/`）：码头/海湾 `0.0%`、全景 `2.24–2.35%`、竖屏 `0.89%`、斑马线 `16.65%`、早餐街 `27.01%`。
- Radeon 780M GPU 基准（`.sxs/bench-task-b.json`）：均衡全景 `11.9→11.5 ms`、早餐街高画质 GPU P50 `18.6→20.9 ms`（三角面 `-6,517`，DRM ΔVRAM 与 Task A 持平 `+455.1 MB`）、手机竖屏 `11.0→11.6 ms`（FPS `24.7`）。

### 变更范围说明
- 本轮 **未改动任何游戏规则（`game.ts` / `society.ts`）、经济数值与 `portsim-v1` / `portsim-city-1-*` 存档格式**。

---

## [未发布 / 1.8.0-x1.2] - 2026-12-19

### 新增（阶段三任务 A · 角铺样板）
- 新增 Blender `5.3.0` 脚本化源资产 `art/source/build_ah_tang_shop.py` 与 `art/source/ah_tang_shop.blend`，产出首个带 3 档 LOD 与 17 个状态/锚点节点的 Meshopt+WebP 运行模型 `art/runtime/ah_tang_shop.glb`（`241,328 B`）。
- 新增资产文档 `art/docs/ah_tang_shop_materials.md` 与三视图尺寸标注图 `art/docs/ah_tang_shop_dimensions.png`。
- 新增 `shop.ts` 与 `art/runtime/glb.d.ts`，实现阿棠早餐铺 GLB 加载、`LOD2 → LOD1 → LOD0` 切换、营业/停业状态联动（卷帘门「今日店休」、伸缩雨棚收展、室内柜台/点心柜/蒸笼兔子包、「阿棠早点 / • 兔子肉包」黑板、灯笼暖光与蒸汽锚点），以及 `?shop=fail` / 断网 / `file://` 无感回退至程序化 `Model.market()`。
- 更新 `vite.config.js`（新增 `portsim-inline-glb` 虚拟模块内联 `.glb`）、`bounce.ts`（支持普通 `T.Mesh` 世界 AABB 近地反弹光烘焙）、`models.ts`（`shops` 地块 `j=2` `skipHero`）、`harbor.ts`（挂接 `syncAhTangShop`、`sharedAsset` 保护及 `stateKey` 联动）与 `controls.ts` + `style.css`（`☀` 照明面板新增 `"精模店面"` / `"原版方块"` 切换，独立保存至 `localStorage["portsim-assets"]`）。
- 新增自动化验证脚本 `shop-check.mjs` 与特写抓取脚本 `tools/visual/capture-shop.mjs`。
- 更新 `.gitignore`，忽略 `art/source/textures/` 中间烘焙贴图。

### 验收与性能
- `npm test` **43/43 PASS**（0.19 s）；`npm run build` PASS（`dist/index.html` `1,166,689 B` / gzip `396,931 B`）。
- Radeon 780M 全套 E2E PASS：`shop-check.mjs`（5.72 s）、`smoke.mjs`（12.73 s）、`CHECK_SHARE=1 smoke.mjs`（13.69 s）、`standard.mjs`（10.05 s）、`lighting.mjs`（7.29 s）、`stills.mjs`（3.99 s）、`views.mjs`（9.38 s）、`districts.mjs`（11.12 s）。
- 9 机位 SxS 对照（`.sxs/latest/`）：码头/海湾 `0.0%`、全景 `0.60–0.65%`、竖屏 `0.27%`、斑马线 `1.78%`、早餐街 `7.42%`（严格限定于角铺 `j = 2`）。
- Radeon 780M GPU 基准（`.sxs/bench-task-a.json`）：早餐街高画质 GPU P50 `18.3 → 18.6 ms`（`+1.6%`），手机竖屏 `10.9 → 11.0 ms`（`+0.9%`），WebGL 纹理 `+9.00 MB`（驱动阶段 D KTX2 规划）。

### 变更范围说明
- 本轮 **未改动任何游戏规则、经济数值与 `portsim-v1` / `portsim-city-1-*` 存档格式**。

---

## [未发布 / 1.8.0-x1.1] - 2026-12-19

### 新增
- 完成项目迁移至 X1 Lite（Fedora 45 / AMD Ryzen 7 255 / Radeon 780M / Node 24.22.3 / Blender 5.3.0）。
- 保留原始交接快照备份 `.backups/PortSim-initial-1.8.0-handover.zip` 及 SHA-256 记录。
- 初始化项目隔离的本地 Git 仓库（`main` 分支，基线标签 `v1.8.0-handover`），未添加远程仓库。
- 新增非侵入式 WebGL 2 与硬件性能基准脚本 `tools/visual/bench.mjs`，支持 AMD DRM 显存/GTT、`gl.readPixels` 同步 GPU 耗时、draw call / 三角面、加载耗时与双渲染器（Radeon 780M / SwiftShader）对比。
- 新增项目工程与设计治理文档：`ARCHITECTURE.md`、`ART_DIRECTION.md`、`ROADMAP.md`、`PROGRESS.md`、`CHANGELOG.md`。
- 更新 `AGENTS.md`，补充 X1 Lite 本地 Git 隔离、硬件 GPU 验收与 Mac mini 局域网预览约定。

### 验收
- 核对概念图校验清单（`docs/concepts/harbor/SHA256SUMS`）全部通过。
- 通过 `npm ci`、`npm test`（43/43）、`npm run build`（与交接包 `dist/index.html` 逐字节一致）、`sxs.sh baseline/compare`（9 机位 0.0% 差异）。
- 通过 `smoke.mjs`、`CHECK_SHARE=1 node smoke.mjs`、`standard.mjs`、`lighting.mjs`、`stills.mjs`、`views.mjs`、`districts.mjs` 及气象台/家庭手记/跟随/明信片/二维降级扩展验证。
- 实机捕获并留档 `.sxs/before/` 九机位基线与 `.sxs/bench-baseline.json` 性能基线。

### 变更范围说明
- 本轮严格遵守阶段边界，**未修改任何游戏规则、数值、场景代码或美术资产**。

---

## [1.8.0] - 交接基线（标签 `v1.8.0-handover`）
- 含六天挑战（目标 `82 批 / 3 家店`）、六日平行回放、1080×1440 战报与 `#port=` 分享链接。
- 含二十天标准局（四区 48 格）、两项 8 日专题、四城战役（每章 10 天）及自由沙盒。
- 含港湾气象台预警、三户人家家庭手记、市民听证会与跟随街坊行程回放。
- 含 WebGL 2 / Three.js 正交微缩城市、24 小时昼夜光照、三档画质、AgX HDR 后处理与二维 Canvas 降级。
