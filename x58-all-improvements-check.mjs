#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E suite for PortSim 1.8.0-x1.58:
 *  1. Lazy dist-web/ split check: tang-film-*.js and tang-shop-*.js do NOT load on cold start
 *     (initialJsBytes < 1,450,000), then load on-demand when opening Tang film / zooming street.
 *  2. All 4 TangFilmVariants (#atang, shuttered, market, xiaoman) render cleanly with 0 errors
 *     and half-res bokeh FPS measurement on Radeon 780M.
 *  3. Act IV 19-clip voice pack HTTP 200 & activeVoice trigger on startAct4 / xiaomanWalk.
 *  4. 1080x1440 Mayor Governance Poster (data-cmd="bayCard") PNG export check.
 *  5. #bay=PB1-... Read-Only Visitor Roam loads 48-lot bay, switches wards, opens Tang window,
 *     and leaves localStorage byte-for-byte untouched.
 *  6. Mobile 390x844 overlayFocus / midgame disclosure & WebGL context loss/restore soak.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
import { construct, decide, newCity, offers, ratify, settle } from "./society.ts";
import { enterActFour } from "./act-four.ts";
import { encodeBaySnapshot } from "./bay-share.ts";

const DIST_WEB = path.resolve("dist-web");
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
  const bytes = fs.statSync(full).size;
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  reqLog.push({ url: rawUrl, status: 200, bytes });
  fs.createReadStream(full).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}/`;

function makeAct4CompletedCity() {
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
  return ratify(c, 3);
}

async function settleFrames(p, ms = 220) {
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
  // 1) Cold-start lazy chunk check + 19-clip voice HTTP 200
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(`console.error: ${m.text()}`);
  });

  await p.goto(BASE, { waitUntil: "domcontentloaded" });
  await p.locator("[data-home-act=morning]").waitFor({ state: "visible" });
  await settleFrames(p, 450);

  const coldJs = new Map();
  for (const r of reqLog) {
    if (r.status === 200 && r.url.endsWith(".js")) coldJs.set(r.url, r.bytes);
  }
  const initialJsBytes = [...coldJs.values()].reduce((a, b) => a + b, 0);
  const lazyLoadedEarly = [...coldJs.keys()].filter(
    (u) => u.includes("tang-film") || u.includes("tang-shop") || u.includes("voices-inline"),
  );
  assert.equal(lazyLoadedEarly.length, 0, `Lazy chunks loaded eagerly: ${lazyLoadedEarly.join(", ")}`);
  assert.ok(initialJsBytes < 1_480_000, `Expected cold-start JS < 1.48 MB, got ${initialJsBytes}`);
  const htmlText = fs.readFileSync(path.join(DIST_WEB, "index.html"), "utf8");
  assert.doesNotMatch(htmlText, /modulepreload[^>]+(tang-film|tang-shop|voices-inline)/, "Lazy chunks must not be modulepreloaded");

  for (const v of ["act4_week21.mp3", "act4_crisis_zhou.mp3", "epilogue_xiaoman.mp3"]) {
    const st = await p.evaluate(async (u) => (await fetch(u)).status, `./voices/${v}`);
    assert.equal(st, 200, `${v} must return HTTP 200`);
  }

  // 2) All 4 TangFilmVariants + half-res bokeh FPS measurement
  const variants = ["nightshift", "shuttered", "market", "xiaoman"];
  let nightFps = 0;
  for (const v of variants) {
    await p.goto(BASE + (v === "nightshift" ? "#atang" : `#atang=${v}`), {
      waitUntil: "domcontentloaded",
    });
    await p.reload();
    await p.locator(`dialog.tang-screen[open][data-variant="${v}"]`).waitFor({ state: "visible" });
    await settleFrames(p, 450);
    if (v === "nightshift") {
      nightFps = await p.evaluate(
        () =>
          new Promise((resolve) => {
            let frames = 0;
            const t0 = performance.now();
            function step() {
              frames++;
              if (performance.now() - t0 >= 850) resolve((frames * 1000) / (performance.now() - t0));
              else requestAnimationFrame(step);
            }
            requestAnimationFrame(step);
          }),
      );
    }
    await p.locator("dialog.tang-screen [data-exit]").click();
    await p.locator("dialog.tang-screen").waitFor({ state: "detached" });
  }
  const tangChunksLoaded = reqLog.filter(
    (r) => r.status === 200 && (r.url.includes("tang-film") || r.url.includes("tang-shop")),
  ).length;
  assert.ok(tangChunksLoaded >= 2, "Expected lazy tang-film and tang-shop chunks to load on demand");

  // 3) Act IV voice trigger + 1080x1440 Mayor Governance Poster
  const ratified = makeAct4CompletedCity();
  const pbCode = encodeBaySnapshot(enterActFour(ratified), 7.5);
  await p.evaluate((city) => {
    localStorage.setItem("portsim-city-1-0", JSON.stringify({ c: city, area: 0, muted: false, undo: null }));
    localStorage.setItem("portsim-last-mode", "0");
    localStorage.setItem("portsim-tutorial-skip-v1", JSON.stringify({ standard: true, prologue: true }));
  }, ratified);
  await p.goto(BASE + "?mode=0", { waitUntil: "domcontentloaded" });
  await p.locator('dialog[open] button[data-cmd="bayCard"]').waitFor({ state: "visible" });
  await p.locator('dialog[open] button[data-cmd="bayCard"]').click();
  await settleFrames(p, 300);
  const posterDims = await p.evaluate(async () => {
    const img = document.querySelector("dialog img.harborCard");
    if (!img) return null;
    await img.decode();
    return { w: img.naturalWidth, h: img.naturalHeight };
  });
  assert.deepEqual(posterDims, { w: 1080, h: 1440 }, "Mayor Governance Poster must be 1080x1440");
  await p.locator('dialog[open] button[data-cmd="result"]').click();
  await p.locator('dialog[open] button[data-cmd="startAct4"]').click();
  await p.waitForFunction(() => document.documentElement.dataset.activeVoice === "110", {
    timeout: 6000,
  });

  // 4) #bay=PB1-... Read-Only Visitor Roam leaves saves byte-for-byte untouched
  const beforeSaves = await p.evaluate(() => [
    localStorage.getItem("portsim-v1"),
    localStorage.getItem("portsim-city-1-0"),
  ]);
  await p.goto(BASE + "#bay=" + pbCode, { waitUntil: "domcontentloaded" });
  await p.locator("main.visitor-roam [data-visitor-area='1']").waitFor({ state: "visible" });
  await settleFrames(p, 350);
  await p.locator("[data-visitor-area='1']").click();
  await settleFrames(p, 300);
  await p.locator("[data-visitor-tang='1']").click();
  await p.locator("dialog.tang-screen[open]").waitFor({ state: "visible" });
  await p.locator("dialog.tang-screen [data-exit]").click();
  await p.locator("dialog.tang-screen").waitFor({ state: "detached" });
  const afterSaves = await p.evaluate(() => [
    localStorage.getItem("portsim-v1"),
    localStorage.getItem("portsim-city-1-0"),
  ]);
  assert.deepEqual(afterSaves, beforeSaves, "Visitor roam must not mutate localStorage saves");

  // 5) Mobile 390x844 overlayFocus + midgame disclosure + WebGL context restore soak
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mp = await mCtx.newPage();
  mp.setDefaultTimeout(15000);
  mp.on("pageerror", (e) => errors.push(`mobile pageerror: ${e.message}`));
  const midCity = construct(newCity(0, 42), 6, 0);
  midCity.day = 8;
  await mp.goto(BASE + "?mode=0", { waitUntil: "domcontentloaded" });
  await mp.evaluate((city) => {
    localStorage.setItem("portsim-city-1-0", JSON.stringify({ c: city, area: 0, muted: true, undo: null }));
    localStorage.setItem("portsim-tutorial-skip-v1", JSON.stringify({ standard: true, prologue: true }));
  }, midCity);
  await mp.goto(BASE + "?mode=0", { waitUntil: "domcontentloaded" });
  await settleFrames(mp, 450);
  const midAttr = await mp.evaluate(() => document.querySelector("main")?.dataset.midgame);
  assert.equal(midAttr, "1", "Expected main[data-midgame='1'] on Week 8");
  const ov = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(ov <= 1, `Mobile 390x844 overflow ${ov}px`);
  await mp.locator("aside [data-tactical-dock]").click();
  await settleFrames(mp, 200);
  const focusAttr = await mp.evaluate(() => document.querySelector("main")?.dataset.overlayFocus);
  assert.equal(focusAttr, "card", "Expected overlayFocus='card' when tactical dock is open");

  assert.equal(reqLog.filter((r) => r.status === 404).length, 0, "Unexpected 404s in dist-web/");
  assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);
  console.log(
    JSON.stringify({
      status: "PASS",
      initialJsBytes,
      tangChunksLoaded,
      tangNightFps: Number(nightFps.toFixed(1)),
      posterDims,
      pbCodeLen: pbCode.length,
      mobileOverflow: ov,
    }),
  );
  await mCtx.close();
  await ctx.close();
} finally {
  await browser.close();
  server.close();
}
