# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-20`  
> 当前版本：**`1.8.0-x1.23`（基于本地标签 `v1.0.0-rc1`，已完成专项 B「一眼爽快」地图选址直觉角标与正交邻接连线）**（已完成阶段三任务 A–D、画质冲顶 `1.8.0-x1.6/x1.7`、**`GDD.md` 第 14 节远期一至五全部 `5/5` 闭环**、**`12.2 / 13.1` 五次危机完整取证链与甲乙街电梯反例**、**实时三维首页航程大厅 + 轻文字图文指南 + 口述故事背景与实时字幕 + 3 秒精简战报与一键切镜现场 + 地图选址直觉角标/试放透视与零重烘悬停弧线**、**百炼 6 头像 + 9 事件/公投横幅 + 6 街头尾声插画 + 12 段 `cosyvoice-v3-flash` 离线语音（6 取证 + `28.7 s` 背景口述 + 3 三户自述 + 2 第 20 天公投交锋）**、**远景隔海三城 3D 天际线**、**微距红砖/混凝土/烤漆精准掩码** 及 **发布说明/速查卡/外部试玩验收包**）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（`1.8.0-x1.23`：专项 B ·「一眼爽快」地图选址直觉角标与正交邻接连线）

- [x] **规则精确的纯函数选址评估器（`placement.ts` / `game.ts`）**：在 `State` 类型新增仅视图层可选字段（`pinHints`、`hintLinks`、`hoverLinks`），完全不修改 `start()` 与序列化存档 JSON；实现 `evaluateProloguePlacement` / `attachPrologueHints`（六天序章 `+3批+1店`、`+3批`、`+1店`、`+5批`、`+12电`）与 `evaluateStandardLotOption` / `evaluateStandardPlacement`（港运不双算、三连集群 `+3/+9算`、河岸 `省2/3电`、沙湾 `+4民/+6消`、第 10 天 `防洪`、山坡 `坡-20/免坡`、桥头 `+2批`、工厂 `+24产`、创意社区与医院 `可离线`）。
- [x] **零重烘 3D 悬停弧线与统一角标（`harbor.ts` / `map.ts`）**：新增委托式 `pointerover`/`pointerout` 悬停监听，仅重建去重后的 3D 贝塞尔连线（`${source}-${tIdx}`）并重绘一帧，不改 `lot.key`、不触发 3D 几何重建或 AO 烘焙；`pinLabel()` 统一兼容标准局（`layer === 0 && !mark`，保留 `dataMark`/`layer6`/`layer7`）与六天序章；同步补齐 `map.ts` 二维降级角标胶囊。
- [x] **跨区保留「试放」条与地块内联 `✦` 标签（`main.ts` / `governor.ts` / `style.css`）**：六天序章于 `draw()` 内浅拷贝挂接提示；标准局新增单行紧凑 `.build-lens-bar`（`算力站 / 集市 / 公园 / 住宅 / 研究院 / 清除`），切换 `area0..3` 保留试放并在建造/换日/看街/切图层/重开时自动归位；激活试放点击可建空地**一键直达 `施工预览`**并亮起 3D `hintLinks`；未试放打开地块菜单时在按钮内显示 `✦` 实效标签；针对 `320×640` 将小屏角标微调至 `margin-top: -7px` / `15px` 高，消除 `8:住宅` 与 `9:+3批+4薪` 的 5×9 px 角部重叠。

---

## 2. 自动化测试验收结果（`1.8.0-x1.23`）

| 测试项 | 运行环境 | 结果 | 耗时 / 指标 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (89/89)** | 0.29 s | 新增 2 项（六天序章零侵入提示、标准局规则精确对齐与港运不双算） |
| `npm run build` | Node `24.22.3` | **PASS** | 1.22 s | `dist/index.html` **`2,926,519 B`** / gzip **`1,229,027 B`**（`+10,299 B`）；`PortSim-1.8.0.zip` **`1,229,168 B`** 仅含 `index.html` |
| `placement-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 序章角标与悬停双色连线、存档零污染、标准局 `试放` 跨区至学园湾（`省2电`）、一键直达施工预览、南岸沙湾 `✦` 标签、`390×844`（`392px`）与 `320×640`（`214px`）12 图钉零重叠 |
| 10 套核心 GPU 回归 | Radeon 780M (`DISPLAY=:0`) | **PASS (10/10)** | — | `theatre-check` / `tutorial-check` / `home-check` / `standard` / `smoke` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `finale-check` / `districts` 全绿 |
| 9 机位 SxS 对照 | Radeon 780M (`DISPLAY=:0`) | **PASS** | 9 机位 | **全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `25.19%` 体现 `x1.21` 轻文字首页） |

> 注：旧历史对照脚本 `families.mjs` / `resilience.mjs` / `walks.mjs` 依赖交接包外缺失的 `.sxs/{families,resilience,walk}/v13..v16.html` 基线快照，本机无法直接执行。`320×640` 视口下 `.build-lens-bar` 末端的 `清除` 按钮通过 `overflow-x: auto` 横向滚动容纳（页面零溢出，且再次点击当前激活筹码即可清除）。

---

## 3. 尚未解决的问题（`1.0` 正式版放行门槛）

1. **5 人真人双盲判读**：执行 `docs/PLAYTEST_KIT.md` Part A（对应 `three-mornings-blind-sheet.png`）。
2. **新手首玩理解与节奏校准**：完成 Part B（六天序章 `3–5 min`、标准局 `15–20 min`）。
3. **多平台与移动端 10 分钟真机压测**：完成 Part C（macOS/iOS/Android/内置 WebView 发热、看门狗降档与 10 段离线 MP3）。

---

## 4. 当前里程碑总览

**`GDD.md` 第 09 节（A–D）、第 14 节（远期一至五）、实时三维首页大厅、百炼 6 头像 + 9 横幅及远景隔海三城 3D 天际线均已全部实现并实机验收通过！**
