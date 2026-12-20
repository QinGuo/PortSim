#!/usr/bin/env node
/**
 * Deterministic multi-state closeup capture for Ah Tang's corner breakfast shop (Lot 1, j=2).
 * Uses real AMD Radeon 780M hardware acceleration on DISPLAY=:0.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function parseArgs(argv) {
  const args = {
    out: ".sxs/shop-after",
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

const SHOTS = [
  {
    id: "closeup-morning-open4",
    label: "角铺近景 · 清晨 07:30 · 四店全开",
    light: "清晨",
    stores: 4,
    mode: "closeup",
  },
  {
    id: "closeup-morning-closed2",
    label: "角铺近景 · 清晨 07:30 · 撤班两店（停业落门）",
    light: "清晨",
    stores: 2,
    mode: "closeup",
  },
  {
    id: "closeup-morning-reopen3",
    label: "角铺近景 · 清晨 07:30 · 集市三店（重开）",
    light: "清晨",
    stores: 3,
    mode: "closeup",
  },
  {
    id: "closeup-sunset-open4",
    label: "角铺近景 · 落日 18:20 · 四店全开",
    light: "落日",
    stores: 4,
    mode: "closeup",
  },
  {
    id: "closeup-night-open4",
    label: "角铺近景 · 夜晚 22:00 · 四店全开",
    light: "夜晚",
    stores: 4,
    mode: "closeup",
  },
  {
    id: "closeup-night-closed2",
    label: "角铺近景 · 夜晚 22:00 · 撤班两店（熄灯）",
    light: "夜晚",
    stores: 2,
    mode: "closeup",
  },
  {
    id: "street-morning-open4",
    label: "早餐街 · 清晨 07:30 · 四店全开",
    light: "清晨",
    stores: 4,
    mode: "street",
  },
];

function makeSave(stores) {
  // Challenge state matching canonical 4 / 2 / 3 store configurations
  const base = {
    s: {
      day: 3,
      cash: 220,
      total: 31,
      sites: [6, stores === 3 ? 4 : -1, stores === 4 ? -1 : 10, -1],
      off: [false, false, false, false],
      tech: 2,
      lost: stores !== 4,
      action: -1,
    },
    history: [],
    mute: true,
    target: 82,
    map: 1,
    seed: 43,
  };
  return JSON.stringify(base);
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
    page.setDefaultTimeout(12000);
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`console: ${m.text()}`);
    });

    const url = pathToFileURL(distPath).href;
    let lastStores = -1;

    for (const shot of SHOTS) {
      if (shot.stores !== lastStores) {
        await page.goto(url);
        await page.evaluate((payload) => {
          localStorage.setItem("portsim-v1", payload);
        }, makeSave(shot.stores));
        await page.goto(url);
        await page.locator("canvas").waitFor({ state: "visible" });
        await page.locator("[data-tile]").first().waitFor({ state: "attached" });
        // Wait briefly for async GLB decode if present
        await page.evaluate(async () => {
          for (let i = 0; i < 40; i++) {
            const st = window.__PORTSIM_SHOP_STATS__;
            if (!st || st.status === "ready" || st.status === "fallback" || st.status === "legacy") break;
            await new Promise((r) => setTimeout(r, 25));
          }
        });
        await page.getByLabel("观景模式", { exact: true }).click();
        // Set quality once per reload
        await page.getByLabel("切换光照", { exact: true }).click();
        await page.locator(".lighting .levels button").filter({ hasText: args.quality }).click();
        await page.getByLabel("关闭光照设置", { exact: true }).click();
        lastStores = shot.stores;
      }

      // Set lighting moment
      await page.getByLabel("切换光照", { exact: true }).click();
      await page.locator(".lighting .moments button").filter({ hasText: shot.light }).click();
      await page.getByLabel("关闭光照设置", { exact: true }).click();

      // Move camera to exact stop
      await page.locator("nav.stops button").filter({ hasText: "早餐街" }).click();
      if (shot.mode === "closeup") {
        // Zoom cleanly to max 4.8 and nudge south-west to frame j=2 counter heroically
        await page.getByLabel("放大", { exact: true }).click();
        await page.getByLabel("放大", { exact: true }).click();
        const cx = args.width / 2, cy = args.height / 2;
        await page.mouse.move(cx - 120, cy + 40);
        await page.mouse.down();
        await page.mouse.move(cx + 8, cy - 34, { steps: 6 });
        await page.mouse.up();
      }
      await settle(page, 260);
      await page.evaluate(() => {
        const s = document.createElement("style");
        s.id = "__hide_ui_shot__";
        s.textContent = ".photo :is(aside,nav,.cinema,.suntime){opacity:0!important}";
        document.head.appendChild(s);
      });
      await settle(page, 60);

      const file = `${shot.id}.png`;
      await page.screenshot({ path: path.join(outDir, file) });
      await page.evaluate(() => document.getElementById("__hide_ui_shot__")?.remove());
      const shopStats = await page.evaluate(() => window.__PORTSIM_SHOP_STATS__ || null);
      captured.push({ id: shot.id, label: shot.label, file, shopStats });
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
  console.log(`Saved ${captured.length} shop views to ${outDir}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
