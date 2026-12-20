# 版本记录（CHANGELOG）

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
