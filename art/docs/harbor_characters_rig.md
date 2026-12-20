# PortSim 共用骨骼角色资产规范（Task C · `harbor_characters.glb`）

- **源文件**：`art/source/harbor_characters.blend`（生成脚本：`art/source/build_characters.py`，Blender `5.3.0`）
- **运行时资产**：`art/runtime/harbor_characters.glb`（Meshopt + 常量通道裁剪）
- **实测体积**：`111,404 B`（`108.8 KiB`，原始 GLB `256,780 B` 的 `43.4%`）
- **贴图与显存**：`images: 0`（纯线性顶点色 `COLOR_0`），**额外纹理显存 `+0.00 MB`**
- **尺度与朝向**：`1.0 m`（Blender）= `1 / 4.5`（`0.222222` Three.js 世界单位）；Blender `-Y` 经 `export_yup=True` 映射为 Three.js `+Z` 正面朝向

## 骨架契约（单皮肤 17 骨）

- glTF `skins`: **1**（`HarborHuman_Rig`），`joints`: **17**
- 层级结构：
  1. `Root`（地面原点 `(0, 0, 0)`）
  2. `Hips`（`z = 0.66 m` → Three.js `0.1467`，匹配原版 `street.ts` `hip = 0.146`）
  3. `Spine` → `Chest` → `Head`
  4. `UpperArm_L` → `ForeArm_L` → `Hand_L`
  5. `UpperArm_R` → `ForeArm_R` → `Hand_R`
  6. `Thigh_L` → `Shin_L` → `Foot_L`
  7. `Thigh_R` → `Shin_R` → `Foot_R`

## 网格与可切换部件

| 节点名 | 作用 | 蒙皮 / 挂点 | 关键视觉特征 |
| --- | --- | --- | --- |
| `Char_AhTang` | 阿棠（店主 / 早餐街主角） | 共用 17 骨 | 暖米白短袖、珊瑚红围裙与发圈发髻、发带 |
| `Char_OldZhou` | 老周（夜班工人 / 港口主角） | 共用 17 骨 | 港湾深蓝工装 `#284f75`、高反光黄条 `#ffe86b`、腰包 |
| `OldZhou_Helmet_Head` | 老周安全帽（佩戴） | `Head` 100% | 明亮安全黄 `#ffdc36`，步行/值班时显隐 |
| `OldZhou_Helmet_Arm` | 老周安全帽（夹腋下） | `ForeArm_L` 100% | 阿棠窗口买早点时切换显示 |
| `Char_Resident` | 提篮住户（集市/街坊） | 共用 17 骨 | 宽檐草帽（珊瑚丝带）、鼠尾草绿上衣、左手竹编菜篮 |
| `Prop_BunnyBag` | 兔子包牛皮纸袋（独立道具） | 独立节点（原点在提手） | 奶油提手、双面白色小兔头浮雕与粉耳 |

## 动作剪辑（NLA 导出 + 常量通道裁剪）

经无损 `float32` 对比裁剪后，4 条动作由 `204` 条通道精简至 `36` 条运动通道：

- `Idle`（60 帧 / `2.0 s` @ 30fps）：呼吸与微摆，用于窗口待机、到站驻足。
- `Walk`（30 帧 / `1.0 s` @ 30fps）：对侧摆臂与屈膝步态，运行时由 `a.dist / (0.242 * 1.12)` 锁步防滑。
- `ServeBag`（72 帧 / `2.4 s` @ 30fps）：阿棠前倾伸出右手（Blender `-Y` 实测 `Hand_R` 世界坐标 `(-0.092, -0.550, 1.031)`）递出兔子包。
- `ReceiveBag`（72 帧 / `2.4 s` @ 30fps）：老周/住户右手前伸接袋并收回胸前；左手保持夹头盔/提菜篮姿态零穿模。
