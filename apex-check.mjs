#!/usr/bin/env node
/**
 * Automated verification suite for PortSim 1.8.0-x1.7 Apex WebGL 2 Ceiling & Auto-Quality Guard:
 *   1. All 4 quality buttons (节能 / 均衡 / 高画质 / 极致) exist and switch with 0 console/GLSL/GL_INVALID errors
 *   2. window.__PORTSIM_QUALITY_GUARD__: compressedTrimFormat === "DXT5_1024", maxSamples === 0 on Mesa radeonsi (artifact workaround) else >= 4
 *   3. ?autoguard=slow triggers autoDowngraded === true on unlocked localStorage; locked Tier 3 stays at 3
 *   4. Night near-white clipping (< 0.15%) on .sxs/apex-after/night-overview-bloom.png & night-street-bloom.png
 *   5. Live unlocked Radeon 780M FPS: 节能 >= 24, 均衡 >= 42, 高画质 >= 44, 极致 >= 36
 *   6. Unified "原版方块" <-> "精模店面" toggle + ?landmarks=fail fallback
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const URL = pathToFileURL(DIST).href;

const STATE_ACTIVE = {
  day: 2, cash: 160, total: 13,
  sites: [6, -1, -1, 3], off: [false, false, false, false],
  tech: -1, lost: false, action: -1,
};

function makeSave(state) {
  return JSON.stringify({ s: state, history: [], mute: true, target: 82, map: 1, seed: 43 });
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
  // 1. Night near-white clipping (< 0.15%)
  const ovClip = measureClippingPct(".sxs/apex-after/night-overview-bloom.png");
  const stClip = measureClippingPct(".sxs/apex-after/night-street-bloom.png");
  console.log(`[Bloom] apex-after overview clipped=${ovClip.toFixed(4)}% | street clipped=${stClip.toFixed(4)}%`);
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
    // 2. 4-tier quality buttons, DXT5_1024, maxSamples >= 4, live unlocked FPS, shader errors
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: "no-preference",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error" || (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))) {
        errors.push(`console(${m.type()}): ${m.text()}`);
      }
    });
    await page.addInitScript(() => {
      window.__PORTSIM_SCREEN_FRAMES__ = 0;
      const origBind = WebGL2RenderingContext.prototype.bindFramebuffer;
      WebGL2RenderingContext.prototype.bindFramebuffer = function (target, fb) {
        if (fb === null && target === this.FRAMEBUFFER) window.__PORTSIM_SCREEN_FRAMES__++;
        return origBind.call(this, target, fb);
      };
    });
    await page.goto(URL);
    await page.evaluate((payload) => {
      localStorage.setItem("portsim-v1", payload);
      localStorage.setItem("portsim-assets", "hd");
    }, makeSave(STATE_ACTIVE));
    await page.goto(URL);
    await page.locator("canvas").waitFor({ state: "visible" });
    await waitForAssets(page);

    const guardInit = await page.evaluate(() => window.__PORTSIM_QUALITY_GUARD__);
    const isRadeonsi = await page.evaluate(() => {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2");
      const dbg = gl?.getExtension("WEBGL_debug_renderer_info");
      return Boolean(dbg && /radeonsi/i.test(String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "")));
    });
    console.log("[Guard] Initial telemetry:", JSON.stringify(guardInit), "isRadeonsi:", isRadeonsi);
    assert.equal(guardInit.compressedTrimFormat, "DXT5_1024", "Expected S3TC DXT5_1024 trim atlas on Radeon 780M");
    if (isRadeonsi) {
      assert.equal(guardInit.maxSamples, 0, `Expected maxSamples === 0 on Mesa radeonsi, got ${guardInit.maxSamples}`);
    } else {
      assert.ok(guardInit.maxSamples >= 4, `Expected maxSamples >= 4, got ${guardInit.maxSamples}`);
    }

    await page.getByLabel("观景模式", { exact: true }).click();
    await page.getByLabel("切换光照", { exact: true }).click();
    const levelTexts = await page.locator(".lighting .levels button").allInnerTexts();
    assert.deepEqual(levelTexts, ["节能", "均衡", "高画质", "极致"]);
    console.log("[UI] PASS: 4 quality tiers rendered:", levelTexts.join(" | "));
    await page.getByLabel("关闭光照设置", { exact: true }).click();

    for (const [tier, minFps] of [["节能", 24], ["均衡", 42], ["高画质", 44], ["极致", 36]]) {
      await page.getByLabel("切换光照", { exact: true }).click();
      await page.locator(".lighting .levels button").filter({ hasText: tier }).click();
      await page.getByLabel("关闭光照设置", { exact: true }).click();
      await page.waitForTimeout(380);
      const res = await page.evaluate(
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

    // Toggle check ("原版方块" <-> "精模店面")
    await page.getByLabel("切换光照", { exact: true }).click();
    await page.locator(".lighting button").filter({ hasText: "原版方块" }).click();
    await waitForAssets(page);
    const leg = await page.evaluate(() => ({
      shop: window.__PORTSIM_SHOP_STATS__?.mode,
      lm: window.__PORTSIM_LANDMARK_STATS__?.mode,
    }));
    assert.deepEqual(leg, { shop: "legacy", lm: "legacy" });
    await page.locator(".lighting button").filter({ hasText: "精模店面" }).click();
    await waitForAssets(page);
    const hd2 = await page.evaluate(() => ({
      shop: window.__PORTSIM_SHOP_STATS__?.mode,
      lm: window.__PORTSIM_LANDMARK_STATS__?.mode,
    }));
    assert.deepEqual(hd2, { shop: "hd", lm: "hd" });
    console.log("[Toggle] PASS: legacy <-> hd");
    await ctx.close();

    // 3. Auto-Quality Watchdog: unlocked ?autoguard=slow MUST auto-downgrade
    const slowCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "no-preference",
    });
    const slowPage = await slowCtx.newPage();
    slowPage.on("pageerror", (e) => errors.push(`slow pageerror: ${e.message}`));
    await slowPage.goto(URL + "?autoguard=slow");
    await slowPage.locator("canvas").waitFor({ state: "visible" });
    await slowPage.waitForFunction(
      () => window.__PORTSIM_QUALITY_GUARD__?.autoDowngraded === true,
      null,
      { timeout: 6000 },
    );
    const slowGuard = await slowPage.evaluate(() => window.__PORTSIM_QUALITY_GUARD__);
    assert.ok(slowGuard.activeLevel < slowGuard.initialLevel, "Expected activeLevel < initialLevel");
    console.log("[AutoGuard] PASS (unlocked slow):", JSON.stringify(slowGuard));
    await slowCtx.close();

    // 4. Auto-Quality Watchdog: user-locked Tier 3 MUST stay at 3 even with ?autoguard=slow
    const lockCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "no-preference",
    });
    const lockPage = await lockCtx.newPage();
    lockPage.on("pageerror", (e) => errors.push(`lock pageerror: ${e.message}`));
    await lockPage.goto(URL);
    await lockPage.evaluate(() => localStorage.setItem("portsim-quality", "3"));
    await lockPage.goto(URL + "?autoguard=slow");
    await lockPage.locator("canvas").waitFor({ state: "visible" });
    await lockPage.waitForTimeout(1000);
    const lockGuard = await lockPage.evaluate(() => window.__PORTSIM_QUALITY_GUARD__);
    assert.equal(lockGuard.activeLevel, 3);
    assert.equal(lockGuard.locked, true);
    assert.equal(lockGuard.autoDowngraded, false);
    console.log("[AutoGuard] PASS (locked Tier 3 preserved):", JSON.stringify(lockGuard));
    await lockCtx.close();

    // 5. ?landmarks=fail fallback
    const fbCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "reduce",
    });
    const fbPage = await fbCtx.newPage();
    fbPage.on("pageerror", (e) => errors.push(`fb pageerror: ${e.message}`));
    await fbPage.goto(URL + "?landmarks=fail");
    await fbPage.locator("canvas").waitFor({ state: "visible" });
    await waitForAssets(fbPage);
    const fb = await fbPage.evaluate(() => window.__PORTSIM_LANDMARK_STATS__?.status);
    assert.equal(fb, "fallback");
    console.log("[Fallback] PASS: ?landmarks=fail -> status=fallback");
    await fbCtx.close();

    assert.equal(errors.length, 0, `Errors detected:\n${errors.slice(0, 6).join("\n")}`);
    console.log("\nALL APEX WEBGL 2 CEILING & AUTO-QUALITY GUARD CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("APEX CHECK FAILED:", err);
  process.exit(1);
});
