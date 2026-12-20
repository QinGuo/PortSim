# 早餐街四店与木栈道早市摊位资产材质清单（Task A + B）

- **任务来源**：`GDD.md` 第 06 节（同一条街的三个早晨）及第 09 节任务 A / B
- **作者与许可**：PortSim Studio (X1 Lite)，100% 本地原创程序化生成，无外部版权素材。
- **源文件**：[build_ah_tang_shop.py](file:///home/x1-lite/agy/PortSim/art/source/build_ah_tang_shop.py)、`art/source/ah_tang_shop.blend`
- **运行文件**：`art/runtime/ah_tang_shop.glb`（Meshopt + WebP q=72，**`471,312 B`** / gzip **`195,660 B`**，由 Vite 构建内联并保留程序化 `Model.market()` 无感回退）
- **技术图**：[breakfast_street_ensemble.png](file:///home/x1-lite/agy/PortSim/art/docs/breakfast_street_ensemble.png)、[ah_tang_shop_dimensions.png](file:///home/x1-lite/agy/PortSim/art/docs/ah_tang_shop_dimensions.png)

## 1. 单位、坐标与挂接约定
- **建模比例**：Blender `1.0 unit = 1.0 m`；Three.js 挂接缩放 `scale = 1 / 4.5 = 0.222222`。
- **坐标轴**：导出勾选 `export_yup=True`（Blender `+X/-Y/+Z` → Three.js `+X/+Z/+Y`），`-Y`（Blender）/ `+Z`（Three.js）朝南临街。
- **地块槽位**：
  - `Shop0_Root`（`j = 0` 西北，`海风粥铺`）：`(-0.725, 0.062, -0.76)`，西向 `-X` 临街。
  - `Shop1_Root`（`j = 1` 东北，`潮音豆浆`）：`(+0.725, 0.062, -0.76)`，东向 `+X` 临街。
  - `AhTangShop_Root`（`j = 2` 西南，`阿棠早点`）：`(-0.725, 0.062, +0.76)`，南向 `+Z` 临街。
  - `Shop3_Root`（`j = 3` 东南，`临湾云吞`）：`(+0.725, 0.062, +0.76)`，南向 `+Z` 临街。
  - `BoardwalkStall_Root`（地块 8 `home` 木栈道 `stores = 5..7`）：`(-0.93 + n * 0.92, 0.03, 2.19)`，南向 `+Z` 港湾步道。
- **蒸汽锚点对齐**：4 间铺屋顶烟囱顶面与 `RoofChimney_Steam` 均严格对齐 Blender `(+1.35, -0.855, 6.651)`；前排两铺（`j = 2, 3`）蒸笼/汤锅对齐 `Basket_Steam` `(+1.35, -3.128, 1.228)`。

## 2. 5 原型 LOD 三角面实测（共验证 55 个必选节点）

| 原型节点 | 招牌 / 特征 | `LOD0` | `LOD1` | `LOD2` | 总计（含动态子件） |
| --- | --- | ---: | ---: | ---: | ---: |
| `Shop0_Root` | **海风粥铺**（平台廊架 + 高窗匾额 + 绿白西棚） | `660` | `202` | `76` | `1,800` |
| `Shop1_Root` | **潮音豆浆**（赭黄陶瓦 + 琥珀白东棚 + 豆浆桶） | `936` | `220` | `100` | `2,150` |
| `AhTangShop_Root` | **阿棠早点**（朱红陶瓦 + 红白雨棚 + 兔子包 + 东飘窗） | `1,902` | `278` | `112` | `3,962` |
| `Shop3_Root` | **临湾云吞**（松绿青瓦 + 绿白雨棚 + 复古薄荷摩托） | `1,066` | `254` | `112` | `2,710` |
| `BoardwalkStall_Root` | **临湾早市**（橡木轮车 + 三色可换帆布棚） | `494` | `120` | `24` | `710` |

## 3. 共享 `1024×1024` PBR 图集与材质槽

| 材质槽 | 着色模式 | 贴图与色彩空间 | 运行时联动 |
| --- | --- | --- | --- |
| `Mat_Shop_Atlas` | Principled BSDF PBR | 共享单一 **`1024×1024`** WebP (q=72)：`albedo` (sRGB)、`normal` (Non-Color)、`orm` (Non-Color R=AO/G=Rough/B=Metal)，含象牙砖、松绿/藏蓝釉砖、三色陶瓦、三色条纹帆布、橡木、卷帘门、竹编、黑板菜单、兔子包纸袋、加粗「今日店休」牌及 5 块加粗中文字牌（`NotoSansCJK-VF.ttc` Bold） | 注入 `harborBounce`、云影、雨湿润光泽、街灯暖光 |
| `Mat_Shop_TrimProps` | Principled BSDF + `COLOR_0` 顶点色 | 无外贴图（松绿/藏蓝/橡木框、铜管、黄铜阀门、兔子包、花盆、复古摩托） | 注入 `harborBounce`、雨湿润、街灯暖光 |
| `Mat_WindowGlass` | 半透明标准玻璃 | 无外贴图（`alpha = 0.34`, `roughness = 0.12`） | `castShadow = false` |
| `Mat_WarmGlow_Open` | 自发光暖光 | 按店克隆独立材质实例 | 营业随昼夜/入住率动态调光；停业严格归零 |

## 4. 压缩与体积对比

| 格式 | 体积 | 说明 |
| --- | ---: | --- |
| RAW GLB（未压缩 + PNG） | `971,644 B` | 仅作对比基准 |
| **Meshopt + WebP (q=72)** | **`471,312 B` (48.5%)** | 生产采用（gzip **`195,660 B`**）；`Three.js MeshoptDecoder` 零系统依赖解码 |
| KTX2 (BasisU) | 暂缓（阶段 D） | 单个 `1024×1024` 图集在 WebGL GPU 解压为 `+16 MB` RGBA8+mipmap；待阶段 D 全城推广前统一启用 |
