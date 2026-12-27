#!/usr/bin/env node
/**
 * Deterministic screenshot capture for PortSim SxS visual comparison.
 * Never overwrites repo-root preview images; outputs to --out directory.
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const VIEW_SPECS = {
  "ui-portrait": {
    label: "竖屏主界面 · 清晨",
    viewport: { width: 430, height: 900 },
    photo: false,
    stop: null,
    light: "清晨",
  },
  "overview-morning": {
    label: "全景 · 清晨",
    viewport: { width: 960, height: 640 },
    photo: true,
    stop: null,
    light: "清晨",
  },
  "overview-sunset": {
    label: "全景 · 落日",
    viewport: { width: 960, height: 640 },
    photo: true,
    stop: null,
    light: "落日",
  },
  "overview-bluehour": {
    label: "全景 · 蓝调",
    viewport: { width: 960, height: 640 },
    photo: true,
    stop: null,
    light: "蓝调",
  },
  "overview-night": {
    label: "全景 · 夜晚",
    viewport: { width: 960, height: 640 },
    photo: true,
    stop: null,
    light: "夜晚",
  },
  "breakfast-street": {
    label: "早餐街 · 清晨",
    viewport: { width: 960, height: 640 },
    photo: true,
    stop: "早餐街",
    light: "清晨",
  },
  crosswalk: {
    label: "斑马线 · 清晨",
    viewport: { width: 960, height: 640 },
    photo: true,
    stop: "斑马线",
    light: "清晨",
  },
  "harbor-dock": {
    label: "码头 · 落日",
    viewport: { width: 960, height: 640 },
    photo: true,
    stop: "码头",
    light: "落日",
  },
  bay: {
    label: "海湾 · 落日",
    viewport: { width: 960, height: 640 },
    photo: true,
    stop: "海湾",
    light: "落日",
  },
};

const PRESETS = {
  default: [
    "ui-portrait",
    "overview-morning",
    "overview-sunset",
    "overview-night",
    "breakfast-street",
    "harbor-dock",
  ],
  full: Object.keys(VIEW_SPECS),
};

function parseArgs(argv) {
  const args = {
    out: ".sxs/current",
    dist: "dist/index.html",
    preset: "default",
    views: null,
    quality: "均衡",
    dpr: 1,
    wait: 350,
    live: false,
    note: "",
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === "--live") {
      args.live = true;
    } else if (k === "--help" || k === "-h") {
      console.log(
        [
          "Usage: node capture.mjs [options]",
          "  --out <dir>              Output directory (default: .sxs/current)",
          "  --dist <path>            Built HTML file (default: dist/index.html)",
          "  --preset default|full    View preset (default: default)",
          "  --views a,b,c            Comma-separated view IDs (overrides --preset)",
          "  --quality 节能|均衡|高画质  Render quality preset (default: 均衡)",
          "  --dpr <n>                deviceScaleFactor (default: 1)",
          "  --wait <ms>              Settle delay per shot (default: 350)",
          "  --live                   Disable prefers-reduced-motion freeze",
          "  --note <text>            Optional label saved in manifest.json",
          "",
          `Available views: ${Object.keys(VIEW_SPECS).join(", ")}`,
        ].join("\n"),
      );
      process.exit(0);
    } else if (k.startsWith("--") && i + 1 < argv.length) {
      const key = k.slice(2);
      const val = argv[++i];
      if (key === "dpr" || key === "wait") args[key] = Number(val);
      else args[key] = val;
    } else {
      throw new Error(`Unknown argument: ${k}`);
    }
  }
  return args;
}

async function settle(page, waitMs) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  if (waitMs > 0) await page.waitForTimeout(waitMs);
}

async function main() {
  const args = parseArgs(process.argv);
  const distPath = path.resolve(args.dist);
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Built file not found: ${distPath}. Run "npm run build" first.`,
    );
  }
  const viewIds = args.views
    ? args.views
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : PRESETS[args.preset];
  if (!viewIds || viewIds.length === 0) {
    throw new Error(
      `Invalid --preset "${args.preset}". Use: ${Object.keys(PRESETS).join(", ")}`,
    );
  }
  for (const id of viewIds) {
    if (!VIEW_SPECS[id]) {
      throw new Error(
        `Unknown view "${id}". Available: ${Object.keys(VIEW_SPECS).join(", ")}`,
      );
    }
  }
  const outDir = path.resolve(args.out);
  fs.mkdirSync(outDir, { recursive: true });

  const useGpu = Boolean(process.env.DISPLAY) && process.env.PORTSIM_SXS_CPU !== "1";
  const browser = await chromium.launch(
    useGpu
      ? {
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
        }
      : { channel: "chrome" },
  );
  const errors = [];
  const captured = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 960, height: 640 },
      deviceScaleFactor: args.dpr,
      offline: true,
      reducedMotion: args.live ? "no-preference" : "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(`console: ${m.text()}`);
    });

    await page.goto(pathToFileURL(distPath).href);
    await page.locator("canvas").waitFor({ state: "visible" });
    await page.locator("[data-tile]").first().waitFor({ state: "attached" });

    // Set deterministic quality via lighting panel.
    const openLight = async () => {
      const panel = page.locator(".lighting");
      if (!(await panel.isVisible())) {
        await page.getByLabel("切换光照", { exact: true }).click();
        await panel.waitFor({ state: "visible" });
      }
    };
    const closeLight = async () => {
      const panel = page.locator(".lighting");
      if (await panel.isVisible()) {
        await page.getByLabel("关闭光照设置", { exact: true }).click();
        await panel.waitFor({ state: "hidden" });
      }
    };
    const setLightAndQuality = async (lightLabel, qualityLabel) => {
      await openLight();
      if (qualityLabel) {
        await page
          .locator(".lighting .levels button")
          .filter({ hasText: qualityLabel })
          .click();
      }
      await page
        .locator(".lighting .moments button")
        .filter({ hasText: lightLabel })
        .click();
      await closeLight();
    };
    const setPhotoMode = async (enabled) => {
      const isPhoto = await page
        .locator("main")
        .evaluate((el) => el.classList.contains("photo"));
      if (isPhoto !== enabled) {
        await page.getByLabel("观景模式", { exact: true }).click();
      }
    };

    let currentQualitySet = false;
    for (const id of viewIds) {
      const spec = VIEW_SPECS[id];
      await page.setViewportSize(spec.viewport);
      await setPhotoMode(spec.photo);
      if (spec.stop) {
        await page
          .locator("nav.stops button")
          .filter({ hasText: spec.stop })
          .click();
      } else {
        await page.getByLabel("回到全景", { exact: true }).click();
      }
      await setLightAndQuality(
        spec.light,
        currentQualitySet ? null : args.quality,
      );
      currentQualitySet = true;
      await settle(page, args.wait);

      const file = `${id}.png`;
      await page.screenshot({ path: path.join(outDir, file) });
      const canvasSize = await page
        .locator("canvas")
        .evaluate((c) => ({ width: c.width, height: c.height }));
      captured.push({
        id,
        label: spec.label,
        file,
        viewport: spec.viewport,
        light: spec.light,
        stop: spec.stop,
        photo: spec.photo,
        canvasSize,
      });
      console.log(`captured ${id} (${spec.label})`);
    }

    await context.close();
  } finally {
    await browser.close();
  }

  const stat = fs.statSync(distPath);
  const manifest = {
    createdAt: new Date().toISOString(),
    distPath,
    distMtime: stat.mtime.toISOString(),
    distSize: stat.size,
    quality: args.quality,
    dpr: args.dpr,
    live: args.live,
    note: args.note,
    views: captured,
    errors,
  };
  fs.writeFileSync(
    path.join(outDir, "manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
  );
  if (errors.length > 0) {
    console.warn(`Captured with ${errors.length} console/page error(s):`);
    for (const err of errors) console.warn("  " + err);
  }
  console.log(`Saved ${captured.length} views to ${outDir}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
