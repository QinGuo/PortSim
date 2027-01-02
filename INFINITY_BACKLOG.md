# 《潮汐：临湾港》（PortSim）Infinity 自治待办

> 本文件供 `/home/x1-lite/infinity/runner.py` 机读调度。自治会话仅在 `/home/x1-lite/infinity/worktrees/portsim`（`auto/infinity-*` 分支）中执行，绝不直接改主工作区，也绝不 `git push`。

## Auto-Eligible Queue (自治绿灯任务)

- [x] `[P1][auto][qa]` **全量回归与平衡性蒙特卡洛自检补齐** — 运行 `npm test` 与 `npm run verify:balance`，定位任何边界波动、Flaky 断言或数值失衡项，在隔离分支修复并补充确定性回归用例（`verify: npm test`） _(Infinity 2027-01-02 02:53: commit ca94b40)_
- [ ] `[P1][auto][qa]` **移动端与 Web 分包构建体积及首屏体检** — 执行 `npm run verify:mobile` 与 TypeScript 严格检查，排查未清理的冗余导出或大体积静态资源，沉淀体积优化与报告更新（`verify: npm test`）
- [ ] `[P2][auto][code]` **自动试玩 Bot 覆盖关键结局与危机分支** — 检查 `tools/playtest-bot.mjs` 覆盖率，补充六天挑战与二十天标准局核心危机/公投路径的自动化断言，确保零控制台报错（`verify: npm test`）
- [ ] `[P2][auto]` 在蒙特卡洛或 playtest-bot 中补齐 8 周专题（mode=1/2）与四城战役（mode=3）第 1-4 章全流程自动通关及章节法令回归断言

## Needs Human Taste (需人类拍板)

- [ ] `[P1][human]` **`v2.0.0-alpha.2` 全中文配音与精简后的外发节奏** — 确认何时把本地 `ahead 1` 提交推送至 GitHub，以及 itch.io / TapTap H5 哪一渠道先开放公开试玩
- [ ] `[P2][human]` **四城战役远期剧本与美术方向优先级** — 在《潮汐：临湾港》后续版本中，优先推进新战役章节还是继续拔高现有港湾 3D 资产精度

## Completed / Blocked Log
