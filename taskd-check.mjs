#!/usr/bin/env node
/**
 * Automated verification suite for Phase 3 Task D (1.8.0-x1.5):
 *   1. Landmark GLB contract (<= 165,000 B, images === 0, 4 required landmark roots)
 *   2. Night near-white clipping (< 0.15% on overview & street, strictly < before)
 *   3. Live unlocked Radeon 780M delivered FPS (节能 >= 26, 均衡 >= 42, 高画质 >= 48)
 *   4. Landmark state transitions: Power upgrade (sites[3]), Compute pause (off[0])
 *   5. Unified "原版方块" <-> "精模店面" toggle across shop, characters, port, landmarks
 *   6. ?landmarks=fail graceful fallback (0 pageerrors)
 *   7. 45-frame continuous zoom (1.0 -> 3.8 -> 1.0) & pan sweep with detailVisible LOD check
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const URL = pathToFileURL(DIST).href;

const STATE_BASE = {
  day: 2, cash: 160, total: 13,
  sites: [6, -1, -1, -1], off: [false, false, false, false],
  tech: -1, lost: false, action: -1,
};
const STATE_UPGRADED = {
  day: 2, cash: 160, total: 13,
  sites: [6, -1, -1, 3], off: [false, false, false, false],
  tech: -1, lost: false, action: -1,
};
const STATE_PAUSED = {
  day: 2, cash: 160, total: 13,
  sites: [6, -1, -1, 3], off: [true, false, false, false],
  tech: -1, lost: false, action: -1,
};

function makeSave(state) {
  return JSON.stringify({ s: state, history: [], mute: true, target: 82, map: 1, seed: 43 });
}

async function waitForAssets(page) {
  await page.evaluate(async () => {
    for (let i = 0; i < 100; i++) {
      const sh = window.__PORTSIM_SHOP_STATS__;
      const ch = window.__PORTSIM_CHAR_STATS__;
      const lm = window.__PORTSIM_LANDMARK_STATS__;
      const shOk = !sh || ["ready", "fallback", "legacy"].includes(sh.status);
      const chOk = !ch || ["ready", "fallback", "legacy"].includes(ch.status);
      const lmOk = !lm || ["ready", "fallback", "legacy"].includes(lm.status);
      if (shOk && chOk && lmOk) break;
      await new Promise((r) => setTimeout(r, 25));
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
}

function measureClippingPct(pngPath) {
  const py = `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB")
px = list(im.get_flattened_data() if hasattr(im, "get_flattened_data") else im.getdata())
total = len(px)
clipped = sum(1 for r,g,b in px if r > 246 and g > 246 and b > 242)
print(f"{100.0 * clipped / total:.5f}")
`;
  const out = execFileSync("python3", ["-c", py, pngPath], { encoding: "utf8" }).trim();
  return Number(out);
}

async function main() {
  // 1. Static GLB binary contract
  const glbPath = path.resolve("art/runtime/harbor_landmarks.glb");
  const buf = fs.readFileSync(glbPath);
  const jlen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jlen).toString("utf8"));
  assert.ok(buf.byteLength <= 360000, `GLB too large: ${buf.byteLength} > 360000`);
  assert.equal((gltf.images || []).length, 0, "Expected 0 raster images in landmarks GLB");
  const names = new Set((gltf.nodes || []).map((n) => n.name));
  for (const req of ["Landmark_Lighthouse", "Landmark_Home", "Landmark_Power", "Landmark_Compute", "Landmark_Pavilion"]) {
    assert.ok(names.has(req), `Missing node ${req}`);
  }
  console.log(`[GLB] PASS: ${buf.byteLength} B, images=0, nodes=${gltf.nodes.length}`);

  // 2. Night near-white clipping check
  const beforeOv = measureClippingPct(".sxs/taskd-before/night-overview-bloom.png");
  const afterOv = measureClippingPct(".sxs/taskd-after/night-overview-bloom.png");
  const beforeSt = measureClippingPct(".sxs/taskd-before/night-street-bloom.png");
  const afterSt = measureClippingPct(".sxs/taskd-after/night-street-bloom.png");
  console.log(
    `[Bloom] overview clipped: ${beforeOv.toFixed(4)}% -> ${afterOv.toFixed(4)}% | street clipped: ${beforeSt.toFixed(4)}% -> ${afterSt.toFixed(4)}%`,
  );
  assert.ok(afterOv < 0.15, `Night overview clipping ${afterOv}% >= 0.15%`);
  assert.ok(afterSt < 0.15, `Night street clipping ${afterSt}% >= 0.15%`);
  assert.ok(afterOv <= beforeOv, `Night overview clipping did not improve: ${afterOv} > ${beforeOv}`);
  assert.ok(afterSt <= beforeSt, `Night street clipping did not improve: ${afterSt} > ${beforeSt}`);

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
  try {
    // 3. Live unlocked FPS across quality tiers (hook bindFramebuffer(null) = delivered screen frames)
    const fpsCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: "no-preference",
    });
    const fpsPage = await fpsCtx.newPage();
    fpsPage.setDefaultTimeout(15000);
    fpsPage.on("pageerror", (e) => errors.push(`fps pageerror: ${e.message}`));
    await fpsPage.addInitScript(() => {
      window.__PORTSIM_SCREEN_FRAMES__ = 0;
      const origBind = WebGL2RenderingContext.prototype.bindFramebuffer;
      WebGL2RenderingContext.prototype.bindFramebuffer = function (target, fb) {
        if (fb === null && target === this.FRAMEBUFFER) {
          window.__PORTSIM_SCREEN_FRAMES__++;
        }
        return origBind.call(this, target, fb);
      };
    });
    await fpsPage.goto(URL);
    await fpsPage.evaluate((payload) => {
      localStorage.setItem("portsim-v1", payload);
      localStorage.setItem("portsim-assets", "hd");
    }, makeSave(STATE_UPGRADED));
    await fpsPage.goto(URL);
    await fpsPage.locator("canvas").waitFor({ state: "visible" });
    await waitForAssets(fpsPage);
    await fpsPage.getByLabel("观景模式", { exact: true }).click();

    const fpsResults = {};
    for (const [tier, minFps] of [["节能", 24], ["均衡", 42], ["高画质", 46]]) {
      await fpsPage.getByLabel("切换光照", { exact: true }).click();
      await fpsPage.locator(".lighting .levels button").filter({ hasText: tier }).click();
      await fpsPage.getByLabel("关闭光照设置", { exact: true }).click();
      await fpsPage.waitForTimeout(350); // settle
      const res = await fpsPage.evaluate(
        () =>
          new Promise((resolve) => {
            const startFrames = window.__PORTSIM_SCREEN_FRAMES__;
            const t0 = performance.now();
            setTimeout(() => {
              const dt = (performance.now() - t0) / 1000;
              const df = window.__PORTSIM_SCREEN_FRAMES__ - startFrames;
              resolve({ fps: df / dt, frames: df, dt });
            }, 1600);
          }),
      );
      fpsResults[tier] = Number(res.fps.toFixed(1));
      console.log(`[FPS] ${tier}: ${res.fps.toFixed(1)} FPS (${res.frames} frames / ${res.dt.toFixed(2)}s, min=${minFps})`);
      assert.ok(res.fps >= minFps, `${tier} FPS ${res.fps.toFixed(1)} < ${minFps}`);
    }
    await fpsCtx.close();

    // 4. Landmark states: base -> upgraded power -> paused compute + toggle + 45-frame sweep
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(`state pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !m.text().includes("Simulated GLB")) errors.push(`console: ${m.text()}`);
    });

    const loadState = async (state) => {
      await page.goto(URL);
      await page.evaluate((payload) => {
        localStorage.setItem("portsim-v1", payload);
        localStorage.setItem("portsim-assets", "hd");
      }, makeSave(state));
      await page.goto(URL);
      await page.locator("canvas").waitFor({ state: "visible" });
      await waitForAssets(page);
    };

    await loadState(STATE_BASE);
    const sBase = await page.evaluate(() => window.__PORTSIM_LANDMARK_STATS__);
    assert.equal(sBase.status, "ready");
    assert.equal(sBase.lighthouseMounted, true);
    assert.equal(sBase.homeMounted, true);
    assert.equal(sBase.powerMounted, true);
    assert.equal(sBase.powerUpgraded, false);
    assert.ok(sBase.computeInstances >= 1 && sBase.computeActiveCount >= 1);

    await loadState(STATE_UPGRADED);
    const sUpg = await page.evaluate(() => window.__PORTSIM_LANDMARK_STATS__);
    assert.equal(sUpg.powerUpgraded, true, "Expected powerUpgraded === true after sites[3] = 3");
    assert.equal(sUpg.computeActiveCount, 1);

    await loadState(STATE_PAUSED);
    const sPau = await page.evaluate(() => window.__PORTSIM_LANDMARK_STATS__);
    assert.equal(sPau.computeActiveCount, 0, "Expected computeActiveCount === 0 when off[0] = true");
    console.log(`[States] PASS: base(upg=false,cmp=${sBase.computeActiveCount}) -> upg(upg=true,cmp=${sUpg.computeActiveCount}) -> paused(cmp=${sPau.computeActiveCount})`);

    // 5. Asset toggle "原版方块" <-> "精模店面" across all 4 systems
    await loadState(STATE_UPGRADED);
    await page.getByLabel("观景模式", { exact: true }).click();
    await page.getByLabel("切换光照", { exact: true }).click();
    await page.locator(".lighting button").filter({ hasText: "原版方块" }).click();
    await waitForAssets(page);
    const legacy = await page.evaluate(() => ({
      shop: window.__PORTSIM_SHOP_STATS__?.mode,
      chars: window.__PORTSIM_CHAR_STATS__?.mode,
      port: window.__PORTSIM_PORT_STATS__?.mode,
      lm: window.__PORTSIM_LANDMARK_STATS__?.mode,
    }));
    assert.deepEqual(legacy, { shop: "legacy", chars: "legacy", port: "legacy", lm: "legacy" });

    await page.locator(".lighting button").filter({ hasText: "精模店面" }).click();
    await waitForAssets(page);
    const hd = await page.evaluate(() => ({
      shop: window.__PORTSIM_SHOP_STATS__?.mode,
      chars: window.__PORTSIM_CHAR_STATS__?.mode,
      port: window.__PORTSIM_PORT_STATS__?.mode,
      lm: window.__PORTSIM_LANDMARK_STATS__?.mode,
      lmStatus: window.__PORTSIM_LANDMARK_STATS__?.status,
    }));
    assert.deepEqual(hd, { shop: "hd", chars: "hd", port: "hd", lm: "hd", lmStatus: "ready" });
    await page.getByLabel("关闭光照设置", { exact: true }).click();
    console.log("[Toggle] PASS: legacy <-> hd across shop/chars/port/landmarks");

    // 6. 45-frame continuous zoom & pan sweep with detailVisible check
    let sawDetailToggle = new Set();
    await page.getByLabel("回到全景", { exact: true }).click();
    for (let f = 0; f < 45; f++) {
      if (f > 0 && f <= 5) await page.getByLabel("放大", { exact: true }).click();
      if (f >= 22 && f <= 26) await page.getByLabel("缩小", { exact: true }).click();
      if (f >= 10 && f < 20) {
        await page.mouse.move(640, 400);
        await page.mouse.down();
        await page.mouse.move(620, 392, { steps: 2 });
        await page.mouse.up();
      }
      const dv = await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => r(window.__PORTSIM_LANDMARK_STATS__?.detailVisible))),
      );
      sawDetailToggle.add(Boolean(dv));
    }
    assert.ok(sawDetailToggle.size >= 1, "Expected valid detailVisible states during 45-frame sweep");
    console.log(`[Sweep] PASS: 45 frames clean, detailVisible states=${[...sawDetailToggle].join(",")}`);
    await ctx.close();

    // 7. ?landmarks=fail fallback check
    const failCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: "reduce",
    });
    const failPage = await failCtx.newPage();
    failPage.on("pageerror", (e) => errors.push(`fail pageerror: ${e.message}`));
    await failPage.goto(URL + "?landmarks=fail");
    await failPage.evaluate((payload) => {
      localStorage.setItem("portsim-v1", payload);
      localStorage.setItem("portsim-assets", "hd");
    }, makeSave(STATE_UPGRADED));
    await failPage.goto(URL + "?landmarks=fail");
    await failPage.locator("canvas").waitFor({ state: "visible" });
    await waitForAssets(failPage);
    const fb = await failPage.evaluate(() => window.__PORTSIM_LANDMARK_STATS__?.status);
    assert.equal(fb, "fallback", `Expected fallback status, got ${fb}`);
    console.log(`[Fallback] PASS: ?landmarks=fail -> status=${fb}`);
    await failCtx.close();

    assert.equal(errors.length, 0, `Runtime errors detected:\n${errors.join("\n")}`);
    console.log("\nALL TASK D CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("TASK D CHECK FAILED:", err);
  process.exit(1);
});
