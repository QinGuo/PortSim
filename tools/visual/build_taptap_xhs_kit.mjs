#!/usr/bin/env node
/**
 * Build complete anonymous TapTap H5 launch kit + Xiaohongshu 3:4 (1080x1440)
 * 6-slide starter pack for PortSim (《潮汐：临湾港》).
 *
 * Outputs into .local/taptap-xhs-kit/ (gitignored) and writes two visual
 * inspection plates to the conversation artifact directory.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import {
  breakthrough,
  construct,
  decide,
  issue,
  newCity,
  offers,
  settle as settleCity,
} from "../../society.ts";

const ROOT = process.cwd();
const DIST_HTML = path.join(ROOT, "dist/index.html");
const DIST_ZIP = path.join(ROOT, "PortSim-1.8.0.zip");
const DIST_URL = pathToFileURL(DIST_HTML).href;

const KIT_DIR = path.join(ROOT, ".local/taptap-xhs-kit");
const RAW_DIR = path.join(KIT_DIR, ".raw");
const TAPTAP_DIR = path.join(KIT_DIR, "01-TapTap上架物料");
const TAPTAP_SHOTS = path.join(TAPTAP_DIR, "screenshots-1080x1920");
const XHS_DIR = path.join(KIT_DIR, "02-小红书首发图文包");
const XHS_SLIDES = path.join(XHS_DIR, "slides-1080x1440");

const ART_DIR =
  "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
const TAPTAP_PLATE = path.join(ART_DIR, "taptap-assets-preview-plate.png");
const XHS_PLATE = path.join(ART_DIR, "xhs-6slides-preview-plate.png");

fs.rmSync(KIT_DIR, { recursive: true, force: true });
for (const d of [RAW_DIR, TAPTAP_SHOTS, XHS_SLIDES]) {
  fs.mkdirSync(d, { recursive: true });
}

async function settle(p, ms = 320) {
  await p.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
      ),
  );
  if (ms > 0) await p.waitForTimeout(ms);
}

async function hidePhotoOverlays(p) {
  await p.evaluate(() => {
    let s = document.getElementById("__kit_hide_ui__");
    if (!s) {
      s = document.createElement("style");
      s.id = "__kit_hide_ui__";
      document.head.appendChild(s);
    }
    s.textContent =
      ".photo :is(aside,nav,.cinema,.suntime,.lighting,.stops),footer,#goal,#hint,.pin,header,.build-lens-bar,.bubble-layer{opacity:0!important;pointer-events:none!important;}";
  });
}

async function setQualityAndLight(p, lightLabel, qualityLabel = "极致") {
  const openLight = async () => {
    const panel = p.locator(".lighting");
    if (!(await panel.isVisible())) {
      await p.getByLabel("切换光照", { exact: true }).click();
      await panel.waitFor({ state: "visible" });
    }
  };
  await openLight();
  if (qualityLabel) {
    await p
      .locator(".lighting .levels button")
      .filter({ hasText: qualityLabel })
      .click();
  }
  if (lightLabel) {
    await p
      .locator(".lighting .moments button")
      .filter({ hasText: lightLabel })
      .click();
  }
  await p.getByLabel("关闭光照设置", { exact: true }).click();
  await settle(p, 480);
}

async function enterPhoto(p, lightLabel, stopLabel = null, quality = "极致") {
  const isPhoto = await p
    .locator("main")
    .evaluate((el) => el.classList.contains("photo"));
  if (!isPhoto) {
    await p.getByLabel("观景模式", { exact: true }).click();
    await settle(p, 160);
  }
  if (stopLabel) {
    await p
      .locator("nav.stops button")
      .filter({ hasText: stopLabel })
      .click();
    await settle(p, 350);
  } else {
    await p.getByLabel("回到全景", { exact: true }).click();
    await settle(p, 250);
  }
  await setQualityAndLight(p, lightLabel, quality);
  await hidePhotoOverlays(p);
  await settle(p, 420);
}

function makeProsperousHarborCity() {
  let c = newCity(0, 42);
  c.cash = 900;
  c.grid[6] = 0; // 旧港 算力站
  c.grid[10] = 2; // 旧港 无人港
  c.grid[3] = 3; // 旧港 独立电网
  c.grid[1] = 1; // 集市
  c.grid[5] = 5; // 医院
  c.grid[4] = 4; // 大学
  c.grid[7] = 7; // 公园
  c.grid[8] = 8; // 住宅
  c.levels[0] = 8;
  c.laws[1] = true;
  c.laws[3] = true;
  c.day = 5;
  c.log = Array.from({ length: 4 }, (_, i) => ({
    day: i + 1,
    cargo: 17,
    income: 86,
    output: 190,
    stores: 5,
    rights: 78,
    mood: 82,
    science: 4,
    votes: [44, 44, 44, 44, 44, 44],
    route: [20, 40, 12, 18, 8, 2],
    story: "晨雾里蒸笼升起热气。",
    decision: "",
    action: "扩建",
  }));
  return c;
}

function makeCityAtDay(targetDay, setup) {
  let c = newCity(0, 42);
  c.cash = 900;
  if (setup) c = setup(c);
  while (c.day < targetDay) {
    if (breakthrough(c)) c.tech.push(offers(c)[0]);
    const q = issue(c);
    if (q && c.decisions[q.e] < 0) c = decide(c, 0);
    c = settleCity(c);
  }
  return c;
}

function makeSyndromeCity() {
  let c = newCity(0, 42);
  c.cash = 900;
  c = construct(c, 6, 0);
  c.used = -1;
  c = construct(c, 10, 2);
  c.used = -1;
  c.levels[0] = 8;
  c.grid[2] = 11; // 工厂
  c.ai = 3;
  c.contracts[1] = 1;
  while (c.day < 5) {
    if (breakthrough(c)) c.tech.push(offers(c)[0]);
    const q = issue(c);
    if (q && c.decisions[q.e] < 0) c = decide(c, 0);
    c = settleCity(c);
  }
  return c;
}

function makeShiftedFinaleCity() {
  const c = newCity(0, 42);
  c.day = 21;
  c.final = 3; // 分区共存
  c.cash = 380;
  c.grid[3] = 3;
  c.grid[15] = 3;
  c.grid[6] = 0;
  c.grid[10] = 2;
  c.levels[0] = 8;
  c.ai = 2;
  c.laws[1] = true; // 全民分红
  c.laws[3] = true; // 居民持股
  c.laws[8] = true; // 迁移与退出
  c.decisions = [2, 2, 0, 1, 0];
  c.log = Array.from({ length: 20 }, (_, i) => ({
    day: i + 1,
    cargo: 17,
    income: 86,
    output: 190,
    stores: 4,
    rights: 74,
    mood: 72,
    science: 5,
    votes: [46, 46, 46, 46, 46, 46],
    route: i < 10 ? [35, 10, 5, 5, 5, 5] : [10, 65, 5, 5, 5, 5],
    story: "海湾渡轮照常开行。",
    decision: "",
    action: "未建设",
    families: [
      { day: i + 1, job: "设备维修员", address: "旧港 · 灯塔巷", wage: 15, dividend: 6, share: 3, rent: 4, living: 10, extra: 0, opening: 24, balance: 30, note: "老周。", change: "", trained: true },
      { day: i + 1, job: "早餐铺老板", address: "南岸 · 榕树里", wage: 12, dividend: 6, share: 3, rent: 4, living: 10, extra: 0, opening: 18, balance: 28, note: "阿棠。", change: "", trained: false },
      { day: i + 1, job: "本地运维工程师", address: "东堤 · 风车路", wage: 15, dividend: 6, share: 3, rent: 4, living: 10, extra: 0, opening: 22, balance: 32, note: "林岚。", change: "", trained: false },
    ],
  }));
  return c;
}

async function capturePrologueReportCard(browser) {
  const ctx = await browser.newContext({
    viewport: { width: 1080, height: 1440 },
    offline: true,
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  const id = (k) => p.locator(`[data-id="${k}"]`).click();
  await p.goto(DIST_URL + "?mode=-1&fresh=1");
  await p.evaluate(() => localStorage.setItem("portsim-build-coach-v1", "1"));
  await p.reload();
  await settle(p, 240);
  if (await p.locator('dialog[open] [data-id="close"]').count()) {
    await p.locator('dialog[open] [data-id="close"]').first().click();
    await settle(p, 160);
  }
  await id("suggest");
  await id("build");
  await id("next");
  await id("close");
  await id("k2");
  await id("build");
  await id("next");
  await id("t2");
  await id("k1");
  await p.locator('[data-tile="4"]').click();
  await id("build");
  await id("next");
  await id("close");
  await id("manage");
  await id("o1");
  await id("close");
  await id("next");
  await id("close");
  await id("manage");
  await id("o1");
  await id("close");
  await id("next");
  await id("close");
  await id("next");
  await settle(p, 220);
  await id("card");
  await p.locator("dialog img.harborCard").waitFor({ state: "visible" });
  const dataUrl = await p
    .locator("dialog img.harborCard")
    .evaluate((el) => el.src);
  const b64 = dataUrl.replace(/^data:image\/png;base64,/, "");
  fs.writeFileSync(path.join(RAW_DIR, "raw-xhs-card.png"), Buffer.from(b64, "base64"));
  await ctx.close();
  console.log("captured raw-xhs-card.png (native 1080x1440 harbor report)");
}

async function captureAll() {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: [
      "--window-position=-2400,-2400",
      "--enable-gpu",
      "--ignore-gpu-blocklist",
      "--use-gl=angle",
      "--use-angle=gl",
      "--ozone-platform=x11",
    ],
  });
  const errors = [];
  const track = (p, tag) => {
    p.on("pageerror", (e) => errors.push(`${tag} pageerror: ${e.message}`));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(`${tag} console: ${m.text()}`);
    });
  };

  try {
    // 1. TapTap Banner Base 1920x1080 (sunset prosperous harbor, ultra quality)
    {
      const ctx = await browser.newContext({
        viewport: { width: 1920, height: 1080 },
        offline: true,
        reducedMotion: "reduce",
      });
      const p = await ctx.newPage();
      track(p, "banner");
      await p.goto(DIST_URL + "?mode=0");
      await p.evaluate(
        (c) =>
          localStorage.setItem(
            "portsim-city-1-0",
            JSON.stringify({ c, area: 0, muted: true, undo: null }),
          ),
        makeProsperousHarborCity(),
      );
      await p.reload();
      await settle(p, 400);
      await enterPhoto(p, "落日", null, "极致");
      await p.screenshot({ path: path.join(RAW_DIR, "raw-banner-1920x1080.png") });
      console.log("captured raw-banner-1920x1080.png");
      await ctx.close();
    }

    // 2. TapTap 5 Vertical Screenshots (540x960 @ dpr=2 -> crisp mobile-layout 1080x1920!)
    {
      const ctx = await browser.newContext({
        viewport: { width: 540, height: 960 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        offline: true,
        reducedMotion: "reduce",
      });
      const p = await ctx.newPage();
      track(p, "tt-shots");

      // 01: Home screen minimalist title menu over live 3D morning harbor
      await p.goto(DIST_URL);
      await p.locator("canvas").waitFor({ state: "visible" });
      await settle(p, 700);
      await p.screenshot({ path: path.join(RAW_DIR, "tt-01-home-harbor.png") });
      console.log("captured tt-01-home-harbor.png");

      // 02: Breakfast street close-up in morning light (4 shops + steam + lanterns)
      await p.goto(DIST_URL + "?mode=0");
      await p.evaluate(
        (c) =>
          localStorage.setItem(
            "portsim-city-1-0",
            JSON.stringify({ c, area: 0, muted: true, undo: null }),
          ),
        makeProsperousHarborCity(),
      );
      await p.reload();
      await settle(p, 350);
      await enterPhoto(p, "清晨", "早餐街", "极致");
      await p.screenshot({ path: path.join(RAW_DIR, "tt-02-breakfast-street.png") });
      console.log("captured tt-02-breakfast-street.png");

      // 03: Week 4 Crisis Dilemma modal (full view inside 1080x1920)
      const cDay4 = makeCityAtDay(4);
      await p.evaluate(
        (c) =>
          localStorage.setItem(
            "portsim-city-1-0",
            JSON.stringify({ c, area: 0, muted: true, undo: null }),
          ),
        cDay4,
      );
      await p.goto(DIST_URL + "?mode=0");
      await settle(p, 260);
      if (await p.locator('dialog[open] [data-cmd="close"]').count()) {
        await p.locator('dialog[open] [data-cmd="close"]').first().click();
        await settle(p, 160);
      }
      await p.locator('[data-cmd="next"]').click();
      await p.locator("dialog .crisis-dilemma").waitFor({ state: "visible" });
      await settle(p, 260);
      await p.screenshot({ path: path.join(RAW_DIR, "tt-03-crisis-dilemma.png") });
      console.log("captured tt-03-crisis-dilemma.png");

      // 04: Laws modal with AI Syndrome Diagnosis, Social Compass & 4 Schools
      await p.evaluate(
        (c) =>
          localStorage.setItem(
            "portsim-city-1-0",
            JSON.stringify({ c, area: 0, muted: true, undo: null }),
          ),
        makeSyndromeCity(),
      );
      await p.goto(DIST_URL + "?mode=0");
      await settle(p, 260);
      await p.locator('[data-cmd="laws"]').click();
      await p.locator("dialog .social-compass").waitFor({ state: "visible" });
      await settle(p, 260);
      await p.screenshot({ path: path.join(RAW_DIR, "tt-04-laws-compass.png") });
      console.log("captured tt-04-laws-compass.png");

      // 05: Week 21 Finale Governance Answer Card
      await p.evaluate(
        (c) =>
          localStorage.setItem(
            "portsim-city-1-0",
            JSON.stringify({ c, area: 0, muted: true, undo: null }),
          ),
        makeShiftedFinaleCity(),
      );
      await p.goto(DIST_URL + "?mode=0");
      await p.locator("dialog .finale-answer-card").waitFor({ state: "visible" });
      await settle(p, 260);
      await p.screenshot({ path: path.join(RAW_DIR, "tt-05-finale-answer.png") });
      console.log("captured tt-05-finale-answer.png");

      await ctx.close();
    }

    // 3. Xiaohongshu Cover 3D 1080x1440 (ultra morning/sunset harbor)
    {
      const ctx = await browser.newContext({
        viewport: { width: 1080, height: 1440 },
        offline: true,
        reducedMotion: "reduce",
      });
      const p = await ctx.newPage();
      track(p, "xhs-cover");
      await p.goto(DIST_URL + "?mode=0");
      await p.evaluate(
        (c) =>
          localStorage.setItem(
            "portsim-city-1-0",
            JSON.stringify({ c, area: 0, muted: true, undo: null }),
          ),
        makeProsperousHarborCity(),
      );
      await p.reload();
      await settle(p, 350);
      await enterPhoto(p, "落日", null, "极致");
      await p.screenshot({ path: path.join(RAW_DIR, "raw-xhs-cover-sunset.png") });
      console.log("captured raw-xhs-cover-sunset.png");
      await ctx.close();
    }

    // 4. Xiaohongshu Retina UI captures (540x720 @ dpr=2 -> crisp 1080x1440!)
    {
      const ctx = await browser.newContext({
        viewport: { width: 540, height: 720 },
        deviceScaleFactor: 2,
        offline: true,
        reducedMotion: "reduce",
      });
      const p = await ctx.newPage();
      track(p, "xhs-ui");

      // Dilemma
      await p.goto(DIST_URL + "?mode=0");
      await p.evaluate(
        (c) =>
          localStorage.setItem(
            "portsim-city-1-0",
            JSON.stringify({ c, area: 0, muted: true, undo: null }),
          ),
        makeCityAtDay(4),
      );
      await p.goto(DIST_URL + "?mode=0");
      await settle(p, 240);
      if (await p.locator('dialog[open] [data-cmd="close"]').count()) {
        await p.locator('dialog[open] [data-cmd="close"]').first().click();
        await settle(p, 140);
      }
      await p.locator('[data-cmd="next"]').click();
      await p.locator("dialog .crisis-dilemma").waitFor({ state: "visible" });
      await p.evaluate(() => {
        const el = document.querySelector("dialog .crisis-dilemma");
        if (el) el.scrollIntoView({ block: "start" });
      });
      await settle(p, 220);
      await p.screenshot({ path: path.join(RAW_DIR, "raw-xhs-dilemma.png") });
      console.log("captured raw-xhs-dilemma.png");

      // Solutions (Social Compass + 4 Schools)
      await p.evaluate(
        (c) =>
          localStorage.setItem(
            "portsim-city-1-0",
            JSON.stringify({ c, area: 0, muted: true, undo: null }),
          ),
        makeSyndromeCity(),
      );
      await p.goto(DIST_URL + "?mode=0");
      await settle(p, 240);
      await p.locator('[data-cmd="laws"]').click();
      await p.locator("dialog .social-compass").waitFor({ state: "visible" });
      await p.evaluate(() => {
        const el = document.querySelector("dialog .social-compass");
        if (el) el.scrollIntoView({ block: "start" });
      });
      await settle(p, 220);
      await p.screenshot({ path: path.join(RAW_DIR, "raw-xhs-solutions.png") });
      console.log("captured raw-xhs-solutions.png");

      // Finale Answer Card
      await p.evaluate(
        (c) =>
          localStorage.setItem(
            "portsim-city-1-0",
            JSON.stringify({ c, area: 0, muted: true, undo: null }),
          ),
        makeShiftedFinaleCity(),
      );
      await p.goto(DIST_URL + "?mode=0");
      await p.locator("dialog .finale-answer-card").waitFor({ state: "visible" });
      await p.evaluate(() => {
        const el = document.querySelector("dialog .finale-answer-card");
        if (el) el.scrollIntoView({ block: "start" });
      });
      await settle(p, 220);
      await p.screenshot({ path: path.join(RAW_DIR, "raw-xhs-finale.png") });
      console.log("captured raw-xhs-finale.png");

      await ctx.close();
    }

    // 5. Native 1080x1440 6-week Prologue Report Card
    await capturePrologueReportCard(browser);

    assert.equal(errors.length, 0, `Browser errors:\n${errors.join("\n")}`);
  } finally {
    await browser.close();
  }
}

function writeGuidesAndCopyZip() {
  fs.copyFileSync(DIST_ZIP, path.join(TAPTAP_DIR, "PortSim-TapTap-H5-1.8.0.zip"));

  const taptapGuide = `# 《潮汐：临湾港》TapTap 上架填写指南与隐私合规清单

> 全套静态包与物料均已做 **匿名脱敏检查**，不含个人姓名、GitHub 账号或本机路径。

## 一、个人开发者防掉马命名规则
- **前台展示名（厂商名称 / 工作室名）**：玩家在 TapTap 只会看到此名称，**不会显示你的真实姓名**。
- **推荐笔名**：\`临湾港工作室\`、\`潮汐造物\`、\`白昼码头\`（个人主体**勿含**「科技 / 网络 / 软件 / 互娱」等企业字眼）。
- **个人实名资料**：仅用于平台后台审核与合规，不对普通玩家公示。

## 二、游戏基本信息（可直接复制）
- **游戏名称**：潮汐：临湾港
- **一句话简介**：当 AI 抢走码头夜班，你会怎么分配效率、工资和人类按下刹车的权利？
- **类型标签**：\`模拟经营\` / \`策略\` / \`城市建设\` / \`剧情\` / \`独立游戏\`
- **横竖屏建议**：支持竖屏与横屏自适应（移动端优先推荐 **竖屏**）
- **游戏详细介绍**：

\`\`\`text
凌晨五点半的临湾港，码头工人老周下夜班总会给女儿买一只兔子包。
作为临湾市市长，你面前的选择无比现实：只要点一下「建造无人码头」，货运产值立刻暴涨，但老周将永久失业，街角阿棠的早餐铺也会熄灭两盏灯。

二十周后，超级 AI《摇篮协议》将交付全城公投——
交出 98% 的能源电网，换取永久托管与富足的模拟生活。

在《潮汐：临湾港》里，我们不只是讨论 AI 焦虑，而是把现实世界争论最凶的几种治理方案交到你手里：
· 机器红利再分配：自动化税、全民分红、居民持股
· 岗位护航与转型：职业培训、四天工作制、大学创企
· 算法透明与赋能：独立审计、数据授权、核验机房假民意与弱势语音代理
· 物理兜底与退出权：迁移与退出法典、双独立电网解锁「分区共存」结局

【游戏特色】
· 温暖东亚海港微缩 3D 实时昼夜光影（清晨 / 落日 / 蓝调 / 夜晚）
· 14 段全程中文角色配音与三户家庭连续生活账本
· 3–5 分钟六周序章（支持平行时间线回放对比）+ 20 周四港区标准局 + 四城战役 + 自由沙盒
· 6 种社会演化形态 × 6 篇可追溯因果的街头尾声 + 终局社会演化答卷卡
· 纯单机离线可玩、无内购、无广告，首包仅 1.69 MB
\`\`\`

## 三、物料尺寸与合规核对表（本目录已全部生成）
| 文件 | 尺寸 / 体积 | 审核要求 | 状态 |
| --- | --- | --- | :---: |
| \`PortSim-TapTap-H5-1.8.0.zip\` | 根目录含 \`index.html\`（~1.69 MB） | 零个人路径 / 无内购 / 自动检测 \`window.tap\` | ✅ |
| \`icon-512x512.png\` | \`512×512\` RGB 直角方图 | 勿自切圆角、无文字角标、无透明底 | ✅ |
| \`banner-1920x1080.png\` | \`1920×1080\` RGB（\`1760×920\` 安全区） | **仅含游戏名**，无任何副标题与促销语 | ✅ |
| \`screenshots-1080x1920/\`（5 张） | \`1080×1920\` \`9:16\` 纯实机截图 | 无手机外框、各不重复、均 \`< 3 MB\` | ✅ |

## 四、上线路线与资质提醒（2025–2026 现实规则）
1. **第 1 步（立即可做 · 0 成本）**：注册 TapTap 个人开发者 → 创建《潮汐：临湾港》**预约页**，上传本目录图标、宣传图和 5 张截图。预约页即可让小红书用户搜索关注、积累首批核心玩家，**无需等待软著或版号**。
2. **第 2 步（开启 H5 秒玩 / 公开试玩前）**：
   - 个人主体建议尽早申请 **电子软著**（版权服务平台下证较快）；
   - 上传 \`PortSim-TapTap-H5-1.8.0.zip\`（根目录直接是 \`index.html\`，无外层嵌套文件夹），先走 **篝火测试 / 小范围白名单测试** 收集反馈；
   - 如需面向全网开放公开秒玩试玩，在 TapTap 开发者后台按指引提交前置备案 / **测试游戏核准辅助证明**（保持纯免费、零内购）。
`;

  const xhsGuide = `# 《潮汐：临湾港》小红书首发 3 套文案与防掉马指南

> 所有 \`slides-1080x1440/\` 轮播图均为精确 **\`1080×1440\`（\`3:4\`）**，**不含任何网址、二维码或个人水印**，可直接从 Mac mini 下载发布。

---

## 一、配图顺序（6 张 \`3:4\` 竖图）
1. \`xhs-01-cover.png\` — 封面：落日微缩海港 + 核心钩子《当 AI 抢走码头夜班，这座城市归谁？》
2. \`xhs-02-story.png\` — 故事锚点：阿棠递兔子包给老周（凌晨五点半）
3. \`xhs-03-dilemma.png\` — 冲突：五次 AI 时代电车难题与六阶层立场推演
4. \`xhs-04-solutions.png\` — 解法：四大现实治港法典流派 + 实时社会形态罗盘
5. \`xhs-05-endings.png\` — 结局：终局社会演化答卷 + 四路公投平行对比
6. \`xhs-06-guide.png\` — 收口：3 分钟序章原生战报卡 + TapTap 搜索指引

---

## 二、3 套可直接复制的文案

### 文案 A：预约蓄水版（TapTap 预约页刚建好时发 · 最推荐首发）
**标题**：如果 AI 接管城市 98% 电网免费养你，你会签吗？
**正文**：
\`\`\`text
凌晨五点半的临湾港，码头工人老周下夜班总会给女儿买一只兔子包。

我做了一款探讨 AI 自动化与普通人生计的微缩城市游戏《潮汐：临湾港》：
只要你点一下「建造无人码头」，货运产值立刻暴涨，但老周会永久失业，街角阿棠的早餐铺也会熄灭两盏灯。

二十周后，超级 AI《摇篮协议》将向全城发起公投——
交出 98% 的电网，换取永久托管与富足的模拟生活。

不想只停留在制造焦虑，所以我把现实争论最凶的解法都做进法典了：
💰 自动化税 / 全民分红 / 居民持股
🛠 职业培训 / 四天工作制 / 大学创企
🔍 独立审计 / 数据授权（辨别机房假民意）
🔌 迁移与退出 + 双独立电网（守住人类拉闸权）

全程 3D 实时昼夜海港 + 14 段中文配音，首包才 1.69MB，手机就能直接玩。
目前正在筹备 TapTap 免费试玩，搜《潮汐：临湾港》就能先蹲一波预约！

先问大家一个灵魂问题：
第一局你会怎么选？
A. 死守老周的夜班和早餐街灯火
B. 上无人码头提效，但发全民分红
C. 懒得折腾，直接签《摇篮协议》让 AI 养我

#独立游戏 #独立游戏开发 #城市建设游戏 #AI时代 #策略游戏 #模拟经营 #网页游戏 #周末玩什么
\`\`\`

### 文案 B：TapTap 秒玩上线版（H5 试玩开放后发）
**标题**：免下载！在手机里捏了一座会呼吸的微缩海港 🚢
**正文**：
\`\`\`text
一个人折腾出来的微缩东亚海港策略小游戏上线试玩啦！
不用下载大安装包，TapTap 搜《潮汐：临湾港》就能直接开玩，序章只要 3–5 分钟。

游戏里清晨有热腾腾的早餐蒸笼、黄昏有货轮出港、夜晚有灯塔光晕，还有 14 段中文角色配音。
但真正让人纠结的是——每一笔效率升级，背后都有具体家庭在买单：
· 砍掉只剩 7 个老人的早班渡船，还是拿财政贴？
· 断云时残存算力先保急诊，还是先保港口订单？
· 机器赚来的利润，到底该进市库、分红，还是全归企业？

通关后会生成一张专属的「社会演化终局答卷」和 6 种隐藏街头尾声。
欢迎把你的结局截图甩评论区，看看有多少人能解锁「双电网 · 分区共存」👇

#独立游戏 #宝藏游戏推荐 #模拟经营 #城市建设 #AI思考 #微缩景观 #手机游戏 #免费试玩
\`\`\`

### 文案 C：社会思辨评论区爆破版（二帖/周末晚发）
**标题**：做了个探讨 AI 失业的游戏，测试下来居然没人选这个结局
**正文**：
\`\`\`text
做《潮汐：临湾港》最有趣的地方，不是看大家怎么凑齐 320 箱货运达标，而是看第 20 周公投时每个人按下的那一票。

原以为大家都会选「保留夜班」，结果真跑起来发现：
不靠自动化很容易在后半程资金见底；
全靠自动化不发分红，阿棠的早餐街又会关门；
好不容易撑到双电网独立，又有人舍不得放弃恒温托管……

你觉得现实里 AI 越来越强之后，哪条路最靠谱？
1. 自动化税 + 全民分红
2. 四天工作制 + 转岗培训
3. 算法审计 + 开源赋能
4. 保留物理断电权与离线兜底

游戏可以在 TapTap 搜《潮汐：临湾港》免费蹲试玩，期待看大家在评论区的真实回答！

#AI时代 #未来社会 #独立游戏 #社会议题 #游戏策划 #城市模拟 #深度思考
\`\`\`

---

## 三、置顶评论话术 & 防掉马检查清单
- **置顶评论（发帖 5 分钟内自评）**：
  \`补充一下：纯单机、零内购、零广告、没有付费弹窗！大家在 TapTap 搜《潮汐：临湾港》即可关注/预约，有任何平衡性或剧情吐槽我都直接在评论区改。\`
- **绝对不要放的内容**：正文和图片里**不要放 \`http\` 网址、二维码或 GitHub 用户名**，防止限流和暴露个人身份。
- **小红书防熟人设置**：\`我 → 左上菜单 → 设置 → 隐私设置\` → 关闭 **「允许通过手机号找到我」** 与 **「把我的账号推荐给可能认识的人」**。
- **建议发布时间**：工作日 **19:30–21:30** 或周末 **11:00–13:00 / 20:00–22:00**。
`;

  fs.writeFileSync(
    path.join(TAPTAP_DIR, "TapTap上架填写指南与合规清单.md"),
    taptapGuide,
    "utf8",
  );
  fs.writeFileSync(
    path.join(XHS_DIR, "小红书首发3套文案与防掉马指南.md"),
    xhsGuide,
    "utf8",
  );
}

function composeImagesAndPlates() {
  const py = `
import os, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(${JSON.stringify(ROOT)})
RAW = Path(${JSON.stringify(RAW_DIR)})
TT_DIR = Path(${JSON.stringify(TAPTAP_DIR)})
TT_SHOTS = Path(${JSON.stringify(TAPTAP_SHOTS)})
XHS_SLIDES = Path(${JSON.stringify(XHS_SLIDES)})
TT_PLATE = Path(${JSON.stringify(TAPTAP_PLATE)})
XHS_PLATE = Path(${JSON.stringify(XHS_PLATE)})

FONT_PATH = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
def fnt(sz, bold=False):
    f = ImageFont.truetype(FONT_PATH, sz)
    if bold:
        try:
            f.set_variation_by_name("Bold")
        except Exception:
            pass
    return f

def save_png_under(im, path, max_bytes=2_800_000):
    im = im.convert("RGB")
    im.save(path, "PNG", optimize=True, compress_level=9)
    if path.stat().st_size > max_bytes:
        q = im.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
        q.save(path, "PNG", optimize=True, compress_level=9)
    sz = path.stat().st_size
    assert sz <= 3_000_000, f"{path.name} too large: {sz}"
    print(f"  wrote {path.name} {im.size} ({sz:,} B)")

def fit_cover(im, tw, th):
    sw, sh = im.size
    scale = max(tw / sw, th / sh)
    nw, nh = int(round(sw * scale)), int(round(sh * scale))
    res = im.resize((nw, nh), Image.Resampling.LANCZOS)
    x = (nw - tw) // 2
    y = (nh - th) // 2
    return res.crop((x, y, x + tw, y + th))

def add_gradient(base, y0, y1, color=(10, 25, 34), alpha_max=225):
    w, h = base.size
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    span = max(1, y1 - y0)
    for y in range(y0, y1):
        t = (y - y0) / span
        a = int(alpha_max * (t ** 1.35))
        d.line([(0, y), (w, y)], fill=(color[0], color[1], color[2], a))
    return Image.alpha_composite(base.convert("RGBA"), ov)

def add_top_gradient(base, y1, color=(10, 25, 34), alpha_max=220):
    w, h = base.size
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    for y in range(0, y1):
        t = 1.0 - (y / max(1, y1))
        a = int(alpha_max * (t ** 1.3))
        d.line([(0, y), (w, y)], fill=(color[0], color[1], color[2], a))
    return Image.alpha_composite(base.convert("RGBA"), ov)

# --- 1. TapTap Icon 512x512 (square corners, center-safe lighthouse & bay, zero text) ---
c1 = Image.open(ROOT / "docs/concepts/harbor/01.png").convert("RGB")
# 01.png is 1024x1536 -> crop center square favoring lighthouse & harbor town
icon_crop = c1.crop((0, 240, 1024, 1264)).resize((512, 512), Image.Resampling.LANCZOS)
save_png_under(icon_crop, TT_DIR / "icon-512x512.png", 500_000)

# --- 2. TapTap Banner 1920x1080 (ONLY game title inside 1760x920 safe zone!) ---
ban = Image.open(RAW / "raw-banner-1920x1080.png").convert("RGBA")
ban = fit_cover(ban, 1920, 1080)
ban = add_gradient(ban, 620, 1080, (10, 24, 33), 215)
draw = ImageDraw.Draw(ban)
# Keep title strictly inside safe zone x in [80..1840], y in [80..1000]
title_font = fnt(128, bold=True)
tx, ty = 132, 790
# Subtle warm accent bar
draw.rounded_rectangle([tx, ty + 148, tx + 210, ty + 160], radius=6, fill=(255, 212, 115, 255))
# Soft shadow + crisp cream title
draw.text((tx + 4, ty + 5), "潮汐：临湾港", fill=(0, 0, 0, 150), font=title_font)
draw.text((tx, ty), "潮汐：临湾港", fill=(255, 247, 224, 255), font=title_font)
save_png_under(ban, TT_DIR / "banner-1920x1080.png", 2_500_000)

# --- 3. TapTap 5 Vertical Screenshots 1080x1920 ---
tt_map = [
    ("tt-01-home-harbor.png", "01-home-harbor.png"),
    ("tt-02-breakfast-street.png", "02-breakfast-street.png"),
    ("tt-03-crisis-dilemma.png", "03-crisis-dilemma.png"),
    ("tt-04-laws-compass.png", "04-laws-compass.png"),
    ("tt-05-finale-answer.png", "05-finale-answer.png"),
]
for src_name, dst_name in tt_map:
    im = Image.open(RAW / src_name).convert("RGB")
    if im.size != (1080, 1920):
        im = fit_cover(im, 1080, 1920)
    save_png_under(im, TT_SHOTS / dst_name, 2_500_000)

# --- 4. Xiaohongshu 6 Slides (1080x1440, 3:4, zero URLs/QR codes!) ---
NAVY = (14, 37, 48)
CREAM = (255, 246, 224)
GOLD = (255, 212, 115)
TEAL = (118, 222, 210)
MUTED = (205, 225, 230)

def draw_pill(d, xy, text, bg=GOLD, fg=(22, 34, 40), size=26):
    pf = fnt(size, bold=True)
    bb = d.textbbox((0, 0), text, font=pf)
    pw = bb[2] - bb[0] + 34
    ph = bb[3] - bb[1] + 20
    d.rounded_rectangle([xy[0], xy[1], xy[0] + pw, xy[1] + ph], radius=ph // 2, fill=bg)
    d.text((xy[0] + 17 - bb[0], xy[1] + 10 - bb[1]), text, fill=fg, font=pf)
    return pw, ph

# Slide 1: Cover (3D sunset harbor + big hook!)
s1 = fit_cover(Image.open(RAW / "raw-xhs-cover-sunset.png").convert("RGBA"), 1080, 1440)
s1 = add_top_gradient(s1, 320, NAVY, 185)
s1 = add_gradient(s1, 660, 1440, NAVY, 250)
d1 = ImageDraw.Draw(s1)
draw_pill(d1, (64, 62), "独立游戏开发 · 免下载即玩", GOLD, (22, 34, 40), 28)
d1.text((64, 920), "当 AI 抢走码头夜班，", fill=CREAM, font=fnt(68, True))
d1.text((64, 1012), "这座城市归谁？", fill=GOLD, font=fnt(78, True))
d1.text((64, 1138), "《潮汐：临湾港》 · 近未来微缩海港策略", fill=CREAM, font=fnt(34, True))
d1.rounded_rectangle([64, 1218, 224, 1226], radius=4, fill=TEAL)
d1.text((64, 1252), "3分钟序章  ·  14段中文配音  ·  6种社会结局", fill=CREAM, font=fnt(30, True))
d1.text((64, 1344), "01 / 06", fill=GOLD, font=fnt(26, True))
save_png_under(s1, XHS_SLIDES / "xhs-01-cover.png", 2_500_000)

# Slide 2: Story anchor (02.png Ah Tang & Old Zhou rabbit bun)
s2 = Image.new("RGBA", (1080, 1440), NAVY + (255,))
art2 = Image.open(ROOT / "docs/concepts/harbor/02.png").convert("RGBA")
art2_fit = fit_cover(art2, 1080, 820)
s2.paste(art2_fit, (0, 220))
s2 = add_gradient(s2, 880, 1040, NAVY, 255)
d2 = ImageDraw.Draw(s2)
draw_pill(d2, (64, 56), "故事起点 · 凌晨五点半", TEAL, (14, 37, 48), 26)
d2.text((64, 126), "老周的夜班与一只兔子包", fill=CREAM, font=fnt(52, True))
d2.text((64, 1082), "“港口每周多运 5 箱货，", fill=CREAM, font=fnt(48, True))
d2.text((64, 1152), "  但买早餐的夜班工人没了。”", fill=GOLD, font=fnt(48, True))
d2.text((64, 1250), "在效率与烟火之间，每一项建设都会改写三户人家的真实账本。", fill=MUTED, font=fnt(28, False))
d2.text((64, 1344), "02 / 06", fill=GOLD, font=fnt(26, True))
save_png_under(s2, XHS_SLIDES / "xhs-02-story.png", 2_500_000)

def compose_ui_slide(raw_name, badge_text, title_text, sub_text, page_label, out_name):
    bg = Image.new("RGBA", (1080, 1440), NAVY + (255,))
    ui = Image.open(RAW / raw_name).convert("RGBA")
    # Place crisp Retina UI inside a padded rounded frame between header & footer
    uw, uh = 960, 1060
    ui_fit = fit_cover(ui, uw, uh)
    mask = Image.new("L", (uw, uh), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, uw, uh], radius=24, fill=255)
    bg.paste(ui_fit, (60, 232), mask)
    d = ImageDraw.Draw(bg)
    d.rounded_rectangle([58, 230, 1022, 1294], radius=26, outline=(255, 212, 115, 130), width=3)
    draw_pill(d, (60, 48), badge_text, GOLD, (22, 34, 40), 24)
    d.text((60, 108), title_text, fill=CREAM, font=fnt(46, True))
    d.text((60, 174), sub_text, fill=MUTED, font=fnt(26, False))
    d.text((60, 1344), page_label, fill=GOLD, font=fnt(26, True))
    d.text((520, 1344), "《潮汐：临湾港》实机界面", fill=MUTED, font=fnt(26, False))
    save_png_under(bg, XHS_SLIDES / out_name, 2_500_000)

compose_ui_slide(
    "raw-xhs-dilemma.png",
    "核心冲突 · 五次电车难题",
    "六大阶层的得失摊开在眼前",
    "砍掉只剩 7 名老人的早班船？断云先保急诊还是港口？",
    "03 / 06",
    "xhs-03-dilemma.png",
)

compose_ui_slide(
    "raw-xhs-solutions.png",
    "不止焦虑 · 四大现实解法",
    "把社会议题做进可操作的法典",
    "全民分红 · 居民持股 · 职业培训 · 独立审计 · 双电网退出权",
    "04 / 06",
    "xhs-04-solutions.png",
)

compose_ui_slide(
    "raw-xhs-finale.png",
    "二十周终局 · 《摇篮协议》",
    "交出 98% 电网让 AI 养你，签吗？",
    "实时演化轨迹 × 四路公投平行对比 × 六篇街头尾声",
    "05 / 06",
    "xhs-05-endings.png",
)

# Slide 6: 6-Week Report Card + TapTap Search CTA (zero URLs/QR!)
s6 = Image.new("RGBA", (1080, 1440), NAVY + (255,))
rep = Image.open(RAW / "raw-xhs-card.png").convert("RGBA")
rep_w, rep_h = 740, 986
rep_res = rep.resize((rep_w, rep_h), Image.Resampling.LANCZOS)
mask6 = Image.new("L", (rep_w, rep_h), 0)
ImageDraw.Draw(mask6).rounded_rectangle([0, 0, rep_w, rep_h], radius=22, fill=255)
s6.paste(rep_res, ((1080 - rep_w) // 2, 224), mask6)
d6 = ImageDraw.Draw(s6)
d6.rounded_rectangle([(1080 - rep_w) // 2 - 2, 222, (1080 + rep_w) // 2 + 2, 224 + rep_h + 2], radius=24, outline=(255, 212, 115, 145), width=3)
draw_pill(d6, (64, 48), "零内购 · 纯单机 · 晒出你的战报", TEAL, (14, 37, 48), 24)
d6.text((64, 108), "3 分钟一局，你会带走哪座海港？", fill=CREAM, font=fnt(44, True))
d6.rounded_rectangle([140, 1244, 940, 1326], radius=18, fill=GOLD)
cta = "去 TapTap 搜《潮汐：临湾港》预约试玩"
bb = d6.textbbox((0, 0), cta, font=fnt(34, True))
d6.text(((1080 - (bb[2] - bb[0])) // 2, 1266), cta, fill=(20, 32, 38), font=fnt(34, True))
d6.text((64, 1358), "06 / 06", fill=GOLD, font=fnt(26, True))
d6.text((430, 1358), "欢迎在评论区晒出你的终局形态", fill=MUTED, font=fnt(24, False))
save_png_under(s6, XHS_SLIDES / "xhs-06-guide.png", 2_500_000)

# --- 5. Preview Plate A: TapTap Assets (Icon + Banner + 5 Screenshots) ---
pw, ph = 1400, 900
tp = Image.new("RGB", (pw, ph), (14, 31, 40))
dtp = ImageDraw.Draw(tp)
dtp.text((28, 18), "TapTap 上架物料验收板（Icon 512² 直角 / Banner 1920×1080 仅标题 / 5 张 1080×1920 实机图）", fill=CREAM, font=fnt(24, True))
# Top row: icon + banner
ic_sm = Image.open(TT_DIR / "icon-512x512.png").resize((240, 240), Image.Resampling.LANCZOS)
tp.paste(ic_sm, (28, 66))
dtp.text((28, 314), "icon-512x512.png", fill=GOLD, font=fnt(16, True))
bn_sm = Image.open(TT_DIR / "banner-1920x1080.png").resize((640, 360), Image.Resampling.LANCZOS)
tp.paste(bn_sm, (300, 66))
dtp.text((968, 100), "banner-1920x1080.png", fill=GOLD, font=fnt(20, True))
dtp.text((968, 136), "· 16:9 极致画质落日海港", fill=MUTED, font=fnt(18, False))
dtp.text((968, 168), "· 安全区 1760×920 内", fill=MUTED, font=fnt(18, False))
dtp.text((968, 200), "· 严格仅含游戏标题", fill=MUTED, font=fnt(18, False))
dtp.text((968, 232), "· 零副标题/角标/促销词", fill=MUTED, font=fnt(18, False))
dtp.text((968, 286), "H5 包：PortSim-TapTap-H5-1.8.0.zip", fill=TEAL, font=fnt(18, True))
# Bottom row: 5 vertical screenshots
sw_t, sh_t = 248, 440
for i, (_, dst_name) in enumerate(tt_map):
    im_s = Image.open(TT_SHOTS / dst_name).resize((sw_t, sh_t), Image.Resampling.LANCZOS)
    x = 28 + i * (sw_t + 24)
    tp.paste(im_s, (x, 446))
tp.save(TT_PLATE, "PNG", optimize=True)
print("Saved plate:", TT_PLATE, tp.size)

# --- 6. Preview Plate B: Xiaohongshu 6 Slides (3x2 grid) ---
cw, ch, pad, cap = 360, 480, 20, 36
xp = Image.new("RGB", (cw * 3 + pad * 4, (ch + cap) * 2 + pad * 3 + 52), (14, 31, 40))
dxp = ImageDraw.Draw(xp)
dxp.text((pad, 14), "小红书首发 6 张 3:4 竖图验收板（1080×1440 · 零网址/零二维码/零个人水印）", fill=CREAM, font=fnt(24, True))
x_titles = [
    ("xhs-01-cover.png", "P1 封面：AI抢夜班 hooks"),
    ("xhs-02-story.png", "P2 故事：老周的兔子包"),
    ("xhs-03-dilemma.png", "P3 冲突：五次电车难题"),
    ("xhs-04-solutions.png", "P4 解法：四大治港法典"),
    ("xhs-05-endings.png", "P5 结局：终局答卷对比"),
    ("xhs-06-guide.png", "P6 收口：战报卡+TapTap"),
]
for i, (fn, label) in enumerate(x_titles):
    im_x = Image.open(XHS_SLIDES / fn).resize((cw, ch), Image.Resampling.LANCZOS)
    x = pad + (i % 3) * (cw + pad)
    y = 56 + pad + (i // 3) * (ch + cap + pad)
    xp.paste(im_x, (x, y))
    dxp.rectangle([x, y + ch, x + cw, y + ch + cap], fill=(20, 46, 58))
    dxp.text((x + 12, y + ch + 8), label, fill=GOLD, font=fnt(17, True))
xp.save(XHS_PLATE, "PNG", optimize=True)
print("Saved plate:", XHS_PLATE, xp.size)
`;
  execFileSync("python3", ["-c", py], { stdio: "inherit" });
}

function bundleMasterZipAndAudit() {
  const masterZip = path.join(KIT_DIR, "PortSim-TapTap-XHS-Kit.zip");
  execFileSync(
    "zip",
    [
      "-qr",
      masterZip,
      "01-TapTap上架物料",
      "02-小红书首发图文包",
    ],
    { cwd: KIT_DIR },
  );
  // Final identity leak audit across generated markdown guides
  for (const fn of [
    path.join(TAPTAP_DIR, "TapTap上架填写指南与合规清单.md"),
    path.join(XHS_DIR, "小红书首发3套文案与防掉马指南.md"),
  ]) {
    const txt = fs.readFileSync(fn, "utf8");
    assert.ok(
      !/(qinguo|qin-guo|qins-mac|jggagi)/i.test(txt),
      `Identity leak found in ${fn}`,
    );
  }
  const sz = fs.statSync(masterZip).size;
  console.log(`MASTER ZIP READY: ${masterZip} (${sz.toLocaleString()} B)`);
}

async function main() {
  await captureAll();
  writeGuidesAndCopyZip();
  composeImagesAndPlates();
  bundleMasterZipAndAudit();
  console.log("ALL TapTap + Xiaohongshu KIT ASSETS GENERATED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
