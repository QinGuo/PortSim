# 阿棠的早餐铺（Ah Tang's Corner Breakfast Shop）资产材质与导出清单

- **任务来源**：`GDD.md` 第 09 节任务 A（角铺样板）
- **作者与许可**：PortSim Studio (X1 Lite)，100% 本地原创程序化生成，无外部版权素材。
- **源文件**：[build_ah_tang_shop.py](file:///home/x1-lite/agy/PortSim/art/source/build_ah_tang_shop.py)、`art/source/ah_tang_shop.blend`
- **运行文件**：`art/runtime/ah_tang_shop.glb`（由 Vite 构建内联，保留程序化 `Model.market()` 无感回退路径）
- **尺寸图**：[ah_tang_shop_dimensions.png](file:///home/x1-lite/agy/PortSim/art/docs/ah_tang_shop_dimensions.png)

## 1. 单位、坐标与挂接约定
- **建模比例**：Blender `1.0 unit = 1.0 m`；Three.js 挂接缩放 `scale = 1 / 4.5 = 0.222222`。
- **原点**：`(0, 0, 0)` 为店面室内地坪中心，对应地块 1（`shops`）`j = 2` 槽位局部坐标 `(-0.725, 0.062, +0.76)`。
- **坐标轴**：导出勾选 `export_yup=True`（Blender `+X/-Y/+Z` → Three.js `+X/+Z/+Y`），`+Z` 朝南临街。

## 2. LOD 三角面预算与实测

| 节点 | 用途 | 实测三角面 | 预算上限 |
| --- | --- | ---: | ---: |
| `Shop_LOD0` | 近景精模（`zoom ≥ 1.85`） | **2,696** | ≤ 6,000 |
| `Shop_LOD1` | 中景（`zoom ≥ 1.18` 或高画质） | **264** | ≤ 2,200 |
| `Shop_LOD2` | 全景经营 / 阴影 / 倒影 | **92** | ≤ 600 |
| `Props_OpenOnly` | 营业限定道具（蒸笼、兔子包、黑板菜单、桌椅、花盆） | **1,612** | — |
| `RollerShutter_Pivot` | 卷帘门与“今日店休”牌 | **88** | — |
| `Awning_Pivot` | 条纹帆布雨棚、花边裙边与黄铜支架 | **532** | — |
| `Lantern_L` / `Lantern_R` | 门前左右挂灯 | **128 × 2** | — |

## 3. 材质与贴图色彩空间

| 材质槽 | 着色模式 | 贴图与色彩空间 | 运行时联动 |
| --- | --- | --- | --- |
| `Mat_Shop_Atlas` | Principled BSDF PBR | `albedo.webp` (sRGB, 23.1 KB)、`normal.webp` (Non-Color, 34.2 KB)、`orm.webp` (Non-Color R=AO/G=Rough/B=Metal, 19.5 KB) — `768×768` 图集 | 注入 `harborBounce`、云影、雨湿润光泽、街灯暖光 |
| `Mat_Shop_TrimProps` | Principled BSDF + `COLOR_0` 顶点色 | 无外贴图（松绿窗框、铜管、黄铜阀门、兔子包、花叶） | 注入 `harborBounce`、雨湿润、街灯暖光 |
| `Mat_WindowGlass` | 半透明标准玻璃 | 无外贴图（`alpha = 0.34`, `roughness = 0.12`） | `castShadow = false` |
| `Mat_WarmGlow_Open` | 自发光暖光（`KHR_materials_emissive_strength`） | 无外贴图（室内背墙、吊灯灯泡、左右灯笼） | 营业随昼夜/入住率动态调光；停业严格归零 |

## 4. 压缩与体积对比

| 格式 | 体积 | 说明 |
| --- | ---: | --- |
| RAW GLB（未压缩 + PNG） | `542,820 B` | 仅作对比基准 |
| **Meshopt + WebP (q=78)** | **`239,216 B` (44.1%)** | 生产采用；`Three.js MeshoptDecoder` 零系统依赖解码 |
| KTX2 (BasisU) | 暂缓 | 单个 BasisU WASM 转码器增加 ~250 KB，待阶段 D 全城高精度贴图 > 4 MB 后启用 |
