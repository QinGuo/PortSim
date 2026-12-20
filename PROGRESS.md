# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-19`  
> 当前版本：`1.8.0-x1.2`（基线标签 `v1.8.0-handover`，已完成阶段三任务 A 角铺样板）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（阶段三任务 A：阿棠的早餐铺高精度样板与混合 GLB 管线）

- [x] **Blender 5.3 源资产与文档**：新增 `art/source/build_ah_tang_shop.py` 脚本化生成 `art/source/ah_tang_shop.blend`、`art/runtime/ah_tang_shop.glb`（Meshopt+WebP q=78，**`241,328 B`**）、`art/docs/ah_tang_shop_dimensions.png` 与 `art/docs/ah_tang_shop_materials.md`；核验 17 个 LOD/锚点节点、`COLOR_0` 属性与三角面预算（`LOD0: 2,696` / `LOD1: 264` / `LOD2: 92`）。
- [x] **混合 GLB 运行管线与离线兼容**：新增 `shop.ts` 与 `art/runtime/glb.d.ts`；在 `vite.config.js` 增加 `portsim-inline-glb` 虚拟模块将 `.glb` 内联至 `dist/index.html`（`1,166,689 B` / gzip `396,931 B`）；扩展 `bounce.ts` 支持普通 `T.Mesh` 世界 AABB 近地反弹光烘焙。
- [x] **实时状态联动与视觉打磨**：精确挂接地块 1（`shops`）西南角铺槽位 `j = 2`（`(-0.725, 0.062, +0.76)`），完成卷帘门（「今日店休」铭牌）、伸缩雨棚（停业收起隐藏）、室内柜台/点心柜/蒸笼兔子包、「阿棠早点 / • 兔子肉包」黑板、昼夜暖光/灯笼与蒸汽锚点联动，校准中文字体（`NotoSansCJK-VF.ttc`）与实机 AgX 松绿 `#2F8577`。
- [x] **运行开关与异常回退**：在 `☀` 照明面板新增 `"精模店面"` / `"原版方块"` 切换（独立存于 `localStorage["portsim-assets"]`，不污染 `portsim-v1`），修复 `harbor.ts` `stateKey` 联动；验证离线 `file://` 与 `?shop=fail` 无感回退至程序化 `Model.market()`。
- [x] **全套回归、SxS 对比与 GPU 基准**：通过 `npm test` (43/43)、`shop-check.mjs` 及全部 7 套 Radeon 780M E2E 脚本；`.sxs/latest/` 九机位差异严格集中在早餐街（`7.42%`）；完成 Radeon 780M 性能对照采样（`.sxs/bench-task-a.json`）。
- [x] **Mac mini 局域网/Tailscale 预览服务**：`0.0.0.0:18826` 实时提供最新 `dist/index.html`。

### 前序里程碑（第一阶段验收 + 第二阶段技术评估，标签 `v1.8.0-handover` / `861ce6b`）
- [x] 原始交接快照备份、本地隔离 Git 仓库、`npm ci`、`dist/index.html` SHA-256 逐字节一致校验、九机位基线与 `ARCHITECTURE.md` / `ART_DIRECTION.md` / `ROADMAP.md` 建立。

---

## 2. 自动化测试验收结果（`1.8.0-x1.2`）

| 测试项 | 运行环境 | 结果 | 耗时 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (43/43)** | 0.19 s | 挑战/标准局经济、地形、气象、家庭、听证、行程、光照插值、平行回放 |
| `npm run build` | Node `24.22.3` | **PASS** | ~0.96 s (Vite) | TypeScript 严格检查、内联 GLB 单文件打包（`1,166.69 kB` / gzip `396.93 kB`）、ZIP 生成 |
| `node shop-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 5.72 s | GLB 17 节点、LOD `2→1→0`、UI 切换不改存档、4→2(夜黑)→3(夜亮)、四区切换不重叠、`?shop=fail` 回退 |
| `node smoke.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 12.73 s | 两条通关路线（`86/4`、`103/3`）、战报下载、回放、旧存档兼容、窄屏 |
| `CHECK_SHARE=1 node smoke.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 13.69 s | 网页挑战分享链接（`#port=86-4` / `103-3`）与好友独立进度隔离 |
| `node standard.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 10.05 s | 二十天标准局、4 科技、5 危机、分区共存公投、读档、沙盒 |
| `node lighting.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 7.29 s | 定格、三档画质、四时段、延时、72s 电影漫游、减少动态效果 |
| `node stills.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 3.99 s | 斑马线、早餐街、码头、海湾四近景 |
| `node views.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 9.38 s | 缩放、拖拽、旋转、回全景、观景退出（临时 6 PNG 已清理） |
| `node districts.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 11.12 s | 四港区、四山海视角、夜晚、早餐街三态、早晚高峰、住宅演化、`320px` |
| `sxs.sh compare --preset full` | Headless Chrome + Pillow `12.3` | **PASS** | — | 9 机位对照：码头/海湾 `0.0%`、全景 `0.60–0.65%`、竖屏 `0.27%`、斑马线 `1.78%`、早餐街 `7.42%` |
| `tools/visual/bench.mjs --mode gpu` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 早餐街 GPU P50 `18.3→18.6 ms`（`+1.6%`），手机竖屏 `10.9→11.0 ms`（`+0.9%`），纹理 `+9.0 MB` |

---

## 3. 已解决问题与尚未解决的问题

### 本轮已解决
- **西南角铺（`j = 2`）纯琥珀发光平板遮挡室内**：已替换为挖空橱窗 + 真实室内柜台/蒸笼/吊灯/卷帘门精模。
- **离线单文件 `.glb` 加载策略**：通过 `vite.config.js` Base64 内联 Meshopt GLB + `Model.market()` 无感回退落地验证。

### 尚未解决
1. **其余三间早餐铺（`j = 0, 1, 3`）与外侧木栈道摊位**：目前仍为程序化方块，将在任务 B 按样板复用扩展并完成四态与客群区分。
2. **硬限帧量化掉帧**：`main.ts:454` 的 `49 / 32 / 32 ms` 间隔使 60Hz 设备实测仅 `17.3 / 24.6 / 24.2–25.4 FPS`，远低于 Radeon 780M 真实渲染能力。
3. **高画质近景带宽与显存压力**：`2433×1520`（`3.70 MP`）下全屏 `grade` 14 采样 DOF/AO 使强制全绘达 `18.6 ms` P50；AMD DRM 显存增量 `+455.1 MB`。
4. **贴图显存放大（待阶段 D 启用 KTX2）**：3 张 `768×768` WebP 在 `.glb` 内仅约 `76.8 KB`，但在 GPU 解压为 RGBA8 + mipmaps 后占用 `+9.00 MB` 显存，全城推广前需引入 KTX2（UASTC/BC7/ETC1S）。
5. **实机画面细节缺陷**：斑马线转角行人轻微穿模灌木（任务 C）、夜晚车灯与灯笼 Bloom 过曝泛白（阶段 D）。
6. **无头 CI 默认走 SwiftShader 软渲染**：自动化 E2E 需通过 `DISPLAY=:0` 启用 Radeon 780M。

---

## 4. 下一轮准备就绪

**推荐启动：第三阶段任务 B（「同一条街的三个早晨」四店样板扩展、外侧木栈道摊位与工人/住户客群视觉精准区分）**。
