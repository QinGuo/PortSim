# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新于 `2027-01-02`
> 当前本地最新已完成 **`v2.0.0-alpha.2+visual`（3A 级 Three.js 港湾昼夜光影、海面质感与事件电影运镜跃升）**、**`v2.0.0-alpha.2+qa`** 与 **`v2.0.0-alpha.2`**：`npm test` **`176/176 PASS`**，`tsc --strict` 零错误，Radeon 780M `1280×720` 均衡档稳态 **`57.0 FPS`**（基线 `55.7 FPS`、`textures=23` 零显存增量、`0` WebGL 错误）、**`verify:fast` `5/5 PASS`**（修复跨区弧线飞行中途打断导致的缩放滞留），5 机位前后实机截图对比已核验通过。
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 当前 · `v2.0.0-alpha.2+visual` 3A 级 Three.js 港湾昼夜光影、海面质感与事件电影运镜跃升（`auto/infinity-20270101`）

- [x] **昼夜暴雨体积光氛与海面反射质感跃升（`daylight.ts` / `optics.ts` / `waterfront.ts`）**：深化晨昏暖金与蓝调/夜幕靛蓝冷暖对比并强化 `studioSky` PMREM 柔光箱边缘分离；新增 `stormAtmosphereMix(rain, closed)` 驱动暴雨压暗、动态风浪起伏、碎浪白帽、域扭曲礁浪、帆船/小艇环波、双频段有机雨滴涟漪、灯塔扫海光斑、暖灯波纹反光带与三层视差斜雨幕/云影/远空弱电闪；增强晨昏多层丁达尔体积光束与微对比度分级（零额外贴图 VRAM，`textures=23` 恒定）。
- [x] **港湾微动态生活感与双级建造冲击 VFX（`harbor-ambient.ts` / `harbor-ghost.ts`）**：消除灯塔光束锥底硬边并加入散射尘雾与灯室星芒、精准对齐龙门吊顶 `(1.32, 2.88, 4.20)` 与风机/灯塔红琥珀脉动航标灯（按城区自动显隐防悬空）、新增双冷却塔蒸汽羽流、柔化浮标扩散波纹与 72 粒随晴雨切换的空气浮尘/贴海飞沫粒子（全部单 Draw Call）；升级建造落地为双色扩散冲击波 + 瞬时金光柱 + 12 团旋升烟尘与金星。
- [x] **事件电影运镜与日报/战术舱视觉反馈（`harbor-cinema.ts` / `harbor.ts` / `apex.ts` / `theatre.ts` / `governor.ts` / `main.ts` / `style.css`）**：抽出独立模块 `harbor-cinema.ts`（`harbor.ts` 瘦身至 `1,795 < 1,800` 行），实现跨区抛物线拉高平移镜头、施工落位微推微震、危机急件冷绯边缘张力脉冲、阵型/专精/合法解耦暖金庆典脉冲及周结出港呼吸拉远弧（严格尊重 `prefers-reduced-motion`）；在 `apex.ts` 新增 `resolveApexCinemaBeat` 并在 `theatre.ts` / `style.css` 补齐 `.custody-meter` 实时托管风向条与灾情/罢工/搬迁侧边情绪色标；`tests.mjs` 新增确定性回归单测（`176/176 PASS`）。

---

## 上一轮 · `v2.0.0-alpha.2+qa` 全量回归与平衡性蒙特卡洛自检补齐（`auto/infinity-20270101`）

- [x] **边界波动与数值闭环修复（`tide.ts` / `hazards.ts` / `storylets.ts` / `society.ts`）**：修复动态潮汐日历窗口 `[11, 13]` 与第 13 周热浪撞车导致 34.8% 种子双倍叠加灾害的问题（收敛至 `[11, 12]`，严格保持 `cal[i].day > cal[i - 1].day`），并修正 `forecast()` 对第 10 周及以前早期台风的独立电网封顶判定（`day <= 10 ? 2 : 3`）；修复《临湾晨报》微事件 `flood_flour_coop` 原绑定第 11 周与主线危机冲突而永不触发的问题（调整为第 10 周洪水周及动态灾后第 12–13 周可触发）；升级 `plan(c)` 按 `mandateGoals(c).cargo + 5` 追赶货运（默认标准局 `325` 零漂移，`syndicate`/`austerity` 按各自高目标决策）。
- [x] **蒙特卡洛巡检修复与全子系统矩阵扩展（`tools/monte-carlo-balance.mjs` / `tests.mjs`）**：修复 `i % 6 === 5` 下变局词缀固定只抽中 `silver_ferry` 的轮转缺陷（改用 `Math.floor(i / 6) % 6` 并错开 `heuristic_new_player` 双词缀配对）、修正 `dual_grid_coexistence` 乱开高耗资分红导致现金跌破 `80` 的策略偏差（`Split Unlock%` `41.7% → 100%`、委任达成 `53.3% → 100%`），在模拟循环中接入连携/航运船期/微事件/双人对质，并新增 `runSubsystemMatrixAudit()` 覆盖 5 大出身 × 动/静态潮汐；在 `tests.mjs` 新增 4 组确定性回归用例（动态潮汐避热浪与早台风、全 6 变局词缀全链路闭环、全 24 微事件可达性与钳位、全 4 对质折中/家庭合租往返/出身矩阵），`npm test` 升至 **`175/175 PASS`**、`npm run verify:balance` **`360 + 30` 局全绿**。

---

## 上一轮 · `v2.0.0-alpha.2`（`1.8.0-x1.72`）彻底移除 `i18n` 与全程中文离线语音对白（58 段）

- [x] **彻底剥离多语言 `i18n` 与英/日配音管线（`i18n.ts` / `i18n-dict.ts` 已删除；`home.ts` / `main.ts` / `governor.ts` / `gov-modals.ts` / `audio.ts` / `voices.ts` / `style.css` / `vite.config.js` / `tools/package-*.mjs`）**：删除运行时 DOM 翻译观察器、多语字典分包、`🌐 简/繁/EN/日` 切换按钮与 `?lang=en|ja` 参数，移除 `art/runtime/voices/{en,ja}/` 与 `art/source/voices/{en,ja}/`，全项目回归纯净简体中文界面（`dist-web/` 懒加载分包收敛为 `6` 个纯按需分包）。
- [x] **离线合成 `58` 段全游戏中文语音对白包（`tools/visual/gen_voices.py` / `art/runtime/voices/*.mp3` / `voices.ts`）**：基于 `Qwen3-TTS-12Hz-1.7B-VoiceDesign`（`bfloat16` + 6 线程 + `agy-heavy-run` 内存隔离），完整保留既有 19 段已试听母带并新增 **39 段全新剧情对白**（新增少年小满、陈老板、唐姨 3 条专属声线，全剧共 **13 位角色声线**），总计 **`58` 段**覆盖：① 序章全部 19 条分支对白（`200..218`）与六周平行回放、② 全部 5 次主线危机（`240, 0, 2, 3, 4`）与 6 段取证原声（`0..5`）、③ 全部 3 份市民请愿（`220..222`）、④ 全部 4 组双市民冲突听证与地图冲突点位（`230..237`）、⑤ 第 20 周公投三方交锋（`104, 105, 241`）、⑥ 全部 6 篇街头尾声（`250..255`）、⑦ 沿街走访三户自述（`101..103`）、⑧ 三幕旁白与第四幕《潮汐之后》/小满归港（`100, 106..112, 242`）。采用 `19×96kbps + 39×64kbps`（24 kHz 单声道 LAME）外挂包总计 **`4.37 MiB`**（`4,581,984 B`），并配齐 58 段 `20kbps` 离线内联兜底（`voices-inline` 在 `dist-web/` 中 100% 懒加载）。
- [x] **全游戏对白自动播报、手动重听与实时字幕闭环（`audio.ts` / `portraits.ts` / `stories.ts` / `replay.ts` / `main.ts` / `civic-clash.ts` / `council-view.ts` / `field-ops.ts` / `epilogues.ts` / `gov-modals.ts` / `governor.ts` / `style.css`）**：新增可持久开关 **「自动语音对白」**（`portsim-autovoice-v1`，默认开启，可在序章与标准局暂停菜单一键切换）与统一 `playVoiceById()` 播放总线；每条序章简报/科技/周报/终局/平行回放、主线危机/市民请愿/双市民冲突/地图走访/公投辩论/街头尾声与第四幕事件均配齐内联播放/停止按钮与底部浮动实时字幕 `#voiceCaption`，切换弹窗或退出回放自动收口防串音。
- [x] **全链路测试、Radeon 780M GPU 验收、9 机位 SxS 与八件套刷新**：`npm test` **`171/171 PASS`**（含 `v2.1` 58 段中文全语音与零 `i18n` 不变量单测）；`npm run verify:balance` **`360` 局 `9,360` 周** **`0` 崩溃 / `0` NaN / `0` 软锁 / `360/360` 账本不可变**；Radeon 780M 实机 `forensic-voice-check`、`tutorial-check`、`x59-apex-four-pillars-check`、`ga-v100-soak-check`（**`58/58` 语音 `200+206`** / `homeFps=55.6` / `initialJsBytes=1,447,237` / `headroom=32,763`）、`v2-apex-leap-check`（已人工读图核验 `.sxs/v2-apex-leap/v2-leap-plate.png` 序章语音钮与危机实时字幕条）、`verify:mobile`、`verify:playtest`（`geometries=111 / textures=23` 零泄漏）、`verify:fast` 及 9 机位 SxS（`size_mismatch: 0.0`, `luma_diff -0.1..+0.1`）全部 **PASS**；产物校验：`dist/index.html` **`5,605,773 B`**（`5.35 MiB`，SHA-256 `3d96480a...`）、`PortSim-1.8.0.zip` **`7,958,215 B`**（`7.59 MiB`，SHA-256 `05271d5e...`）、TapTap H5 / itch.io / Demo / 便携桌面端均 **`7.94 MiB < 10 MiB`**（留出 `2.06 MiB` 裕量）、统一商店包 **`42.69 MiB`**（零隐私泄露，SHA-256 `de0f1eeb...`）；`:18826` 预览服已确认 `dist/index.html` 与全部新语音 `HTTP 200`。

---

## 上一轮 · `v2.0.0-alpha.1`（`1.8.0-x1.70–x1.71`）行业顶尖全面跃迁与全量发布

- [x] **全 9 座可建造设施 3D 精模精度拉齐与海港街头生活微景（`art/source/build_craft.py` / `architecture.ts` / `models.ts` / `craft-x49-check.mjs`）**：继 `Landmark_Compute` 与 `Craft_Hospital` 后，全面升级剩余 **8 座高频可建造设施**（`University` 窗肋/老虎窗/公告栏/扶手、`Workshop` 砖柱/钢窗框/集尘旋风筒/工具柜、`Factory` 筒仓输料管/天桥护栏/进气百叶、`Creative` 格栅窗肋/雨棚/露台栏杆与串灯、`Institute` 松绿遮阳百叶/屋顶光伏/天桥桁架、`Apartment` 东西翼栏杆/空调外机/晾衣绳与屋顶太阳能、`Coop` 木窗肋/雨棚斜撑/社区黑板、`SupplyCoop` 骑楼松绿百叶窗/二层栏杆/米桶与屋脊），`art/runtime/harbor_craft.glb` 仅 **`465,360 B <= 500 KB`**（`images: 0`, `rootCount: 25`, `nodeCount: 144`，`+0.00 MB` 贴图显存）；在 `architecture.ts` 新增零 `rand()` 扰动的 `coastalStreetProps()` 与建筑立面微景（交叉口路灯铸铁底座与海港双色指路牌、海滨长椅与花箱、老仓雨落管/空调机与退台晾衣绳）。
- [x] **免费 Web 序章 Demo 双轨与完整版愿望单 CTA（`demo.ts` / `home.ts` / `main.ts` / `vite.config.js` / `tools/package-demo.mjs` / `style.css` / `package.json`）**：新增 `npm run build:demo`（`PORTSIM_DEMO=1` 产出 `dist-demo/` 与 `.local/demo/PortSim-Prologue-Demo.zip` `6.33 MiB`，零个人身份信息硬编码于 `.ts` 源码），并支持 `?demo=1` 实时预览；聚焦开放《临湾港的六周》+ 实机短片 + 海湾漫游，在模式菜单与序章终局优雅呈现杂志风「完整版解锁与愿望单/桌面端获取卡」（自动识别 `window.tap` 宿主），`v2-apex-leap-check.mjs` Panel 7 实机验通。
- [x] **英/日多语言配音管线与 Tauri v2 桌面端校验加固（`tools/visual/gen_voices.py` / `voices.ts` / `audio.ts` / `vite.config.js` / `tools/package-desktop-kit.mjs`）**：为 `gen_voices.py` 新增 `--lang zh|en|ja` 参数与 6 段旗舰英/日角色配音脚本（`bf16` 优化，输出至 `art/runtime/voices/{en,ja}/`）；在 `voices.ts` 新增 `resolveVoiceUrls()`，在 `audio.ts` 实现 `./voices/<lang>/<id>.mp3 -> ./voices/<id>.mp3 -> 懒加载 20kbps 内联` 三级无感降级并在字幕切换时同步 `syncDomI18n()`；升级 `package-desktop-kit.mjs` 至 `2.0.0-alpha.1`，将便携版 Linux `--smoke-test` 扩展至校验 `index.html`、`voices/welcome_harbor.mp3` 与 `audio/stem_harbor_warm.mp3` 全部 `HTTP 200`，同步审计 Tauri v2 离线配置与本机 Rust 工具链状态（本机未安装 `cargo/rustc`，云端跨平台安装包继续由 `docs/desktop-release.workflow.yml` 接管）。
- [x] **杂志排印、自定义温润墨色滚动条与「沉浸决策模式」（`immersion.ts` / `lot-icons.ts` / `gov-modals.ts` / `theatre.ts` / `governor.ts` / `style.css`）**：消灭原生灰色滚动条并上线《临湾晨报》报头、`市议会急件 · 现场卷宗` 红色公文头、`临湾市公投选票` 印章横幅与 8 枚零 `<text>` 矢量 UI 图腾（`renderUiIcon`）；新增可切换「沉浸推演模式」（`portsim-immersion-v1`，危机/法典页头与暂停菜单一键切换），开启后隐藏精确公式剧透与一键处方，并在颁布《独立审计》后有机解锁「审计初判」定性风向（默认关闭保持全部既有回归 100% 兼容）。
- [x] **1.5 秒周结昼夜流逝演出与矢量快捷蓝图托盘（`harbor.ts` / `placement.ts` / `governor.ts` / `style.css`）**：在 `harbor.ts` 联动 `s.sailSurge` 实现非阻塞 1.5 秒 24 小时昼夜光影扫掠（经黄昏→亮灯入夜→破晓回归，遵循 `reducedMotion` 且零修改 `panel.state.hour`）；为 `.build-lens-bar` 升级建筑 SVG 矢量图标（窄屏 `<=350px` 自动收敛防溢出）并支持悬停合规空地直接投射 3D 全息幽灵预览。
- [x] **四轨实录质感交互式 OST 与 3D 缩放海港声景（`tools/audio/build_stems.py` / `adaptive-score.ts` / `audio.ts` / `vite.config.js` / `package.json`）**：以物理建模尼龙吉他 + 毛毡立式钢琴 + 揉弦大提琴、玻璃钢片琴与低音大提琴/圆号/定音鼓加循环 FFT 港湾混响，产出 4 首无缝立体声 MP3（`art/runtime/audio/` 总计 **`789.3 KiB`**）；在懒加载 `adaptive-score` 分包内实现三轨相位锁定实时交叉混音与相机缩放距离低通衰减 Foley（`+0 B` 首屏 JS、`+0 B` 单文件 HTML 负担，离线 `file://` 无缝回退合成器）。
- [x] **24 项条件涌现《临湾晨报》微事件、四城战役专属法令与结构化 `t()` + 日语 `ja`（`storylets.ts` / `campaign-voyage.ts` / `society.ts` / `apex.ts` / `save-transfer.ts` / `i18n.ts` / `i18n-dict.ts`）**：新增 24 项状态响应街坊见闻（每非危机周至多 1 项且零默认漂移，已纳入 `PS1:` 存档校验）；为四城战役（`mode=3`）4 章各配专属互动章节法令（`潮汐抢泊令 / 极夜余热并网 / 开源主权护盾 / 暖瀑错峰夜校`）；在 `i18n.ts` 建立 Key-based `t(key, vars)` 底座并新增第四语言 **日本語（`ja`）**（`?lang=ja` 与暂停菜单一键切换，保留既有 3 键 `cycleLang` 顺序零破坏，懒加载 `0 B` 首屏成本）。
- [x] **全量 `40/40` GPU 回归、9 机位 SxS 与七件套构建**：`npm test` **`174/174 PASS`**；`npm run verify:balance` **`360` 局 `9,360` 周** **`0` 崩溃 / `0` NaN / `0` 软锁 / `360/360` 账本不可变**；Radeon 780M **`npm run verify:gpu` `40/40 PASS`（`992.8s`）**（`ga-v100-soak` `52.3 FPS` / `initialJsBytes=1,434,921` / `headroom=45,079`，`x58` `55.8 FPS`，`verify:playtest` `geometries=111 / textures=23` 零泄漏）；9 机位 SxS 全部 `size_mismatch: 0.0`（`luma_diff -0.1..0.0`）；产物校验：`dist/index.html` **`4,984,567 B`**（SHA-256 `964b55c0...`）、`PortSim-1.8.0.zip` **`6,268,857 B`**（SHA-256 `b6010bcd...`）、TapTap H5 **`6.33 MiB`**（`< 10 MiB`，SHA-256 `b6985abe...`）、itch.io **`6.33 MiB`**（SHA-256 `a5b58ab5...`）、便携桌面端 **`6.34 MiB`**（SHA-256 `e5a2d8e9...`）、免费试玩序章 Demo **`6.33 MiB`**（SHA-256 `bc22fbcd...`）、统一商店物料包 **`37.88 MiB`**（SHA-256 `9102e1c1...`，零隐私泄露）。

---

## 上一轮 · `v1.4.4`（`1.8.0-x1.69`）隐藏挑战勋章 `🕯 烛火守夜`（「无微电网过台风」）与第四幕勋章墙

- [x] **第 9 枚隐藏挑战勋章 `blackout_survivor`（`tide.ts` / `apex.ts` / `governor.ts` / `gov-modals.ts` / `i18n-dict.ts`）**：扩展 `MedalSpec` 支持 `hidden` / `teaserName` / `teaserRule`，未解锁时展示 `？？？ · 无微电网过台风`；新增无环纯函数 `isZeroMicrogridRun(c)`（同时校验当前 48 格与全历史 `log.action` 防拆建作弊）与 `didPassActFourFinale(c)`（与 `act-four.ts` 四体制 100% 同源）；在战术舱（`apex.ts` Tab 0）展示实时 `data-zero-grid-badge="1"` 追踪提示；`governor.ts` 与 `gov-modals.ts` 在 `act4Result` 同步持久化并渲染勋章墙；补齐全部 9 枚勋章、预告与徽标的 `EN_EXACT` 英文翻译（零残留汉字、`0 B` 首屏成本）。
- [x] **验证、蒙特卡洛与五件套 Release 交付**：`npm test` **`167/167 PASS`**；`npm run verify:balance` **`360` 局 `9,360` 周**新增 `Vigil Medal%` 指标（`adversarial_grid_stress` **`100%`**、四常规流派 **`0%`**、`heuristic_new_player` **`1.7%`**，`0` 崩溃 / `0` NaN / `0` 软锁 / `360/360` 账本不可变）；Radeon 780M `apex-gameplay-x46-check` **`PASS`**、`act4-x52-check` **`PASS`**、`verify:mobile` **`PASS`**、`verify:fast` **`5/5 PASS`**、`verify:playtest` **`PASS`**；刷新 `dist/index.html`（`4,843,180 B`）及全部 5 个 Release ZIP（含 `35.51 MiB` 零隐私泄露统一商店包）。

