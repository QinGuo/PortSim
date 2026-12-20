# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-20`  
> 当前版本：`1.8.0-x1.13`（基线标签 `v1.8.0-handover`，已完成阶段三任务 A–D、画质冲顶 `1.8.0-x1.6/x1.7`、**远期一 · 谁能停机**、**远期二 · 谁能开厂**、**远期三 · 谁能退出**、**远期四 · 谁还留在岸上（全六篇闭环）**、**实时三维首页航程大厅** 及 **百炼六位主要人物头像系统**）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（`1.8.0-x1.13`：百炼生图主要人物头像系统）

- [x] **百炼风格一致性生图管线（`tools/visual/gen_portraits.py`）**：复用本机 `shu` 已认证的百炼 CLI（`qwen-image-3.0-pro`），从概念图 `docs/concepts/harbor/02.png` 裁剪参考图一次生成全部 **6 位核心角色与家属**（**老周 / 阿棠 / 林岚 / 小满 / 唐姨 / 林伯**）高清手工微缩黏土风头像；原始 PNG 存至已忽略的 `art/source/portraits/`，运行时压缩为 `160×160` WebP 内联至 **`portraits.ts`**（6 张总计 **`30,492 B` / `29.8 KiB`**）。
- [x] **全游戏人物入口无缝接入（`replay.ts` / `family-view.ts` / `council-view.ts` / `governor.ts` / `epilogues.ts` / `style.css`）**：接入六天序章每日对白/简报/科技/日报/结局/平行回放、标准局「三户人家」主副叠合双头像、「家庭手记」双头像抬头、「市民听证会」请愿卡、街区人物卡、港湾电台与六篇街头尾声抬头；所有头像设 `alt="" aria-hidden="true"`，零改动原有文本与自动化选择器，`320×640` 手机竖屏零溢出。

---

## 2. 自动化测试验收结果（`1.8.0-x1.13`）

| 测试项 | 运行环境 | 结果 | 耗时 / 指标 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (65/65)** | 0.27 s | 既有 63 项 + 新增 2 项（6 张 WebP data URI/匹配规则、五大 UI 入口无缝渲染） |
| `npm run build` | Node `24.22.3` | **PASS** | 1.13 s | TS 严格检查、三 GLB + 6 头像内联单文件（`2,217,401 B` / gzip `745.38 kB`） |
| `tools/visual/sxs.sh compare` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 9 机位 | vs `.sxs/before-x1.12`：**全部 9 个视角 `changed_pct: 0.0`、`luma_diff: 0.0`** |
| `node portrait-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 全入口 `160×160` 头像解码验证、`320×640` 零溢出（`doc: 0, dlg: 0`）、2×2 实机展示图 |
| 14 套 GPU E2E 全量顺序回归 | Radeon 780M (`DISPLAY=:0`) | **PASS (14/14)** | — | `foundry-treaty`、`home`、`epilogue`、`shutdown`、`apex`（**`25.0 / 50.0 / 54.9 / 46.9 FPS`**）、`shop`、`taskc`、`smoke`、`CHECK_SHARE`、`standard`、`lighting`、`stills`、`views`、`districts` |

---

## 3. 尚未解决的问题

1. **最后一项远期规划模块（`GDD.md` 第 14 节）**：`远期五 · 下一代带走什么`（跨城贸易与跨季度传承试作：继承一张图纸、一份合约或一名学徒的技能）尚未实装。
2. **轻微着色 heuristic 细节**：`finishes.ts` 红砖墙灰缝启发式条件会轻微命中橘红集装箱与龙门吊腿（留待后续顺手收敛）。
3. **真人五人无界面盲测待执行**：`three-mornings-blind-sheet.png` 已备妥，待 5 名真实新玩家现场判读记录。

---

## 4. 下一轮准备就绪

**推荐启动：远期五 · 下一代带走什么（跨季度传承试作：继承已公开船图、保留合约或已转岗学徒技能，完成 `GDD.md` 第 14 节远期五部曲收官）**。
