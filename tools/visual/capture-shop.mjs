#!/usr/bin/env node
/**
 * Deterministic multi-state capture for Phase 3 Task B: "Three Mornings" (同一条街的三个早晨).
 * Captures all 4 GDD Section 06 scenarios, boardwalk overflow stalls, night open/closed,
 * and front-shop closeup on real AMD Radeon 780M hardware acceleration (DISPLAY=:0).
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function parseArgs(argv) {
  const args = {
    out: ".sxs/taskb-after",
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
    id: "street-morning1-workers4",
    label: "早晨一 · 6号站保留夜班 · 四店全开（工装队伍）",
    light: "清晨",
    stop: "早餐街",
    mode: "street",
    state: {
      day: 1,
      cash: 220,
      total: 0,
      sites: [6, -1, -1, -1],
      off: [false, false, false, false],
      tech: -1,
      lost: false,
      action: -1,
    },
  },
  {
    id: "street-morning2-closed2",
    label: "早晨二 · 无人码头首次日结 · 两店营业（两店关闭）",
    light: "清晨",
    stop: "早餐街",
    mode: "street",
    state: {
      day: 3,
      cash: 220,
      total: 31,
      sites: [6, -1, 10, -1],
      off: [false, false, false, false],
      tech: 2,
      lost: true,
      action: -1,
    },
  },
  {
    id: "street-morning3-market3",
    label: "早晨三 · 4号集市在运 · 第三店重开（提篮住户）",
    light: "清晨",
    stop: "早餐街",
    mode: "street",
    state: {
      day: 3,
      cash: 220,
      total: 31,
      sites: [6, 4, 10, -1],
      off: [false, false, false, false],
      tech: 2,
      lost: true,
      action: -1,
    },
  },
  {
    id: "street-morning4a-heatwave2",
    label: "热浪日 · 暂停集市 · 3→2",
    light: "清晨",
    stop: "早餐街",
    mode: "street",
    state: {
      day: 4,
      cash: 260,
      total: 49,
      sites: [6, 4, 10, -1],
      off: [false, true, false, false],
      tech: 2,
      lost: true,
      action: -1,
    },
  },
  {
    id: "street-morning4b-resumed3",
    label: "热浪后 · 重启集市 · 2→3（夜班未复职）",
    light: "清晨",
    stop: "早餐街",
    mode: "street",
    state: {
      day: 5,
      cash: 300,
      total: 67,
      sites: [6, 4, 10, -1],
      off: [false, false, false, false],
      tech: 2,
      lost: true,
      action: -1,
    },
  },
  {
    id: "closeup-morning-reopen3",
    label: "前街近景 · 3号店关 / 阿棠店重开（提篮住户）",
    light: "清晨",
    stop: "早餐街",
    mode: "closeup",
    state: {
      day: 3,
      cash: 220,
      total: 31,
      sites: [6, 4, 10, -1],
      off: [false, false, false, false],
      tech: 2,
      lost: true,
      action: -1,
    },
  },
  {
    id: "street-night-open4",
    label: "夜晚 22:00 · 四店全开",
    light: "夜晚",
    stop: "早餐街",
    mode: "street",
    state: {
      day: 1,
      cash: 220,
      total: 0,
      sites: [6, -1, -1, -1],
      off: [false, false, false, false],
      tech: -1,
      lost: false,
      action: -1,
    },
  },
  {
    id: "street-night-closed2",
    label: "夜晚 22:00 · 撤班两店（停业全黑）",
    light: "夜晚",
    stop: "早餐街",
    mode: "street",
    state: {
      day: 3,
      cash: 220,
      total: 31,
      sites: [6, -1, 10, -1],
      off: [false, false, false, false],
      tech: 2,
      lost: true,
      action: -1,
    },
  },
  {
    id: "boardwalk-morning-stalls6",
    label: "住宅外侧木栈道 · 7家营业（3座溢出摊位）",
    light: "清晨",
    stop: "街坊",
    mode: "boardwalk",
    state: {
      day: 5,
      cash: 180,
      total: 52,
      sites: [9, 4, -1, 3],
      off: [false, false, false, false],
      tech: 1,
      lost: false,
      action: -1,
    },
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
    let lastSaveKey = "";

    for (const shot of SHOTS) {
      const savePayload = makeSave(shot.state);
      if (savePayload !== lastSaveKey) {
        await page.goto(url);
        await page.evaluate((payload) => {
          localStorage.setItem("portsim-v1", payload);
        }, savePayload);
        await page.goto(url);
        await page.locator("canvas").waitFor({ state: "visible" });
        await page.locator("[data-tile]").first().waitFor({ state: "attached" });
        await page.evaluate(async () => {
          for (let i = 0; i < 40; i++) {
            const st = window.__PORTSIM_SHOP_STATS__;
            if (!st || st.status === "ready" || st.status === "fallback" || st.status === "legacy") break;
            await new Promise((r) => setTimeout(r, 25));
          }
        });
        await page.getByLabel("观景模式", { exact: true }).click();
        await page.getByLabel("切换光照", { exact: true }).click();
        await page.locator(".lighting .levels button").filter({ hasText: args.quality }).click();
        await page.getByLabel("关闭光照设置", { exact: true }).click();
        lastSaveKey = savePayload;
      }

      await page.getByLabel("切换光照", { exact: true }).click();
      await page.locator(".lighting .moments button").filter({ hasText: shot.light }).click();
      await page.getByLabel("关闭光照设置", { exact: true }).click();

      await page.locator("nav.stops button").filter({ hasText: shot.stop }).click();
      const cx = args.width / 2, cy = args.height / 2;
      if (shot.mode === "closeup") {
        await page.getByLabel("放大", { exact: true }).click();
        await page.getByLabel("放大", { exact: true }).click();
        await page.mouse.move(cx - 10, cy + 10);
        await page.mouse.down();
        await page.mouse.move(cx - 48, cy + 20, { steps: 6 });
        await page.mouse.up();
      } else if (shot.mode === "boardwalk") {
        await page.getByLabel("放大", { exact: true }).click();
        await page.mouse.move(cx + 10, cy + 40);
        await page.mouse.down();
        await page.mouse.move(cx + 35, cy - 115, { steps: 6 });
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
      const telemetry = await page.evaluate(() => ({
        shop: window.__PORTSIM_SHOP_STATS__ || null,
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
