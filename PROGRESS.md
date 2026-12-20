# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-20`  
> 当前版本：**`1.8.0-x1.21`（基于本地标签 `v1.0.0-rc1`，新增口述故事背景播放器、实时分句字幕与低文字新手引导）**（已完成阶段三任务 A–D、画质冲顶 `1.8.0-x1.6/x1.7`、**`GDD.md` 第 14 节远期一至五全部 `5/5` 闭环**、**`12.2 / 13.1` 五次危机完整取证链与甲乙街电梯反例**、**实时三维首页航程大厅 + 轻文字图文指南 + 六航程对比表 + 双模式交互式教学引导**、**百炼 6 头像 + 9 事件/公投横幅 + 6 街头尾声插画 + 10 段 `cosyvoice-v3-flash` 离线语音（6 段取证 + `28.7 s` 故事背景口述 + 3 段三户自述）**、**远景隔海三城 3D 天际线**、**微距红砖/混凝土/烤漆精准掩码** 及 **发布说明/速查卡/外部试玩验收包**）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（`1.8.0-x1.21`：口述故事背景、实时字幕与低文字新手引导）

- [x] **百炼 `cosyvoice-v3-flash` 背景故事口述（`tools/visual/gen_voices.py` / `voices.ts`）**：修复 `welcome_harbor` 文本变更缓存失效问题，重新合成 `28.7 s` 温暖口述（`longanli_v3`、`maxDb=-4.1 dB`、`24 kHz 16 kbps` 单声道 MP3、`57,408 B` / Base64 `76,567` 字符），涵盖清晨五点半老周与阿棠、无人码头与外城算力冲击、第 20 天 AI 托管公投与执政官双底线；导出 `ORAL_STORY_CUES`、`oralStoryCueAt` 与零闪烁 `syncOralStoryDom`。
- [x] **音频播放进度回调（`audio.ts`）**：新增 `voiceProgress()` 与 `ontimeupdate` 进度钩子，驱动字幕与进度条同步更新并在停播/出错/结束时清理。
- [x] **全入口去长文 & 一键听背景（`tutorial.ts` / `home.ts` / `main.ts` / `governor.ts` / `style.css`）**：
  - **首页航程大厅**：移除 4 行长段落，替换为林岚圆形头像 + **`🔊 听林岚口述故事背景（29s）`** 按钮（`data-home-act="storyVoice"`）+ 实时字幕/进度条 + 单行双底线提示条；从首页开听后再点「📖 图解指南」可无缝接力播放。
  - **图解指南弹窗 & 二十日标准局首日 `intro`**：移除成段文字墙，改为「一、三句话看懂背景与底线」视觉条 + 折起 `<details class="oral-transcript">` 文字稿兜底（重绘保留展开态）；精简四大指标/每日三步/三户简介文案；`mode === 0` 移除重复 `recap`/`portraitQuote` 段落。
  - **局内新手引导条**：内置 **`🔊 听背景`** / **`⏹ 停止`** 按钮（`coachStory`，与弹窗 `playWelcome` 解耦不冲突）及实时字幕条。
- [x] **发行校验同步**：更新 `RELEASE_NOTES.md` 与 `docs/PLAYTEST_KIT.md` 产物 SHA-256 及 `welcome_harbor` 参数。

---

## 2. 自动化测试验收结果（`1.8.0-x1.21`）

| 测试项 | 运行环境 | 结果 | 耗时 / 指标 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (84/84)** | 0.28 s | 含口述音频体积/分句字幕/首页与引导条解耦/`oral-transcript` 单测 |
| `npm run build` | Node `24.22.3` | **PASS** | 1.17 s | `dist/index.html` **`2,880,163 B`** / gzip **`1,207,375 B`**（`+49,563 B`）；`PortSim-1.8.0.zip` **`1,207,516 B`** 仅含 `index.html` |
| `tutorial-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 首页一键口述+字幕、图解折叠文字稿与开态保留、4 段 MP3 解码（`28.7 / 8.69 / 8.35 / 9.84 s`）、引导条 `coachStory`、三视口 6 标题全单行零溢出（`390×844` 画布 `391/420px`、`320×640` `200/242px`） |
| `home-check` / `smoke` / `standard` / `finale-check` / `forensic-voice-check` | Radeon 780M (`DISPLAY=:0`) | **PASS (5/5)** | — | 实时首页、双路线、20 日标准局（`seed=42`）、远景三城横幅、6/6 取证原声解码全部通过 |
| 9 机位 SxS 对照 | Radeon 780M (`DISPLAY=:0`) | **PASS** | 9 机位 | **全部 8 个三维机位 `changed_pct: 0.0`、`luma_diff: 0.0`**；仅 `ui-portrait` 体现新版轻文字首页 |

---

## 3. 尚未解决的问题（`1.0` 正式版放行门槛）

1. **5 人真人双盲判读**：执行 `docs/PLAYTEST_KIT.md` Part A（对应 `three-mornings-blind-sheet.png`）。
2. **新手首玩理解与节奏校准**：完成 Part B（六天序章 `3–5 min`、标准局 `15–20 min`）。
3. **多平台与移动端 10 分钟真机压测**：完成 Part C（macOS/iOS/Android/内置 WebView 发热、看门狗降档与 10 段离线 MP3）。

---

## 4. 当前里程碑总览

**`GDD.md` 第 09 节（A–D）、第 14 节（远期一至五）、实时三维首页大厅、百炼 6 头像 + 9 横幅及远景隔海三城 3D 天际线均已全部实现并实机验收通过！**
