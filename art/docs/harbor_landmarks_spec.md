# PortSim 四大核心地标资产规范（Task D · `harbor_landmarks.glb`）

- **源文件**：`art/source/harbor_landmarks.blend`（生成脚本：`art/source/build_landmarks.py`，Blender `5.3.0`）
- **运行时资产**：`art/runtime/harbor_landmarks.glb`（Meshopt 压缩）
- **贴图与显存**：`images: 0`（纯线性顶点色 `COLOR_0` + 单透明玻璃材质 + 动态自发光材质），**额外纹理显存 `+0.00 MB`**
- **尺度与朝向**：`1.0 m`（Blender）= `1 / 4.5`（`0.222222` Three.js 世界单位）；Blender `-Y` 经 `export_yup=True` 映射为 Three.js `+Z` 南向

## 4 大地标节点与挂接契约

| 根节点 | 放置位置 | 子节点 / 状态联动 | 视觉特征 |
| --- | --- | --- | --- |
| `Landmark_Lighthouse` | `city()` 世界 `(-2.6, 0, 10.65)` | `Lighthouse_Body`、`Lighthouse_Detail`、`Lighthouse_Lantern_Glass`、`Lighthouse_Lens_Glow`（中心 `y=2.57` 对齐体积光束）、`Lighthouse_Cottage_Glow` | 两层石砌海堤台阶、红白条纹塔身、黄铜竖窗、12 柱镂空玻璃灯笼、菲涅尔透镜鼓、守塔人小屋 |
| `Landmark_Home` | `district(home)` (`!s.city`) 地坪 `(0, 0.062, 0)` | `Home_Body`、`Home_Detail`、`Home_Windows_Glow`（随 `occupancy` 日落渐亮） | 7/5/2 层花园退台公寓、象牙挑檐、松绿竖框、种植阳台、屋顶木构凉亭与光伏板；净空 `±1.38` 不挡木栈道摊位 |
| `Landmark_Power` | `district(power)` 地坪 `(0, 0.062, 0)` | `Power_Apron`、`Power_Towers`（单一共享网格，常规 `scale.y=0.68` / 升级 `scale.y=1.0`）、`Power_Detail`、`Power_Tower_Glow` | 双曲线冷却塔（常规 / 升级双高切换）、珊瑚/薄荷警示环、冷却桥法兰、东侧高压变电箱与南向 4 跨倾角光伏阵 |
| `Landmark_Compute` | `district(k===0)` 地坪 `(0, 0.062, 0)` | `Compute_Body`、`Compute_Detail`、`Compute_Skybridge_Glass`、`Compute_Status_Glow`（在运浅青 / 暂停熄灯） | 双错层风道机房、垂直散热百叶、透明玻璃连廊、3 座屋顶绝热冷水机组、屋顶绿化与遥测塔 |

## 材质说明

- `Mat_Landmark_Solid`：线性 `COLOR_0` 顶点色 PBR，接入 `hookHarborLighting`（共享 `harborBounce` 近地 GI/AO、云影、雨湿变暗与夜灯泛光）。
- `Mat_Landmark_Glass`：`transparent: true, opacity: 0.30, roughness: 0.08, depthWrite: false`（灯笼室 / 算力站空中连廊）。
- `Mat_Glow_*`：运行时按实例克隆自发光材质，与昼夜亮度、住户入住率及算力站启停状态实时联动。
- `*_Detail`、`*_Glow` 与玻璃网格关闭 `castShadow`，控制高画质阴影绘制开销。