---

## 上一轮 · `v1.4.3`（`1.8.0-x1.68`）`silicon_embargo` / 零微电网引导与三目录统一商店上架包

- [x] **`silicon_embargo` 与零微电网高危引导（`bubbles.ts` / `build-coach.ts` / `society.ts` / `i18n-dict.ts` / `tools/monte-carlo-balance.mjs`）**：新增 `ai-silicon-river` 引导气泡（指向学园湾 `1/5` 号河岸算力站 `+4` 算力并省 `2` 电）、建造教练红利/提醒与第 5 周起零微电网高危警告；`plan(c)` 在芯片紧缺且算力 `>=16` 时优先 `55` 资工坊追赶货运；补齐 6 条 `EN_EXACT` 翻译（零汉字残留、`0 B` 首屏成本）；蒙特卡洛中新手启发式同步响应 `"🤖无人港缺8算"` 引导。**`360` 局 `9,360` 周** **`0` 崩溃 / `0` NaN / `0` 软锁 / `360/360` 账本不可变**：`silicon_embargo` **`0% → 56.3%`**（`299 → 340.6` 箱）、`heuristic_new_player` **`35% → 91.7%`**（`313.6 → 365.2` 箱）、`beichen_triage` **`31.3% → 62.5%`**、`maker_wave` **`25% → 62.5%`**、`grid_aging` **`8.8% → 20%`**、`shipping_winter` **`18.8% → 37.5%`**、`silver_ferry` **`71.2% → 87.9%`**。
- [x] **统一三目录商店上架包 `tools/package-store-kit.mjs`（`npm run build:store-kit`）**：刷新 `01-TapTap上架物料/` 为最新 `v1.4.3` TapTap H5 ZIP 与校验清单，保留 `02-小红书首发图文包/`，并新建 **`03-itch.io上架物料/`**（含 Pillow 高质量裁切 `cover-630x500.png`、`cover-1260x1000-2x.png`、最新 HTML5 与便携桌面 ZIP、截图、文案及可执行 `butler-push.sh`）；自动通过全部文本/脚本零路径/零 IP/零邮箱泄露审计，产出 `PortSim-TapTap-XHS-Kit.zip`（**`37,237,227 B` / `35.51 MiB`**，`35` 文件，SHA-256 `d7b181a6e8eb...`）。
- [x] **回归与五件套 Release 交付**：`npm test` **`166/166 PASS`**、`verify:mobile` **`PASS`**（iOS/Android/itch.io `<iframe>` 三场景全过）、`verify:fast` **`5/5 PASS`**、`verify:playtest` **`PASS`**（`geometries=111 / textures=23` 零泄漏）；`dist/index.html` **`4,839,624 B`**（SHA-256 `a9740367...`）、`dist-web/` 首屏 JS `1,401.81 kB`（`< 1,480 kB`）；GitHub Release **`v1.4.3`** 挂载 **5 个 ZIP**（含 `PortSim-TapTap-XHS-Kit.zip` 供 Mac mini 一键拉取）。

---

## 上一轮 · `v1.4.2`（`1.8.0-x1.67`）高难词缀/热浪前夕电网预警、实包移动端/商店审计与提审手册

- [x] **提前一周电网预警与货运追赶参谋（`society.ts` / `bubbles.ts` / `build-coach.ts` / `i18n-dict.ts`）**：`plan(c)` 与 `computeAiBubble` 提前 1 周预判第 4/13 周热浪（`-12W`，叠加 `grid_aging` `-16W`）及 `grid_aging`/`austerity` 低余电风险并指向独立电网预览；`plan(c)` 增加 20 周货运追赶判断；`analyzeStandardBuildChoice` 同步提示微电网抗压收益与耗电设施预警；补齐全部 8 条 `EN_EXACT` 翻译（`0` 汉字残留、`0 B` 首屏成本）。**`360` 局 `9,360` 周**蒙特卡洛 **`0` 崩溃 / `0` NaN / `0` 软锁 / `360/360` 公投账本不可变**，四结局 `129 / 111 / 95 / 25` 更均衡，`heuristic_new_player` **`15% → 35%`**、`beichen_triage` **`6.3% → 31.3%`**、`maker_wave` **`12.5% → 25%`**、`grid_aging` **`3.8% → 8.8%`**、`silver_ferry` **`65.2% → 71.2%`**。
- [x] **第 39 套硬件 GPU 实包验收脚本 `tools/mobile-store-check.mjs`（`npm run verify:mobile`）与商店提审手册（`docs/STORE_SUBMISSION.md`）**：直接解压 `.local/taptap-h5/PortSim-1.8.0-taptap-h5.zip` 与 `.local/itch/PortSim-1.8.0-itch-html5.zip` 经 HTTP（含 `206` Range）在 Radeon 780M 实测三场景全 **PASS**：① iOS iPhone 15 Pro (`393×852@3x`) 零溢出、触控切三语 `🌐 繁 -> 🌐 EN -> 🌐 简`、MP3 `200/206` 与 Web Audio 可用；② Android TapTap WebView (`412×915` 竖屏 + `844×390` 横屏) 零溢出、拖动/双指缩放稳定、`hasGridWarning: true`；③ itch.io 沙盒 `<iframe>` (`960×640`) 满幅渲染、开局持久化零报错。同步产出 `docs/STORE_SUBMISSION.md`（含双语文案、嵌入参数、隐私声明与图集映射）。
- [x] **回归与构建产物**：`npm test` **`165/165 PASS`**、`bubbles-check.mjs` **`PASS`**、`coach-act-voice-x34-check.mjs` **`PASS`**、`verify:fast` **`5/5 PASS`**、`verify:playtest` **`PASS`**（`geometries=111 / textures=23` 零泄漏）；`dist/index.html` **`4,837,631 B`**（SHA-256 `b84b1575...`）、`dist-web/` 首屏 JS `1,401.19 kB`（`< 1,480 kB`）、`PortSim-1.8.0.zip` **`5,435,088 B`**、itch.io/TapTap H5 **`5,812,685 B`**（`5.54 MiB`）、便携桌面端 **`5,816,312 B`**（`5.55 MiB`）；GitHub Pages built-in `pages-build-deployment` 已验证 `✓`。

---

## 上一轮 · `v1.4.1`（`1.8.0-x1.66`）极端供电软锁根除、360 局高压蒙特卡洛与 CI 无头设备码授权升级

- [x] **根除极端供电软锁（`society.ts` / `tests.mjs`）**：在 `economy(c)` 中仅当全部 9 类可暂停耗电建筑均已停机（`activePowerSites === 0`）且未启用第四幕体制 `3` 主动向外输电（`gridTransfer !== 1`）时，将负余电兜底钳位至 `0`（市政应急备用电），确保热浪/台风 + 恒温托管 `-10W` + `grid_aging` + `austerity` + 职业培训 `-2W` 等被动项绝不会将已关停全部耗电设施且无钱扩建电网的玩家永久卡死在 `blocker()`；只要仍有任意 1 座耗电建筑运行或正在主动输电，规则与数值保持 **100% 零漂移**。新增单元测试覆盖第 25 周台风+体制 `0`、第 4 周热浪+紧缩+老化、及第 3 体制主动外输电防遮蔽校验（`npm test` **`164/164 PASS`**）。
- [x] **360 局（`9,360` 周）高压蒙特卡洛平衡性巡检（`tools/monte-carlo-balance.mjs`）**：新增第 6 组对抗性流派 `adversarial_grid_stress`（`60` 局全程禁止建造微电网 + `origin: "austerity"` + 必带 `grid_aging` + 优先研发耗电科技 `4`/`3` + 强制第四幕体制 `0`），并修复 `resolveBlockerSafely` 电力暂停优先级（算力站 `k=0` 优先）；全量 **`360` 局 `9,360` 周**在 `11.1 s` 内 **`0` 崩溃、`0` NaN、`0` 软锁、`360/360` 公投账本不可变**，四结局 `167 / 73 / 95 / 25`，第四幕胜场 `107 / 73 / 95 / 25`。
- [x] **CI 无头设备码授权升级与多轨交付（`tools/enable-github-ci.mjs`）**：`npm run ci:enable` 新增 `--auth` 参数（使用 `GH_BROWSER=echo BROWSER=echo` 防止 SSH/无桌面环境挂起），`--push` 显式携带仓库本地提交身份并幂等跳过无变动提交。全套重打包：`dist/index.html` **`4,835,121 B`**（SHA-256 `cf923e86...`）、`PortSim-1.8.0.zip` **`5,434,072 B`**、itch.io/TapTap H5 **`5,811,815 B`**（`5.54 MiB`）、便携桌面端 **`5,815,442 B`**（`5.55 MiB`，Linux `--smoke-test` 通过）；Radeon 780M `verify:fast` **`5/5 PASS`（`97.9s`）**、`verify:playtest` **`PASS`**（零泄漏 `geometries=111 / textures=23`）；`:18826` 确认 `HTTP/1.1 200 OK`。

---

## 上一轮 · `v1.4.0`（`1.8.0-x1.65`）全量 `38/38` GPU 验收、9 机位 SxS、300 局蒙特卡洛、便携桌面端与 CI 模板

- [x] **CI / Pages 与跨平台 Tauri v2 构建矩阵自动化（`docs/ci.workflow.yml` / `docs/desktop-release.workflow.yml` / `tools/enable-github-ci.mjs` / `tools/sync-github.mjs`）**：补齐含 `verify:balance` / `build:itch` / `build:taptap` 的 CI/Pages 模板及 macOS/Linux/Windows Tauri v2 构建矩阵模板；新增 `npm run ci:enable`（自动校验 YAML 模板与 `gh auth status` `workflow` scope，权限就绪后一键安装并推送）与 `npm run sync:github`（本地全套门禁 + `origin/main` + `gh-pages` 同步）。（注：当前本机 `gh` token scopes 为 `'gist', 'read:org', 'repo'`，未含 `workflow`，待授权后运行 `gh auth refresh -h github.com -s workflow && npm run ci:enable` 即可启用云端 Workflows。）
- [x] **全量 `38/38` GPU 回归与 9 机位 SxS 复核**：`npm run verify:gpu` **`38/38 PASS`（`731.2s`，零失败）**，`ga-v100-soak-check` 稳态 **`57.5 FPS`**，`x58` **`55 FPS`**，`cull-48lot-x62-check` 四区三角面削减 **`33.2%–63.7%`** 且冻结帧差 **`0%`**，`tools/playtest-bot.mjs` 实测首页三语循环 `🌐 繁 -> 🌐 EN -> 🌐 简` 及全 6 模式 `geometries=111 / textures=23` 零泄漏；9 机位 SxS 全部 **`size_mismatch: 0.0`**（`luma_diff` `-0.2..+0.5`，根目录零残留 PNG）；刷新 `.local/taptap-xhs-kit/PortSim-TapTap-XHS-Kit.zip`（**`17,264,007 B`**，零身份信息泄露）。
- [x] **300 局（`7,800` 周）26 周蒙特卡洛平衡性巡检（`tools/monte-carlo-balance.mjs` / `npm run verify:balance`）**：**`0` 崩溃、`0` NaN、`300/300` 第 20 周公投账本不可变**，四结局命中 `108 / 72 / 95 / 25`，第四幕四体制胜场 `48 / 72 / 95 / 25`（`industrial_custody` 100% 过委任但 0% 守住第四幕自主底线；`self_rule_foundry` 与 `deferred_negotiator` 双线 100%；`dual_grid_coexistence` 53.3% 委任 / 41.7% 分区解锁 / 100% 第四幕；含变局词缀新手启发式 15% 委任 / 100% 第四幕）。`npm test` **`163/163 PASS`**（含 20 局蒙特卡洛快速冒烟）。
- [x] **零安装跨平台便携桌面端 ZIP（`tools/package-desktop-kit.mjs` / `npm run build:desktop-kit`）**：在既有 Tauri v2 工程脚手架（`.local/desktop-tauri/`）之外新增 `.local/desktop-portable/PortSim-1.8.0-desktop-portable.zip`（**`5,815,435 B` / `5.55 MiB`**，SHA-256 `d7f3de03480af849b142ce992650cd9751844949dc09ed61eb22aa7b09c97322`），内含 macOS `.command`、Linux `.sh`/`.desktop`（已自动通过 `--smoke-test` `HTTP 200` 冒烟）、Windows `.bat` 无边框 `1440×900` 启动器与独立持久化存档目录；`:18826` 预览服确认 `HTTP/1.1 200 OK`。

---

## 上一轮 · `v1.3.0`（`1.8.0-x1.64`）Milestone J 收官：TapTap H5 合规包、Tauri v2 桌面脚手架与全模式 GPU 试玩机器人

- [x] **TapTap H5 合规构建与自动审计（`tools/package-taptap-h5.mjs` / `npm run build:taptap`）**：输出 `.local/taptap-h5/PortSim-1.8.0-taptap-h5.zip`（**`5,811,808 B` / `5.54 MiB`**，SHA-256 `c8df4e7de4e29c2ccb6f543c3983f0e1434780c2fb7965442ae3c8ff9ab6077d`）与 `taptap-audit.json`，自动校验相对路径、移动端 `viewport-fit=cover`、零外部 CDN、零懒加载提前 `modulepreload`、`19/19` 离线语音与 `< 10 MiB` 体积门禁。
- [x] **Tauri v2 离线桌面端工程脚手架（`tools/package-desktop-kit.mjs` / `npm run build:desktop-kit`）**：自动生成并校验 `.local/desktop-tauri/`（`src-tauri/tauri.conf.json`、`Cargo.toml`、`build.rs`、`src/main.rs`、`capabilities/default.json` 与同步后的 `frontend/`，含 `36` 项资源、`19` 段语音及离线 `connect-src 'self'` CSP），产出 `desktop-audit.json`。
- [x] **全模式硬件 GPU 自动化试玩与显存防泄漏机器人（`tools/playtest-bot.mjs` / `npm run verify:playtest`，并入 `verify-gpu` `full` 档第 38 套）**：在 Radeon 780M（`DISPLAY=:0`）实测遍历序章（`mode=-1`，自动选地建设并周结：`货运 13 / 82 箱留灯 4 / 3 家`）、标准局第四幕（`mode=0`，`regime=3`，`gateVisible=true`）、专题挑战（`mode=1,2`）、四城战役（`mode=3`）与自由沙盒（`mode=4`），产出 `.local/playtest/auto-playtest-report.json`：**零 `pageerror`、零 `console.error`、跨四大模式 `geometries=111` 与 `textures=23` 绝对恒定零泄漏**；`:18826` 预览服确认 `HTTP/1.1 200 OK`。

---

## 上一轮 · `v1.2.0`（`1.8.0-x1.63`）全界面长尾 `en` / `zh-Hant` 本地化完备化（`0 B` 首屏成本）

- [x] **懒加载词典全量扩充（`i18n-dict.ts`，`42.09 kB → 72.30 kB`，`0 B` 首屏 JS 成本）**：扩展 `EN_GLYPH_PREFIX` 兼容全部状态图标前缀（`👉`/`🌟`/`⚖️`/`⚠️`/`🛡️`/`🤖`/`⚡` 等），补齐 `S2T_MAP` 繁体字（`闸`/`锚`/`筹`/`签`/`违`/`阈`/`齐`/`抚`/`钥`/`摊` 等）；全量覆盖 `tutorial.ts`（序章 `1/5–5/5`、标准局 `1/4–4/4`、指南五大章节）、`bubbles.ts`（全部 AI 与街头气泡/预警/提示）、`build-coach.ts`（建筑/科技/法典利弊分析卡片与动态托管意愿）、`act-four.ts`（4 种体制、8 次危机 24 选项、杠杆按钮与小满归港）、`apex.ts`（6 项连携、4 港区动脉、8 船期、4 法令与 3 协定）。
- [x] **构建、单测与 GPU 压测结果**：`npm test` **`162/162 PASS`（`519.0 ms`）**；`dist/index.html` **`4,834,980 B`**（SHA-256 `b62b233f3158e76d97b83e2c2a4336b60d9f5b019be050f397cf63006f648a0a`）；`PortSim-1.8.0.zip` **`5,434,018 B`**（SHA-256 `08a9b8817eee795da99b1ee2d8baf3994b6d617ea7ef0d3e034c9d33d053f15e`）；`.local/itch/PortSim-1.8.0-itch-html5.zip` **`5,811,808 B`**（`5.54 MiB`）；`ga-v100-soak-check.mjs` **`PASS`**（`initialJsBytes=1400275`、`headroom=79725`、`voices=19(200+206)`、`enFlow=ok`、`mutators=ok`、`ps1=ok`、`homeFps=52.6`、`devices=4`）。

---

## 上一轮 · `v1.1.0`（`1.8.0-x1.62`）Milestone J 48 格满建脏标记合批、空间分块与双视锥 OBB 裁剪

- [x] **48 格满建脏标记摘要与双视锥 OBB 裁剪（`harbor-cull.ts` / `harbor.ts` / `harbor-city.ts`）**：新增 `harbor-cull.ts`（保持 `harbor.ts` `1,784 < 1,800` 行）；通过 `computeWardStateDigest` 对非焦点港区做每区 12 格状态摘要缓存，未变港区直接跳过 `wState` 构造与 12 格字符串键扫描（`wardSyncsSkipped`）；基于 8 顶点定向包围盒（OBB）在主正交镜头与 `y = -0.63` 海面平面反射镜头的双 NDC 视锥下执行港区级与单格级无损裁剪，鸟瞰（`zoom < 0.52`）与远景眺望自动全显 `4W/48C`，并对被裁邻区跳过货轮/吊机/蒸汽每帧 CPU 更新。
- [x] **全域海岸植被/礁石 `24×24` 空间分块与真实 3D 渲染遥测（`models.ts` / `coast.ts` / `optics.ts`）**：`Model.finish(chunkSize = 0)` 在全部 PRNG 调用结束后按 `24×24` 世界网格无损切分 `InstancedMesh` 并预计算紧致 `boundingSphere`（`models.ts` `1,778 < 1,800` 行，序章单区 `chunkSize = 0` 零变动）；`optics.ts` 在后处理覆盖 `renderer.info` 前精确采样 `film.renderStats` 并暴露至 `window.__PORTSIM_CULL_STATS__`。
- [x] **构建、单测与 GPU 硬件实测（`cull-48lot-x62-check.mjs`，并入 `verify-gpu` `full` 档第 37 套）**：`npm test` **`161/161 PASS`**；`dist/index.html` **`4,804,755 B`**（SHA-256 `ec2dd2c08fbb22c4f9e3edd401626fcdd6bd37d6927d4c98fc221400bab7dede`）；`PortSim-1.8.0.zip` **`5,421,266 B`**（SHA-256 `445b7d5523cd8bcbbc075446035e4706660fe570cdcad56cb00f7daa77e2bc30`）；`.local/itch/PortSim-1.8.0-itch-html5.zip` **`5,798,984 B`**；`dist-web/` 首屏 JS `661.74 + 738.54 = 1,400.28 kB`（`< 1,480 kB`，7 个懒加载分包零 `modulepreload`）。Radeon 780M 48 格满建实测：**旧港三角面 `-46.6%`（`2.27M → 1.21M`）、学园湾 `-33.2%`、南岸 `-52.8%`、东堤 `-63.7%`（`2.23M → 0.81M`）**，四区冻结帧像素差均为 **`0%`**，鸟瞰 `4W/48C` 全显，`verify:fast` **`5/5 PASS`**。

