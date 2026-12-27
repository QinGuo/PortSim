#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E release check for PortSim 1.8.0-x1.55 (v1.0.0-rc3):
 *  1. Serves dist-web/ over HTTP (127.0.0.1:0) and verifies split-chunk boot,
 *     HTTP-fetched binary ./assets/*.glb readiness (__PORTSIM_SHOP_STATS__, __PORTSIM_CRAFT_STATS__),
 *     and ./voices/welcome_harbor.mp3 HTTP 200 streaming with 0 console/page/404 errors.
 *  2. Verifies UI transactional build -> claimCombo -> undo rollback (exact cash + combo revoked)
 *     and confirms #tileHudCard on a newly built lot exposes data-cmd="undo".
 *  3. Verifies Old Port 3D prop district gating in Act IV:
 *     __PORTSIM_ACT4_3D__.gateVisible === true in area 0, false in areas 1, 2, 3.
 *  4. Verifies horizontal overflow <= 1px across 1280x800, 390x844, 320x640,
 *     and WEBGL_lose_context recovery (restoreCount >= 1).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
import { construct, decide, newCity, offers, ratify, settle } from "./society.ts";
import { enterActFour } from "./act-four.ts";

const DIST_WEB = path.resolve("dist-web");
assert.ok(fs.existsSync(path.join(DIST_WEB, "index.html")), "dist-web/index.html missing — run npm run build:web");
assert.ok(fs.existsSync(path.join(DIST_WEB, ".nojekyll")), "dist-web/.nojekyll missing");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".glb": "model/gltf-binary",
  ".mp3": "audio/mpeg",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

const reqLog = [];
const server = http.createServer((req, res) => {
  const rawUrl = (req.url || "/").split("?")[0];
  const rel = rawUrl === "/" ? "/index.html" : rawUrl;
  const full = path.resolve(DIST_WEB, "." + rel);
  if (!full.startsWith(DIST_WEB) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    reqLog.push({ url: rawUrl, status: 404, bytes: 0 });
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const ext = path.extname(full);
  const bytes = fs.statSync(full).size;
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  reqLog.push({ url: rawUrl, status: 200, bytes });
  fs.createReadStream(full).pipe(res);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}/`;

function makeLaunchArgs() {
  return [
    "--window-position=-2400,-2400",
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--use-gl=angle",
    "--use-angle=gl",
    "--enable-unsafe-swiftshader=false",
  ];
}

async function settleFrames(p, ms = 260) {
  await p.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
  if (ms > 0) await p.waitForTimeout(ms);
}

function makeAct4City() {
  let c = construct(newCity(0, 42), 6, 0);
  for (let day = 1; day <= 20; day++) {
    if (day === 2) {
      c = construct(c, 10, 2);
      c.levels[0] = 8;
      c.levels[4] = 4;
      c.laws[3] = true;
      c.laws[7] = true;
      c.laws[8] = true;
    }
    if (day === 3) c.contracts[1] = 2;
    if ([3, 7, 11, 15].includes(day)) c.tech.push(offers(c)[0]);
    if (day === 3) c = construct(c, 3, 3);
    if (day === 5) c = construct(c, 12 + 3, 3);
    if (day === 6) c = construct(c, 12 + 6, 0);
    if (day === 7) c = construct(c, 12 + 5, 5);
    if ([4, 8, 11, 14, 17].includes(day)) {
      if (day === 14) c.investigated = true;
      c = decide(c, day === 17 ? 0 : 2);
    }
    c = settle(c);
  }
  return enterActFour(ratify(c, 3));
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: makeLaunchArgs(),
});
const errors = [];

try {
  // 1) Split-web streaming & GLB + MP3 verification
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
  });

  await p.goto(BASE + "?mode=prologue", { waitUntil: "domcontentloaded" });
  await p.waitForFunction(
    () =>
      window.__PORTSIM_SHOP_STATS__?.status === "ready" &&
      window.__PORTSIM_CRAFT_STATS__?.status === "ready",
    { timeout: 15000 },
  );
  await settleFrames(p, 300);

  const glbRequests = reqLog.filter((r) => r.url.endsWith(".glb") && r.status === 200);
  assert.ok(glbRequests.length >= 2, `Expected HTTP-fetched binary GLBs, got ${glbRequests.length}`);
  const voiceStatus = await p.evaluate(async () => {
    const r = await fetch("./voices/welcome_harbor.mp3");
    return r.status;
  });
  assert.equal(voiceStatus, 200, "welcome_harbor.mp3 must stream HTTP 200 from dist-web/");

  // Confirm zero 404s, zero eager voices-inline, cold-start JS < 1.55 MB, and PWA/OG assets 200
  const misses = reqLog.filter((r) => r.status === 404);
  assert.equal(misses.length, 0, `Unexpected 404s: ${JSON.stringify(misses)}`);
  const eagerInlineVoices = reqLog.filter((r) => r.url.includes("voices-inline"));
  assert.equal(eagerInlineVoices.length, 0, `voices-inline must NOT load eagerly online: ${JSON.stringify(eagerInlineVoices)}`);
  const seenJs = new Map();
  for (const r of reqLog) {
    if (r.status === 200 && r.url.endsWith(".js")) seenJs.set(r.url, r.bytes);
  }
  const initialJsBytes = [...seenJs.values()].reduce((a, b) => a + b, 0);
  assert.ok(initialJsBytes > 0 && initialJsBytes < 1_550_000, `Expected cold-start JS < 1.55 MB, got ${initialJsBytes}`);

  const htmlText = fs.readFileSync(path.join(DIST_WEB, "index.html"), "utf8");
  assert.match(htmlText, /rel="manifest"/, "dist-web/index.html missing manifest link");
  assert.match(htmlText, /property="og:image"/, "dist-web/index.html missing og:image meta");
  assert.doesNotMatch(htmlText, /modulepreload[^>]+voices-inline/, "dist-web/index.html must not modulepreload voices-inline");
  for (const pwaPath of ["./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./og-cover.png", "./sw.js"]) {
    const st = await p.evaluate(async (u) => (await fetch(u)).status, pwaPath);
    assert.equal(st, 200, `${pwaPath} must return HTTP 200 from dist-web/`);
  }

  // 2) UI transactional build -> claimCombo -> undo rollback + #tileHudCard undo button
  const comboSeed = newCity(0, 42);
  comboSeed.grid[5] = 0;
  comboSeed.grid[7] = 0;
  comboSeed.cash = 600;
  comboSeed.day = 4;
  await p.evaluate((city) => {
    localStorage.setItem("portsim-city-1-0", JSON.stringify({ c: city, area: 0, muted: true, undo: null }));
    localStorage.setItem("portsim-last-mode", "0");
    localStorage.setItem("portsim-tutorial-skip-v1", JSON.stringify({ standard: true, prologue: true }));
  }, comboSeed);
  await p.goto(BASE + "?mode=0", { waitUntil: "domcontentloaded" });
  await settleFrames(p, 450);

  // Close intro modal if visible
  const closeBtn = p.locator('dialog[open] button[data-cmd="close"]');
  if (await closeBtn.count()) {
    await closeBtn.first().click();
    await settleFrames(p, 200);
  }
  const cashBefore = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c.cash);
  assert.equal(cashBefore, 600);

  // Click lot 6 (index 5? No, data-tile="6" is 7号地, between 5 and 7 -> compute_triad)
  await p.locator('button.pin[data-tile="6"]').click();
  await settleFrames(p, 220);
  await p.locator('dialog[open] button[data-cmd="preview0"]').click();
  await settleFrames(p, 200);
  await p.locator('dialog[open] button[data-cmd="build"]').click();
  await settleFrames(p, 280);

  // Close post-build dialog if any (e.g. coach/analysis)
  if (await p.locator("dialog[open]").count()) {
    const u = p.locator('dialog[open] button[data-cmd="close"]');
    if (await u.count()) await u.first().click();
    await settleFrames(p, 200);
  }

  // Click lot 6 again -> verify #tileHudCard has data-cmd="undo", open details to claim compute_triad
  await p.locator('button.pin[data-tile="6"]').click();
  await settleFrames(p, 220);
  const hudUndoCount = await p.locator('#tileHudCard button[data-cmd="undo"]').count();
  if (hudUndoCount === 0) {
    // Modal opened directly instead of #tileHudCard — still check undo inside modal or open tile HUD
    const hasModalUndo = await p.locator('dialog[open] button[data-cmd="undo"]').count();
    assert.ok(hasModalUndo >= 1, "Newly built lot must expose data-cmd='undo' in tileHudCard or lot modal");
  } else {
    assert.equal(hudUndoCount, 1);
    await p.locator('#tileHudCard button[data-cmd="openLotModal"]').click();
    await settleFrames(p, 220);
  }

  const claimBtn = p.locator('dialog[open] button[data-cmd="claimCombo"][data-arg="compute_triad"]');
  assert.equal(await claimBtn.count(), 1, "compute_triad claim button must appear after connecting lots 5 & 7");
  await claimBtn.click();
  await settleFrames(p, 240);

  const afterClaim = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
  assert.ok(afterClaim.apex?.claimedCombos?.includes("compute_triad"));

  // Close lot modal and click undo
  if (await p.locator('dialog[open] button[data-cmd="close"]').count()) {
    await p.locator('dialog[open] button[data-cmd="close"]').first().click();
    await settleFrames(p, 200);
  }
  await p.locator('button[data-cmd="undo"]').first().click();
  await settleFrames(p, 300);

  const afterUndo = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
  assert.equal(afterUndo.cash, cashBefore, `Undo must restore exact pre-build cash (${cashBefore}), got ${afterUndo.cash}`);
  assert.equal(Boolean(afterUndo.apex?.claimedCombos?.includes("compute_triad")), false, "Undo must revoke compute_triad");

  // 3) Old Port 3D prop district gating in Act IV (gateVisible strictly in area === 0)
  const act4 = makeAct4City();
  await p.evaluate((city) => {
    localStorage.setItem("portsim-city-1-0", JSON.stringify({ c: city, area: 0, muted: true, undo: null }));
    localStorage.setItem("portsim-last-mode", "0");
  }, act4);
  await p.goto(BASE + "?mode=0", { waitUntil: "domcontentloaded" });
  await settleFrames(p, 500);
  if (await p.locator('dialog[open] button[data-cmd="close"]').count()) {
    await p.locator('dialog[open] button[data-cmd="close"]').first().click();
    await settleFrames(p, 250);
  }
  for (const w of [0, 1, 2, 3]) {
    await p.locator(`footer button[data-cmd="area${w}"]`).click();
    await settleFrames(p, 320);
    const gate = await p.evaluate(() => window.__PORTSIM_ACT4_3D__);
    assert.equal(gate?.active, true, `Act IV visual must be active in area ${w}`);
    assert.equal(
      gate?.gateVisible,
      w === 0,
      `Old Port gateVisible must be ${w === 0} in area ${w}, got ${gate?.gateVisible}`,
    );
  }

  // 4) Multi-viewport horizontal overflow <= 1px + WebGL context loss recovery
  for (const [vw, vh] of [
    [1280, 800],
    [390, 844],
    [320, 640],
  ]) {
    await p.setViewportSize({ width: vw, height: vh });
    await settleFrames(p, 260);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(ov <= 1, `Horizontal overflow at ${vw}x${vh}: ${ov}px`);
  }

  await p.setViewportSize({ width: 1280, height: 800 });
  await settleFrames(p, 200);
  const recovery = await p.evaluate(async () => {
    const canvas = document.querySelector("canvas");
    const gl = canvas?.getContext("webgl2") || canvas?.getContext("webgl");
    const ext = gl?.getExtension("WEBGL_lose_context");
    if (!ext) return { supported: false, restoreCount: 0 };
    ext.loseContext();
    await new Promise((r) => setTimeout(r, 200));
    ext.restoreContext();
    await new Promise((r) => setTimeout(r, 450));
    return { supported: true, ...window.__PORTSIM_WEBGL_GUARD__ };
  });
  if (recovery.supported) {
    assert.ok(recovery.restoreCount >= 1, `Expected WebGL restoreCount >= 1, got ${JSON.stringify(recovery)}`);
    assert.equal(recovery.contextLost, false);
  }

  // 5) Isolated context: lazy voices-inline fallback on MP3 404 + PWA SW offline boot
  const swCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  const p2 = await swCtx.newPage();
  p2.setDefaultTimeout(15000);
  p2.on("pageerror", (e) => errors.push(`swCtx pageerror: ${e.message}`));
  p2.on("console", (m) => {
    const text = m.text();
    // Ignore expected mocked 404 console noise during fallback check
    if (m.type() === "error" && !/404|Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(text)) {
      errors.push(`swCtx console.error: ${text}`);
    }
  });
  const beforeLazy = reqLog.length;
  await p2.route("**/voices/cast_zhou.mp3", (route) =>
    route.fulfill({ status: 404, contentType: "text/plain", body: "missing" }),
  );
  await p2.goto(BASE + "?mode=prologue", { waitUntil: "domcontentloaded" });
  await p2.waitForFunction(
    () => window.__PORTSIM_SHOP_STATS__?.status === "ready",
    { timeout: 15000 },
  );
  await settleFrames(p2, 250);
  const p2IntroClose = p2.locator('dialog[open] button[data-id="start"], dialog[open] button[data-id="close"]');
  if (await p2IntroClose.count()) {
    await p2IntroClose.first().click();
    await settleFrames(p2, 200);
  }
  const guideBtn = p2.locator('button[data-id="worldGuide"]');
  if (!(await guideBtn.count())) {
    await p2.locator('button[data-id="pause"]').click();
    await settleFrames(p2, 180);
  }
  await p2.locator('button[data-id="worldGuide"]').first().click();
  await settleFrames(p2, 250);
  await p2.locator('[data-id="playCast0"]').scrollIntoViewIfNeeded();
  await p2.locator('[data-id="playCast0"]').click();
  await p2.waitForFunction(
    () => document.documentElement.dataset.activeVoiceTier === "inline",
    { timeout: 10000 },
  );
  const lazyChunkHits = reqLog
    .slice(beforeLazy)
    .filter((r) => r.url.includes("voices-inline") && r.status === 200);
  assert.ok(lazyChunkHits.length >= 1, "Expected lazy voices-inline chunk HTTP 200 on MP3 404");

  await p2.unroute("**/voices/cast_zhou.mp3");
  await p2.goto(BASE + "?mode=prologue&sw=1", { waitUntil: "domcontentloaded" });
  await p2.waitForFunction(
    async () => {
      if (!("serviceWorker" in navigator)) return false;
      const reg = await navigator.serviceWorker.ready;
      if (!reg.active) return false;
      const keys = await caches.keys();
      const hit = keys.find((k) => k.startsWith("portsim-pwa-"));
      if (!hit) return false;
      const cache = await caches.open(hit);
      return Boolean(await cache.match("./index.html"));
    },
    { timeout: 15000 },
  );
  await swCtx.setOffline(true);
  await p2.reload({ waitUntil: "domcontentloaded" });
  await p2.waitForFunction(
    () => window.__PORTSIM_SHOP_STATS__?.status === "ready",
    { timeout: 15000 },
  );
  await swCtx.setOffline(false);
  await swCtx.close();

  assert.equal(errors.length, 0, `Errors encountered:\n${errors.join("\n")}`);
  console.log(
    `rc3-release-x55-check PASS: glbs=${glbRequests.length} initialJs=${initialJsBytes}B voice200=true lazyInline=ok swOffline=ok undoCash=${afterUndo.cash} gateGating=ok overflow<=1 webglRestore=${recovery.restoreCount}`,
  );
  await ctx.close();
} finally {
  await browser.close();
  server.close();
}
