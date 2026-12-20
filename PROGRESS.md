# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-20`  
> 当前版本：**`1.8.0-x1.22`（基于本地标签 `v1.0.0-rc1`，已完成专项 A「看得见的命运」剧场化叙事包）**（已完成阶段三任务 A–D、画质冲顶 `1.8.0-x1.6/x1.7`、**`GDD.md` 第 14 节远期一至五全部 `5/5` 闭环**、**`12.2 / 13.1` 五次危机完整取证链与甲乙街电梯反例**、**实时三维首页航程大厅 + 轻文字图文指南 + 口述故事背景与实时字幕 + 3 秒精简战报与一键切镜现场**、**百炼 6 头像 + 9 事件/公投横幅 + 6 街头尾声插画 + 12 段 `cosyvoice-v3-flash` 离线语音（6 取证 + `28.7 s` 背景口述 + 3 三户自述 + 2 第 20 天公投交锋）**、**远景隔海三城 3D 天际线**、**微距红砖/混凝土/烤漆精准掩码** 及 **发布说明/速查卡/外部试玩验收包**）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（`1.8.0-x1.22`：专项 A ·「看得见的命运」剧场化叙事包）

- [x] **3 秒精简战报与焦点卡（`theatre.ts` / `governor.ts` / `style.css`）**：将标准局 `report` 从 8 段堆叠表单升级为「双目标进度条 + 单张街头焦点卡（搬迁 > 罢工 > 夜班变局 > 灾情 > 清晨街角）+ 1 行可点击三户结余胶囊 + 1 行明日预告」，完整保留 `[9, 12, 15, 18]` 回访卡、船坞回访、续约窗口、听证入口与 `/昨日灾情/` 兜底条。
- [x] **`🎥 去街上看这一幕` 一键切镜跟随（`walks.ts` / `follow.ts` / `governor.ts`）**：`Walk` 新增可选 `returnLabel` 与 `initialPhase`；从日报焦点卡直达 3D 实时街景跟踪（搬迁/罢工/夜班变局/灾后现场），顶栏按钮切为 **`返回战报`** 并无缝回到日报弹窗。
- [x] **全程《摇篮协议》托管风向微反馈（`theatre.ts` / `governor.ts`）**：`computeCustodyPulse` 以只读方式在战报卡（前日涨跌 + 变动最大群体 + 分区准备 3 胶囊）、`市政法典`（开关实时变化）、`算力调度`（标明 AI 委托 `+5%/级`）及危机提案弹窗中持续展示托管意愿。
- [x] **第 20 天公投正反双原声交锋（`tools/visual/gen_voices.py` / `voices.ts` / `theatre.ts`）**：合成 `vote_oldzhou`（`longanyun_v3`，`4.92 s` / `9,840 B`）与 `vote_passenger`（`longyumi_v3`，`3.31 s` / `6,624 B`）（`index: 104..105`），渲染 `.vote-duel` 对峙卡片，支持互斥播停及表决/关窗/静音瞬时截停。

---

## 2. 自动化测试验收结果（`1.8.0-x1.22`）

| 测试项 | 运行环境 | 结果 | 耗时 / 指标 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (87/87)** | 0.29 s | 新增 3 项（公投双原声、焦点卡优先级与灾情兜底、托管风向只读追踪） |
| `npm run build` | Node `24.22.3` | **PASS** | 1.19 s | `dist/index.html` **`2,916,220 B`** / gzip **`1,225,148 B`**（`+36,057 B`）；`PortSim-1.8.0.zip` **`1,225,247 B`** 仅含 `index.html` |
| `theatre-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 精简战报、`witness0`/`witnessMove0` 与 `返回战报`、法典/调度实时反馈、双公投 MP3 解码（`4.92/3.31 s`）、互斥播停及 `320×640` 零溢出 |
| 8 套核心 GPU 回归 | Radeon 780M (`DISPLAY=:0`) | **PASS (8/8)** | — | `standard` / `shutdown-check` / `forensic-voice-check` / `foundry-treaty-check` / `finale-check` / `tutorial-check` / `home-check` / `smoke` 全绿 |
| 9 机位 SxS 对照 | Radeon 780M (`DISPLAY=:0`) | **PASS** | 9 机位 | **全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**（仅 `ui-portrait` `25.19%` 体现 `x1.21` 轻文字首页） |

> 注：旧历史对照脚本 `families.mjs` / `resilience.mjs` / `walks.mjs` 依赖交接包外缺失的 `.sxs/{families,resilience,walk}/v13..v16.html` 基线快照，本机无法直接执行。

---

## 3. 尚未解决的问题（`1.0` 正式版放行门槛）

1. **5 人真人双盲判读**：执行 `docs/PLAYTEST_KIT.md` Part A（对应 `three-mornings-blind-sheet.png`）。
2. **新手首玩理解与节奏校准**：完成 Part B（六天序章 `3–5 min`、标准局 `15–20 min`）。
3. **多平台与移动端 10 分钟真机压测**：完成 Part C（macOS/iOS/Android/内置 WebView 发热、看门狗降档与 10 段离线 MP3）。

---

## 4. 当前里程碑总览

**`GDD.md` 第 09 节（A–D）、第 14 节（远期一至五）、实时三维首页大厅、百炼 6 头像 + 9 横幅及远景隔海三城 3D 天际线均已全部实现并实机验收通过！**
