# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-20`  
> 当前版本：`1.8.0-x1.15`（基线标签 `v1.8.0-handover`，已完成阶段三任务 A–D、画质冲顶 `1.8.0-x1.6/x1.7`、**`GDD.md` 第 14 节远期一至五全部 `5/5` 闭环**、**实时三维首页航程大厅**、**百炼 6 头像 + 9 事件/公投横幅 + 6 街头尾声插画**、**远景隔海三城 3D 天际线** 及 **微距红砖/混凝土/工业烤漆精准掩码**）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（`1.8.0-x1.15`：微距材质精准掩码 + 6 篇街头尾声百炼插画）

- [x] **微距材质掩码精修（`finishes.ts`）**：缓存键升至 `ultra-v4-*`，锁存未扰动线性基色 `baseCol`；`brick` 掩码精确锁定 `0xb7583d`（旧港红砖仓库/钟楼，`smoothstep(.024,.036)`），彻底清除龙门吊、集装箱、木长椅与树干上的误伤灰缝；`concreteMask` 补低饱和保护排除高饱和 `coral/amber` 构件；为 `coral`（`0xd16d4b`）与跨海桥红（`0xd75638`）零额外采样注入缎面烤漆粗糙度（`0.36–0.68`），Bloom 零反弹。
- [x] **6 篇街头尾声百炼 16:9 插画（`banners.ts` / `epilogues.ts` / `bailian-game-art` skill）**：使用 `qwen-image-3.0` 生成并经视觉 QA 重绘 `costly_freedom`（消除挂牌文字/数字杂字）后定稿全 6 篇 `GDD.md` `13.3` 尾声微缩黏土插画（`480×270` WebP `q=70`，原始合计 **`65,674 B` / `64.1 KiB`**，单文件总增量 **`+88,459 B` / `+86.4 KiB`**，严格低于 `130 KiB` 预算）；独立导出 `EPILOGUE_BANNERS` 与 `epilogueBannerImg`，保持原 `BANNERS` 9 键契约不动，支持多尾声 `.pairs` 切换即时换图与旧档/未触发档干净省略。
- [x] **自动化验证 scripts（`material-epilogue-check.mjs` / `tests.mjs`）**：新增 2 项单测（合计 **`72/72`**）与专属实机检查脚本，验证 6 篇唯一 `480×270` 解码、旧港红砖灰缝保留及 `320×640` 竖屏零溢出。

---

## 2. 自动化测试验收结果（`1.8.0-x1.15`）

| 测试项 | 运行环境 | 结果 | 耗时 / 指标 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (72/72)** | 0.26 s | 既有 70 项 + 新增 2 项（6 尾声插画预算上限、`aria-hidden`、旧档干净省略） |
| `npm run build` | Node `24.22.3` | **PASS** | 1.13 s | TS 严格检查、三 GLB + 6 头像 + 9 横幅 + 6 尾声插画内联单文件（`2,538,672 B` / gzip `983.20 kB`，增量 `+88,459 B`） |
| `tools/visual/sxs.sh compare` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 9 机位 | vs `.sxs/before`（`x1.14`）：变更精准锁定龙门吊/集装箱/长椅（`harbor-dock` `5.11%`，`+0.2`），其余 8 机位 `luma_diff: 0.0` |
| `node material-epilogue-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 6 篇唯一 `480×270` 解码、`.pairs` 动态换图、旧港红砖灰缝保留、`320×640` 零溢出（`doc: 0, dlg: 0`） |
| 16 套 GPU E2E 全量顺序回归 | Radeon 780M (`DISPLAY=:0`) | **PASS (16/16)** | — | 合计 **17/17 全绿**；`apex-check`（**`25.0 / 48.7 / 50.6 / 47.5 FPS`**，Bloom `0.0003% / 0.0076%`）、`finale`、`portrait`、`foundry-treaty`、`home`、`epilogue`、`shutdown`、`shop`、`taskc`、`smoke`、`CHECK_SHARE`、`standard`、`lighting`、`stills`、`views`、`districts` |

---

## 3. 尚未解决的问题

1. **可选远期叙事支线细项**：`13.1` 第 11/17 天深度调查明细、`12.2` 甲乙街电梯代办撤单反例、`12.3` 其余 4 项长期现场证据。
2. **外部真人与多端压测**：`three-mornings-blind-sheet.png` 5 人真人盲测与安卓/iOS/小红书内置浏览器 10 分钟发热采样。

---

## 4. 当前里程碑总览

**`GDD.md` 第 09 节（A–D）、第 14 节（远期一至五）、实时三维首页大厅、百炼 6 头像 + 9 横幅及远景隔海三城 3D 天际线均已全部实现并实机验收通过！**
