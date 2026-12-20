# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-19`  
> 当前版本：`1.8.0-x1.7`（基线标签 `v1.8.0-handover`，已完成阶段三任务 A–D、微缩画质登顶专项及 **WebGL 2 极限画质冲顶与全硬件自适应护航专项**）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（`1.8.0-x1.7`：WebGL 2 极限画质冲顶与全硬件自适应护航）

- [x] **四档画质严格隔离与硬件/帧率自适应守护（`daylight.ts` / `controls.ts` / `harbor.ts` / `style.css` / `shop.ts`）**：扩展为 **`节能 | 均衡 | 高画质 | 极致`** 四档单调递进（`pixels: 880k / 2.05M / 3.30M / 3.80M`、`shadow: 768 / 1536 / 2048 / 2560`、`samples: 0 / 0 / 2 / 4`）；新增 `state.locked`、移动端/低内存识别、软件 WebGL 自动降级、`?autoguard=slow` 确定性看门狗验证与 `window.__PORTSIM_QUALITY_GUARD__` 遥测，既保证老核显/手机稳如泰山，也绝不覆盖玩家手动锁档。
- [x] **硬件块压缩 `DXT5 (BC3)` 四带建筑 PBR Trim Atlas（`trim-atlas.ts` / `finishes.ts` / `landmarks.ts`）**：零外部贴图离线合成 **`1024×1024` 含全级 Mipmap 的 `S3TC/DXT5`**（实机显存仅 `1.33 MB`，较 RGBA8 压缩 4×；无 `s3tc` 时自动回退 `RGBA8_512` `1.33 MB`），覆盖釉青瓦筒瓦（Band 0）、波纹集装箱钢（Band 1）、清水混凝土拼缝与拉结孔（Band 2）、铆接船壳钢板（Band 3）；并在 `normal_fragment_maps` 末端接入 Kaplanyan 几何高光抗锯齿（`dFdx(normal)/dFdy(normal)`），彻底消除细边闪烁。
- [x] **WebGL 2 真 HDR `2× / 4× MSAA` + 半分辨率双边 `GTAO` + 屏幕空间太阳接触阴影（`optics.ts`）**：开启 `target.resolveDepthBuffer = true` 解决细缆/宝顶/斜向百叶锯齿；**`节能/均衡` 零额外光线步进开销**；`高画质` 启用 6 步接触阴影；`极致` 懒分配半分辨率 `aoRawRT / aoBlurRT` 执行 4 方向×3 步地平线 GTAO + 10 步太阳接触阴影 + 3×3 深度双边降噪。
- [x] **比尔-朗伯透明浅海、波浪折射礁石与 3D 几何交界泡沫圈（`coast.ts` / `finishes.ts` / `optics.ts` / `harbor.ts`）**：海床剔除阈值下调至 `y > -1.42` 并给水下礁石/沙滩/岸壁投影实时 3D 焦散；`shore` 升级为 `225×225 RGBAFormat`，烘焙礁石/灯塔台阶/小木船/浮标/桥墩障碍距离场；水体叠加波浪折射采样、动态弧首货轮 `shipHullSDF` 泡沫圈与深海/外海不透明封边防穿帮。
- [x] **微缩合金车模、圆润行人、集装箱细节、货轮与跨海列车（`street.ts` / `waterfront.ts` / `models.ts` / `harbor.ts`）**：`street.ts` 升级为 PBR `MeshStandardMaterial`（接入 `harborBounce` 与暖路灯溢出）并扩容实例缓冲加边界保护，行人改圆柱四肢与圆角鞋，巴士/货车/出租车/轿车升级斜窗/后视镜/保险杠/格栅/涂装腰线（受 `精模店面 / 原版方块` 开关统一控制）；集装箱补齐角件/门锁杆/箱号条；货轮增白色水线条/锚链孔/驾驶翼护栏/旋转雷达；跨海列车增薄荷与朱红双色腰线、银门框与首尾 LED 牌。

---

## 2. 自动化测试验收结果（`1.8.0-x1.7`）

| 测试项 | 运行环境 | 结果 | 耗时 / 指标 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (43/43)** | 0.19 s | 全玩法规则 + 四档画质像素/反射/阴影/MSAA 严格单调递增断言 |
| `npm run build` | Node `24.22.3` | **PASS** | 1.02 s | TS 严格检查、三 GLB 内联单文件（`2,080,021 B` / gzip `677.22 kB`，较上版 `+9.33 kB`） |
| `node apex-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 四档渲染、`DXT5_1024`、`maxSamples=8`、过曝 **`0.0003% / 0.0076%`**、FPS `24.4 / 50.0 / 49.4 / 48.7`、`?autoguard=slow` 自动降档与锁档保护、回退 |
| `ultra/taskd/taskc/shop-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS (4/4)** | — | 全部既有状态、递袋、38s 零瞬移、4 店四态、5 地标、Toggle 与回退全绿 |
| 7 套 E2E (`smoke`/`standard`/`lighting`/`stills`/`views`/`districts`/`CHECK_SHARE`) | Radeon 780M (`DISPLAY=:0`) | **PASS (7/7)** | — | 全模式回归全绿（零着色器错误、零 `GL_INVALID_OPERATION` 反馈环） |
| `sxs.sh compare --preset full` | Headless Chrome + Pillow `12.3` | **PASS** | — | 9 机位对照（相对初始基线，`size_mismatch = 0.0`）：竖屏 `43.01%`、全景 `52.57–68.35%`、早餐街 `65.99%`、斑马线 `59.64%`、码头/海湾 `65.42–69.68%` |
| `tools/visual/bench.mjs --mode gpu` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 冷启 `2,210 ms`；`节能 25.1` / `均衡 49.3` / `高画质 51.6` / **`极致全景 59.9 FPS`** (`18.9 ms`) / **`极致早餐街 52.9 FPS`** (`24.4 ms`, `3.80 MP`) / `手机竖屏 51.9 FPS` |

---

## 3. 尚未解决的问题

1. **真人五人无界面盲测待执行**：`three-mornings-blind-sheet.png` 已备妥，待 5 名真实新玩家现场判读记录。
2. **标准局四港区（`s.city`）其余地域建筑**：`waterfrontHomes` 等四区专属楼宇目前仍为程序化几何。
3. **远期玩法与叙事系统（`GDD.md` 第 11–14 节）**：`谁能停机` 调查线、`谁能开厂` 产业路线、`谁能退出` 跨城合约、`谁还留在岸上` 街头尾声与跨代传承尚未实装。
4. **已知轻微着色 heuristic 细节**：`finishes.ts` 红砖墙灰缝启发式条件会轻微命中橘红集装箱与龙门吊腿（已在对比图中诚实记录，留待后续顺手收敛）。

---

## 4. 下一轮准备就绪

**推荐启动：远期一 · 谁能停机（`GDD.md` 第 11 节 · 标准局第 8 / 14 天调查线与三维现场证据联动）**。
