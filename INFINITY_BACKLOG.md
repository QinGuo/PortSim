# 《潮汐：临湾港》（PortSim）Infinity 自治待办

> **阶段北极星**：将画面表现力与核心玩法体验打造成 **3A 游戏水准**。自治会话仅在 `/home/x1-lite/infinity/worktrees/portsim`（`auto/infinity-*` 分支）中执行，绝不直接改主工作区，也绝不 `git push`。

## Auto-Eligible Queue (自治绿灯任务)

- [x] `[P1][auto][qa]` **全量回归与平衡性蒙特卡洛自检补齐** — 运行 `npm test` 与 `npm run verify:balance`，定位任何边界波动、Flaky 断言或数值失衡项，在隔离分支修复并补充确定性回归用例（`verify: npm test`） _(Infinity 2027-01-02 02:53: commit ca94b40)_
- [x] `[P1][auto][visual]` **3A 级 Three.js 港湾昼夜光影、海面质感与事件电影运镜跃升** — 围绕 `harbor.ts`、`daylight.ts`、`apex.ts`、`theatre.ts` 深化晨昏/暴雨体积光氛、水岸反射波纹与建筑微动态生活感，强化关键危机与施工瞬间的镜头推拉与视觉反馈，确保零 WebGL 回归与高帧率（`verify: npm test && npm run build`） _(Infinity 2027-01-02 04:29: commit 5e8adda)_
- [ ] `[P1][auto][gameplay]` **3A 级策略博弈张力、地块邻接协同与危机连锁反馈深化** — 围绕 `placement.ts`、`society.ts`、`hazards.ts`、`act-four.ts` 强化建筑组合协同爆发、市民/街坊即时微演出与多阶段危机博弈代价反馈，补齐确定性单测与平衡性验证（`verify: npm test`）
- [ ] `[P2][auto][gameplay]` **8 周专题与四城战役第 1-4 章玩法闭环与章节法令体验打磨** — 在 `tests.mjs` 与 `tools/monte-carlo-balance.mjs` / `tools/playtest-bot.mjs` 中深化 `mode=1/2/3` 策略差异化与自动通关回归，修复薄弱章节的节奏断层（`verify: npm test`）
- [ ] `[P2][auto][qa]` **移动端与 Web 分包构建体积及首屏体检** — 执行 `npm run verify:mobile` 与 TypeScript 严格检查，优化大体积静态资源加载与首屏质感（`verify: npm test`）
- [ ] `[P2][auto]` [P1][auto][visual] 补齐建造落地光柱与危机冷绯脉冲的 3D 实景演示验证脚本及四城区（旧港/学园湾/南岸/东堤）专属晴雨色调/海面反射实机对比图集，校验 48 格满建下 FPS ≥ 52 与零 WebGL 泄漏
- [ ] `[P2][auto]` [P1][auto][visual] 深化《阿棠早点》近景特写（tang-shop.ts / tang-lens.ts）的清晨丁达尔窗光、蒸笼热浪折射与雨滴檐廊反光，并补齐双色车灯湿润地面拉丝反射

## Needs Human Taste (需人类拍板)

- [ ] `[P1][human]` **3A 画面基准与镜头美学定调** — 在 Mac mini 试玩最新 `http://192.168.18.70:18826/` 后，拍板港湾微缩色调（写实电影暖金 vs 赛博海雾冷峻）与昼夜光影对比度上限
- [ ] `[P2][human]` **四城战役远期剧本与外发节奏** — 确认何时面向 itch.io / TapTap H5 开放公开试玩，以及新战役章节与 3D 资产精修的投入比例
- [ ] `[P2][human]` [P1][human] 在 Mac mini 看板对比本轮 sunset / storm / bay / dock 前后截图，拍板雨夜氛围暗度（当前 storm 均值 77.8→71.9）与暴雨远空弱电闪频率是否需进一步增强或收敛

## Completed / Blocked Log
