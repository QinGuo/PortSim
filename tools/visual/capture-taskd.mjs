#!/usr/bin/env node
/**
 * Deterministic multi-state capture for Phase 3 Task D:
 * Night Bloom calibration, morning sun contrast, coastal reefs & Kelvin wake,
 * and 4 remastered Blender 5.3 landmarks (Lighthouse, Home terraces, Power, Compute).
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function parseArgs(argv) {
  const args = {
    out: ".sxs/taskd-before",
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

const STATE_ACTIVE = {
  day: 2,
  cash: 160,
  total: 13,
  sites: [6, -1, -1, 3],
  off: [false, false, false, false],
  tech: -1,
  lost: false,
  action: -1,
};

const STATE_COMPUTE_PAUSED = {
  day: 2,
  cash: 160,
  total: 13,
  sites: [6, -1, -1, 3],
  off: [true, false, false, false],
  tech: -1,
  lost: false,
  action: -1,
};

const SHOTS = [
  {
    id: "night-overview-bloom",
    label: "夜晚 22:00 · 全景（车灯/灯笼防过曝对照）",
    light: "夜晚",
    stop: null,
    mode: "overview",
    state: STATE_ACTIVE,
    waitMs: 360,
  },
  {
    id: "night-street-bloom",
    label: "夜晚 22:00 · 早餐街近景（暖光与湿润路面）",
    light: "夜晚",
    stop: "早餐街",
    mode: "street1",
    state: STATE_ACTIVE,
    waitMs: 360,
  },
  {
    id: "morning-overview-landmarks",
    label: "清晨 07:30 · 全景（四地标 + 晨光对比）",
    light: "清晨",
    stop: null,
    mode: "overview",
    state: STATE_ACTIVE,
    waitMs: 360,
  },
  {
    id: "lighthouse-reefs-wake",
    label: "清晨 07:30 · 海湾（精模灯塔/礁石群/开尔文船尾流）",
    light: "清晨",
    stop: "海湾",
    mode: "stop",
    state: STATE_ACTIVE,
    waitMs: 420,
  },
  {
    id: "sunset-bay-wake",
    label: "落日 18:20 · 海湾（夕照水面/礁石/尾流）",
    light: "落日",
    stop: "海湾",
    mode: "stop",
    state: STATE_ACTIVE,
    waitMs: 420,
  },
  {
    id: "home-garden-terraces",
    label: "清晨 07:30 · 住宅区（花园退台公寓精模）",
    light: "清晨",
    stop: "街坊",
    mode: "street1",
    state: STATE_ACTIVE,
    waitMs: 360,
  },
  {
    id: "power-and-compute",
    label: "清晨 07:30 · 东岸（双曲线冷却塔电站 + 算力站）",
    light: "清晨",
    stop: null,
    mode: "east",
    state: STATE_ACTIVE,
    waitMs: 360,
  },
  {
    id: "compute-paused-night",
    label: "夜晚 22:00 · 算力站暂停熄灯对照",
    light: "夜晚",
    stop: null,
    mode: "east",
    state: STATE_COMPUTE_PAUSED,
    waitMs: 360,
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
    for (let i = 0; i < 80; i++) {
      const sh = window.__PORTSIM_SHOP_STATS__;
      const ch = window.__PORTSIM_CHAR_STATS__;
      const lm = window.__PORTSIM_LANDMARK_STATS__;
      const shOk = !sh || ["ready", "fallback", "legacy"].includes(sh.status);
      const chOk = !ch || ["ready", "fallback", "legacy"].includes(ch.status);
      const lmOk = !lm || ["ready", "fallback", "legacy"].includes(lm.status);
      if (shOk && chOk && lmOk) break;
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
      const key = JSON.stringify(shot.state);
      if (key !== lastKey) {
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
        lastKey = key;
      }

      await page.getByLabel("切换光照", { exact: true }).click();
      await page.locator(".lighting .moments button").filter({ hasText: shot.light }).click();
      await page.getByLabel("关闭光照设置", { exact: true }).click();

      const cx = args.width / 2, cy = args.height / 2;
      if (shot.mode === "overview") {
        await page.getByLabel("回到全景", { exact: true }).click();
      } else if (shot.mode === "stop") {
        await page.locator("nav.stops button").filter({ hasText: shot.stop }).click();
      } else if (shot.mode === "street1") {
        await page.locator("nav.stops button").filter({ hasText: shot.stop }).click();
        await page.getByLabel("放大", { exact: true }).click();
      } else if (shot.mode === "east") {
        await page.getByLabel("回到全景", { exact: true }).click();
        await page.getByLabel("放大", { exact: true }).click();
        await page.getByLabel("放大", { exact: true }).click();
        await page.mouse.move(cx + 180, cy - 40);
        await page.mouse.down();
        await page.mouse.move(cx - 120, cy + 70, { steps: 6 });
        await page.mouse.up();
      }

      await settle(page, shot.waitMs ?? 320);

      await page.evaluate(() => {
        const s = document.createElement("style");
        s.id = "__hide_ui_taskd__";
        s.textContent = ".photo :is(aside,nav,.cinema,.suntime){opacity:0!important}";
        document.head.appendChild(s);
      });
      await settle(page, 60);

      const file = `${shot.id}.png`;
      await page.screenshot({ path: path.join(outDir, file) });
      await page.evaluate(() => document.getElementById("__hide_ui_taskd__")?.remove());

      const telemetry = await page.evaluate(() => ({
        shop: window.__PORTSIM_SHOP_STATS__ || null,
        chars: window.__PORTSIM_CHAR_STATS__ || null,
        port: window.__PORTSIM_PORT_STATS__ || null,
        landmarks: window.__PORTSIM_LANDMARK_STATS__ || null,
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
