# PortSim 五大核心地标资产规范（`1.8.0-x1.6` · `harbor_landmarks.glb`）

- **源文件**：`art/source/harbor_landmarks.blend`（生成脚本：`art/source/build_landmarks.py`，Blender `5.3.0`）
- **运行时资产**：`art/runtime/harbor_landmarks.glb`（Meshopt 压缩，`276,464 B` / `270.0 KiB`，压缩率 `53.7%`）
- **贴图与显存**：`images: 0`（纯线性顶点色 `COLOR_0` + 烘焙接触/缝隙 AO + 单透明玻璃材质 + 动态自发光/假室内材质），**额外纹理显存 `+0.00 MB`**
- **尺度与朝向**：`1.0 m`（Blender）= `1 / 4.5`（`0.222222` Three.js 世界单位）；Blender `-Y` 经 `export_yup=True` 映射为 Three.js `+Z` 南向

## 5 大地标节点与挂接契约

| 根节点 | 放置位置 | 子节点 / 状态联动 | 视觉特征 |
| --- | --- | --- | --- |
| `Landmark_Lighthouse` | `city()` 世界 `(-2.6, 0, 10.65)` | `Lighthouse_Body`、`Lighthouse_Detail`、`Lighthouse_Lantern_Glass`、`Lighthouse_Lens_Glow`（中心 `y=2.57`）、`Lighthouse_Cottage_Glow`（假室内窗） | 24 段圆滑红白塔身、倒角石阶+黄铜扶手、粉色海堤绣球花、救生圈、菲涅尔透镜与守塔人小屋 |
| `Landmark_Home` | `district(home)` (`!s.city`) 地坪 `(0, 0.062, 0)` | `Home_Body`、`Home_Detail`、`Home_Windows_Glow`（三维视差假室内 + `occupancy` 日落渐亮） | 7/5/2 层倒角退台公寓、樱花种植阳台、屋顶木构凉亭与光伏板 |
| `Landmark_Power` | `district(power)` 地坪 `(0, 0.062, 0)` | `Power_Apron`、`Power_Towers`（单一共享网格，常规 `scale.y=0.68` / 升级 `scale.y=1.0`）、`Power_Detail`、`Power_Tower_Glow` | 24 段平滑双曲线冷却塔+12 根竖肋、黄铜/薄荷蒸汽管汇与珊瑚阀轮、倒角基座与南向 4 跨光伏阵 |
| `Landmark_Compute` | `district(k===0)` 地坪 `(0, 0.062, 0)` | `Compute_Body`、`Compute_Detail`、`Compute_Skybridge_Glass`、`Compute_Status_Glow`（在运浅青 / 暂停熄灯） | 倒角双错层风道机房、散热百叶、透明玻璃连廊、冷水机组与遥测塔 |
| `Landmark_Pavilion` | `district(11)` (`park`) 地坪 `(0.14, 0.062, 0.07)` | `Pavilion_Body`、`Pavilion_Detail`、`Pavilion_Lantern_Glow`（8 盏檐下灯笼 + 藻井暖光） | 两层八角石台、8 根朱红立柱、木雕格栅栏杆、石桌/茶凳/黄铜望远镜、双层釉面青瓦翘角飞檐与鎏金葫芦顶 |

## 材质说明

- `Mat_Landmark_Solid`：线性 `COLOR_0` 顶点色 PBR，接入 `hookHarborLighting`（共享 `harborBounce` 近地 GI/AO、云影、雨湿变暗与夜灯泛光）。
- `Mat_Landmark_Glass`：`transparent: true, opacity: 0.30, roughness: 0.08, depthWrite: false`（灯笼室 / 算力站空中连廊）。
- `Mat_Glow_*`：运行时按实例克隆自发光材质，与昼夜亮度、住户入住率及算力站启停状态实时联动。
- `*_Detail`、`*_Glow` 与玻璃网格关闭 `castShadow`，控制高画质阴影绘制开销。
