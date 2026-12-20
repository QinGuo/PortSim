#!/usr/bin/env node
/**
 * Deterministic 7-view capture for PortSim 1.8.0-x1.7 Apex WebGL 2 Ceiling:
 * Works identically against both 1.8.0-x1.6 (before) and 1.8.0-x1.7 (after).
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function parseArgs(argv) {
  const args = {
    out: ".sxs/apex-before",
    dist: "dist/index.html",
    width: 1600,
    height: 1000,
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

const SHOTS = [
  {
    id: "street-morning-close",
    label: "清晨 07:30 · 早餐街特写（细木作/人物/接触阴影）",
    light: "清晨",
    stop: "早餐街",
    mode: "stop",
    waitMs: 420,
  },
  {
    id: "crosswalk-traffic-close",
    label: "清晨 07:30 · 斑马线近景（微缩车模/圆润行人/轮胎接触阴影）",
    light: "清晨",
    stop: "斑马线",
    mode: "stop",
    waitMs: 420,
  },
  {
    id: "dock-vessel-waterline",
    label: "清晨 07:30 · 码头与货轮水线（集装箱锁件/船壳泡沫圈/吊机细缆 MSAA）",
    light: "清晨",
    stop: "码头",
    mode: "stop",
    waitMs: 420,
  },
  {
    id: "bay-reef-refraction",
    label: "正午 13:00 · 海湾浅海（比尔-朗伯透明折射/水下焦散礁石/浪花圈）",
    light: "正午",
    stop: "海湾",
    mode: "bay-close",
    waitMs: 440,
  },
  {
    id: "pavilion-sunset-msaa",
    label: "落日 18:20 · 东南滨海亭与住宅（釉青瓦/4× MSAA/半分辨率 GTAO）",
    light: "落日",
    stop: null,
    mode: "pavilion",
    waitMs: 420,
  },
  {
    id: "night-overview-bloom",
    label: "夜晚 22:00 · 全景（Bloom 防过曝与夜间水面倒影）",
    light: "夜晚",
    stop: null,
    mode: "overview",
    waitMs: 400,
  },
  {
    id: "night-street-bloom",
    label: "夜晚 22:00 · 早餐街近景（暖光与湿润路面防过曝）",
    light: "夜晚",
    stop: "早餐街",
    mode: "stop",
    waitMs: 400,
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
    for (let i = 0; i < 120; i++) {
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
    page.setDefaultTimeout(20000);
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error" || (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))) {
        errors.push(`console(${m.type()}): ${m.text()}`);
      }
    });

    const url = pathToFileURL(distPath).href;
    await page.goto(url);
    await page.evaluate((payload) => {
      localStorage.setItem("portsim-v1", payload);
      localStorage.setItem("portsim-assets", "hd");
    }, makeSave(STATE_ACTIVE));
    await page.goto(url);
    await page.locator("canvas").waitFor({ state: "visible" });
    await page.locator("[data-tile]").first().waitFor({ state: "attached" });
    await waitForAssets(page);
    await page.getByLabel("观景模式", { exact: true }).click();
    await page.getByLabel("切换光照", { exact: true }).click();
    await page.locator(".lighting .levels button").filter({ hasText: args.quality }).click();
    await page.getByLabel("关闭光照设置", { exact: true }).click();

    const cx = args.width / 2;
    const cy = args.height / 2;

    for (const shot of SHOTS) {
      await page.getByLabel("切换光照", { exact: true }).click();
      await page.locator(".lighting .moments button").filter({ hasText: shot.light }).click();
      await page.getByLabel("关闭光照设置", { exact: true }).click();

      if (shot.mode === "overview") {
        await page.getByLabel("回到全景", { exact: true }).click();
      } else if (shot.mode === "stop") {
        await page.locator("nav.stops button").filter({ hasText: shot.stop }).click();
      } else if (shot.mode === "bay-close") {
        await page.locator("nav.stops button").filter({ hasText: "海湾" }).click();
        await page.getByLabel("放大", { exact: true }).click();
        await page.mouse.move(cx - 120, cy + 40);
        await page.mouse.down();
        await page.mouse.move(cx + 80, cy - 30, { steps: 6 });
        await page.mouse.up();
      } else if (shot.mode === "pavilion") {
        await page.getByLabel("回到全景", { exact: true }).click();
        await page.getByLabel("放大", { exact: true }).click();
        await page.getByLabel("放大", { exact: true }).click();
        await page.mouse.move(cx + 120, cy + 190);
        await page.mouse.down();
        await page.mouse.move(cx - 130, cy - 90, { steps: 6 });
        await page.mouse.up();
      }

      await settle(page, shot.waitMs ?? 360);

      await page.evaluate(() => {
        const s = document.createElement("style");
        s.id = "__hide_ui_apex__";
        s.textContent = ".photo :is(aside,nav,.cinema,.suntime){opacity:0!important}";
        document.head.appendChild(s);
      });
      await settle(page, 60);

      const file = `${shot.id}.png`;
      await page.screenshot({ path: path.join(outDir, file) });
      await page.evaluate(() => document.getElementById("__hide_ui_apex__")?.remove());

      const telemetry = await page.evaluate(() => ({
        canvas: (() => {
          const c = document.querySelector("canvas");
          return c ? { w: c.width, h: c.height } : null;
        })(),
        guard: window.__PORTSIM_QUALITY_GUARD__ || null,
        shop: window.__PORTSIM_SHOP_STATS__ || null,
        port: window.__PORTSIM_PORT_STATS__ || null,
        landmarks: window.__PORTSIM_LANDMARK_STATS__ || null,
      }));
      captured.push({ id: shot.id, label: shot.label, file, ...telemetry });
      console.log(`captured ${shot.id} (${shot.label}) [${telemetry.canvas?.w}x${telemetry.canvas?.h}]`);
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
