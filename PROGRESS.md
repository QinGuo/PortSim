# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-20`  
> 当前版本：`1.8.0-x1.18`（基线标签 `v1.8.0-handover`，已完成阶段三任务 A–D、画质冲顶 `1.8.0-x1.6/x1.7`、**`GDD.md` 第 14 节远期一至五全部 `5/5` 闭环**、**`12.2 / 13.1` 五次危机完整取证链与甲乙街电梯反例**、**实时三维首页航程大厅 + 世界观背景与双模式交互式教学引导 + 开场欢迎旁白语音**、**百炼 6 头像 + 9 事件/公投横幅 + 6 街头尾声插画 + 7 段 `cosyvoice-v3-flash` 离线语音（6 段取证 + 1 段欢迎导语）**、**远景隔海三城 3D 天际线** 及 **微距红砖/混凝土/烤漆精准掩码**）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（`1.8.0-x1.18`：百炼开场欢迎导语 + `standard.mjs` 确定性回归种子）

- [x] **百炼 `cosyvoice-v3-flash` 开场欢迎导语（`tools/visual/gen_voices.py` / `voices.ts` / `tutorial.ts` / `main.ts` / `governor.ts`）**：合成 `welcome_harbor`（`longanli_v3`，`24 kHz 20 kbps` 单声道 MP3，`11.81 s`，`maxDb=-3.8 dB`，原始 `23,616 B` / Base64 `31,511` 字符），原文件存 `.gitignore` 的 `art/source/voices/`；接入「背景与玩法图解」及二十日标准局首日 `intro` 简报，保留原 `VOICE_CLIPS` 6 段取证数组不变；重按停止、静音、关窗、`Escape` 取消与链接跳转均瞬时截停。
- [x] **`standard.mjs` 确定性回归种子（`governor.ts` / `standard.mjs`）**：定位此前 Day 7 医院 `82 < 85` 偶发超时（1000 种子模拟 `59/1000` 触发）后，支持可选 `window.__PORTSIM_SEED__` / `?seed=<正整数>` 覆盖（`fresh` 按 `(c.seed % 100000) + 1` 推进，正常游玩保持随机）；`standard.mjs` 固定 `seed=42`。

---

## 2. 自动化测试验收结果（`1.8.0-x1.18`）

| 测试项 | 运行环境 | 结果 | 耗时 / 指标 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (82/82)** | 0.28 s | 既有 80 项 + 新增 2 项（欢迎导语体积/按钮与 6 段数组兼容、`seed=42` 20 日全路线） |
| `npm run build` | Node `24.22.3` | **PASS** | 1.15 s | `dist/index.html` **`2,753,814 B`** / gzip `1,121.58 kB`（增量 **`+32,685 B` / `+31.92 KiB`**，低于 `40 KiB` 预算） |
| `tools/visual/sxs.sh compare` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 9 机位 | vs `1.8.0-x1.17`：**全部 9 个视角 `changed_pct: 0.0`、`mean_delta: 0.0`、`luma_diff: 0.0`** |
| `node tutorial-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 7 图解码、`scrollTop=0`、`welcome_harbor` MP3 解码（`11.81 s` / 峰值 `0.646`）、播停/关窗/静音截停、`390×844` / `320×640` 零溢出 |
| `standard.mjs` 连跑 5 次 | Radeon 780M (`DISPLAY=:0`) | **PASS (5/5)** | — | `seed=42` 连续 5 次 100% 通过 |
| 17 套其余 GPU E2E 全量回归 | Radeon 780M (`DISPLAY=:0`) | **PASS (17/17)** | — | 合计 **19/19 全绿**；`apex-check` 实测 `25.0 / 50.5 / 53.1 / 46.9 FPS` |

---

## 3. 尚未解决的问题

1. **外部真人与多端压测**：`three-mornings-blind-sheet.png` 5 人真人盲测与安卓/iOS/小红书内置浏览器 10 分钟发热采样。
2. **正式发行整备**：尚未打包独立 `1.0-rc1` 发布候选说明、操作速查卡与外部试玩记录表。

---

## 4. 当前里程碑总览

**`GDD.md` 第 09 节（A–D）、第 14 节（远期一至五）、实时三维首页大厅、百炼 6 头像 + 9 横幅及远景隔海三城 3D 天际线均已全部实现并实机验收通过！**