---

## 上一轮 · `v1.0.1`（`1.8.0-x1.61`）盲测人群 `100%` 可读性精修、深层叙事英语化与 GitHub Releases 正式上架

- [x] **住户集市 `100%` 人群辨识度精修（`characters.ts` / `street.ts`）**：在 `characters.ts` 加载时对 `Char_Resident` 顶点色进行无损着色（零重建 GLB、零显存增量，亮黄草帽→海风薄荷绿遮阳帽，亮橙上衣→梅子粉开衫，保留 `OldZhou_Helmet_*` 安全帽原色）；在 `street.ts` 移除背景行人 `palette[1]` 工程黄与琥珀公文包，为 `basket` 住户去掉所有黄色帽饰（改自然发髻 / 薄荷与珊瑚头巾），放大高饱和竹篮蔬果并新增直立红色格纹「买菜小拉车」，同时将前排队列微移至 `z = -2.29` 受清晨直射光。
- [x] **5 席零上下文盲测复验结果（`.local/playtest/three-mornings-blind-sheet.png` `2796×812`）**：**门前人群区分度 `15/15 (100%)`**（`样本甲` 普通居民/无安全帽 **`5/5`**，`样本乙` 黄安全帽工人 **`5/5`**，`样本丙` 无人 **`5/5`**），最热闹/最冷清 **`5/5 (100%)`**，营业/停业铺数 **`14/15 (93.3%)`**。
- [x] **深层叙事全量英语化（`i18n-dict.ts` / `tests.mjs`，零首屏 JS 成本）**：在懒加载 `i18n-dict.ts`（`42.09 kB` / gzip `21.78 kB`）中补齐 14 项设施描述、12 项科技、10 项法典说明、6 大产业/AI 档位/3 城协定/6 大路径/4 项公投决议、**全部 5 次危机及 15 个选项**、**全部 3 份市民请愿与听证界面**、周报戏剧卡片与三户每日手记、**6 篇街头尾声标题/地点/物件/落幕镜头/动态段落与 4 项公投次周回访卡**，并支持智能引号 `“...”` 与书名号 `《...》` 递归转译。
- [x] **构建、回归与物料结果**：`npm test` **`159/159 PASS`（`536.6 ms`）**；`npm run build && npm run build:web && npm run build:itch` **PASS**（`dist/index.html` **`4,800,788 B`**，SHA-256 `e61c109829ee0a71403966338427f5f9db4156f148cc058267e84a4f44a49940`；`PortSim-1.8.0.zip` **`5,419,504 B`**，SHA-256 `140702ea7e7944f397cecc78b737c94592525bf550c0253bec5c416db3a5d2e0`；`.local/itch/PortSim-1.8.0-itch-html5.zip` **`5,797,370 B`** / `5.53 MiB`；`dist-web/` 首屏 JS **`1,396,319 B`**，留出 **`83,681 B`** 裕量）；`shop-check`、`ga-v100-soak-check`（`homeFps=55.6`）、`x59`、`verify:fast`（`5/5`）、`third-door-check`（2D/3D）、`taskc-check`（`handGap=0.0326`、`maxHandoverStep=0.0736`）全部 **PASS**；刷新 TapTap + 小红书物料包 `.local/taptap-xhs-kit/PortSim-TapTap-XHS-Kit.zip`（`17,249,279 B`）；`:18826` 预览服确认 `HTTP/1.1 200 OK`（`Content-Length: 4800788`）。

---

## 上一轮 · `v1.0.0` GA（`1.8.0-x1.60`）首屏 `governor` 懒加载瘦身、英语二轮润色、5 席盲测与多端压测封板

- [x] **首屏 JS 裕量大幅回血（`main.ts` / `vite.config.js`）**：将 `governor`（`governor.ts` / `gov-modals.ts` / `gov-views.ts` / `council-view.ts` / `family-view.ts` / `theatre.ts`）改为进入 `?mode=0..4` 时按需动态 `import()`（保留 `pendingGovPick` 早期点击缓冲，且 `home.ts` 直接提供 `renderModeMenu` 消除静态耦合），并留入 `sw.js` `SHELL_ASSETS` 确保离线 PWA 可用。`dist-web/` 首屏 JS 由 **`1,474,807 B` 降至 `1,395,614 B`（`-79,193 B`，距 `1.48 MB` 门禁留出 `84,386 B` 裕量）**，全部 **7 个懒加载分包**（`adaptive-score` `2.06 kB`、`mayor-poster` `2.75 kB`、`i18n-dict` `20.75 kB`、`tang-shop` `33.32 kB`、`tang-film` `35.30 kB`、`governor` `83.19 kB`、`voices-inline` `557.98 kB`）零提前 `modulepreload`。
- [x] **英语模式二轮润色与变局按钮不换行（`i18n-dict.ts` / `style.css` / `tests.mjs`）**：为 `.mutator-head button` 增加 `white-space: nowrap; flex-shrink: 0` 确保「随机双变局 / Roll Pair」单行渲染；扩充 `i18n-dict.ts`（零首屏体积代价）新增前导状态符号递归保留、全角空格归一化、`#weekSailBanner` 三节点分片匹配、全部 6 枚海湾变局词缀（名称/短签/挑战/红利全量无残留汉字）、5 项开局宪章、开场简报导语/底线、10 项法典及地块编号规则。
- [x] **5 席零上下文盲测图审计 + `ga-v100-soak-check.mjs`（第 36 套 GPU 回归）**：基于新构建刷新 `.local/playtest/three-mornings-blind-sheet.png`（`2796×812`）并由 5 名严格零代码上下文评估代理（P1–P5）独立判读：**营业/停业铺数与关门位置 `5/5 (100%)`**、**最热闹/最冷清 `5/5 (100%)`**、`样本丙` 无人 `5/5`、`样本乙` 工人 `5/5`（记录 `样本甲` 住户与黄帽略混杂作为后续 `v1.0.x` 美术可读性优化项）。新增 `ga-v100-soak-check.mjs`（并入 `tools/verify-gpu.mjs` `full` 档共 **`36`** 套）实测通过：`initialJsBytes=1395614`、`headroom=84386`、`voices=19(200+206)`、`enFlow=ok`、`mutators=ok`、`ps1=ok`、`homeFps=52.4`、`devices=4`（含 `1440×900@2x`、`390×844@3x`、`360×800@2.75x`、`320×640@2.75x`、`window.tap = {}` H5 容器）。
- [x] **构建与回归结果**：`npm test` **`158/158 PASS`（`739.2 ms`）**；`npm run build && npm run build:web && npm run build:itch` **PASS**（`dist/index.html` **`4,778,728 B`** / gzip `2,140.79 kB`，SHA-256 `773bb2ccdc6162eb7a3df1d10226db02ff53f194b0d3201bacfa313b89fb1eae`；`PortSim-1.8.0.zip` **`5,408,856 B`**，SHA-256 `ee44af4b3ed362fed803ce451997bccdaa1056075703d625ec4c981124c152b8`；`.local/itch/PortSim-1.8.0-itch-html5.zip` **`5,786,836 B`** / `5.52 MiB`）；`x59`、`x58`（`tangNightFps=55.7`）、`rc3`、`verify:fast`（`smoke`/`standard`/`home`/`tutorial` 一次全过，`ux-guard-x42` 重跑全过）全部 **PASS**；`:18826` 预览服确认 `HTTP/1.1 200 OK`（`Content-Length: 4778728`），根目录零残留 PNG。

---

## 上一轮 · `1.8.0-x1.59` 四大冲顶支柱升级（原位 3D 建造抽屉、微缩精修与出港、自适应和声配乐与纪实排印、海湾变局词缀与三语 `i18n`）

- [x] **支柱一 · 原位 3D 触感建造与画布降噪（`harbor-ghost.ts` / `harbor.ts` / `governor.ts` / `gov-modals.ts` / `shortcuts.ts` / `style.css`）**：将 `dialog[data-page="lot"|"preview"|"report"]` 改为透明背景靠边抽屉（保留 `modal.showModal()` 兼容全套回归，零模糊遮挡三维海港）；新增 `harbor-ghost.ts`（`326` 行），在建造卡片悬停/预览时实时投射 `0..13` 半透明青色全息幽灵模型、角标 L 型取景框与 `window.__PORTSIM_GHOST_STATS__` 遥测，并实现落地弹簧冲击波与 8 团扬尘粒子；静态建筑名牌升级为克制半透明微胶囊 `.pin.named.pin-calm`；`governor.ts`（`1,773` 行）与 `harbor.ts`（`1,770` 行）均严控 `< 1,790` 行。
- [x] **支柱二 · 微缩底座/路沿精修、动态货场与 1.5 秒周结出港（`models.ts` / `architecture.ts` / `waterfront.ts` / `fx.ts` / `game.ts` / `state-digest.ts`）**：将序章空地土垄与旧港木板接缝替换为海岸草甸、石灰岩踏步石、木护栏、测绘桩与花岗岩碎石护裙，新增倒角花岗岩街角路缘石、雨水箅与柔和标线；在码头前沿新增最多 8 组由周货运驱动的动态集装箱堆垛（`yardBonusContainers`）；周结算时触发非阻塞 1.5 秒货轮出港尾迹 surge 与顶部 `#weekSailBanner`。
- [x] **支柱三 · 零资产三层自适应和声配乐与纪实杂志排印（`adaptive-score.ts` / `audio.ts` / `style.css`）**：新增按需懒加载 `adaptive-score.ts`（`2.06 kB` 独立 chunk，零运行期静态依赖），随昼夜与公投态势在 `dawn_major`、`cradle_glass`、`storm_minor` 三套 Web Audio 和声层间平滑过渡并强化 `build`/`day` 物理拟音；叙事与公投档案弹窗接入东亚衬线杂志排版（`--font-editorial`）与档案双线标题。
- [x] **支柱四 · 海湾变局词缀、无损三语 `i18n` 与多平台打包（`bay-mutators.ts` / `i18n.ts` / `i18n-dict.ts` / `mayor-poster.ts` / `save-transfer.ts` / `home.ts` / `tools/package-itch.mjs` / `docs/DESKTOP_TAURI.md` / `vite.config.js`）**：新增 6 枚可选不对称「海湾变局词缀」（默认空选零漂移，接入第 1 周开局与 `save-transfer.ts` 校验）；新增 `WeakMap` 备份与 `MutationObserver`（`takeRecords()` 防微任务环）驱动的无损 **`🌐 简 / 繁 / EN`** 实时切换（懒加载 `i18n-dict.ts`，`12.18 kB`）；将 `mayor-poster.ts`（`2.75 kB`）从 `bay-share.ts` 拆出确保首屏 JS 裕量充足；新增 `npm run build:itch`（产出 `.local/itch/PortSim-1.8.0-itch-html5.zip` `5,780,707 B` / `5.51 MiB`）及 Tauri 桌面端封装文档 `docs/DESKTOP_TAURI.md`；精修英文首页顶栏布局，确保 `Tide: Linwan Harbor` 与 `🌐 EN` 单行零重叠。
- [x] **验证结果**：`npm test` **`157/157 PASS`（`554.5 ms`）**；`npm run build && npm run build:web && npm run build:itch` **PASS**（`tsc --strict` 零错误；`dist/index.html` **`4,769,812 B`** / Vite gzip **`2,135.16 kB`**，SHA-256 `98f86bb67f5498e662ac8de215f5dc9c1463ff726e74c197dc6e743bee193b69`；`PortSim-1.8.0.zip` **`5,404,775 B`**，SHA-256 `9e02359d9cf02b568911f0d0773aac9c355796fc5036907cdef87c0795dc7760`；`dist-web/` 首屏 JS `index-DW3Pfx9j.js` `813,069 B` + `vendor-three-DcuZpo8m.js` `661,738 B` = **`1,474,807 B`** `< 1,480,000 B`，6 个懒加载分包 `adaptive-score` `2.06 kB` / `mayor-poster` `2.75 kB` / `i18n-dict` `12.18 kB` / `tang-shop` `33.32 kB` / `tang-film` `35.30 kB` / `voices-inline` `557.98 kB` 全部零提前 `modulepreload`）。
- [x] **GPU 回归、SxS 与预览核验（Radeon 780M `DISPLAY=:0`）**：新增 `x59-apex-four-pillars-check.mjs`（并入 `tools/verify-gpu.mjs` `full` 档共 **`35`** 套）**PASS**（`initialJsBytes=1474807`、`calmPins=4`、`yardBonus=2`、`ghost=ok`、`sailBanner=ok`、`mutators=ok`、`i18n=ok`，2×3 展示板 `.sxs/apex-x59/x59-four-pillars-plate.png` 复核通过）；`verify:fast` **`5/5 PASS`（`96.9 s`）**；定向回归 `x58-all-improvements-check`（`tangNightFps=56`、`mobileOverflow=0`）、`rc3-release-x55-check`、`placement-check`、`apex-check`（`Bloom 0.0003% / 0.0076%`，`节能 25.0 / 均衡 55.5 / 高画质 54.4 / 极致 51.8 FPS`）全 **PASS**；9 机位 SxS 相对基线 `早餐街 3.92%` / `全景清晨 2.80%` / `全景落日 2.68%` / `全景夜晚 2.47%` / `全景蓝调 2.44%` / `斑马线 2.35%` / `海湾 2.04%` / `码头 1.88%` / `竖屏主界面 1.70%`（全部 `size_mismatch: 0.0`，变化严格集中于草甸地块、路沿石、码头护裙与语言按钮，根目录零残留 PNG）；`:18826` 预览服确认 `HTTP/1.1 200 OK`（`Content-Length: 4769812`）。

---

## 上一轮 · `1.8.0-x1.58` 全量 8 项改进（四变体清晨小景、四店近景与懒加载、第四幕离线原声 19 段、渐进 HUD 与市长海报/只读海湾快照）

- [x] **四变体「三个早晨 / 小满归港」15 秒小景（`tang-variants.ts` / `tang-shop.ts` / `tang-model.ts` / `tang-actors.ts` / `tang-film.ts`）**：新增 `nightshift / shuttered / market / xiaoman` 四套反应式分镜与 `#atang=*` 直达解析；`shuttered` 含半落卷帘门、撤单红斜条与降亮灯具，`market` 含薄荷绿便签、空折凳与提篮街坊，`xiaoman` 含潮汐时刻牌与成年小满归港（持旧船票铜扣挂坠，阿棠鬓角银丝）；柔化东侧铜管/手轮材质高光以抑制夜间过曝。切断 `tang-film.ts` 对 `TANG_FILM_META` 的运行时导入（改 `import type` + 本地 `ARIA_LABELS`），确保 `dist-web/index.html` 对 `tang-shop` 与 `tang-film` 零 `<link rel="modulepreload">` 预加载。
- [x] **半分辨率散景、四店 `zoom >= 3` 近景、蒸汽对齐、懒加载与鸟瞰减负（`tang-lens.ts` / `tang-neighbors.ts` / `shop.ts` / `waterfront.ts` / `street.ts` / `optics.ts` / `harbor.ts` / `vite.config.js`）**：`tang-lens.ts` 升级为半分辨率 `bokehRt` 4 邻域 CoC 膨胀 + 20 采样 Vogel 预通道并叠加全分辨率清晰前景与 6 采样深度 AO（`radeonsi` 禁用 MSAA）；新增 `tang-neighbors.ts` 为 `海风粥铺`、`潮音豆浆`、`临湾云吞` 提供高分招牌、釉面滴水檐与黄铜磨砂吊灯；`shop.ts` 改为 `mode === "hd" && qualityLevel >= 1 && zoom >= 2.2` 时按需懒加载 `tang-model`/`tang-neighbors`，`waterfront.ts` 对齐 `j=2` 笼屉蒸汽偏移；`street.ts` 与 `optics.ts` 在鸟瞰远景（`zoom < 0.62`）下节流重建（`~20 Hz`）并拉长反射间隔 `×1.45`；`harbor.ts`（`1,743` 行）懒加载 `tang-film.ts` 并同步调用 `audio.beginMorningFilm()`。
- [x] **Milestone H · 第四幕离线 `Qwen3-TTS` 原声（`16 → 19`）与四体制声景（`tools/visual/gen_voices.py` / `voices.ts` / `audio.ts` / `act-four.ts` / `apex.ts` / `gov-modals.ts` / `governor.ts`）**：顺序离线合成并一次通过质检（`TRY 1 gate=OK`）：`#110 act4_week21`（`10.4s`，`166,272 B`）、`#111 act4_crisis_zhou`（`13.4s`，`215,040 B`）、`#112 epilogue_xiaoman`（`13.1s`，`210,048 B`，`xiaoman_adult_vd_v1`）；`dist/voices/` 共 `19` 个 MP3（`3,344,256 B`），保留 `ACT_VOICE_CLIPS.length === 2` 与 `registerInlineVoiceLoader` 兜底；`audio.ts` 新增 `act4Regime?: 0 | 1 | 2 | 3` 克制环境音微调与四变体小景音效。
- [x] **Milestone I · 渐进式 HUD 披露、`1080×1440` 市长海报与 `PB1-` / `#bay=` 只读快照（`bay-share.ts` / `main.ts` / `governor.ts` / `gov-modals.ts` / `style.css`）**：新增 `bay-share.ts` 实现带 16-bit FNV-1a 校验和的 `PB1-` 二进制快照编解码、只读访客漫游（零改动 `localStorage`）、`1080×1440` 市长治港海报导出（含四轴社会罗盘与阿棠回响）及存档导入/导出复用函数；`style.css` 与 `governor.ts`（`1,798` 行）补齐中后期渐进披露与 `<= 520px` 窄屏紧凑 `.build-lens-bar`。
- [x] **验证结果**：`npm test` **`155/155 PASS`（`839.6 ms`）**；`npm run build && npm run build:web` **PASS**（`tsc --strict` 零错误；`dist/index.html` **`4,732,692 B`** / Vite gzip **`2,120.00 kB`**，SHA-256 `8e985709fb4e9c4db1d37d0293afe750f9dfc25532632cb868f85a647f9a8d86`；`PortSim-1.8.0.zip` **`5,389,041 B`**，SHA-256 `637bb244be589b7a0e393897158ff4077931f6ae25e161bac46aa515f37c6712`；`dist-web/` 入口 `4,918 B`，`index-DFQE0pka.js` `798,492 B` + `vendor-three-DcuZpo8m.js` `661,738 B` = 首屏 JS **`1,460,230 B`**，按需懒加载 `tang-shop-C3PD_Kpd.js` `33,319 B`、`tang-film-R-spfyQM.js` `35,296 B`、`voices-inline-Cn96s4pe.js` `557,976 B`，零多余 `modulepreload`）。
- [x] **GPU 回归与 SxS（Radeon 780M `DISPLAY=:0`）**：`x58-all-improvements-check.mjs`（并入 `tools/verify-gpu.mjs` `full` 档共 **`34`** 套）**PASS**（`initialJsBytes=1460230`、`tangChunksLoaded=8`、`tangNightFps=55.3`、`posterDims=1080×1440`、`pbCodeLen=68`、`mobileOverflow=0`）；`verify:fast` **`5/5 PASS`（`191.2 s`）**；14 套定向回归 **14/14 PASS**（含 `rc3-release-x55-check`、`shop-check`、`forensic-voice-check`、`coach-act-voice-x34-check`、`act4-x52-check`、`bubbles-check`、`placement-check`、`cohesion-x51-check`、`apex-gameplay-x46-check`、`apex-check`（`Bloom 0.0003% / 0.0076%`，`节能 25.6 / 均衡 51.2 / 高画质 55.6 / 极致 55.6 FPS`）、`tang-film-check`、`third-door-check`、`camera-layout-check`、`CHECK_SHARE=1 smoke.mjs`）；盲测图 `.local/playtest/three-mornings-blind-sheet.png`（`2796×812`）已刷新并读图复核；9 机位 SxS（相对基线）`早餐街 2.33%` / `斑马线 2.35%` / `全景夜晚 0.36%` / `全景蓝调 0.28%` / `全景落日 0.20%` / `全景清晨 0.08%` / `竖屏主界面 0.03%` / `码头·海湾 0.0%`，全部 `size_mismatch: 0.0`、根目录零残留 PNG。

