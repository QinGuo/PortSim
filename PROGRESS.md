# 《潮汐：临湾港》（PortSim）当前进度

> 最后更新：`2026-12-19`  
> 当前版本：`1.8.0-x1.4`（基线标签 `v1.8.0-handover`，已完成阶段三任务 A + B + C）  
> 工作主机：X1 Lite（`AMD Ryzen 7 255` / `AMD Radeon 780M` / Fedora 45 / Node `24.22.3` / Blender `5.3.0`）

---

## 1. 本轮完成状态（阶段三任务 C：共用骨骼角色、递兔子包、斑马线净空与有人/无人港口同光对照）

- [x] **共用 17 骨骨架角色合集（零纹理显存）**：新建 `art/source/build_characters.py` → `art/source/harbor_characters.blend` 与 `art/runtime/harbor_characters.glb`（`1` skin `HarborHuman_Rig`、`17` joints、`4` NLA 动作 `Idle`/`Walk`/`ServeBag`/`ReceiveBag`、`0` images 纯线性 `COLOR_0`）；通过 Meshopt + 无损 `float32` 冗余通道裁剪（`204 → 36` 条运动通道）压缩至 **`111,404 B`（`108.8 KiB`）**。输出设定图 `art/docs/harbor_characters_sheet.png` 与文档 `art/docs/harbor_characters_rig.md`。
- [x] **阿棠窗口递兔子包与标准局锁步跟随**：新建 `characters.ts`（`vite.config.js` 内联 `virtual:harbor-characters.glb`），`j=2` 营业且有客流时联动 `ServeBag`/`ReceiveBag` 与 `Prop_BunnyBag` 连续转移（`!lost` 为老周夹安全帽、`lost` 为草帽提篮住户，`handGap = 0.0326`，实时 `maxStep = 0.0490`）；标准局 `跟随` 启用 `((a.dist / (0.242 * 1.12)) % 1)` 锁步防滑。同步修复 `harbor.ts` 在 `onAhTangShopReady` / `onCharactersReady` 中未清空 `stateKey` 的初始化竞态缺陷。
- [x] **斑马线净空、行人张望、车辆让行与交叉轮辐**：`models.ts` 在严格保留 `m.rand()` 调用次数下内缩公园西南花圃与西侧树丛；`street.ts` 增加等灯行人左右张望转头、被跟随主角前方车辆刹车让行、十字交叉铝合金轮辐与轮毂螺母，以及窗口队列避让对齐。
- [x] **龙门吊精模、托架落地与有人/无人同光港口（`04.png` 勘误）**：`models.ts` 升级 `Model.crane`（钢轨、转向架轮组、世界 `z = 4.57` 钢制暂存托架消除浮空、开敞华伦桁架、滑轮组、**三面真透明玻璃驾驶室**）；`waterfront.ts` 区分有人模式（暖灯+坐姿操作员+珊瑚集卡平板车）与无人模式（**零驾驶室人影** + 浅青 `0x74ceca` 定位灯/激光雷达 + 双无人 AGV 与引导灯带）；`760` 采样校验完整 `38 s` 周期零瞬移（`maxHandoverStep = 0.0736`）。
- [x] **阴影减负与性能不降反升**：`shop.ts` 对 `Frame`/`Shutter` 次要构件关闭 `castShadow`，配合角色零贴图顶点色，早餐街高画质 GPU P50 降至 **`20.6 ms`（B: `20.9 ms`）**，码头雨夜降至 **`17.9 ms`（B: `18.9 ms`）**，DRM ΔVRAM 分别降低 `-5.6 MB`。

---

## 2. 自动化测试验收结果（`1.8.0-x1.4`）

| 测试项 | 运行环境 | 结果 | 耗时 / 指标 | 覆盖内容 |
| --- | --- | :---: | ---: | --- |
| `npm test` | Node `24.22.3` | **PASS (43/43)** | 0.19 s | 挑战/标准局经济、地形、气象、家庭、听证、行程、光照插值、平行回放 |
| `npm run build` | Node `24.22.3` | **PASS** | 997 ms | TS 严格检查、双 GLB 内联单文件打包（`1,656,066 B` / gzip `554.59 kB`） |
| `node taskc-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 1 skin/17 骨/4 动作/111 KB、`handGap=0.0326`、实时递袋、锁步跟随、38s 零瞬移、有人(`cabOps=1`,truck)/无人(`cabOps=0`,agv)、Toggle、`?chars=fail` |
| `node shop-check.mjs` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 4 店+摊位 55 节点、LOD `2→1→0`、UI 切换不改存档、第 06 节四态、读档、六日回放、3 摊位、四区、`?shop=fail` |
| 7 套 E2E (`smoke`/`standard`/`lighting`/`stills`/`views`/`districts`/`CHECK_SHARE`) | Radeon 780M (`DISPLAY=:0`) | **PASS (7/7)** | — | 全模式回归全绿（`views.mjs` 临时 6 PNG 已清理） |
| `sxs.sh compare --preset full` | Headless Chrome + Pillow `12.3` | **PASS** | — | 9 机位对照（相对初始基线）：竖屏 `3.94%`、全景 `7.31–9.65%`、海湾 `9.46%`、码头 `17.48%`、斑马线 `39.20%`、早餐街 `45.29%` |
| `tools/visual/bench.mjs --mode gpu` | Radeon 780M (`DISPLAY=:0`) | **PASS** | — | 早餐街 P50 `20.6 ms`（`-0.3 ms`）、码头雨夜 `17.9 ms`（`-1.0 ms`）、均衡全景 `12.3 ms`、手机 `11.7 ms` |

---

## 3. 已解决问题与尚未解决的问题

### 本轮已解决
- **低模方块人物与无递袋交互**：老周、阿棠与提篮住户已统一为共用 17 骨 Meshopt GLB，窗口实时递出兔子包并支持跟随锁步防滑。
- **斑马线转角绿植穿模与出口货箱浮空**：已内缩公园花圃/树丛（保留 PRNG 序列），为码头暂存箱补齐钢制托架。
- **无人码头驾驶室仍有人影的逻辑风险（`04.png` 勘误）**：无人模式驾驶室已严格清空人影并切换为浅青 `0x74ceca` 定位灯与双 AGV。
- **`reducedMotion` 启动双 GLB 并行解码漏挂接竞态**：`harbor.ts` 回调已补充 `stateKey = ""` 确保立即重绘挂接。

### 尚未解决
1. **真人五人无界面盲测待执行**：`three-mornings-blind-sheet.png` 已备妥，待 5 名真实新玩家现场判读记录。
2. **硬限帧量化掉帧与高分辨率后处理带宽**：`main.ts:454` 仍锁定 `~17–25 FPS`；早餐街 `2433×1520` 全绘 GPU P50 为 `20.6 ms`（受 `grade` 14 采样影响）。
3. **夜晚车灯/灯笼 Bloom 过曝泛白与 KTX2 评估**：待阶段 D 统一校准 Bloom 阈值、优化阴影/倒影频率并视贴图体量引入 KTX2。
4. **全城其余建筑与自然海岸精模推广**：住宅退台、电站、算力站、灯塔、近岸礁石群与船尾流尚为程序化几何，待阶段 D 推进。

---

## 4. 下一轮准备就绪

**推荐启动：第三阶段任务 D（光照/Bloom 优化、解锁帧率与全城核心地标精模推广）**。
