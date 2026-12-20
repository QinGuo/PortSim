# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-19`  
> 当前版本：`1.8.0-x1.5`（基线标签 `v1.8.0-handover`，**阶段三任务 A + B + C + D 全部完成**）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（阶段三任务 D：光照/Bloom 校准、解锁 60 FPS 与四大核心地标推广）

- [x] **解锁硬限帧与后处理带宽优化**：`daylight.ts` 更新为 `节能 ms:28 (interval:0.22)` / `均衡 ms:14 (0.10)` / `高画质 ms:0 (0.065)`；`optics.ts` `grade` 改用紧凑 **黄金角 Vogel 圆盘（`4 / 6 / 8` 采样）**。早餐街 `2433×1520` 高画质实机帧率从 `24.7 → 53.3 FPS`（`+116%`），GPU P50 从 `20.6 → 17.0 ms`（`-3.6 ms`）；手机竖屏 `24.7 → 48.6 FPS`（`+97%`）。
- [x] **夜间 Bloom 与清晨对比校准**：`optics.ts` `prefilterMat` 钳制 `3.6`、`knee = 0.38`、阈值上调至 `0.88 - 0.20 * min(1, night*0.85 + gold*0.45)`，Bloom 权重收束为 `.19 + .17*night + .11*gold + .11*rain`；`street.ts` 夜间车灯改温润琥珀短光锥（`night > 0.24`）；`harbor.ts` 精模早餐街灯笼光晕 `0.48 → 0.34`；微调 `finishes.ts` 与 `daylight.ts` 清晨 `7.5` 光照。夜间近白过曝像素：全景 `0.0006% → 0.0005%`，早餐街 `0.0277% → 0.0248%`。
- [x] **水下礁石群与开尔文船尾流**：`optics.ts` 增加多频水下礁台、焦散增强与礁边碎浪；`coast.ts` 使用独立种子 `props.seed = 4099` 铺设分层玄武岩礁石群（严格避让航道及 `(-0.25, 10.45)` 停泊小木船）；`waterfront.ts` 将船尾流扩展为 `8.8 × 3.2` 开尔文 V 波与双桨泡沫尾迹。
- [x] **四大核心地标精模合集（零纹理显存）**：新建 `art/source/build_landmarks.py` → `art/source/harbor_landmarks.blend` 与 `art/runtime/harbor_landmarks.glb`（**`157,460 B`**，`images: 0`，20 节点，`+0.00 MB` 纹理显存），含 `Landmark_Lighthouse`、`Landmark_Home`、`Landmark_Power`（共享 `Power_Towers` `scale.y = 0.68 / 1.0`）与 `Landmark_Compute`（启停青光熄灭联动）。修复 Blender `5.3` `BYTE_COLOR` 双重线性化问题并精确对齐 `models.ts` 柔和海港色板。
- [x] **统一开关、回退与 KTX2 评估**：新建 `landmarks.ts`（`vite.config.js` 内联 `virtual:harbor-landmarks.glb`），接入 `精模店面 / 原版方块` 全局开关与 `?landmarks=fail` 回退。评估结论：三份运行 GLB 总计 `740,176 B`（仅 3 张共享 WebP 图集 `+16 MB` VRAM），暂不强制启用 KTX2。

---

## 2. 自动化测试验收结果（`1.8.0-x1.5`）

| 测试项 | 运行环境 | 结果 | 耗时 / 指标 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (43/43)** | 0.20 s | 挑战/标准局经济、地形、气象、家庭、听证、行程、光照插值、平行回放 |
| `npm run build` | Node `24.22.3` | **PASS** | 1.05 s | TS 严格检查、三 GLB 内联单文件打包（`1,875,487 B` / gzip `600.57 kB`） |
| `node taskd-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | GLB `157,460 B`/0 图/20 节点、过曝 `< 0.15%`、三档 FPS (`24.4 / 51.2 / 58.7`)、电站升级、算力暂停、四系统 Toggle、45 帧缩放扫掠、`?landmarks=fail` |
| `node taskc-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | `handGap=0.0326`、实时递袋 `maxStep=0.0360`、38s 零瞬移 `maxHandoverStep=0.0736`、有人/无人港口、Toggle、`?chars=fail` |
| `node shop-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 4 店+摊位 55 节点、LOD `2→1→0`、UI 切换不改存档、四态、读档、回放、四区、`?shop=fail` |
| 7 套 E2E (`smoke`/`standard`/`lighting`/`stills`/`views`/`districts`/`CHECK_SHARE`) | Radeon 780M (`DISPLAY=:0`) | **PASS (7/7)** | — | 全模式回归全绿（`views.mjs` 临时 6 PNG 已清理） |
| `sxs.sh compare --preset full` | Headless Chrome + Pillow `12.3` | **PASS** | — | 9 机位对照（相对初始基线）：竖屏 `28.72%`、全景 `30.51–36.32%`、早餐街 `47.79%`、斑马线 `41.74%`、码头 `30.34%`、海湾 `36.47%`（`size_mismatch=0`） |
| `tools/visual/bench.mjs --mode gpu` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 冷启 `1,557 ms`、高画质早餐街 `53.3 FPS` / P50 `17.0 ms`、码头雨夜 `53.5 FPS` / `17.6 ms`、均衡全景 `49.4 FPS` / `12.1 ms`、手机 `48.6 FPS` / `11.8 ms` |

---

## 3. 已解决问题与尚未解决的问题

### 本轮已解决
- **硬限帧导致 24 FPS 天花板与高分辨率 `grade` 带宽瓶颈**：已解锁并优化至 `4/6/8` Vogel 圆盘，高画质早餐街帧率翻倍至 `53.3–58.7 FPS`，GPU P50 降 `-3.6 ms`。
- **夜晚车灯/灯笼 Bloom 过曝泛白**：已收束 prefilter 与车灯锥光，道路强白光带完全消除。
- **核心地标、自然海岸与船尾流精度差距**：灯塔、退台公寓、双曲线电站、算力站、分层玄武岩礁石群与开尔文尾流全部完成并消除 `BYTE_COLOR` 双重线性化偏暗。
- **KTX2 评估结论明确**：当前零贴图地标/角色无触发 `4 MB` 阈值，暂缓引入 BasisU 转码器避免单文件包无谓膨胀。

### 尚未解决
1. **真人五人无界面盲测待执行**：`three-mornings-blind-sheet.png` 已备妥，待 5 名真实新玩家现场判读记录。
2. **标准局四港区（`s.city`）其余地域建筑**：`waterfrontHomes` 等四区专属楼宇目前仍为程序化几何。
3. **远期玩法与叙事系统（`GDD.md` 第 11–14 节）**：`谁能停机` 调查线、`谁能开厂` 产业路线、`谁能退出` 跨城合约、`谁还留在岸上` 街头尾声与跨代传承尚未实装。

---

## 4. 下一轮准备就绪

**推荐启动：远期一 · 谁能停机（`GDD.md` 第 11 节 · 标准局第 8 / 14 天调查线与三维现场证据联动）**。