---

## 上一轮 · 阿棠早点审核精修（夜光、水牌避让、散景樱树与清晨声景）

- [x] **俯视近景受光与水牌避让（`tang-shop.ts` / `tang-props.ts` / `tang-model.ts` / `shop.ts`）**：`lite` 档保留后排木层板、灯带与温暖内壁发光板并接入 `detailedLampMat` 昼夜联动与 `hookHarborLighting`（零额外 `PointLight`，`NUM_POINT_LIGHTS` 维持 `1`），将 `activeCounterLight` 外移至柜台前侧（`0.74 / 0.78`, `y = 0.64`）显著缓解两店交界墙面夜间亮斑；`lite` 档平移门口盆栽与「今早现蒸」A 字水牌（`-2.96, 3.42`，缩放 `0.84`）避让排队顾客与货车；`tang-model.ts` 同步在 `geometry` / `material` / `Texture` 上标注 `sharedAsset = true`。
- [x] **15 秒清晨小景打磨与声景（`tang-lens.ts` / `tang-street.ts` / `audio.ts` / `tang-film.ts` / `harbor.ts` / `main.ts`）**：景深升级为 4 邻域前景扩散 + 32 采样黄金角 Vogel 圆盘收集，柔化竖屏前景高亮灯具与木框散景；街道树木改用 `SphereGeometry(1, 12, 9)` 双层蓬松树冠与贴合花瓣（消除碎片感）；`audio.ts` 新增 `beginMorningFilm()`，统一从首页/观景栏/`#atang` 截停播报旁白并在用户手势后播放零资产晨浪、汽笛、掀笼蒸汽与纸袋拟音，退出无损恢复原场景音频档案（`#atang` 冷启不抢建 `AudioContext`）。
- [x] **验证结果**：`npm test` **`153/153 PASS`（`529 ms`）**；`npm run build && npm run build:web` **PASS**（`dist/index.html` **`4,604,706 B`** / Vite gzip **`2,037.50 kB`**，SHA-256 `eca0b571258fee67e21b0dce0bf459587461ef87eb8f91bb4636315bfd65f313`；`PortSim-1.8.0.zip` **`4,727,363 B`**，SHA-256 `575426a5d857899387450d1b512704a04eb0f86c3fb7dca9af419b34018f9479`；`dist-web/` 主脚本 `index-B5umCR7m.js` `839.13 kB` + `vendor-three-BTm5Mt3n.js` `661.74 kB` = 首屏 JS **`1,500.87 kB`** / gzip `500.08 kB`）。
- [x] **GPU 回归与 SxS（Radeon 780M）**：`verify:fast` **`5/5 PASS`**（`176.8 s`）；`camera-layout-check.mjs`、`third-door-check.mjs`（2D/3D）、`tang-film-check.mjs`（含观景入口清 `activeVoice`）、`shop-check.mjs` 与 `apex-check.mjs`（`Bloom 0.0003% / 0.0076%`，`节能 24.9 / 均衡 49.3 / 高画质 56.2 / 极致 55.0 FPS`）全部 **PASS**；已将三套新脚本并入 `tools/verify-gpu.mjs` `full` 档（共 **`33`** 套）；9 机位 SxS（相对 `e7781be`）`早餐街 1.36%` / `斑马线 1.74%` / `全景夜晚 0.41%` / `码头·海湾 0.0%`，`size_mismatch: 0.0`；15 秒小景实机 `50.8 FPS`（`p50 18.4 ms`，零报错），夜光/水牌/樱树/竖屏散景复核通过。

---

## 上一轮 · 阿棠早点的清晨

- [x] 早餐街的阿棠早点在营业、三维精模、画质档位至少为 1、缩放达到 3 时切换到新版近景。保留关门、节能、远景和加载失败的原有表现。街景和取餐特写共用 `tang-shop.ts` 与 `tang-props.ts`，分档生成。高精度人物、专用街景、景深和阴影缓冲仅在打开小景时创建。
- [x] 首页、观景机位栏和首页地址 `#atang` 可进入 15 秒小景。老周接过阿棠递来的早点。分镜按秒驱动，可拖动、暂停、重播和退出。减少动态效果时停在首帧。此处重现夜班时的一次取餐，不写入本局经营数据。
- [x] Node 24.22.3 运行 152 项单测通过。通过严格类型检查、离线和 Web 双构建、压缩包解压检查与入口逐字节核对。离线包通过 `smoke.mjs`、`standard.mjs`、`shop-check.mjs` 及二维和三维的 `third-door-check.mjs`，覆盖营业、落闸、重新开门、读档和两条回放线。
- [x] Radeon 780M 上用 Chrome 在隔离档案中从实机 WebGL 画布采集 450 帧，1920 × 1080，按 30 帧/秒输出共 15 秒。环境拟音仅用于演示视频。录像、工作文件及对照截图不进入发布包。
- [x] 离线 `dist/index.html` 为 4,601,859 字节，SHA-256 为 `4cb0ecf0a208a6c097de5d04cc0783f382d78b5465f4532bebf85358f49ce4d5`。Web 主脚本 `index-BUdMCkvv.js`。ZIP 的 SHA-256 为 `fbc36f5596d092f6b88736c17b7d4bd5698db98cfc10da946e84c39ee2f779e8`。未推送或发布。

---

## 上一轮 · 第五周的无人码头，第六周的第三扇门

- [x] 取餐单与早市客群读取同一份经营状态。保留夜班、仅启用无人码头、启用后补建住宅旁集市三条实测线分别为 86 箱 / 4 店、96 箱 / 2 店、96 箱 / 3 店。最后两线的第五周均为 76 箱 / 2 店。回放能只改第六周集市，也能对照整局保留夜班且照建集市的 86 箱 / 5 店。
- [x] `npm test` 152 项通过，`npm run build` 和 `npm run build:web` 通过，ZIP 解压校验及入口字节对照一致。`node third-door-check.mjs` 以隔离档案验证二维和三维，覆盖 320×640、390×844、640×320、844×390、1366×768，含科技重选、撤销、周结前后停机、刷新、集市预览、回放不改档及交接。
- [x] 最终离线包通过 `smoke.mjs`、`standard.mjs`、`camera-layout-check.mjs`、`shop-check.mjs`、建设教学及危机与回放回归。后两套脚本运行副本仅调整了本机路径。标准局固定种子 42 到第 20 周，四次科技、五次事件，454 箱 / 5 店，公投选择分区共存后读档。固定九机位中早餐街变化 0.01%，其余八处按报告精度均为 0.0%。该基线不包含回放，另以真实操作截图对比。
- [x] 交接修订前的 Web 独立试玩 `20261227T113130Z-18368fe4ba` 到标准局第 8 周提案入口，PS-01 至 PS-05 仍通过。渡轮交通失效用自动实验室路线，智能排泊的原组合另有单测。根据试玩观察，在结局注明独立存档，交接简报由老周说明正式排班。没有迁移岗位或新增二十周剧情。
- [x] 最终 Web 包以全新档案独立补测。96 箱 / 3 店进入回放，从不建集市的假设直接退出仍为 96 箱 / 3 店。交接页的老周排班与标准局第 4 周周报一致，渡轮改选 A 后到第 5 周，41 箱 / 4 店。另在最终离线包用内置种子 9 实测智能排泊，交通 4 → 0 → 4 → 0 两次使 C 失效，改选 A 后第 5 周读档通过。
- [x] 最终 `dist/index.html` 为 4,536,088 字节，SHA-256 为 `22d0597f9201dbaa61149c1772ad0cfb5a572ab3f8419030b43d662a622c536f`。Web 主脚本为 `index-CXkd6So2.js`。离线 ZIP 的 SHA-256 为 `c6196138208169ad62de6c4fd66a3d4e946b58f911fcfeb6d27a1ea2b00aeb4f`。未推送或发布。

---

## 上一轮 · 六周序章与标准局回归修订

- [x] 末周教学、地图预估及结算共用货运与早餐铺双目标。未达标时显示各项差额，能通过调度或一次建设补救时给出相应操作。旧档的 72 箱目标保持不变。
- [x] 教学从调度页实际存在的开关中选择能平衡电力和算力的组合。余电 20、算力 −4 时，暂停过的边缘算力站可以恢复。
- [x] 桌面地图使用靠右的竖排相机栏。科研说明与固定解锁周次一致。渡轮 C 失效后取消高亮，显示当前交通配额，允许回调度或改选。
- [x] Node 24.22.3 离线按锁文件安装，147 项单测、严格类型检查、离线与 Web 构建、ZIP 完整性检查均通过。新增 `node camera-layout-check.mjs`，在 1366×768、1280×720、980×780、1152×900 和 390×720 全部点通六项相机操作。
- [x] 首轮修订（`e8105be`）用独立临时档案运行 `smoke.mjs` 和 `standard.mjs`。软件渲染首屏超过脚本时限，改用无头 Chrome 与 Radeon 780M 后通过。两条序章分别为 86 箱 / 4 店和 103 箱 / 3 店，标准局通过四次科技、五次提案、二十周公投与读档。九个固定机位对照的像素变化均为 0%，经营视图相机另由上述点击测试覆盖。
- [x] 追加复测发现末周无人码头浮窗仍会承诺突破目标。浮窗现按实际每周增量、累计装运和营业数说明取舍。以第 5 周建站、第 6 周建码头为例，累计 71 箱、2 店在新旧目标下均失败。增加了此路线的浮窗与结算对照单测，重新通过全部测试、双构建及 ZIP 校验。
- [x] 本地修订的 `dist/index.html` 有 4,518,318 字节，SHA-256 为 `ecb5e20f34e8c4cba4946e328addd316ca51b48ef8afd65cd2c72965a986bc9c`。Web 主脚本为 `index-BAjX6g2M.js`。离线 ZIP 的 SHA-256 为 `da445fe37085e25a37ae557b2f91daaa318f434ffab7d1ac6534c4ef35562037`。

---

## 1. 上一轮完成状态（`1.8.0-x1.57`：地块建设清单与资源图标可视化）

