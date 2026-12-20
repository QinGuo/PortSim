#!/usr/bin/env node
/**
 * Deterministic multi-state capture for Phase 3 Task C:
 * Shared-skeleton characters, bunny-bun counter handover, crosswalk clearance,
 * protagonist Follow walking, and Manned vs Automated same-light port comparison.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function parseArgs(argv) {
  const args = {
    out: ".sxs/taskc-before",
    dist: "dist/index.html",
    width: 1280,
    height: 800,
    quality: "高画质",
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k.startsWith("--") && i + 1 < argv.length) {
      args[k.slice(2)] = argv[++i];
    }
  }
  args.width = Number(args.width);
  args.height = Number(args.height);
  return args;
}

const STATE_WORKERS = {
  day: 1,
  cash: 220,
  total: 0,
  sites: [6, -1, -1, -1],
  off: [false, false, false, false],
  tech: -1,
  lost: false,
  action: -1,
};

const STATE_AUTOMATED = {
  day: 3,
  cash: 220,
  total: 31,
  sites: [6, 4, 10, -1],
  off: [false, false, false, false],
  tech: 2,
  lost: true,
  action: -1,
};

const SHOTS = [
  {
    id: "counter-workers-morning",
    label: "清晨 07:30 · 阿棠窗口递兔子包（老周夹头盔）",
    light: "清晨",
    stop: "早餐街",
    mode: "counter",
    state: STATE_WORKERS,
    waitMs: 1200,
  },
  {
    id: "counter-resident-morning",
    label: "清晨 07:30 · 阿棠窗口递兔子包（提篮住户）",
    light: "清晨",
    stop: "早餐街",
    mode: "counter",
    state: STATE_AUTOMATED,
    waitMs: 1200,
  },
  {
    id: "crosswalk-morning",
    label: "清晨 07:30 · 斑马线净空与车轮/行人避让",
    light: "清晨",
    stop: "斑马线",
    mode: "crosswalk",
    state: STATE_WORKERS,
    waitMs: 500,
  },
  {
    id: "dock-manned-sunset",
    label: "落日 18:20 · 有人码头（驾驶室操作员+暖灯+集卡）",
    light: "落日",
    stop: "码头",
    mode: "dock",
    state: STATE_WORKERS,
    waitMs: 900,
  },
  {
    id: "dock-automated-sunset",
    label: "落日 18:20 · 无人码头（空驾驶室+浅青灯+AGV）",
    light: "落日",
    stop: "码头",
    mode: "dock",
    state: STATE_AUTOMATED,
    waitMs: 900,
  },
  {
    id: "dock-manned-morning",
    label: "清晨 07:30 · 有人码头（同光对照）",
    light: "清晨",
    stop: "码头",
    mode: "dock",
    state: STATE_WORKERS,
    waitMs: 900,
  },
  {
    id: "dock-automated-morning",
    label: "清晨 07:30 · 无人码头（同光对照）",
    light: "清晨",
    stop: "码头",
    mode: "dock",
    state: STATE_AUTOMATED,
    waitMs: 900,
  },
  {
    id: "follow-oldzhou-walk",
    label: "标准局跟随 · 主角老周步行特写",
    light: "清晨",
    stop: null,
    mode: "follow",
    state: STATE_WORKERS,
    waitMs: 1100,
  },
];

function makeSave(state) {
  return JSON.stringify({
    s: state,
    history: [],
    mute: true,
    target: 82,
    map: 1,
    seed: 43,
  });
}

async function settle(page, ms = 260) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

async function waitForAssets(page) {
  await page.evaluate(async () => {
    for (let i = 0; i < 60; i++) {
      const sh = window.__PORTSIM_SHOP_STATS__;
      const ch = window.__PORTSIM_CHAR_STATS__;
      const shOk = !sh || sh.status === "ready" || sh.status === "fallback" || sh.status === "legacy";
      const chOk = !ch || ch.status === "ready" || ch.status === "fallback" || ch.status === "legacy";
      if (shOk && chOk) break;
      await new Promise((r) => setTimeout(r, 25));
    }
  });
}

async function main() {
  const args = parseArgs(process.argv);
  const distPath = path.resolve(args.dist);
  const outDir = path.resolve(args.out);
  fs.mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: [
      "--window-position=-2400,-2400",
      "--enable-gpu",
      "--ignore-gpu-blocklist",
      "--use-gl=angle",
      "--use-angle=gl",
      "--enable-unsafe-swiftshader=false",
    ],
  });

  const errors = [];
  const captured = [];

  try {
    const context = await browser.newContext({
      viewport: { width: args.width, height: args.height },
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`console: ${m.text()}`);
    });

    const url = pathToFileURL(distPath).href;
    let lastKey = "";

    for (const shot of SHOTS) {
      const key = `${shot.mode === "follow" ? "follow" : "photo"}:${JSON.stringify(shot.state)}`;
      if (key !== lastKey) {
        if (shot.mode === "follow") {
          await page.goto(url);
          await page.evaluate(() => {
            localStorage.removeItem("portsim-v1");
            localStorage.removeItem("portsim-city-1-0");
            localStorage.setItem("portsim-assets", "hd");
          });
          await page.goto(url);
          await page.locator("canvas").waitFor({ state: "visible" });
          await page.locator("[data-tile]").first().waitFor({ state: "attached" });
          await waitForAssets(page);
          // Enter 20-day Standard Game (index 1)
          await page.locator('[data-id="modes"]').click();
          await page.locator(".sail").nth(1).click();
          await page.locator('[data-cmd="close"]').last().click();
          await waitForAssets(page);
          // Set lighting quality BEFORE entering Follow mode (sun button hides inside Follow)
          await page.getByLabel("切换光照", { exact: true }).click();
          await page.locator(".lighting .levels button").filter({ hasText: args.quality }).click();
          await page.getByLabel("关闭光照设置", { exact: true }).click();
          // Open People -> OldZhou (family0) -> Follow (walk) -> Mid-walk ("途中")
          await page.locator('[data-cmd="people"]').last().click();
          await page.locator('[data-cmd="family0"]').last().click();
          await page.locator('[data-cmd="walk"]').last().click();
          await page.locator(".walk-console .wards button").filter({ hasText: "途中" }).click();
        } else {
          await page.goto(url);
          await page.evaluate((payload) => {
            localStorage.setItem("portsim-v1", payload);
            localStorage.setItem("portsim-assets", "hd");
          }, makeSave(shot.state));
          await page.goto(url);
          await page.locator("canvas").waitFor({ state: "visible" });
          await page.locator("[data-tile]").first().waitFor({ state: "attached" });
          await waitForAssets(page);
          await page.getByLabel("观景模式", { exact: true }).click();
          await page.getByLabel("切换光照", { exact: true }).click();
          await page.locator(".lighting .levels button").filter({ hasText: args.quality }).click();
          await page.getByLabel("关闭光照设置", { exact: true }).click();
        }
        lastKey = key;
      }

      if (shot.mode !== "follow") {
        await page.getByLabel("切换光照", { exact: true }).click();
        await page.locator(".lighting .moments button").filter({ hasText: shot.light }).click();
        await page.getByLabel("关闭光照设置", { exact: true }).click();

        await page.locator("nav.stops button").filter({ hasText: shot.stop }).click();
        const cx = args.width / 2, cy = args.height / 2;
        if (shot.mode === "counter") {
          // Tight view of Ah Tang's open j=2 counter window
          await page.getByLabel("放大", { exact: true }).click();
          await page.getByLabel("放大", { exact: true }).click();
          await page.getByLabel("放大", { exact: true }).click();
          await page.mouse.move(cx - 10, cy + 10);
          await page.mouse.down();
          await page.mouse.move(cx - 38, cy + 18, { steps: 6 });
          await page.mouse.up();
        } else if (shot.mode === "crosswalk") {
          await page.getByLabel("放大", { exact: true }).click();
        } else if (shot.mode === "dock") {
          await page.getByLabel("放大", { exact: true }).click();
          await page.mouse.move(cx, cy);
          await page.mouse.down();
          await page.mouse.move(cx - 16, cy - 18, { steps: 6 });
          await page.mouse.up();
        }
      }

      await settle(page, shot.waitMs ?? 300);

      await page.evaluate(() => {
        const s = document.createElement("style");
        s.id = "__hide_ui_taskc__";
        s.textContent = ".photo :is(aside,nav,.cinema,.suntime){opacity:0!important}";
        document.head.appendChild(s);
        if (!document.querySelector(".photo")) {
          const css = document.createElement("style");
          css.id = "__hide_hud_follow__";
          css.textContent = ".walk-ui,header,footer,aside,nav,.hud,.panel,.bar,.dock,.suntime,.cinema,.controls,.strip,.pin,#goal,#hint{opacity:0!important;pointer-events:none!important}";
          document.head.appendChild(css);
        }
      });
      await settle(page, 60);

      const file = `${shot.id}.png`;
      await page.screenshot({ path: path.join(outDir, file) });
      await page.evaluate(() => {
        document.getElementById("__hide_ui_taskc__")?.remove();
        document.getElementById("__hide_hud_follow__")?.remove();
      });

      const telemetry = await page.evaluate(() => ({
        shop: window.__PORTSIM_SHOP_STATS__ || null,
        chars: window.__PORTSIM_CHAR_STATS__ || null,
        port: window.__PORTSIM_PORT_STATS__ || null,
        queue: window.__PORTSIM_QUEUE_STATS__ || null,
      }));
      captured.push({ id: shot.id, label: shot.label, file, ...telemetry });
      console.log(`captured ${shot.id} (${shot.label})`);
    }

    await context.close();
  } finally {
    await browser.close();
  }

  fs.writeFileSync(
    path.join(outDir, "manifest.json"),
    JSON.stringify({ createdAt: new Date().toISOString(), distPath, quality: args.quality, views: captured, errors }, null, 2) + "\n",
  );
  if (errors.length) {
    console.warn("Errors:", errors);
    process.exitCode = 1;
  }
  console.log(`Saved ${captured.length} views to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
