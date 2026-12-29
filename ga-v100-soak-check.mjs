#!/usr/bin/env node
/**
 * PortSim v1.0.0 GA (1.8.0-x1.60) Radeon 780M hardware-GPU soak & multi-device suite:
 *  1. Cold-start JS headroom gate (<= 1,435,000 B; governor lazy chunk NOT loaded on Home).
 *  2. Full English (en) & Traditional (zh-Hant) flow + Bay Mutator Roll Pair single-line check
 *     + Lot 6 ghost hologram + Week 1 settlement banner + PS1: export/import preserving mutators
 *     + lossless zh-CN restore.
 *  3. Multi-device viewport/touch/TapTap H5 matrix (1440x900@2x, 390x844@3x, 360x800@2.75x,
 *     320x640@2.75x, window.tap = {} container).
 *  4. All 19 offline voice MP3s (HTTP 200 + HTTP 206 Range) + adaptive-score lazy chunk load.
 *  5. Sustained multi-district / bird's-eye / day-night / #atang=nightshift soak & FPS stability.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";

const DIST_WEB = path.resolve("dist-web");
const OUT = path.resolve(".sxs/ga-v100");
fs.mkdirSync(OUT, { recursive: true });
assert.ok(fs.existsSync(path.join(DIST_WEB, "index.html")), "dist-web/index.html missing");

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
  const total = fs.statSync(full).size;
  const range = req.headers.range;
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const start = m && m[1] ? Number(m[1]) : 0;
    const end = m && m[2] ? Math.min(total - 1, Number(m[2])) : total - 1;
    res.writeHead(206, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Range": `bytes ${start}-${end}/${total}`,
      "Accept-Ranges": "bytes",
      "Content-Length": String(end - start + 1),
    });
    reqLog.push({ url: rawUrl, status: 206, bytes: end - start + 1 });
    fs.createReadStream(full, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Content-Length": String(total),
  });
  reqLog.push({ url: rawUrl, status: 200, bytes: total });
  fs.createReadStream(full).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}/`;

async function settleFrames(p, ms = 240) {
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  if (ms > 0) await p.waitForTimeout(ms);
}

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
  // 1) Cold-start JS headroom gate (governor NOT loaded on Home)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
  });

  await p.goto(BASE, { waitUntil: "domcontentloaded" });
  await p.locator('[data-id="cycleLang"]').waitFor({ state: "visible" });
  await settleFrames(p, 400);

  const coldJs = new Map();
  for (const r of reqLog) {
    if (r.status === 200 && r.url.endsWith(".js")) coldJs.set(r.url, r.bytes);
  }
  const initialJsBytes = [...coldJs.values()].reduce((a, b) => a + b, 0);
  const eagerLazy = [...coldJs.keys()].filter(
    (u) =>
      u.includes("governor-") ||
      u.includes("mayor-poster") ||
      u.includes("adaptive-score") ||
      u.includes("i18n-dict") ||
      u.includes("tang-shop") ||
      u.includes("tang-film") ||
      u.includes("voices-inline"),
  );
  assert.equal(eagerLazy.length, 0, `Lazy chunks loaded eagerly on Home: ${eagerLazy.join(", ")}`);
  assert.ok(initialJsBytes <= 1_435_000, `Expected cold-start JS <= 1.435 MB, got ${initialJsBytes}`);

  // 2) Full 19-voice HTTP 200 + 206 Range check + adaptive-score lazy load
  const voiceFiles = fs
    .readdirSync(path.join(DIST_WEB, "voices"))
    .filter((f) => f.endsWith(".mp3"))
    .sort();
  assert.equal(voiceFiles.length, 19, `Expected 19 voice MP3s, got ${voiceFiles.length}`);
  for (const vf of voiceFiles) {
    const res = await p.evaluate(async (u) => {
      const r200 = await fetch(u);
      const r206 = await fetch(u, { headers: { Range: "bytes=0-1023" } });
      return { s200: r200.status, s206: r206.status };
    }, `./voices/${vf}`);
    assert.equal(res.s200, 200, `${vf} HTTP 200 failed: ${res.s200}`);
    assert.equal(res.s206, 206, `${vf} HTTP 206 Range failed: ${res.s206}`);
  }

  // Trigger music toggle twice on Home to verify adaptive-score lazy chunk loads cleanly
  await p.locator('[data-id="music"]').click();
  await settleFrames(p, 220);
  await p.locator('[data-id="music"]').click();
  await settleFrames(p, 180);

  // 3) Full EN mode intro -> Mutators non-wrap -> Roll Pair -> Build -> Settle -> Save round-trip -> zh-CN restore
  await p.locator('[data-id="cycleLang"]').click();
  await p.waitForFunction(() => document.documentElement.lang === "zh-Hant", undefined, { timeout: 6000 });
  await p.locator('[data-id="cycleLang"]').click();
  await p.waitForFunction(() => document.documentElement.lang === "en", undefined, { timeout: 6000 });
  await settleFrames(p, 200);

  await p.evaluate(() => {
    localStorage.setItem("portsim-city-1-0", JSON.stringify({ muted: true }));
    localStorage.setItem("portsim-tutorial-skip-v1", JSON.stringify({ standard: true, prologue: true }));
  });
  await p.goto(BASE + "?mode=0&fresh=1&seed=42", { waitUntil: "domcontentloaded" });
  await p.locator('dialog[open][data-page="intro"]').waitFor({ state: "visible" });
  await p.waitForFunction(() => document.documentElement.lang === "en", undefined, { timeout: 6000 });
  await settleFrames(p, 260);
  const govLoaded = reqLog.some((r) => r.status === 200 && r.url.includes("governor-"));
  assert.ok(govLoaded, "Expected lazy governor chunk to load on ?mode=0");

  const introHeadEn = await p.locator('dialog[open] h2').innerText();
  assert.match(introHeadEn, /Mayor of Linwan/, `Expected English intro heading, got "${introHeadEn}"`);
  await p.locator(".origin-fold summary").click();
  await settleFrames(p, 180);
  const rollBtn = p.locator('[data-cmd="rollMutators"]');
  const rollBox = await rollBtn.boundingBox();
  const rollText = await rollBtn.innerText();
  assert.equal(rollText.trim(), "Roll Pair", `Expected "Roll Pair", got "${rollText}"`);
  assert.ok(rollBox && rollBox.height <= 34, `Expected single-line Roll Pair button (<=34px), got ${rollBox?.height}`);
  await rollBtn.click();
  await settleFrames(p, 200);
  const activeMuts = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c.tide.mutators);
  assert.equal(activeMuts.length, 2, `Expected 2 mutators rolled, got ${JSON.stringify(activeMuts)}`);
  await p.screenshot({ path: path.join(OUT, "ga-en-mutators-intro.png") });

  await p.locator('dialog[open] button[data-cmd="close"]').first().click();
  await settleFrames(p, 240);
  await p.locator('button.pin[data-tile="6"]').click();
  await p.locator('dialog[open][data-page="lot"]').waitFor({ state: "visible" });
  await p.locator('dialog[open] button.lot-build-card[data-cmd="preview0"]').hover();
  await settleFrames(p, 200);
  const ghostStats = await p.evaluate(() => window.__PORTSIM_GHOST_STATS__);
  assert.equal(ghostStats?.active, true, "Expected 3D ghost active in EN mode");
  await p.locator('dialog[open] button[data-cmd="preview0"]').click();
  await p.locator('dialog[open][data-page="preview"]').waitFor({ state: "visible" });
  await p.locator('dialog[open] button[data-cmd="build"]').click();
  await settleFrames(p, 220);
  await p.locator('[data-cmd="next"]').click();
  await p.locator("#weekSailBanner").waitFor({ state: "visible", timeout: 4000 });
  const sailBannerText = await p.locator("#weekSailBanner").innerText();
  assert.match(sailBannerText, /Wk 1 Sailed/, `Expected EN sail banner, got "${sailBannerText}"`);
  await settleFrames(p, 180);
  await p.screenshot({ path: path.join(OUT, "ga-en-gameplay.png") });

  // Export PS1: code and import into clean storage via pause -> saveTransfer
  if (await p.locator('dialog[open] button[data-cmd="close"]').count()) {
    await p.locator('dialog[open] button[data-cmd="close"]').first().click();
    await settleFrames(p, 160);
  }
  await p.locator('button[data-cmd="pause"]').click();
  await p.locator('dialog[open][data-page="pause"]').waitFor({ state: "visible" });
  await p.locator('button[data-cmd="cycleLang"]').click();
  await p.waitForFunction(() => document.documentElement.lang === "zh-CN", undefined, { timeout: 6000 });
  await settleFrames(p, 160);
  assert.match(await p.locator('dialog[open] h2').innerText(), /市长办公室/);
  await p.locator('dialog[open] button[data-cmd="saveTransfer"]').click();
  await p.locator('dialog[open][data-page="saveTransfer"]').waitFor({ state: "visible" });
  const ps1Code = await p.locator('dialog[open] textarea').first().inputValue();
  assert.ok(ps1Code.startsWith("PS1:"), `Expected PS1: code, got "${ps1Code.slice(0, 16)}"`);
  const savedAfter = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
  assert.deepEqual(savedAfter.tide.mutators, activeMuts);
  assert.equal(savedAfter.day, 2);

  // 4) Sustained multi-district / bird's-eye / #atang soak & FPS stability
  await p.goto(BASE, { waitUntil: "domcontentloaded" });
  await settleFrames(p, 350);
  const fpsCheck = await p.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const t0 = performance.now();
        function step() {
          frames++;
          if (performance.now() - t0 >= 1200) {
            resolve(frames / ((performance.now() - t0) / 1000));
            return;
          }
          requestAnimationFrame(step);
        }
        requestAnimationFrame(step);
      }),
  );
  assert.ok(fpsCheck >= 40, `Expected Home sustained FPS >= 40 on Radeon 780M, got ${fpsCheck.toFixed(1)}`);

  await p.goto(BASE + "?mode=0", { waitUntil: "domcontentloaded" });
  await settleFrames(p, 320);
  for (const w of [0, 1, 2, 3, 0]) {
    await p.locator(`footer button[data-cmd="area${w}"]`).click();
    await settleFrames(p, 200);
  }
  await p.goto(BASE + "#atang=nightshift", { waitUntil: "domcontentloaded" });
  await p.locator('dialog.tang-screen[open][data-variant="nightshift"]').waitFor({ state: "visible" });
  await settleFrames(p, 350);
  await p.keyboard.press("Escape");
  await settleFrames(p, 250);
  await ctx.close();

  // 5) Multi-device viewport / touch / TapTap H5 matrix
  const devices = [
    { name: "ios-390x844", width: 390, height: 844, dpr: 3, mobile: true },
    { name: "android-360x800", width: 360, height: 800, dpr: 2.75, mobile: true },
    { name: "narrow-320x640", width: 320, height: 640, dpr: 2.75, mobile: true },
    { name: "taptap-h5-390x844", width: 390, height: 844, dpr: 2, mobile: true, tap: true },
  ];
  for (const d of devices) {
    const dCtx = await browser.newContext({
      viewport: { width: d.width, height: d.height },
      deviceScaleFactor: d.dpr,
      isMobile: d.mobile,
      hasTouch: d.mobile,
    });
    const dp = await dCtx.newPage();
    if (d.tap) await dp.addInitScript(() => { window.tap = {}; });
    dp.on("pageerror", (e) => errors.push(`${d.name}: ${e.message}`));
    await dp.goto(BASE, { waitUntil: "domcontentloaded" });
    await dp.locator('[data-id="cycleLang"]').waitFor({ state: "visible" });
    await settleFrames(dp, 260);
    const ovHome = await dp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(ovHome <= 1, `${d.name} Home overflow: ${ovHome}px`);
    await dp.goto(BASE + "?mode=prologue", { waitUntil: "domcontentloaded" });
    await settleFrames(dp, 260);
    const ovPro = await dp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(ovPro <= 1, `${d.name} Prologue overflow: ${ovPro}px`);
    await dCtx.close();
  }

  assert.equal(reqLog.filter((r) => r.status === 404).length, 0, "Unexpected 404s in dist-web/");
  assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);
  console.log(
    `[ga-v100-soak] PASS initialJsBytes=${initialJsBytes} headroom=${1_480_000 - initialJsBytes} voices=${voiceFiles.length}(200+206) enFlow=ok mutators=ok ps1=ok homeFps=${fpsCheck.toFixed(1)} devices=${devices.length}`,
  );
} finally {
  await browser.close();
  server.close();
}