- [x] **新增纯矢量内联 SVG 图标模块（[lot-icons.ts](file:///home/x1-lite/agy/PortSim/lot-icons.ts)）**：零外链、零 WebGL 纹理显存增量、零 `<text>` 节点（全部 `aria-hidden="true"` 保持既有 E2E 文本匹配兼容）；内置 **14 种可建/升级设施图标**（`算力站 / 集市 / 无人港 / 独立电网 / 大学 / 医院 / 工坊 / 公园 / 住宅 / 合作社 / 研究院 / 工厂 / 创意楼 / 供销社`）、**12 种资源/指标迷你图标**（资金、余电、算力、装运箱、就业/夜班、收入、消费、早餐铺、科研、医疗、民意、护坡费）、邻接地块图标胶囊 `renderNeighborTag`，以及实时对齐 `sites.ts` / `c.tech` / `c.laws` 数值规则的 `getStandardBlockResourceChips`。
- [x] **全面接入建设清单、施工预览、已建浮卡、顶栏与序章底栏（`gov-modals.ts` / `evolution.ts` / `main.ts` / `style.css`）**：
  - 标准局/战役/沙盒点击地块（`page === "lot"`）：顶部新增带图标的实时 `资金 / 余电 / 算力` 状态条与邻接图标徽章；14 张建设/改建项目卡片改为图文卡片（设施色底图标 + 标题 + 琥珀造价药丸 + 资源供需彩色胶囊 + `✦` 选址标签 + 说明），已建建筑简介同步配图标与资源胶囊。
  - 施工预览（`page === "preview"`）：标题前缀建筑图标，10 项对比行全部配资源图标及红/绿增减高亮，确认按钮配资金图标。
  - 同步对齐 `#tileHudCard` / 二阶改造按钮（`evolution.ts`）、标准局顶栏 `.stats`、以及六周序章底栏 4 张 `.cards`（窄屏 `<= 365px` 自动隐藏小图标与次级耗电标签防止 `320×640` 换行，选中态深青卡片自动衬浅米底保持高对比度）。
- [x] **验证结果**：`npm test` **`142/142 PASS`（`847.4 ms`，新增 `x1.57` SVG 不变量与地形/科技规则胶囊单测）**；`npm run build && npm run build:web` **PASS**（`dist/index.html` **`4,516,552 B`** / Vite gzip `2,000.47 kB`，SHA-256 `d2571350f6a49638f2290328e0a48997691103ea2d9c4fdb77b567526490833f`；`PortSim-1.8.0.zip` **`4,692,028 B`**，SHA-256 `71259a9c4fcdc57ca22cc1b8af0af641b7e6ee6f99c144e25b8401b030abc5a9`；`dist-web/` 首屏 JS `1,421,522 B`）；9 机位 SxS 对比 **全 `0.0%` 像素漂移（`size_mismatch: 0.0`）**；6 格地块图标图板 `.sxs/lot-icons-x57/plate.png` 读图复核通过（`320×640` 零溢出 `320/320`、`dlg 286/286`）；`npm run verify:fast` **`5/5 PASS`（`225.5 s`）**；`placement-check` / `economy-clarity-x35` / `full-upgrade-x50` / `rc3-release-x55` **全部 PASS**；`:18826` 预览确认 `HTTP 200`（gzip `2,000,471 B`）；根目录零残留 PNG。

---

## 1. 上一轮完成状态（`1.8.0-x1.56`：Milestone G · 线上流式瘦身、PWA 与社交卡片）

- [x] **补打并推送 `v1.0.0-rc3` 标签**：在代码提交 `e5bc674` 上补打并推送 annotated tag `v1.0.0-rc3` 至 `origin`。
- [x] **线上流式首屏 JS 瘦身（`vite.config.js` / `voices.ts` / `audio.ts`）**：`PORTSIM_WEB_SPLIT=1` 下将 `banners.ts`（16 张）与 `portraits.ts`（6 张）全部 WebP data URI 外置为 `./assets/{banner,portrait}-<hash8>.webp`（移除 `836.75 kB` `media-art` JS 分包）；将 16 段 `20kbps` 内联 MP3 兜底抽离为按需动态导入的 `virtual:portsim-voices-inline`（移除 `<link rel="modulepreload">`），`audio.ts` 在线优先流式请求 `./voices/*.mp3`，遇 `404` 或离线时自动懒加载 `voices-inline`；**首屏 JS 由 `2,699.89 kB` 降至 `1,407.84 kB`（`1,407,839 B`，gzip `461.60 kB`，`-1,292 kB` / `-47.9%`）**，单文件离线 `dist/index.html` 完整保留零外链运行能力。
- [x] **品牌图标、OG 社交预览卡与可安装离线 PWA（`tools/visual/build_web_icons.py` / `art/runtime/web/` / `index.html` / `vite.config.js`）**：`index.html` 替换为内联 SVG 红白灯塔 favicon（离线可用）；生成 `icon-512.png`（`512×512`，`184.0 KiB`）、`icon-192.png`（`192×192`，`31.0 KiB`）、`apple-touch-icon.png`（`180×180`，`27.3 KiB`）与 `og-cover.png`（`1200×630`，`270.0 KiB`，基于实机 3D 落日旧港渲染）；`dist-web/` 注入 OpenGraph / Twitter Card / Apple PWA 元数据、输出 `manifest.webmanifest` 与版本化 `sw.js`（HTML 导航 Network-First、静态哈希资源 Cache-First、`Range` 音频透传、`?sw=0` 逃生开关、WebDriver 默认跳过除非 `?sw=1`）。
- [x] **GitHub Actions `workflow` scope 状态**：本机 `gh` token 当前仍为 `gist / read:org / repo`，故自动部署模板继续保留于 `docs/ci.workflow.yml`（待执行 `gh auth refresh -h github.com -s workflow` 后迁入 `.github/workflows/ci.yml`）。
- [x] **验证结果**：`npm test` **`141/141 PASS`（`577.7 ms`）**；`npm run build && npm run build:web` **PASS**（`dist/index.html` **`4,496,973 B`** / Vite gzip `1,995.42 kB`，SHA-256 `53da475c9659b7c948c9edf3bf5615ba9a9a876a82e02876b65304e715a8c75d`；`PortSim-1.8.0.zip` **`4,686,910 B`**，SHA-256 `7eeb4115f49ba88153250bee3d815bd62581a5d7ef13df181ba6c6d9adcfd08c`）；`rc3-release-x55-check` **PASS**（`glbs=4 initialJs=1407839B voice200=true lazyInline=ok swOffline=ok undoCash=600 gateGating=ok overflow<=1 webglRestore=1`）；`npm run verify:fast` **`5/5 PASS`（`210.1 s`）**；`CHECK_SHARE=1 smoke.mjs` & `forensic-voice-check.mjs`（Radeon 780M）**PASS**，根目录零残留 PNG。

---

## 1. 上一轮完成状态（`1.8.0-x1.55` / `v1.0.0-rc3`：Milestones C + D + E）

### Milestone C · P0/P1 修复与第四幕生态补齐
- [x] **事务级 `undo` 回滚与 `redevelopLot` 协调（`governor.ts` / `evolution.ts` / `apex.ts` / `bay-life.ts`）**：撤销当周新建时同步退回同周二阶改造费用与 `lastRetrofitDay`、调用 `reconcileApexAfterUndo` 撤回无效连携/区专精奖励、调用 `pruneIneligibleSupplyChains` 剪除失效跨湾链；`#tileHudCard` 与完整地块面板对当周新建展示 **`↩ 撤销新建`**；`redevelopLot` 在 `c.used === loc` 时同步清理 `used: -1, paid: 0` 并在 `governor.ts` 回接 `reconcileApexAfterUndo` / `pruneIneligibleSupplyChains` 返回值。
- [x] **听证会《摇篮》接管锁联动（`council.ts` / `council-view.ts`）**：新增 `isCradleLockBlockingL2(c)`，锁定期间禁用 UI 回退并阻止 `respond(c, 21)` 绕过接管锁；解锁后高耦合度无审计回退经 `changeAiWithRatchet` 触发 1 周交接阵痛。
- [x] **旧港 3D 道具分区门控（`harbor-stage.ts` / `harbor.ts`）**：将 `HarborBroadcastScreen`、`ManualResetBench` 与 `DualGridFerryGate` 严格门控至 `skylineArea === 0`（并同步修正 `__PORTSIM_ACT4_3D__.gateVisible`），避免跨区切至第 1–3 区时误显。
- [x] **第四幕生态闭环（`act-four.ts` / `society.ts` / `narrative.ts` / `tide.ts` / `civic-clash.ts` / `apex.ts` / `council.ts`）**：`decideActFour` 增加防重复扣款护栏；`society.ts` `surface()` 修复第 21–26 周持续生成活体行人；`narrative.ts` 扩展至 `ACT IV` 四幕总览（修复 `bannerKey: "vote3_partition"`）；`tide.ts` 在第四幕追加第 25 周 `"双网边界台风"`；`council.ts` 与 `civic-clash.ts` 顺延请愿与冲突窗口至第 26 / 24 周；`apex.ts` 新增 `post_tide_convoy`（`潮后跨湾补给船`）船期订单。
- [x] **离线存档备份扩展与深度校验（`save-transfer.ts`）**：纳入 `portsim-medals-v1` 与 `portsim-campaign-fleet-v1`，并为 `portsim-city-1-*` 的 `act4` / `evo` / `fieldOps` / `apex` / `cradleOps` / `civic` 子对象补充结构校验。

### Milestone D · 性能、流式分包构建与巨石文件拆分
- [x] **`WeakMap` 结构化摘要（`state-digest.ts` / `harbor.ts`）**：以 `WeakMap` 缓存的 `digestCityView`、`digestPinHints`、`digestBubbles` 替代 `paint()` 每帧 `JSON.stringify(s.city)`，修正全部视觉子状态字段名并在 `newKey` 补入 `isCraftReady()`。
- [x] **双模式构建（`vite.config.js` / `glb-source.ts` / `package.json` / `shop/characters/landmarks/craft.ts`）**：新增 `npm run build:web`（`PORTSIM_WEB_SPLIT=1`）输出 `dist-web/`（入口 `index.html` **`2,624 B` / gzip `1.52 kB`**、`.nojekyll`、4 个 SHA-256 哈希二进制 `.glb`、4 个 JS 分包 + CSS、16 段 `128kbps` MP3），同时完整保留单文件离线 `dist/index.html`；清理 4 处冗余本地 `base64ToArrayBuffer`。
- [x] **巨石模块拆分（均 `< 1,800` 行）**：`harbor.ts` **`3,503 → 1,685`** 行（拆出 `harbor-ambient.ts`、`harbor-props.ts`、`harbor-city.ts`、`harbor-bubbles.ts` + 既有 `harbor-stage.ts`）；`governor.ts` **`2,810 → 1,786`** 行（拆出 `gov-modals.ts` + 既有 `gov-views.ts` 并清理 116 行无用导入/局部变量）。拆分回归抓出并修复 `harbor.ts` `paint()` 缺失的 `film.shipYaw/shipPose`、`film.animateCoast`、`updateLife(s, t)`（`craft-x49` 恢复 `fleetMounted: 3/6`）。

### Milestone E · CI/Pages、盲测物料、回归与洁净基准
- [x] **CI/Pages 模板与工具修复**：新增 `tools/deploy-pages.mjs`（`npm run deploy:pages`，通过临时 worktree 将 `dist-web/` 发布至 `gh-pages`）并将完整 GitHub Actions CI + Pages 模板归档于 `docs/ci.workflow.yml`（待 `gh auth refresh -h github.com -s workflow` 授权 `workflow` scope 后迁入 `.github/workflows/ci.yml`）；修复 `tools/visual/build_taptap_xhs_kit.mjs` 硬编码个人路径并刷新 `.local/taptap-xhs-kit/`（`16,393,954 B`）；新增 `tools/visual/build_blind_sheet.mjs` 产出无标签 `.local/playtest/three-mornings-blind-sheet.png`（`2796×812`，修复存档结构 `{ s, history, mute }`、`tech: 0` 与 Fedora 45 `NotoSansCJK-VF.ttc`）；`tools/visual/capture.mjs` 支持有 `DISPLAY` 时启用硬件 ANGLE OpenGL；新增 `rc3-release-x55-check.mjs` 并并入 `tools/verify-gpu.mjs` `full` 档（共 **`30`** 套）。
- [x] **测试、构建与干净基准验收（`.sxs/bench-x55.json`）**：
  - `npm test` **`140/140 PASS`（`458.7 ms`）**；`npm run build && npm run build:web` **PASS**（`dist/index.html` **`4,496,168 B`** / Vite gzip **`1,995.22 kB`**，SHA-256 `e25840146724f0fc412b036bd22752b756d433649851f8526f10fb3280940692`；`PortSim-1.8.0.zip` **`4,686,265 B`**，SHA-256 `05f140d349b7342c6a8c1f190058fa555c8d8fec8b5b7f85f618796019995a3c`）。
  - `npm run verify:fast` **`5/5 PASS`**（`164.6 s`）；专项 GPU 回归 **`12/12 PASS`**（`craft-x49`、`rc3-release-x55`、`apex-gameplay-x46`、`bigmap-x44`、`district-identity-x43`、`bubbles-check`、`shutdown-check`、`foundry-treaty-check`、`finale-check`、`act4-x52`、`cohesion-x51`、`full-upgrade-x50`）；9 机位 SxS 复核通过（`size_mismatch === 0.0`，`ui-portrait luma_diff = 0.0`，差异仅源自 `x1.49` `harbor_craft.glb`）。
  - Radeon 780M 干净基准：零额外贴图显存（`33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`），`wallToInteractiveMs: 3,116 ms`（较 `x1.52` 受污染 `5,202 ms` 恢复正常），`firstWebglDrawMs: 319 ms`，`jsHeapMB: 48.07 MB`；`节能 24.8 FPS`（`gpuP50 18.4 ms`）、`均衡 49.1 FPS`（`24.1 ms`）、`高画质 62.0 / 83.8 / 54.9 FPS`（`26.7 / 25.9 / 28.8 ms`）、`极致 全景 54.3 FPS`（`36.5 ms`）、`极致 早餐街 73.0 FPS`（`28.5 ms`）、`手机 390×844 均衡 50.5 FPS`（`13.6 ms`）。

---

## 2. 上一轮完成状态（`1.8.0-x1.52`：Milestone B 第四幕《潮汐之后》与小满归港 + `1.8.0-x1.51`：Milestone A 去弹窗化与深度咬合）

### Milestone B（`1.8.0-x1.52` · 第四幕《潮汐之后》）
- [x] **四种可玩后公投体制与第 21–26 周循环（`act-four.ts` / `society.ts` / `apex.ts` / `governor.ts` / `style.css`）**：
  - 第 20 周公投结算出炉后可一键开启第四幕（`key === "startAct4"`），按公投结果 `0/1/2/3` 分化出 4 套专属治理目标与战术直控舱杠杆（双网购电、渡轮互通月票补贴等），`duration(c)` 仅在 `c.act4?.active === true` 时扩至 `26` 周，`tally(c)` 严格切片 `c.log.slice(0, 20)`，保证第 20 周公投计票完全不可变。
  - 新增第 22 / 25 周体制危机（`e: 100 / 101`），决策独立存至 `c.act4.crisis22` / `c.act4.crisis25` 以维持 `c.decisions` 定长 `5`（完全兼容 `save-transfer.ts`）；同步修复 `governor.ts`（共享 `isIssuePending`）与 `bubbles.ts` 对 `q.e >= 100` 的待决判断。
- [x] **双电网物理裂变 3D 表现与互动尾声《多年后：小满归港》（`harbor.ts` / `follow.ts` / `act-four.ts`）**：
  - 环湾鸟瞰下四城区渲染淡青托管区 / 暖黄自治区双网光环，叠加 `DualGridFerryGate`、`ManualResetBench` 与 `HarborBroadcastScreen`；第 26 周终章答卷支持进入互动 3D 微缩尾声 **《多年后：小满归港》**（`buildXiaoManReturnWalk` 与四阶段记忆浮层 `renderXiaoManMemoryOverlay`，阿棠早点窗口至旧街渡口）。
- [x] **单测、实机图板、性能与回归全绿（`act4-x52-check.mjs` / `bench-x52.json`）**：
  - **零贴图显存增量**（全档 `textureMB` 精确持平 `x1.49/x1.50`：`33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`），`firstWebglDrawMs: 374 ms`，`jsHeapMB: 45.2 MB`，`domContentLoadedMs: 2,450 ms`，`wallToInteractiveMs: 5,202 ms`：
    - `节能 全景`：**`28.2 FPS`**（P50 `33.0 ms`，GPU P50 `24.2 ms`）；`均衡 全景`：**`46.5 FPS`**（P50 `21.3 ms`，GPU P50 `33.0 ms`）；
    - `高画质 全景`：**`54.9 FPS`**（P50 `17.6 ms`）；`高画质 早餐街`：**`53.1 FPS`**（P50 `18.3 ms`）；`高画质 码头雨夜`：**`51.8 FPS`**（P50 `19.2 ms`）；
    - `极致 全景`：**`48.7 FPS`**（P50 `16.8 ms`，GPU P50 `48.5 ms`）；`极致 早餐街`：**`55.8 FPS`**（P50 `16.7 ms`）；`手机 390×844 均衡`：**`54.1 FPS`**（P50 `17.6 ms`）。
  - `npm test` **`135/135 PASS`**（`692 ms`，较 `x1.50` 新增 7 项 M-A/M-B 单测）；`npm run build` **PASS**（`tsc --strict` 0 错误，**`dist/index.html` `4,487,474 B`** / Vite gzip **`1,987.62 kB`** / `gzip -9c` **`1,984,912 B`**，SHA-256 `688669fabf714084523f70a1499905a13fb861030ecbb9f4f38ca7d2e02999b2`；`PortSim-1.8.0.zip` **`4,680,309 B`**，SHA-256 `ac6613b2b56f9ec81d367a51526118929dbc30799b8f990958c0fe1c99ad4ff4`）。
  - `act4-x52-check.mjs` **PASS**（6 格验收图板 `.sxs/act4-x52/act4-x52-plate.png` 复核通过）；`npm run verify:fast` **`5/5 PASS`（`106.1 s`）**；专项 GPU 回归 **`8/8 PASS`**（`cohesion-x51`、`full-upgrade-x50`、`apex-gameplay-x46`、`craft-x49`、`foundry-treaty`、`shutdown`、`epilogue`、`finale-retro-x38`）；预览服 `:18826` 确认 `HTTP 200`（gzip `1,987,624 B`）与 `/voices/welcome_harbor.mp3` `HTTP 200`；根目录零残留 PNG。

### Milestone A（`1.8.0-x1.51` · 本地提交 `6f7b300` · 去弹窗化与深度咬合）
- [x] **3D 现场证物浮卡、三幕节奏条与跨系统咬合（`field-ops.ts` / `gov-views.ts` / `harbor-stage.ts` / `cohesion-x51-check.mjs`）**：
  - 实装 `GDD.md §12.3` 六处长期街头证物锚点（`EVIDENCE_SPECS`、`.field-spot-layer` 外沿布点 + 两轮屏幕空间防重叠排斥）、非模态 `#fieldHudCard` 与一键处置；新增三幕渐进节奏条 `renderActPacingStrip`；
  - 拆出 `gov-views.ts`（天气/图层/账本/人物/科技弹窗渲染）与 `harbor-stage.ts`（现场锚点排斥、`HarborBroadcastScreen`、`ManualResetBench`、`DualGridFerryGate`、四区光环）；
  - 打通跨系统咬合（`foundry.ts` 二阶改造↔试船/人工台、`treaties.ts` `grid_micro` 退约费 `25→15`、`families.ts` + `walks.ts` `bay.activeChains` 薪资/手记/行程联动），并完成 `ensureDistantCities()` 与 `craft.ts` 惰性解码优化。
  - 验收：`npm test` **`131/131 PASS`**，`cohesion-x51-check.mjs`、`verify:fast` `5/5` 与 5 项专项 GPU 检查全绿。

### 上一轮完成状态（`1.8.0-x1.50`：G1–G5 全面玩法升级与零贴图 VRAM 验收）

- [x] **G1 · 鲜活海湾、跨区供应链与自适应海港声景（`bay-life.ts` / `audio.ts` / `harbor.ts` / `main.ts`）**：
  - 新增 3 条跨城区供应链（`campus_fab`、`ferry_fresh`、`heavy_slipway`），按周评估区级商业活力（`wardShops`）、邻接脉动与 `ai-chain-ready` 气泡提示；`cityStage` 为非聚焦邻区补挂共享几何 `NeighborDockRig`（货轮/吊臂/24 团蒸汽着色器，仅在 `wObj.area !== skylineArea` 时显示），供应链激活时点亮跨海大桥/轻轨/渡轮脉冲流光。
  - `audio.ts` 新增零资产 Web Audio 动态海港声景（`surfFilter` / `shopGain` / `servoGain` 与 `bellSuppressed` 钟声门控），由 `main.ts` 每帧同步 `view.audioContext()`，按昼夜、雨势、镜头缩放与停机状态平滑混音。
- [x] **G2 · 建筑二级专精改造、付费重构与非模态地块浮卡（`evolution.ts` / `governor.ts` / `harbor.ts` / `style.css`）**：
  - 在 5 类基础建筑上提供 10 项二级专精改造（`RETROFIT_SPECS`）与付费重建（`REDEVELOP_COST = 30`）；严格保持 `c.grid` 位于 `-1..13` 以兼容 `save-transfer.ts` 校验，改造状态独立存储于 `c.evo.retrofits`。
  - 点击已建地块（`layer === 0`）不再强弹全屏弹窗，改为锚定 `#tileHudCardHost` 非模态浮卡，支持一键改造、重构或展开完整地块面板；3D 场景挂载 `createRetrofitAccent(rid)` 辨识环并为图钉追加 `★ ` 前缀。
- [x] **G3 · 《摇篮》AI 主动提议、目标漂移与独立审计否决（`cradle-ai.ts` / `apex.ts` / `bubbles.ts` / `harbor.ts`）**：
  - 新增 4 项情境化《摇篮》救火/效率提议（`CRADLE_OFFERS`）、周结目标漂移追踪及独立审计否决权（`vetoCradleDrift`），并接入 `#sandboxDeck` 页签 `🌊 四区·摇篮` 与 `ai-cradle-drift` 气泡。
  - `activeStage` 新增 0–4 架低模巡检无人机（`cradleDroneGroup`），随委托等级与审计/漂移状态切换淡青/琥珀红/翠绿巡航灯色。
- [x] **G4 · 六派议会与双市民冲突听证（`civic-clash.ts` / `council-view.ts` / `bubbles.ts`）**：
  - 扩充议会信任表至全部 6 个公投群体（补齐 `青年学生` 与 `老年居民`）；新增 4 组双市民街头冲突听证（`CLASH_SPECS`）及 `street-clash-*` 气泡（仅在玩家显式裁决 `resolveClash` 后产生效应，未触碰旧档保持精确零增量；措辞避开货运量词冲突，采用 `"核准自动化快泊"`）。
- [x] **G5 · 四城史诗战役与造景工坊沙盒（`campaign-voyage.ts` / `hazards.ts` / `apex.ts` / `governor.ts` / `harbor.ts`）**：
  - `mode=3` 四城战役新增第 1–3 章专属事件、章节大气色调（极地青/翠绿/落日金，置于 `light()` 前确保 `reducedMotion` 首帧生效）与跨章舰队/车队传承存储（独立 `localStorage["portsim-campaign-fleet-v1"]`，不改 `SAVE_PROGRESS_KEYS`）。
  - `mode=4` 自由沙盒解锁 `#sandboxDeck` 第 4 页签 `🧪 造景工坊`，支持无限同周免耗建造（`freeBuild`）、实时天气覆写（`weatherOverride` 接入 `hazards.ts`）、一键造景预设、清空城区与解锁全法典。
- [x] **单测、实机图板、性能与回归全绿（`full-upgrade-x50-check.mjs` / `bench-x50.json`）**：
  - **零贴图显存增量**（全档 `textureMB` 精确持平 `x1.49`：`33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`），`jsHeapMB`: **`51.02 → 40.15 MB`**，`wallToInteractiveMs`: `2,582 → 3,010 ms`：
    - `节能 全景`：**`24.7 FPS`**（GPU P50 `18.0 ms`，较 `x49` `20.6 ms` 略快）；`均衡 全景`：**`50.5 FPS`**（GPU P50 `17.5 ms`，GTT **`259.9 MB`**）；
    - `高画质 全景`：**`54.8 FPS`**（P50 `21.5 ms`）；`高画质 早餐街`：**`54.9 FPS`**（P50 `19.4 ms`）；`高画质 码头雨夜`：**`54.7 FPS`**（P50 `18.0 ms`）；
    - `极致 全景`：**`48.9 FPS`**（`intervalStats.p50Ms = 17.3 ms`，受单次 `100 ms` 抖动影响均值；GPU P50 `27.0 ms`）；`极致 早餐街`：**`60.8 FPS`**（P50 `26.2 ms`）；`手机 390×844 均衡`：**`51.6 FPS`**（P50 `17.8 ms`）。
  - `npm test` **`128/128 PASS`**（`437.5 ms`，新增 7 项 G1–G5 单测）；`npm run build` **PASS**（`tsc --strict` 0 错误，**`dist/index.html` `4,442,917 B`** / Vite gzip **`1,975.74 kB`** / `gzip -9c` **`1,971,907 B`** / `1.881 MiB <= 2.15 MiB`，SHA-256 `d686bdb188dbf70d3924760f36af26c39a1be2be2acb838fbedabcbc43fe182a`；`PortSim-1.8.0.zip` **`4,667,645 B`**，SHA-256 `fcc02681ac3657106708de5e204aac08ae5662e40118a398817fb6fb40b47a28`）。
  - `full-upgrade-x50-check.mjs` **PASS**（已并入 `tools/verify-gpu.mjs` `full` 档，2×3 验收图板 `.sxs/upgrade-x50/upgrade-x50-plate.png` 复核通过；`390×844` / `320×640` 溢出 `<= 1`）；`npm run verify:fast` **`5/5 PASS`（`113.7 s`）**；专项 GPU 回归 **`7/7 PASS`**（`bigmap-x44`、`district-identity-x43` [差异 `85.85%–92.28%`]、`apex-gameplay-x46`、`craft-x49`、`polish-x30`、`shutdown`、`bubbles`）；预览服 `:18826` 确认 `HTTP 200`（gzip `1,975,742 B`）与 `/voices/welcome_harbor.mp3` `HTTP 200`；隐私扫描 `0` 匹配，根目录零残留 PNG。

### 上一轮完成状态（`1.8.0-x1.49`：「建模拉到顶」全城 25 件精模化与零贴图 VRAM 验收）

- [x] **零贴图 Blender `5.3` 全城精模包（`art/source/build_craft.py` / `art/runtime/harbor_craft.glb` / `art/docs/harbor_craft_sheet.png`）**：
  - 生成 **`art/runtime/harbor_craft.glb`**（**`413,780 B` Meshopt** / `609,140 B` raw / `~110 KB` gzip，**`images: 0`**、**`+0.00 MB` 贴图显存**、`rootCount: 25`、`nodeCount: 144`），严格保留 `harbor_landmarks.glb`（`276,464 B`）与 `LandmarkStats` 不变量（`area <= 0` 灯塔、`area === 3` 电站、`area === 2` Lot 11 滨海亭继续由 `landmarks.ts` 承载）。
  - **25 件精模覆盖**：9 座可建设施（大学/医院/工坊/工厂/创意楼/研究院/住宅楼/合作社/供销社）、3 座城区电站（旧港砖窑/学园湾双铜冷穹顶/南岸光伏螺旋风塔，保留 `Blender Y < -5.30 m` 净空避让 `SubstationInspectionKiosk`）、3 座城区海岬信标（学园湾八角铜顶灯塔/南岸双檐珊瑚宝塔信标/东堤 VTS 雷达塔，透镜统一齐平 `Z = 11.565 m`）、4 座滨海住宅（旧港钟楼红砖仓/学园湾观测穹顶院落/南岸阶梯樱花露台/东堤双塔生态舱）及 6 件船队/风电资产（货轮含 `ShipRadar` 独立枢轴与齐平 `Z = 4.185 m` 岸吊集装箱托底、双层渡轮、3D 弧面鼓帆帆船、木质钓艇、海上风电塔筒与三叶旋翼）。
  - 修复初版 `*_Accent` 无顶点色材质合并导致的屋顶/条纹偏色问题：将固定多色屋顶/烟囱/桅杆/船体迁回带 `COLOR_0` + 烘焙 AO 的 `body`（`*_Accent` 仅保留在 9 座可建设施的单一城区主题饰带及帆船吃水线/前帆滚边）；薄窗带改用单面 `DoubleSide` `win_strip`、移除地下埋底面并调优细小圆柱段数，将体积压至 `413,780 B`（`<= 420 KB`）。
- [x] **运行时精模管线与场景无缝接入（`craft.ts` / `vite.config.js` / `art/runtime/glb.d.ts` / `models.ts` / `waterfront.ts` / `structures.ts` / `harbor.ts`）**：
  - `craft.ts`（`SCALE = 1 / 4.5`）接入 `virtual:harbor-craft.glb` 与 `MeshoptDecoder`，Mesa 安全三平面法线（`n2 * n2`）、`harborBounce` / `archTrim` / `microDetail` / 雨湿效果及 `INTERIOR_WINDOW_GLSL`（含 `uPaused` 停机熄灯 uniform），按 `slotKey` 注册与释放克隆材质，通过 `window.__PORTSIM_CRAFT_STATS__` 暴露实时状态；支持 `"精模店面" ↔ "原版方块"` 实时切换与 `?craft=fail` 优雅回退。
  - 升级跨海大桥接驳巴士细节（圆柱车轮/前后挡风玻璃/前照灯/尾灯/后视镜/车顶空调舱）；在 `models.ts` 为 `shapes[0,1,2,3,4,7]` 补充柔和垂直 `aShade` 接触渐变，保持 `softCrown` / `softPine` / `sculptedRock` 不变。
- [x] **单测、实机图板、性能与全量回归全绿（`bench-x49-final.json` / `craft-x49-check.mjs`）**：
  - **零贴图显存增量**（全档 `textureMB`: `33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`），`wallToInteractiveMs`: `2,476 → 2,582 ms`（仅 `+106 ms`）：
    - `节能 全景`：**`24.9 FPS`**（P50 `20.6 ms`，GTT `244.4 MB`）；`均衡 全景`：**`48.3 FPS`**（P50 `19.4 ms`，GTT **`343.7 MB`**）；
    - `高画质 全景`：**`53.3 FPS`**（P50 `22.6 ms`）；`高画质 早餐街`：**`53.0 FPS`**（P50 `18.9 ms`）；`高画质 码头雨夜`：**`54.8 FPS`**（P50 `17.5 ms`）；
    - **`极致 全景`**：**`54.0 FPS`**（P50 `26.0 ms`）；**`极致 早餐街`**：**`52.9 FPS`**（P50 `22.3 ms`）；`手机 竖屏`：**`50.3 FPS`**（P50 `17.3 ms`）。
  - `npm test` **`121/121 PASS`**（新增 `x1.49` GLB 预算/零图/25 根节点单测）；`npm run build` **PASS**：**`dist/index.html` `4,391,727 B`**（`gzip -9c` **`1,976,775 B`** / `1.885 MiB` `<= 2.15 MiB`，Vite gzip **`1,954.57 kB`**，SHA-256 `7ed81716553a0f0bf02f750c5fd473d868b58c91b0c4b30713ad231e1d07040b`；`PortSim-1.8.0.zip` **`4,705 KB` / `00c78641b98e5c4861797ead7a995db531232f58c1022c8dc43f26914b88a7fa`**）。
  - `craft-x49-check.mjs` **PASS**（20/20 设施、4/4 住宅、3/3 电站、3/3 信标、6/6 船队、6/6 风机、`LandmarkStats` 全绿、实时 `hd ↔ legacy` 与 `?craft=fail` 回退及停机暗窗复核）；`npm run verify:fast` **`5/5 PASS`**；专项 GPU 回归 **`9/9 PASS`**（`district-identity-x43`、`bigmap-x44`、`shop-check`、`apex-gameplay-x46`、`districts`、`taskd`、`ultra`、`apex-check` [`Bloom 0.0003% / 0.0076%`, `极致 54.4 FPS`]、`finale-check`）。
  - SxS 9 机位对比（`.sxs/latest/sxs-overview.png`，`harbor-dock` `9.07%` / `bay` `4.99%` / `overview` `3.0–4.1%`，零 `size_mismatch`）与 `.sxs/diag-x49-final/`、`art/docs/harbor_craft_sheet.png`、`.sxs/craft-x49/*.png` 均已实机读图通过；隐私扫描 `0` 匹配，根目录零残留 PNG。

### 上一轮完成状态（`1.8.0-x1.48`：大屏实景观赏画质冲顶与零 VRAM 性能反超）

- [x] **四城区旋转本地坐标 PBR/夜灯池修复与着色器降耗（`finishes.ts` `ultra-v6-*`）**：
  - 将原先按世界 `world.xz` 判定的护岸花岗岩砌缝、柚木栈道板缝、雨夜路面水洼反光及街灯/码头/早茶街/门廊暖光池迁移至 **顶点着色器计算的城区本地坐标 `vWLoc`**（`cityMap > 0.5` 时按 `WARD_POSES` 自动匹配），一次性点亮旧港、学园湾、南岸、东堤四座旋转城区的夜景与雨夜质感。
  - 移除容器侧冗余的各向异性 `sampleTrim(1., ...)` 采样（改由 `models.ts` 同色系 3D 肋条、奶油箱号牌与角锁表达），三平面权重由 `pow(abs(nWorld), vec3(4.))` 改为 `n2 * n2`，消除边界 `pow(0., 4.)` 未定义风险与逐像素循环分支开销。
- [x] **海面水体、雨夜与大气光照映画级调校（`optics.ts` / `daylight.ts` / `waterfront.ts` / `harbor.ts`）**：
  - `waveH()` 由 4 点差分 × 5 噪声（`20` 次 `noise()/px`）精简为 **3 点前向差分 × 3 项**（`9` 次 `noise()/px`），改为各向同性交叉域扭曲波浪并收敛远海 `glint`，加深外海蓝宝石吸收与近岸平静镜面反射；雨滴涟漪改为 `r1d*r1d` 高斯软环（消除 `pow(neg, 2.)` 未定义行为），斜雨丝升级为双层电影感细丝。
  - 收紧白昼远雾并丰富黎明（`5.5`）/清晨（`7.5`）/蓝调（`19.0`）冷暖对比；Tyndall 体积光束改为 `smoothstep(.52, .16, night)` 在蓝调与夜晚完全淡出，并按 `viewScale` 柔和缩放消除鸟瞰斜条纹；校准灯塔光束边缘、早餐街蒸气顶边暖光/夜色底透暖晕及池塘/方池活水半月板暗边。
  - **Mesa `radeonsi` MSAA 伪影精准规避**：实测定位旧港西侧崖壁在 `高画质`/`极致` 下的 1px 细点双椭圆伪影仅出现于 Radeon 780M `radeonsi` OpenGL ES 3.2 `HalfFloat` MSAA resolve（SwiftShader 软件渲染下零出现），故仅在 `/radeonsi/i.test(unmaskedRenderer)` 时将 `maxSafeSamples` 置 `0`（高画质/极致仍以 `2297×1436` / `2465×1541` ~1.8–1.9× SSAA 超采样运行），Mac mini / Metal / NVIDIA / Intel 完整保留原生 MSAA。同步更新 `apex-check.mjs` 对 `radeonsi` 的诚实断言。
- [x] **几何缺陷修复与四城区场景精修（`relief.ts` / `structures.ts` / `models.ts` / `architecture.ts` / `harbor.ts`）**：
  - **`东堤`跨海桥**：平滑下调 `windIslet` 桥廊与岛端平台高度（`bridgeFloor = -0.78 + ss(16.6, 18.0, l3x) * 1.2`），消除桥面与拉索埋草；重塑岛端护岸露台 + 四钢柱玻璃候车亭 + 暖光顶棚与长椅；接驳车半径收敛至 `4.18`。
  - **`旧港` / `码头`**：锚定信号站岩崖玄武岩与贴坡松林；修正集装箱棕肋撞色为深同色系肋条 + 奶油铭牌 + 深角锁，缩小桩帽尺寸与亮度；为环湾客运渡轮新增实时驱动的开尔文尾流着色器飘带（`ferryWake`）。
  - **`学园湾` / `南岸` / `东堤`**：修复学园湾对称翼楼 `rx`+`ry` 欧拉扭斜屋顶 Z-fighting，重塑为严格绕 `Y` 轴旋转的阶梯铜顶曼萨德屋顶；将发光青方盒水渠替换为下沉清渠活水（`canalWater`）与林荫石材步道 + 日晷铜庭；南岸紫藤/三角梅花架去饼化并柔化别墅草丘，东堤光伏阵升级深蓝玻璃与铝肋细节，仓库增设暗色基座、视差暖窗与装卸雨棚。
- [x] **性能反超、零 VRAM 增量与全量回归验收（`bench-x48-final.json` / `verify:fast` / 专项 GPU 回归）**：
  - **零贴图显存增量**（全档 `textureMB`: `33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`），`load` `2493 → 2476 ms`，`jsHeapMB` `42.63 → 35.57 MB`：
    - `节能`：`24.7 → 24.6 FPS`（GPU P50 `19.3 → 21.4 ms`）；`均衡`：`50.6 → 50.3 FPS`（`16.0 → 19.2 ms`）；
    - `高画质 全景`：`54.5 → 55.0 FPS`（`24.6 → 21.6 ms`，GTT `-84.2 MB`）；`高画质 早餐街`：`51.9 → 52.8 FPS`（`19.4 → 19.3 ms`）；`高画质 码头雨夜`：`53.2 → 53.2 FPS`（`18.9 → 18.8 ms`）；
    - **`极致 全景`**：**`42.7 → 54.7 FPS`（`+28%`）**，GPU P50 **`31.8 → 25.0 ms`（`-21%`）**，Tris `3.45M → 3.34M`，GTT **`755.5 → 553.8 MB`（`-201.7 MB`）**；
    - **`极致 早餐街`**：**`48.9 → 53.3 FPS`**，GPU P50 **`24.7 → 22.3 ms`**；`手机 竖屏`：`52.0 → 53.7 FPS`。
  - `npm test` **`120/120 PASS`**（`429.5 ms`）；`npm run build` **PASS**：**`dist/index.html` `3,825,135 B`**（`gzip -9c` **`1,791,192 B`**，Vite gzip **`1,793.58 kB`**，SHA-256 `e91ce27991676b879abbe588988fad09ed3f9aabe79bca620d65b590053fddb1`；`PortSim-1.8.0.zip` **`4,485,791 B`**，SHA-256 `743b9e7527bd4deec32e733a9d20432199e0a4cc8479d1becc2bb2cdd98eb6ac`）。
  - `npm run verify:fast` **`5/5 PASS`（`146.9 s`）**；专项 GPU 回归 **`10/10 PASS`**（`district-identity-x43`、`bigmap-x44`、`shop-check`、`apex-gameplay-x46`、`lighting`、`districts`、`taskd`、`ultra`、`apex-check` [`Bloom 0.0003% / 0.0076%`, `极致 55.6 FPS`]、`finale-check`）；隐私扫描 `0` 匹配，根目录零残留 PNG。
  - SxS 9 机位对比（`.sxs/latest/`）及四城区/鸟瞰黎明·蓝调·雨夜/跨海桥日落诊断图（`.sxs/diag-x48-final/`）全部实机读图复核通过；预览服 `:18826` 已确认 `HTTP 200`（`3,825,135 B`）与 `/voices/welcome_harbor.mp3` `HTTP 206`。

### 上一轮完成状态（`1.8.0-x1.47`：本地 `Qwen3-TTS VoiceDesign` 16 段全量配音重铸与 `128kbps` 外挂语音包）

- [x] **零个人路径离线合成管线与 16 段双码率打包（`tools/visual/gen_voices.py` / `art/runtime/voices/*.mp3` / `voices.ts`）**：
  - 全角色统一切换至本地离线 **`Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign`**（`model: "qwen3-tts-voicedesign"`），零个人用户名/绝对家目录硬编码，自动复用 6 段用户盲听选定母带并按 F0/响度/时长护栏新合成其余 10 段。
  - **新增 2 段 `x1.46`《摇篮》AI 语音**：`108` `cradle_pact_offer`（`12.77s / 178.4 Hz`）、`109` `cradle_unplug_warn`（中性低平表述压回 **`11.90s / 201.4 Hz`**，`>250 Hz` 仅 `11.3%`，较试音 `317.8 Hz` 大幅回落）。
  - `welcome_harbor` 单次整段合成（`26.18s / 203.7 Hz`），按实测波形静音谷自动标定三段字幕边界 `[0.31, 0.73, 1.01]`；注：`day14_keeper`（`81.3 Hz`）与 `cast_tang`（`258.2 Hz`）略超参考软护栏但音质清晰、响度达标，可按需单条重抽。
  - 双码率输出：16 个 `24 kHz` 单声道 `128kbps` 外挂 MP3（`2,752,896 B` / `2,688.4 KiB`）同步至 `dist/voices/` 并打入 `PortSim-1.8.0.zip`；`voices.ts`（`473,207 B`）同步导出 `audioUrl`、`20kbps` `dataUri` 兜底（`344,112 B`）、`CRADLE_VOICE_CLIPS`、`renderCradleVoiceButton` 与全部 16 段 `ALL_VOICE_CLIPS`。
- [x] **智能双层音频加载器与竞态修复（`audio.ts` / `vite.config.js` / `package.json` / 预览服 `/voices/`）**：
  - 在线模式优先流式请求 `./voices/<id>.mp3`（`activeVoiceTier === "hq"`），离线（`navigator.onLine === false`）或外部文件 `404` 时无缝回退至内联 `20kbps` `dataUri`（`activeVoiceTier === "inline"`）且不中断 `#voiceCaption`；通过 `playAttempt` 递增令牌修复 `onerror` 与旧 `play().catch` 的异步中止竞态。
  - `vite.config.js` 新增 `portsim-voice-pack` 插件自动在 dev 服务与 `closeBundle()` 同步 `voices/*.mp3`；`package.json` 构建脚本同步打入 `PortSim-1.8.0.zip`；`:18826` 预览服已支持 `/voices/` HTTP `206 Partial Content`。
- [x] **《摇篮》AI 双语音接入战术直控舱与调度弹窗（`apex.ts` / `governor.ts` / `style.css`）**：
  - `#sandboxDeck` 第三页签（`🌊 四区·摇篮`）与 `dispatch` 锁态并列提供 `playCradle0` / `playCradle1` 试听按钮，并在签约（`acceptPact`）、合法/强行拔插头（`forceUnplug`）与降级被锁拦截（`ai` `blocked`）时自动播报对应原声。
- [x] **单测、构建、在线 HQ/404 与 Radeon 780M 回归全绿**：
  - `npm test` **`120/120 PASS`**（更新模型名/时长/字幕断言并新增 `x1.47` 外挂 MP3 文件一致性与战术直控舱按钮测试）。
  - `npm run build` **PASS**：**`dist/index.html` `3,819,254 B`**（`gzip -9c` **`1,788,528 B`**，Vite gzip **`1,790.86 kB`**，SHA-256 `39930e48eddca8a46ca660b2b3a90300bf3c27f02f5e3775be7d3741b0a068da`；`PortSim-1.8.0.zip` **`4,482,862 B`**，SHA-256 `621e8989700462f549cebef6e488a53d55f65eb47bd67d8c01c6b52c2dbd4385`）。
  - 在线 `128kbps` HTTP `206`（`tier: "hq"`）与 `404` 无缝回退（`tier: "inline"`、`#voiceCaption` 持续显示）实测 **PASS**；`npm run verify:fast` **`5/5 PASS`（`94.8 s`）**；`CHECK_SHARE=1 smoke.mjs`、`forensic-voice-check.mjs`、`coach-act-voice-x34-check.mjs`、`theatre-check.mjs`、`apex-gameplay-x46-check.mjs` 及竞态修复后复测 `ux-guard-x42-check.mjs` 全部 **PASS**（根目录零残留 PNG，隐私扫描 0 匹配）。

### 上一轮完成状态（`1.8.0-x1.46`：五大游戏性支柱全景升级与悬浮战术直控舱）

- [x] **空间连携与四区专精跨湾动脉（`apex.ts` / `placement.ts` / `bubbles.ts` / `harbor.ts` / `society.ts`）**：
  - 新增 6 大沙盘空间连携阵型（`三连智算簇`、`智造修船港`、`全天候生命线`、`烟火共富街`、`海湾创客园`、`零碳风电走廊`），支持悬停成阵预览、建后 `ai-combo-ready` 气泡提醒（位于 `ai-trade-discover` 之后避免遮蔽既有发现气泡）、一键授牌领资金及停机自动失效；在 `cityStage` 渲染脉冲阵型光环。
  - 新增四城区异构专精授牌（旧港 `深水母港船坞` / 学园湾 `清河水冷学城` / 南岸 `金沙宜居消费湾` / 东堤 `外海风电智算岛`），点亮环湾渡轮、跨河轻轨与红钢斜拉跨海大桥 3D 能量/交通流光；台风封桥周若东堤与内湾缺双独立电网海底互备，跨海电力传输物理中断。
- [x] **远洋船期订单、市长急令与《摇篮》契约棘轮（`apex.ts` / `governor.ts` / `society.ts`）**：
  - 新增 7 类可选限时远洋船期订单（5 类经典窗口 + 2 类动态潮汐池，`#goal` 顶栏紧凑显示在途进度，违约扣款、`破产港务接盘侠` 出身奖金 `+35%`）；新增 4 项市长急令（`机房液冷超频` 含次周散热回落、`环湾夜渡专班`、`工坊连夜扩建` 同周重置 `c.used` 支持建造第 2 座设施并安全清理 `undo`、`独立电网应急并网`）。
  - 新增 3 份《摇篮》AI 糖衣炮弹救火契约（`港务托管补贴`、`云端算电调峰`、`恒温民生消费券`）与委托棘轮耦合度（`0..6`）；契约期间锁死最低 `AI L3/L4`，无审计/演练强拆或高耦合降级触发 1 周交接阵痛，凭《独立审计》或《人工演练》可低价无阵痛合法接管并永久获得 `+5` 自主权。
- [x] **非模态悬浮「战术直控舱」（`apex.ts` / `governor.ts` / `shortcuts.ts` / `harbor.ts` / `style.css`）**：
  - 右侧工具栏新增 `⚡` 按钮（`area === -1` 首页与序章严格隐藏）与桌面快捷键 `T`，展开非模态悬浮 `<div id="sandboxDeck">`（独立隔离全局 `aside` / `aside button` 样式，`z-index: 12`，`flex` 滚动且不阻挡 3D 旋转缩放），三页签覆盖 `⚡ 直拨`、`🚢 船期·急令`、`🌊 四区·摇篮`；地块面板顶部集成阵型授牌与 `连夜扩建` 快捷按钮。
- [x] **重玩矩阵：5 大出身宪章、动态潮汐、异构四城战役与 8 枚勋章墙（`tide.ts` / `hazards.ts` / `governor.ts`）**：
  - 新增 `均衡委任`、`老港工联推举`、`学园技术官僚`、`跨海航运特派`（`380 箱`）、`破产港务接盘侠`（`360 箱 / 4 店`）五种出身宪章及种子化动态潮汐灾害日历（默认均衡态严格零增量）；`mode=3` 四城战役四章分别接入《母港大潮》《极夜余热供暖》《莫比乌斯竞价潮》《暖瀑补贴与时间争夺》专属法则；新增独立持久化 `portsim-medals-v1` 8 枚勋章墙（不修改 `save-transfer.ts` 的 5 槽位导出结构）。
- [x] **单测、GPU 校验与 SxS 回归全绿（`tests.mjs` / `apex-gameplay-x46-check.mjs` / `tools/verify-gpu.mjs`）**：
  - `npm test` **`119/119 PASS`**（新增 8 项 `x1.46` 单测覆盖零增量、6 大阵型、四区专精/台风断流、船期奖惩、4 项急令/同周二建、《摇篮》锁与拔插头、5 大出身/动态日历/四城法则及 8 枚勋章墙/`T` 键）。
  - `npm run build` **PASS**：**`dist/index.html` `3,744,072 B`**（`gzip -9c` **`1,733,311 B`**，Vite gzip **`1,736.81 kB`**，SHA-256 `1656f081e1371944bae079a49f15f10c12e3a74ea4bc10b1e69cd3fc6eb4e2e7`；`PortSim-1.8.0.zip` **`1,737,713 B`**，SHA-256 `f21db47473b5ee149a12720fdc1a9030dceee6e33fc9845f3a927a80c255a859`，`unzip -l` 仅含 `index.html`）。
  - `apex-gameplay-x46-check.mjs` **PASS**（已加入 `verify-gpu.mjs` `full` 档，2×2 图板 `.sxs/apex-x46/gameplay-apex-plate.png` 复核通过，涵盖出身/动态潮汐、快捷键 `T`、连夜扩建、专精授牌、《摇篮》接管锁与审计合法拔插头、鸟瞰流光、`1280×800` / `390×844` / `320×640` 开关舱零溢出及序章隔离）。
  - Radeon 780M `npm run verify:fast` **`5/5 PASS`**（最终产物复核通过）；`bigmap-x44`、`district-identity-x43`、`bubbles`、`placement`、`foundry-treaty`、`shutdown`、`social-compass-x36`、`finale-retro-x38` **8/8 PASS**（根目录无残留 PNG）。
  - 9 机位同后端无头 SxS（首页与序章 `area === -1`，vs `.sxs/before`，45s 超时包装器）：**全部 9 机位精确 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`、`size_mismatch: 0.0`**。
  - 预览服务 `:18826` 已确认 `HTTP/1.1 200 OK` + `Content-Encoding: gzip`（`1,736,809 B`，`Last-Modified: Sat, 26 Dec 2026 02:26:59 GMT`）。

### 上一轮完成状态（`1.8.0-x1.45`：二维环湾海岬大地图与四城区异构肌理重构）

- [x] **打破直线共线：二维马蹄形环湾海岬大地图（`relief.ts` / `coast.ts` / `structures.ts` / `optics.ts` / `distant-cities.ts` / `distant-poses.ts`）**：
  - 将原先一字排开的 `[-36, -12, 12, 36]` 重构为 **`WARD_POSES` 二维环湾四朝向布局**：`0 旧港 (-26, -1, +0.44)`（西山岩湾老母港）、`1 学园湾 (-1, -21, -0.16)`（北湾清河入海口学城）、`2 南岸 (0, +19, +0.20)`（南湾金沙半岛沙咀）、`3 东堤 (+29, +2, -0.44)`（东海外海 360° 切角人工岛）。
  - `elevationCity()` 升级为 **`112×96`（`416×352` 网格、`417×353` 海岸掩码）** 环湾自然地貌：西山嶙峋岩峰（信号塔按 `elevationCity` 实测高度立于峰顶）、北麓丘陵与东北海岬桥头、西岸新月半岛颈、南岸金沙沙咀、蜿蜒清河峡谷、中心深水内海与港口航道、360° 东水道及四边柔和入海衰减（零直断崖）。
  - 新增四大跨海/环湾基建：`CITY_RAIL_POINTS` **弧形跨河高架铁路**（列车切线转向穿梭两座山洞）、**环湾西路滨海公园道**（配带连桥栈道的八角观景亭）、**21 单位红钢斜拉跨海大桥**（东北海岬直抵东堤，双塔拉索与往返接驳车）及 **环湾双层客运渡轮**；隔海三城外移至 `(-68, -58)`、`(22.5, 60.5)`、`(76, 5.5)`。
- [x] **打破四倍复制：四城区异构街区肌理与背景地貌（`architecture.ts` / `models.ts`）**：
  - 新增 `districtBackdrop(m, area)`，在 `area >= 0` 下彻底移除共享 `23×6.2` 矩形背板、11 连排 `skylineBlock` 与 4× 复制直高架：
    - `0 旧港`：L 型砖砌山脚挡土台地、错落老仓/烟囱、西山高台钟楼、货运铁路支线与西山洞口、西南木石突堤；
    - `1 学园湾`：零高架，清渠林荫步行道 + 3 座象牙拱桥 + 低阶梯绿草坪半圆剧场 + 铜顶圆厅图书馆与带坡顶铜瓦/暖窗/对齐柱廊的对称学馆翼楼 + 西侧亲水石阶；
    - `2 南岸`：零高架，榕树三角梅花廊 + 3 座融入半岛的斜坡绿丘别墅岛（配低珊瑚石沿与灌木群）+ 东侧柚木沙滩露台台阶；
    - `3 东堤`：360° 深玄武岩切角沉箱人工岛 + 消浪块 + 高密度摩天楼簇 + 圆形 **`H`** 直升机停机坪 + 跨海桥自动化闸门。
- [x] **旋转场景图、姿态感知 GI/海面与 2D 兜底图（`harbor.ts` / `bounce.ts` / `finishes.ts` / `landmarks.ts` / `shop.ts` / `street.ts` / `map.ts`）**：
  - `weather.bouncePose`（`vec4(cx, cz, cosY, sinY)`）与 `bake(..., originX, originZ, yaw)` 支持旋转城区本地 GI 采样；`optics.ts` 新增 `shipYaw` / `wardPoses[4]`，并将 `sea` 恢复为 `PlaneGeometry(200, 200)` 仅在 `area === 99` 时 `scale = 1.8`，使序章/首页 9 机位 SxS 重回精确 **`0.0%`**。
  - `harbor.ts` 支持四城区 `(x, z, yaw)` 独立朝向切换、旋转后 3D 地面 `pick()`、`stops`/`山海`/`follow`/`travel()` 坐标旋转与 `0.284×` 全城鸟瞰（居中 `(1, 0.48, -1)`）；`map.ts` 替换为简洁 C 形环湾小地图徽章。
- [x] **单测、GPU 校验与 SxS 回归全绿（`tests.mjs` / `bigmap-x44-check.mjs` / `district-identity-x43-check.mjs`）**：
  - `npm test` **`111/111 PASS`**（新增 `x1.45` 非共线三角面积 `> 250`、间距 `>= 30`、中心海湾与 360° 东水道、4 套异构 `districtBackdrop` 签名校验）。
  - `npm run build` **PASS**：**`dist/index.html` `3,699,297 B`**（`gzip -9c` **`1,717,516 B`**，Vite gzip **`1,721.40 kB`**，SHA-256 `9cf1484ee24913f75869e421900b791d6716d9a12199812455fadcf97693982e`；`PortSim-1.8.0.zip` **`1,722,263 B`**，SHA-256 `26c17e91f578e05e8d7959e7cf84ecf21070f0abd77cf90a5364a982fb02de55`，`unzip -l` 仅含 `index.html`）。
  - `bigmap-x44-check.mjs` **PASS**：`zoom = 0.284`、`spreadX = 416px`、`spreadY = 285px`（`旧港 (634,243)` / `学园湾 (994,268)` / `南岸 (682,469)` / `东堤 (1050,528)`，零重叠），实时建造 `旧港1座 / 学园湾1座 / 南岸1座 / 东堤2座`、顺滑飞掠与旋转地面直点、序章隔离、`390×844` / `320×640` 零溢出零重叠；`district-identity-x43-check.mjs` **PASS**（6 组中央港区裁剪差异 `> 12` 达 **`85.52%–92.03%`**，`> 8` 达 **`90.16%–94.88%`**）。
  - Radeon 780M `npm run verify:fast` **`5/5 PASS`（`185.2 s`）**；`districts.mjs`、`shop-check.mjs`、`placement-check.mjs`、`bubbles-check.mjs`、`finale-check.mjs`（隔海三城新坐标 `(-67.5,-58.2)` / `(22.6,61)` / `(75.8,5.8)`）全部 **PASS**，根目录无残留 PNG。
  - 9 机位同后端无头 SxS（首页与序章 `area === -1`，vs `.sxs/before`）：**全部 9 机位精确 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`、`size_mismatch: 0.0`**。
  - 预览服务 `:18826` 已确认 `HTTP/1.1 200 OK` + `Content-Encoding: gzip`（`1,721,400 B`）。

### 上一轮完成状态（`1.8.0-x1.44`：四城区无缝海岸大地图、全城总览与顺滑飞掠切区 · 方案 B 阶段 1）

- [x] **西→东无缝连续海岸线地形与跨区衔接（`relief.ts` / `structures.ts` / `coast.ts` / `architecture.ts` / `models.ts`）**：保留 `elevation()` 不变；新增 `WARD_X = [-36, -12, 12, 36]`、`nearestWard()`、`elevationCity()`（四区高度场自然拼接并渐变收束北麓山体 `z < -13.2` 至 `-21.6`）、`shorelineCity()`（`area === 99`，统一 `132×44` 网格与 `449×161` 海岸掩码）及 `interWardConnectors()`（西山隧道、清河木拱桥引道、海岬滨海绿廊、内湾箱梁栈桥 `z = -2.37` 与东延高架）；高架桥跨改为 `spanHalf = 12` 首尾衔接不重叠（全程 128 单位铁路与往返列车）。
- [x] **四区真实玩家设施同屏渲染与单点光源护栏（`harbor.ts` / `finishes.ts` / `bounce.ts` / `shop.ts` / `street.ts` / `landmarks.ts` / `optics.ts` / `distant-cities.ts` / `distant-poses.ts` / `waterfront.ts` / `characters.ts`）**：拆分 `activeStage`（聚焦城区 `WARD_X[area]`）与 `cityStage`（同步挂载四城区 `cityWards[0..3]` 真实已建/升级/停机设施与邻区边缘光晕）；`BreakfastStreetHD` 仅挂载于当前聚焦城区（`NUM_POINT_LIGHTS === 1`、`shop=4`）；`bounceCenter` / `cityMap` 支持世界坐标偏移 GI 采样；加宽 `sea` 至 `360×320` 并按 `localX` 融合四区水色与浪涌；隔海三城外移至 `[-66..+66]×[-22..+22]` 以外（北辰城 `(-42, -35)`、星河洲 `(18.5, 33.5)`、晴沙港 `(74, 5.5)`）。
- [x] **全城总览鸟瞰、城区浮标与顺滑飞掠切区（`harbor.ts` / `governor.ts` / `shortcuts.ts` / `main.ts` / `game.ts` / `society.ts` / `map.ts` / `style.css`）**：标准局/多城区模式下解锁 `minZoom = 0.21`（支持滚轮、捏合、右栏 `全` 按钮 `data-birdseye` 与快捷键 `M`），鸟瞰时隐藏 12 枚小图钉与气泡并显示 4 枚带在建座数角标的可点击 `.ward-pill` 浮标（`z-index: 2` 不遮挡光照面板）；支持点击浮标、直接点击画布 3D 地面（`pick()` 返回 `100..103`）或左栏/键盘 `1–4` 顺滑 `flyTo`（`prefers-reduced-motion: reduce` 即时到位），并开放 `focus.x ∈ [-48, +48]` 自由拖拽；补齐 `viewScale` 动态 DOF/阴影视锥/`camBack` 与 **`cityCamInit` 守卫**（避免异步加载地标/早餐铺后把鸟瞰 `zoom` 重置回 `1`）；2D 兜底图补齐西/东延续标识；序章 `area === -1` 严格保持 `minZoom = 1`、隐藏 `全` 按钮与 `cityStage`。
- [x] **单测、GPU 校验与回归全绿（`tests.mjs` / `bigmap-x44-check.mjs` / `district-identity-x43-check.mjs` / `tools/verify-gpu.mjs`）**：
  - `npm test` **`111/111 PASS`**（`437.97 ms`，新增 `x1.44` 连续高度场、24 单位桥跨与 `M` 键校验）。
  - `npm run build` **PASS**：**`dist/index.html` `3,686,516 B`**（`gzip -9c` **`1,711,983 B`**，Vite gzip **`1,715.36 kB`**，SHA-256 `b01a66c1eada16d9acfeb83f4845760dc5c073afdf4d725eee1d036bb1fffc64`；`PortSim-1.8.0.zip` **`1,716,331 B`**，SHA-256 `3d341748413651a851979278d234deb8b2f4c0746c129985ef0b0e351312cea5`，`unzip -l` 仅含 `index.html`）。
  - `bigmap-x44-check.mjs` **PASS**（已加入 `verify-gpu.mjs` `full` 档）：清晨/夜晚鸟瞰（`zoom = 0.212`、四枚浮标西→东排序）、`M` 键跨区实时建造显示（`旧港1座 / 学园湾1座 / 南岸1座 / 东堤2座`）、`3-birdseye-built.png` 实机复核通过、顺滑飞掠与 3D 地面直点切区、序章隔离、`390×844` / `320×640` 零溢出。
  - `district-identity-x43-check.mjs` **PASS**：6 组中央港区 `[15%..85%]` 裁剪差异 `> 12` 提升至 **`79.84%–86.04%`**（`> 8` 为 **`85.24%–88.20%`**），全城区 `shop=4`、`3 -> 0` 往返与 `?landmarks=fail` / `?shop=fail` 通过。
  - Radeon 780M `npm run verify:fast` **`5/5 PASS`（`83.9 s`）**；`districts.mjs`、`shop-check.mjs`、`placement-check.mjs`、`bubbles-check.mjs`、`finale-check.mjs`（验证隔海三城新坐标）、`shutdown-check.mjs`、`foundry-treaty-check.mjs`、`epilogue-check.mjs` 全部 **PASS**，根目录无残留 PNG。
  - 9 机位同后端无头 SxS（vs `.sxs/before`）：**5 个机位精确 `0.0%`**（`ui-portrait` / `breakfast-street` / `crosswalk` / `harbor-dock` / `bay`），其余 4 个全景机位仅因 `360×320` 加宽海面网格浮点插值出现 **`changed_pct: 0.02%`、`mean_delta: 0.03`、`luma_diff: 0.0`、`size_mismatch: 0.0`**（零视觉回归）。
  - 预览服务 `:18826` 确认 `HTTP/1.1 200 OK` + `Content-Encoding: gzip`（`1,715,360 B`）。

### 上一轮完成状态（`1.8.0-x1.43`：四城区视觉辨识度重构）

- [x] **四套城区主题表与差异化水体/植被（`architecture.ts`）**：导出 `DISTRICT_THEMES`（`0` 旧港红砖工业母港 / `1` 学园湾入海清河铜顶学城 / `2` 南岸白沙暖湾榕树退台 / `3` 东堤跨海大桥风车智算港）、`districtWaterKind()`（`well`/`canal`/`quadPool`/`oasis`/`lagoon`/`mirror`）与 `districtTree()`；补齐 `glass = 0x416e7e` 常量。
- [x] **全部 8 处可建空地、公园、电站、早餐街北缘、海角灯塔与高架桥差异化（`architecture.ts` / `models.ts`）**：新增 `districtEmptyLot`、`districtBuiltPark`、`districtPowerPlant`、`districtShopsApron`、`districtHeadlandBeacon`、`districtViaduct`；修复 `well`（八角红砖井圈）、`oasis`（12 段珊瑚象牙椭圆池沿）与 `mirror`（深板岩围边）三处水面不被实心底座遮挡；`Landmark_Lighthouse` 仅在 `area === 0`、3 台风车仅在 `area === 3`、`Landmark_Pavilion` 仅在 `area === 2`、`Landmark_Power` 仅在 `area === 3` 挂载（`area === -1` 序章与首页 100% 保持原貌）；同步修复 `models.ts` `b === 0` 顶排集装箱在 `area === -1` 时误套 `cPalette[(a + 1) % 4]` 的回归。
- [x] **水域染色、矩形水体与南岸帆船 + 城区色条（`harbor.ts` / `governor.ts` / `style.css`）**：新增无径向裁切的 `rectWaterGeo`/`rectWaterMat` 与仅在南岸显现的双帆船 `southShoreSails`；按城区切换 `film.tint` 水色调并在离开 `area <= 0` 时调用 `clearLighthouseLandmark()`；`main[data-area="0..3"]` 为当前选中城区按钮增加 3px 主题色底线。
- [x] **2D 兜底图同步差异化（`map.ts`）**：当 `s.city` 存在时按城区切换海面波纹色、等轴外地标剪影（西山脊与红砖望塔 / 清河木桥 / 金色沙滩与遮阳伞 / 红钢斜拉桥与海上风车）、岸墙/道路/地块底色、吊机/集装箱色及四类电站轮廓；`!s.city` 保持完全不变。
- [x] **单测、GPU 校验与回归（`tests.mjs` / `district-identity-x43-check.mjs` / `tools/verify-gpu.mjs`）**：新增纯几何签名两两区分单测（`110/110 PASS`）与 Radeon 780M 校验脚本 `district-identity-x43-check.mjs`（已加入 `verify-gpu.mjs` `full` 档）。最终构建 **`dist/index.html` `3,670,014 B`**（`gzip -9c` **`1,706,066 B`**，Vite gzip **`1,709.64 kB`**，SHA-256 `4691965f0c2728faed145f696fc5240b439db15d4f9b10622e1bbe8ef7d95283`；`PortSim-1.8.0.zip` **`1,710,610 B`**，SHA-256 `9532bc6b9142028fff74fc5efae56280ebdb15dbbb69b46082b880b5c0cf0783`，`unzip -l` 仅含 `index.html`）；`district-identity-x43-check.mjs` **PASS**（6 组中央港区 `[15%..85%]` 裁剪差异 `> 12` 为 **`70.87%–78.76%`**，`shop=4`，地标门控与 `3 -> 0` 往返恢复灯塔、`?landmarks=fail` / `?shop=fail`、`320×640` / `390×844` 零溢出、2D 兜底 4 哈希互异）；`npm run verify:fast` **`5/5 PASS`（`181.2 s`）**；9 机位同后端无头 SxS（vs `.sxs/before`）**全部 9 机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`、`size_mismatch: 0.0`**（注：前序仅差 `area === -1` 顶排 3 只集装箱 1 行修复的构建上，`districts` / `shop-check` / `shutdown-check` / `foundry-treaty-check` / `epilogue-check` / `placement-check` / `bubbles-check` 7 项专项 GPU 回归亦已全绿）。

### 上一轮完成状态（`1.8.0-x1.42`：Package 1 + 2 移动端与发布加固、无障碍字幕、快捷键与跨端备份）

- [x] **双指捏合缩放与防跳变/防误触（`gestures.ts` / `harbor.ts`）**：纯函数 `computePinchZoom`（`1.0×–4.8×`）；多点触控中点锚定捏合，抬起单指时重锚不跳变，并设置 `260 ms` 防误点击保护窗口；为 `setPointerCapture` 补充异常容错。
- [x] **WebGL 上下文丢失恢复与二维降级（`daylight.ts` / `optics.ts` / `harbor.ts` / `main.ts`）**：`studioSky` 暴露 `.rebuild()` 重建 4 张 HDR PMREM 目标；`optics` 暴露 `.invalidate()` 刷新光学/反射/阴影贴图；丢失时暂停动画并弹出 `.webgl-guard-banner`，点击「切换二维简图」挂载全新 2D `<canvas>` 重绘并更新 `__PORTSIM_WEBGL_GUARD__.fallback2d = true`。
- [x] **顶层浮动自动口述字幕 `CC`（`voices.ts` / `audio.ts` / `index.html` / `style.css`）**：`#voiceCaption[popover="manual"]` 仅在音频播放时显现（`pointer-events: none`，零 `<button>`/`<img>`/`<aside>`），随进度分句切换；暂停菜单提供独立 `portsim-cc-v1` 开关。
- [x] **桌面端快捷键（`shortcuts.ts` / `main.ts` / `governor.ts` / `tutorial.ts`）**：纯函数 `resolveHarborKeyCommand` 支持 `1–4`、`R`、`H`/`0`、`+`/`=`、`-`/`_`、`V`、`L`、`Z`/`Ctrl+Z`/`Cmd+Z`、`Space`（无交互元素聚焦时）与 `?`，绝不劫持 `Tab`/`Escape` 与浏览器刷新/重做组合键，输入框与弹窗期间自动避让。
- [x] **零后端离线存档备份与跨端续玩（`save-transfer.ts` / `home.ts` / `main.ts` / `governor.ts`）**：支持 `PS1:<base64url>` 存档码与 `.json` 备份文件导出/导入，严格白名单与槽位校验，损坏数据零污染原 `localStorage`；同步在 `renderModeMenu()` 顶部增加入口（保留 6 个 `.sail` 模式）。
- [x] **分层硬件 GPU 校验脚本与全量文档同步（`tools/verify-gpu.mjs` / `package.json` / 6 份文档）**：新增 `npm run verify:fast`（5 套）与 `npm run verify:gpu`（21 套）；同步 `README.md`、`RELEASE_NOTES.md`、`docs/QUICK_REFERENCE.md`、`docs/PLAYTEST_KIT.md`、`PROGRESS.md`、`CHANGELOG.md` 至 `1.8.0-x1.42`（统一 `市长`/`周`/`箱` 与 14 段离线 MP3）。
- [x] **实机验证全绿**：`npm test` **`109/109 PASS`**；`npm run build` **PASS**（`dist/index.html` **`3,645,664 B`** / `gzip -9c` **`1,698,163 B`**，Vite gzip **`1,701.26 kB`**，SHA-256 `f45e134b560c2c319c896d16b7b157f5e6c5b12dc4e8b679edc1f5d8bbab18b5`；`PortSim-1.8.0.zip` **`1,702,468 B`**，SHA-256 `5906f1e5d32bc5dde878124162581f74203add7ad9c63b0a41e8e37bb11ae627`，`unzip -l` 仅含 `index.html`）；Radeon 780M `npm run verify:fast` **`5/5 PASS`（`131.0 s`）** + `CHECK_SHARE=1` `smoke.mjs` **PASS** + `social-compass-x36` / `crisis-prologue-theme-x37` / `finale-retro-x38` **PASS**（以及前序同构建 `polish-x30` / `portrait` / `coach-act-voice-x34` **PASS**）；9 机位同后端无头 SxS（vs `.sxs/before`）**全部 9 机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**。

### 上一轮完成状态（`1.8.0-x1.41`：精简冗余 UI 与直接自动口述）

- [x] **直接自动口述与冷启动手势兜底（`audio.ts` / `main.ts` / `governor.ts`）**：新增零 UI 的 `document.documentElement.dataset.activeVoice` 状态同步与一次性非关闭手势兜底（仅在浏览器拦截冷启动自动播放且未静音、非点击按钮/链接/`Escape` 时补播），进入序章与主线 `intro` 背景简报（含新游戏直跳、重开与暂停菜单重看）时直接自动播放林岚开场口述（`WELCOME_VOICE_ID = 100`）；关闭弹窗、跳转链接或静音立即中断。
- [x] **移除冗余语音与文字稿卡片（`tutorial.ts` / `narrative.ts`）**：从序章/主线开场简报、晋升简报及 `玩法指南` 中移除重复的 `.oral-story-card`（`听林岚口述故事背景` 按钮 + 折叠文字稿）；从引导卡 `.tutorial-coach` 移除 `🔊 听背景`（`coachStory`）与字幕条，仅保留 `[？指南]` 与 `[收起 ×]`；从第 7/14 周幕间扉页 `.act-chapter-card` 移除重复的 `.act-voice-row` 播放按钮栏（继续在扉页自动播报，并保留 `三幕纪事` 总览弹窗里的回听按钮）。
- [x] **精简开场与暂停菜单冗余入口（`main.ts` / `governor.ts`）**：移除序章/主线 `intro` 简报底部重复的 `📖 查看规则与指标图解` 按钮，开场简报仅保留唯一主按钮 `开始第 1 周 ›` / `出任市长`；暂停菜单中 `worldGuide` 文案改为 `🧭 玩法与指标指南`，与 `📖 重看故事背景` 职责清晰分离；清理已无用的 `.oral-transcript` 状态恢复及 `syncOralStoryDom` 引用。
- [x] **实机验证全绿**：`npm test` **`105/105 PASS`**（`0.34 s`）；`npm run build` **PASS**（`dist/index.html` **`3,621,466 B`**，Vite gzip **`1,691.18 kB`**，SHA-256 `aa06b2f20677a2d79ccc1e1375662d2fbe33a1a573f5102db69946da6123cecb`；`PortSim-1.8.0.zip` SHA-256 `3fab91c423e01e246ca7d35176ca3d10fb3eaa967bdf231f28e0b0e0342b0be9`）；Radeon 780M GPU 回归 `tutorial-check` / `coach-act-voice-x34-check` / `polish-x30-check` / `home-check` / `social-compass-x36-check` / `crisis-prologue-theme-x37-check` / `finale-retro-x38-check` 及 `:18826` HTTP 首页点击 `▶ 新游戏` / `二十周标准局` 自动口述校验全绿；9 机位 SxS（vs `.sxs/before`）**全部 9 机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**；`:18826` 预览服务 `HTTP 200 OK`。

### 上一轮完成状态（`1.8.0-x1.40`：全流程试玩 UI 与玩法清晰度打磨）

- [x] **修复桌面端弹窗 `<section>` `100dvh` 空白拉伸 Bug（`style.css`）**：将 6 处视口级 `section` 选择器收窄为 `main > section` / `.replaying > section` 等直接子代选择器，彻底消除 `<dialog>` 内 `.social-diagnosis` / `.social-compass` / `.crisis-dilemma` 等卡片被拉成整屏空白的问题。
- [x] **行动优先弹窗层级（`council-view.ts` / `sociology.ts` / `governor.ts` / `style.css`）**：`市民听证会` 将老周/阿棠/林岚的头像请愿原话与答复按钮置顶，AI 症候诊断下移至请愿卡片之后（无请愿时置顶）；`市政法典` 启用 `compact` 形态罗盘并精简 `.sd-calm-copy`，首屏直接可见法典流派与开关按钮。
- [x] **法典显式开关胶囊（`governor.ts` / `style.css`）**：为每条法典按钮增加右对齐 `✓ 已启用` / `○ 未启用` 胶囊视觉反馈，避免玩家误触反选关闭已颁布政策。
- [x] **左栏工具层级、提示圆点与《谁能开厂》前置（`governor.ts` / `style.css`）**：按 `gov-core` / `gov-pact` / `gov-ref` 区分核心操作与查阅入口，为待分配算力与协定窗口增加零占位 `.has-cue` 角标圆点，并在 `算力调度` 中将 `⚓ 《谁能开厂》配额与学徒试船` 前置到 `AI 委托` 上方。
- [x] **序章终局去重按钮（`main.ts`）**：保留主入口 `进入主线 · 二十周标准局（四港区） ›`，将次级按钮文案改为 `选择其他模式`（保留 `data-id="modes"`）。
- [x] **修复主线第 4 周新手引导条误报（`tutorial.ts` / `governor.ts`）**：`computeStandardCoachStep` 新增可选参数 `blockedReason`，准确区分 `危机提案到案 → 本周提案`、`预算超支` 与 `供给不足`。
- [x] **算力调度微提示、`科研` 机制透明化与建后发现气泡（`governor.ts` / `build-coach.ts` / `inspector.ts` / `bubbles.ts` / `style.css`）**：六大算力部门行内显示实时效果提示（`-` / `+` 按钮保持水平对齐）；在 `技术突破` 与 `算力明细` 说明科研值 `每 3 点转 +1 周财政 · 降技术阶层托管票`；在 `bubbles.ts` 建后分支新增 `ai-tech6-traffic` / `ai-idle-compute` / `ai-foundry-discover` / `ai-trade-discover` 四枚只读引导气泡。
- [x] **《昂贵的自由》动态无矛盾回溯文案（`sociology.ts`）**：当本局已启用《全民分红》或《居民持股》且公投选择「分区共存」或「否决协议」时，回溯卡片动态反映实际施政选择，不再建议重复颁布已开启法典。
- [x] **实机验证全绿**：`npm test` **`105/105 PASS`**（`0.37 s`）；`npm run build` **PASS**（`dist/index.html` **`3,623,714 B`** / `gzip -9c` **`1,690,468 B`**，Vite gzip **`1,693.59 kB`**，SHA-256 `b9061806379065ea79728f2807878e74a7c647b32c2fdb29f2f95c70e94bb63f`；`PortSim-1.8.0.zip` **`1,694,836 B`**，SHA-256 `655bbd711f412729140223880d468ca01682fdeb2d675121db28868ebbbbba3f`）；Radeon 780M GPU 回归 `home-check` / `tutorial-check` / `bubbles-check` / `coach-act-voice-x34` / `social-compass-x36` / `crisis-prologue-theme-x37` / `finale-retro-x38` + 6 周双线与 20 周标准局全流程全绿；9 机位 SxS（vs `.sxs/before`）**全部 9 机位 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`**；`:18826` 预览服务 `HTTP 200 OK`。

### 此前已完成里程碑（`1.8.0-x1.26–x1.39` 及 `1.0.0-rc2`）

- [x] **TapTap H5 容器合规加固与匿名首发物料包（`x1.39`）**：升级 `index.html` 视口与描述、检测 `window.tap` 隐藏挑战链接、产出 `PortSim-TapTap-XHS-Kit.zip` 及 `:18826/kit/` 画廊。

- [x] **终局社会演化答卷卡与公投四路平行回溯对比（`x1.38`）**：在公投前/终局/非旧档尾声补齐演化轨迹、危机立场、四大法典流派及四路 `morning()` 清晨对比。

- [x] **五次危机时代两难推演与六周序章时代追问卡（`x1.37`）**：补齐第 4/8/11/14/17 周六阶层立场推演卡、六周序章平行反差时代追问与回放单行对照。

- [x] **AI 社会症候诊断、四大治港流派与实时社会形态罗盘（`x1.36`）**：新增 `sociology.ts` 投影 6 大文明演化形态、4 大自动化社会症候与带副作用一键处方签及 4 大治港流派分组法典。

- [x] **方案 1 · 货运 `批 → 箱` 与产值/就业因果链（`x1.35`）**：全局货运量词统一为 `箱`，显性亮出「货运（箱）→ 产值 / 拨款」与「在岗就业 → 收入 / 消费 → 民生留灯」。

- [x] **科技突破 & 市政法典利弊分析 + 幕间旁白（`x1.34`）**：`#buildAnalysisDialog.kind-tech`（零遮挡 12 针脚）+ 主线 `市政法典` 内联 `.law-analysis-card`（实时托管意愿变化）+ 第 7/14 周两段百炼 `cosyvoice-v3-flash` 幕间旁白自动播报。

- [x] **教学建造利弊与机制分析弹窗（`x1.33`）**：序章/主线建造后弹出 `#buildAnalysisDialog`（评级、利、弊、机制、一键撤销与独立静音键 `portsim-build-coach-v1`）及标准局 `施工预览` 速判卡片。

- [x] **冷峻史诗「市长」主线与三幕纪事（`x1.32`）**：全项目称谓统一 `市长`，新增 `narrative.ts` 三幕时间轴、第 7/14 周转场扉页与危机倒计时条，仅重录 `welcome_harbor`（`28.54 s`）。

- [x] **本地无损母版直出 Retina 高清包（`x1.31`）**：`tools/visual/repack_retina_art.py` 直出 `15` 张 `800×450` 横幅与 `6` 张 `256×256` 头像，保留 `INTRO_HERO_BANNER`（`960×600`）。

- [x] **手感音景、序章晋升回响与四区一屏调度（`x1.30`）**：修复 17 处转义引号；升级 Web Audio 海港拟音与微旋律（`portsim-music-v1`）、建造浮字/涟漪/出港条、序章路线回响晋升简报（`portsim-prologue-grad-v1`）、顶栏指标点按明细与四区设施一屏启停。

- [x] **Retina 开场插画与周制时间尺度（`x1.29`）**：`960×600` `02.png` 主图 + 全游戏升级为「周」制 + 重录 `welcome_harbor`。

- [x] **纯净主菜单与新游戏故事简报（`x1.28`）**：移除首页内联口述条，点击 `▶ 新游戏` 后弹出故事背景简报并支持暂停菜单重看。

### 此前已完成里程碑（`1.8.0-x1.26–x1.27` 及 `1.0.0-rc2`）

- [x] **经典极简主菜单（`x1.27`）**：隐藏顶栏 `航程目录`，去术语化为 `选择模式 / 返回主菜单`，新增 `fresh=1` 支持从第 1 天干净重开。

### 此前已完成里程碑（`1.8.0-x1.26` 及 `1.0.0-rc2`）

- [x] **极简引导降噪（`x1.26`）**：六天序章 `1/5–5/5` 与二十日标准局 `1/4–4/4` 精简为单呼吸动作指令，序章手机画布提升至 `440 px` / `256 px`，标准局第 1–2 天启用 `data-calm-hud="1"`。

### 此前已冻结里程碑（`1.0.0-rc2 / 1.8.0-x1.21–x1.25`）

- [x] **轻文字口述叙事与字幕（`x1.21`）**：`28.7 s` 林岚背景口述 + 实时分句字幕 + 折起文字稿。
- [x] **专项 A ·「看得见的命运」（`x1.22`）**：3 秒战报、`🎥 去街上看这一幕`（`返回战报`）、全程托管风向微反馈、公投双原声交锋。
- [x] **专项 B ·「一眼爽快」（`x1.23`）**：规则精确选址微角标、零重烘 3D 悬停弧线、跨区「试放」透视一键预览、地块菜单 `✦` 标签与 `320×640` 零重叠排版。
- [x] **专项 C · 双轨气泡联动（`x1.24`）**：只读 AI 提案气泡 + 街头微气泡、三档防重叠 SVG 虚线引线（`data-cmd="bubble0|1"`）、一键直达与 `今日规划` `L0–L5` 发言人/代价说明。

---

## 3. 自动化测试与性能基线汇总（`1.8.0-x1.56` · 基于 `v1.0.0-rc3`）

| 验证项 | 运行环境 | 结果 | 关键指标 / 产物 |
| --- | --- | :---: | --- |
| `npm test` | Node `24.22.3` | **PASS (`141/141`)** | `577.7 ms`（新增 `x1.56` 语音兜底懒加载接口与 4 枚 PWA/OG PNG IHDR 尺寸校验） |
| 离线单文件构建 (`npm run build`) | Node `24.22.3` | **PASS** | `dist/index.html` **`4,496,973 B`**（Vite gzip **`1,995.42 kB`**，SHA-256 `53da475c9659b7c948c9edf3bf5615ba9a9a876a82e02876b65304e715a8c75d`）；`PortSim-1.8.0.zip` **`4,686,910 B`**（SHA-256 `7eeb4115f49ba88153250bee3d815bd62581a5d7ef13df181ba6c6d9adcfd08c`） |
| 线上流式分包 (`npm run build:web`) | Node `24.22.3` | **PASS** | `dist-web/index.html` **`4.92 kB`**（gzip `2.31 kB`）、首屏 JS **`1,407.84 kB`**（较 `rc3` `-1,292 kB`）+ 22 个哈希 `.webp` + 按需懒加载 `voices-inline` (`459.33 kB`) + 4 个哈希 `.glb` + 16 段 `128kbps` MP3 + `manifest.webmanifest` / `sw.js` / 4 枚 PNG |
| `rc3-release-x55-check` / `verify:fast` / 分享与语音 | Radeon 780M (`DISPLAY=:0`) | **PASS** | `lazyInline=ok`、`swOffline=ok`、`verify:fast` **`5/5`（`210.1 s`）**、`CHECK_SHARE=1 smoke` & `forensic-voice-check` 全绿 |
| 干净 GPU 性能基准 (`.sxs/bench-x55.json`) | Radeon 780M (`DISPLAY=:0`) | **PASS** | 零额外贴图显存（`33.89 / 52.51 / 73.70 / 96.99 / 36.22 MB`）；`wallToInteractiveMs 3,116 ms`、`firstWebglDrawMs 319 ms`、`jsHeapMB 48.07 MB`；`节能 24.8 / 均衡 49.1 / 高画质 62.0 / 极致全景 54.3 / 极致早餐街 73.0 / 手机竖屏 50.5 FPS` |

> 注：旧历史对照脚本 `families.mjs` / `resilience.mjs` / `walks.mjs` 依赖交接包外缺失的 `.sxs/{families,resilience,walk}/v13..v16.html` 基线快照，本机无法直接执行。`320×640` 视口下 `.build-lens-bar` 末端的 `清除` 按钮通过 `overflow-x: auto` 横向滚动容纳（页面零溢出，且再次点击当前激活筹码即可清除）。

---

## 4. `v1.0.0` 正式版（GA）放行门槛（Milestone F）

1. **5 人真人双盲判读**：执行 [docs/PLAYTEST_KIT.md](docs/PLAYTEST_KIT.md) Part A（使用已生成的 `.local/playtest/three-mornings-blind-sheet.png`）。
2. **新手首玩理解与节奏校准**：完成 Part B（六周序章 `3–5 min`、二十周标准局 `15–20 min`）。
3. **多平台与移动端 10 分钟真机压测**：完成 Part C（macOS/iOS/Android/内置 WebView 温升发热、看门狗降档、双指捏合、WebGL 恢复、`PS1:` 往返及全部 **16 段离线 `Qwen3-TTS` MP3** + 浮动字幕 `CC`）。

---

## 5. 当前里程碑总览与后续规划

**`GDD.md` 第 02–09 节与第 11–14 节（远期一至五）、马蹄形环湾大地图、五大游戏性支柱、G1–G5 玩法跃迁、Milestone A 现场证物去弹窗化、Milestone B 第四幕《潮汐之后》及 Milestones C/D/E（`1.8.0-x1.55` / `v1.0.0-rc3`）均已实现并实机验收通过！**

后续规划（**Milestone F `v1.0.0` GA → Milestone G `v1.0.1` 流式瘦身与 CI/PWA → Milestone H `v1.1` 第四幕原声补完 → Milestone I `v1.2` 只读海湾快照与主线海报 → Milestone J `v1.3–v2.0` 多语言/性能/多平台发行**）详见 [ROADMAP.md](ROADMAP.md) 第四节。
