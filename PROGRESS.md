# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-19`  
> 当前版本：`1.8.0`（基线标签 `v1.8.0-handover`）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（第一阶段验收 + 第二阶段技术评估）

- [x] **项目迁移与备份**：校验 `docs/concepts/harbor/SHA256SUMS` 全通过；原始交接文件归档至 `.backups/PortSim-initial-1.8.0-handover.zip`（不入库）。
- [x] **本地隔离 Git**：建立全新 `main` 分支，配置项目独立作者 `PortSim Studio (X1 Lite) <portsim-dev@x1-lite.local>`；全局 Git（`QinGuo`）未改动；无远程仓库、无推送。
- [x] **依赖与可复现构建**：`npm ci`（26 个包，0 漏洞）；`npm run build` 产物 `dist/index.html` 与交接包 SHA-256 逐字节一致（`0008c938dfd54f0380b4615ed3d6ba2204399707327553eb247eecfda06d451e`）。
- [x] **视觉基线留档**：`.sxs/before/` 保存 9 机位标准基线，并运行 `sxs.sh compare` 验证 `0.0%` 像素差异。
- [x] **全套自动化验收**（见下表）与硬件 GPU / SwiftShader 双模式性能采样（`tools/visual/bench.mjs` → `.sxs/bench-baseline.json`）。
- [x] **技术评估与工程文档**：完成 `ARCHITECTURE.md`、`ART_DIRECTION.md`、`ROADMAP.md`、`PROGRESS.md`、`CHANGELOG.md` 并追加 `AGENTS.md` 规范。
- [x] **Mac mini 局域网/Tailscale 预览服务**：绑定 `0.0.0.0:18826` 提供 `dist/index.html` 离线构建实时试玩。

---

## 2. 自动化测试验收结果

| 测试项 | 运行环境 | 结果 | 耗时 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (43/43)** | 0.20 s | 挑战/标准局经济、地形、气象、家庭、听证、行程、光照插值、平行回放 |
| `npm run build` | Node `24.22.3` | **PASS** | 1.96 s | TypeScript 严格检查、Vite 单文件打包（723.26 kB）、ZIP 生成 |
| `node smoke.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 11.89 s | 两条通关路线（`86/4`、`103/3`）、战报下载、回放、旧存档兼容、窄屏 |
| `CHECK_SHARE=1 node smoke.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 12.69 s | 网页挑战分享链接（`#port=86-4` / `103-3`）与好友独立进度隔离 |
| `node standard.mjs` | Headless SwiftShader / Radeon 780M | **PASS** | 63.75 s / **9.09 s** | 二十天标准局、4 科技、5 危机、分区共存公投、读档、沙盒 |
| `node lighting.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 6.92 s | 定格、三档画质、四时段、延时、72s 电影漫游、减少动态效果 |
| `node stills.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 3.43 s | 斑马线、早餐街、码头、海湾四近景 |
| `node views.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 8.79 s | 缩放、拖拽、旋转、回全景、观景退出 |
| `node districts.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | 10.46 s | 四港区、四山海视角、夜晚、早餐街三态、早晚高峰、住宅演化、`320px` |
| `verify-extra.mjs`（一次性扩展检查） | Radeon 780M (`DISPLAY=:0`) | **PASS** | 2.78 s | 气象台预警面板、家庭手记切换、跟随模式往返、明信片 PNG 下载、二维降级 |
| `sxs.sh compare --preset full` | Headless Chrome + Pillow `12.3` | **PASS (0.0% 差异)** | ~35 s | 9 机位改前/改后对比报告生成（`.sxs/latest/`） |
| `walks/council/families/resilience/sites.mjs` | 需旧版 `v12..v16.html` | **跳过（缺历史包）** | — | 交接包不含历史离线 HTML，对应核心逻辑已由 `tests.mjs` 覆盖 |

---

## 3. 尚未解决的问题

1. **硬限帧量化掉帧**：`main.ts:454` 的 `49 / 32 / 32 ms` 间隔使 60Hz 设备实测仅 `17.3 / 24.6 / 24.2–25.4 FPS`，远低于 Radeon 780M 真实渲染能力（`9.3–14.4 ms` 全通道）。
2. **高画质近景带宽压力**：`2433×1520`（`3.70 MP`）下全屏 `grade` 14 采样 DOF/AO + 阴影/倒影刷新使强制全绘达 `18.3 ms` P50、AMD DRM 显存增量 `+441.3 MB`。
3. **无头 CI 默认走 SwiftShader 软渲染**：`lighting.mjs` 在默认无头模式下因 CPU 软渲染（`~584 ms/帧`）超时 6s；本机验收已验证通过 `DISPLAY=:0` 启用 Radeon 780M。
4. **实机画面缺陷（待第三阶段修复）**：早餐铺近景纯色发光平板遮挡室内、斑马线转角行人轻微穿模灌木、夜晚车灯与灯笼 Bloom 过曝泛白。
5. **外部资产加载策略**：当前 `dist/index.html` 为单文件且支持 `file://` 打开，引入 `.glb` 资产需采用内联/可回退方案。

---

## 4. 下一轮准备就绪

**推荐启动：第三阶段任务 A（阿棠的早餐铺高精度样板重制与混合资产管线落地）**。  
待用户确认方向后立即建立 `art/source/` 与 `art/runtime/`，用 Blender 5.3 脚本/手工建模产出首个带 `L0/L1/L2` 与完整状态锚点的 GLB 样板。
