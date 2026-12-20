#!/usr/bin/env node
/**
 * Automated verification suite for PortSim 1.8.0-x1.6 Ultra Miniature Polish:
 *   1. 5-landmark GLB contract (<= 360,000 B, images === 0, all 5 landmark roots incl. Landmark_Pavilion)
 *   2. Zero WebGL shader compilation / console / page errors across all upgraded shaders
 *   3. All 5 landmarks mounted in harbor + unified "原版方块" <-> "精模店面" toggle + ?landmarks=fail fallback
 *   4. Night near-white clipping (< 0.15% on .sxs/ultra-after/night-overview-bloom & night-street-bloom)
 *   5. Live unlocked Radeon 780M FPS (节能 >= 24, 均衡 >= 42, 高画质 >= 46)
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const URL = pathToFileURL(DIST).href;

const STATE_UPGRADED = {
  day: 2, cash: 160, total: 13,
  sites: [6, -1, -1, 3], off: [false, false, false, false],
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
  return Number(execFileSync("python3", ["-c", py, pngPath], { encoding: "utf8" }).trim());
}

async function main() {
  // 1. 5-landmark GLB binary contract
  const glbPath = path.resolve("art/runtime/harbor_landmarks.glb");
  const buf = fs.readFileSync(glbPath);
  const jlen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jlen).toString("utf8"));
  assert.ok(buf.byteLength <= 360000, `GLB too large: ${buf.byteLength} > 360000`);
  assert.equal((gltf.images || []).length, 0, "Expected 0 raster images");
  const names = new Set((gltf.nodes || []).map((n) => n.name));
  for (const req of ["Landmark_Lighthouse", "Landmark_Home", "Landmark_Power", "Landmark_Compute", "Landmark_Pavilion"]) {
    assert.ok(names.has(req), `Missing required node ${req}`);
  }
  console.log(`[GLB] PASS: ${buf.byteLength} B, images=0, nodes=${gltf.nodes.length} (5 landmarks incl. Pavilion)`);

  // 2. Night near-white clipping (< 0.15%)
  const ovClip = measureClippingPct(".sxs/ultra-after/night-overview-bloom.png");
  const stClip = measureClippingPct(".sxs/ultra-after/night-street-bloom.png");
  console.log(`[Bloom] ultra-after overview clipped=${ovClip.toFixed(4)}% | street clipped=${stClip.toFixed(4)}%`);
  assert.ok(ovClip < 0.15, `Night overview clipping ${ovClip}% >= 0.15%`);
  assert.ok(stClip < 0.15, `Night street clipping ${stClip}% >= 0.15%`);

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
    // 3. Live unlocked FPS across quality tiers + shader error check
    const fpsCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: "no-preference",
    });
    const fpsPage = await fpsCtx.newPage();
    fpsPage.setDefaultTimeout(15000);
    fpsPage.on("pageerror", (e) => errors.push(`fps pageerror: ${e.message}`));
    fpsPage.on("console", (m) => {
      if (m.type() === "error" || (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))) {
        errors.push(`console(${m.type()}): ${m.text()}`);
      }
    });
    await fpsPage.addInitScript(() => {
      window.__PORTSIM_SCREEN_FRAMES__ = 0;
      const origBind = WebGL2RenderingContext.prototype.bindFramebuffer;
      WebGL2RenderingContext.prototype.bindFramebuffer = function (target, fb) {
        if (fb === null && target === this.FRAMEBUFFER) window.__PORTSIM_SCREEN_FRAMES__++;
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

    for (const [tier, minFps] of [["节能", 24], ["均衡", 42], ["高画质", 46]]) {
      await fpsPage.getByLabel("切换光照", { exact: true }).click();
      await fpsPage.locator(".lighting .levels button").filter({ hasText: tier }).click();
      await fpsPage.getByLabel("关闭光照设置", { exact: true }).click();
      await fpsPage.waitForTimeout(350);
      const res = await fpsPage.evaluate(
        () =>
          new Promise((resolve) => {
            const sf0 = window.__PORTSIM_SCREEN_FRAMES__;
            const t0 = performance.now();
            setTimeout(() => {
              const dt = (performance.now() - t0) / 1000;
              const df = window.__PORTSIM_SCREEN_FRAMES__ - sf0;
              resolve({ fps: df / dt, frames: df, dt });
            }, 1600);
          }),
      );
      console.log(`[FPS] ${tier}: ${res.fps.toFixed(1)} FPS (${res.frames} frames / ${res.dt.toFixed(2)}s, min=${minFps})`);
      assert.ok(res.fps >= minFps, `${tier} FPS ${res.fps.toFixed(1)} < ${minFps}`);
    }

    // 4. All 5 landmarks mounted + unified toggle
    const stHd = await fpsPage.evaluate(() => window.__PORTSIM_LANDMARK_STATS__);
    assert.equal(stHd.status, "ready");
    assert.equal(stHd.lighthouseMounted, true);
    assert.equal(stHd.homeMounted, true);
    assert.equal(stHd.powerMounted, true);
    assert.equal(stHd.pavilionMounted, true, "Expected Landmark_Pavilion mounted on Lot 11");
    assert.ok(stHd.computeInstances >= 1);
    console.log("[Mount] PASS: all 5 landmarks mounted (incl. Pavilion)");

    await fpsPage.getByLabel("切换光照", { exact: true }).click();
    await fpsPage.locator(".lighting button").filter({ hasText: "原版方块" }).click();
    await waitForAssets(fpsPage);
    const leg = await fpsPage.evaluate(() => ({
      shop: window.__PORTSIM_SHOP_STATS__?.mode,
      chars: window.__PORTSIM_CHAR_STATS__?.mode,
      port: window.__PORTSIM_PORT_STATS__?.mode,
      lm: window.__PORTSIM_LANDMARK_STATS__?.mode,
      pav: window.__PORTSIM_LANDMARK_STATS__?.pavilionMounted,
    }));
    assert.deepEqual(leg, { shop: "legacy", chars: "legacy", port: "legacy", lm: "legacy", pav: false });

    await fpsPage.locator(".lighting button").filter({ hasText: "精模店面" }).click();
    await waitForAssets(fpsPage);
    const hd2 = await fpsPage.evaluate(() => ({
      shop: window.__PORTSIM_SHOP_STATS__?.mode,
      chars: window.__PORTSIM_CHAR_STATS__?.mode,
      port: window.__PORTSIM_PORT_STATS__?.mode,
      lm: window.__PORTSIM_LANDMARK_STATS__?.mode,
      pav: window.__PORTSIM_LANDMARK_STATS__?.pavilionMounted,
    }));
    assert.deepEqual(hd2, { shop: "hd", chars: "hd", port: "hd", lm: "hd", pav: true });
    console.log("[Toggle] PASS: legacy <-> hd across shop/chars/port/all-5-landmarks");
    await fpsCtx.close();

    // 5. ?landmarks=fail fallback
    const fbCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: "reduce",
    });
    const fbPage = await fbCtx.newPage();
    fbPage.on("pageerror", (e) => errors.push(`fb pageerror: ${e.message}`));
    await fbPage.goto(URL + "?landmarks=fail");
    await fbPage.evaluate((payload) => {
      localStorage.setItem("portsim-v1", payload);
      localStorage.setItem("portsim-assets", "hd");
    }, makeSave(STATE_UPGRADED));
    await fbPage.goto(URL + "?landmarks=fail");
    await fbPage.locator("canvas").waitFor({ state: "visible" });
    await waitForAssets(fbPage);
    const fb = await fbPage.evaluate(() => window.__PORTSIM_LANDMARK_STATS__?.status);
    assert.equal(fb, "fallback");
    console.log("[Fallback] PASS: ?landmarks=fail -> status=fallback");
    await fbCtx.close();

    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);
    console.log("\nALL ULTRA MINIATURE POLISH CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("ULTRA CHECK FAILED:", err);
  process.exit(1);
});
