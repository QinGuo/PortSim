#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E suite & 2x3 visual showcase plate for PortSim 1.8.0-x1.59:
 *  1. Cold-start dist-web/ JS budget (< 1,480,000 B) & zero eager load of
 *     mayor-poster / adaptive-score / i18n-dict chunks.
 *  2. Pillar 1: Docked transparent-backdrop build drawer (dialog[data-page="lot"]),
 *     live 3D holographic ghost on hover (window.__PORTSIM_GHOST_STATS__.active === true),
 *     calm static building pin pills (.pin.named.pin-calm), and 0px mobile overflow (390x844 & 320x640).
 *  3. Pillar 2: Diegetic cargo-driven bonus container stacks (yardBonusContainers > 0),
 *     and 1.5s #weekSailBanner departure vignette on week settlement.
 *  4. Pillar 3: Editorial serif font styling on archival dossier modals (issue / vote / intro).
 *  5. Pillar 4: Bay Mutators selection & economy effect in Week 1 intro + reload persistence,
 *     and lossless zh-CN -> zh-Hant -> EN -> zh-CN language toggle (lazy-loading i18n-dict-*.js).
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
import { blocker, construct, economy, newCity } from "./society.ts";

const DIST_WEB = path.resolve("dist-web");
const OUT = path.resolve(".sxs/apex-x59");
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
  const bytes = fs.statSync(full).size;
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  reqLog.push({ url: rawUrl, status: 200, bytes });
  fs.createReadStream(full).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const BASE = `http://127.0.0.1:${port}/`;

async function settleFrames(p, ms = 260) {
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
  // 1) Cold-start lazy chunk check + lossless i18n cycle on Home Screen
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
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
      u.includes("mayor-poster") ||
      u.includes("adaptive-score") ||
      u.includes("i18n-dict") ||
      u.includes("tang-film") ||
      u.includes("tang-shop") ||
      u.includes("voices-inline"),
  );
  assert.equal(eagerLazy.length, 0, `Lazy chunks loaded eagerly: ${eagerLazy.join(", ")}`);
  assert.ok(initialJsBytes < 1_480_000, `Expected cold-start JS < 1.48 MB, got ${initialJsBytes}`);

  // Cycle language: zh-CN -> zh-Hant -> en -> zh-CN
  const origTitle = await p.locator("header h1").innerText();
  assert.equal(origTitle, "潮汐：临湾港");
  await p.locator('[data-id="cycleLang"]').click();
  await p.waitForFunction(() => document.documentElement.lang === "zh-Hant", undefined, { timeout: 6000 });
  await settleFrames(p, 180);
  assert.equal(await p.locator("header h1").innerText(), "潮汐：臨灣港");
  await p.locator('[data-id="cycleLang"]').click();
  await p.waitForFunction(() => document.documentElement.lang === "en", undefined, { timeout: 6000 });
  await settleFrames(p, 220);
  assert.equal(await p.locator("header h1").innerText(), "Tide: Linwan Harbor");
  await p.screenshot({ path: path.join(OUT, "6-i18n-en-home.png") });
  await p.locator('[data-id="cycleLang"]').click();
  await p.waitForFunction(() => document.documentElement.lang === "zh-CN", undefined, { timeout: 6000 });
  await settleFrames(p, 180);
  assert.equal(await p.locator("header h1").innerText(), origTitle);
  const i18nLoaded = reqLog.some((r) => r.status === 200 && r.url.includes("i18n-dict"));
  assert.ok(i18nLoaded, "Expected lazy i18n-dict chunk to load after cycling language");

  // 2) Prologue Meadow Plinths screenshot
  await p.goto(BASE + "?mode=prologue", { waitUntil: "domcontentloaded" });
  await p.locator("canvas").waitFor({ state: "visible" });
  await settleFrames(p, 450);
  const introClose = p.locator('dialog[open] [data-id="close"]');
  if (await introClose.count()) await introClose.first().click();
  await settleFrames(p, 250);
  await p.screenshot({ path: path.join(OUT, "3-meadow-plinths.png") });

  // 3) Standard Mode: Editorial Intro + Bay Mutators selection & persistence
  await p.evaluate(() => {
    localStorage.setItem("portsim-city-1-0", JSON.stringify({ muted: true }));
    localStorage.setItem("portsim-tutorial-skip-v1", JSON.stringify({ standard: true, prologue: true }));
  });
  await p.goto(BASE + "?mode=0&fresh=1&seed=42", { waitUntil: "domcontentloaded" });
  await p.locator('dialog[open][data-page="intro"]').waitFor({ state: "visible" });
  await settleFrames(p, 260);
  const serifFont = await p.evaluate(() => getComputedStyle(document.querySelector('dialog[data-page="intro"] h2')).fontFamily);
  assert.match(serifFont, /Song|Serif|Georgia|PMingLiU/i, `Expected editorial serif font, got ${serifFont}`);
  await p.locator(".origin-fold summary").click();
  await p.locator('[data-cmd="toggleMutator"][data-arg="grid_aging"]').click();
  await p.locator('[data-cmd="toggleMutator"][data-arg="shipping_winter"]').click();
  await settleFrames(p, 200);
  await p.screenshot({ path: path.join(OUT, "5-mutators-editorial.png") });
  const savedMuts = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c.tide.mutators);
  assert.deepEqual(savedMuts, ["grid_aging", "shipping_winter"]);
  await p.locator('dialog[open] button[data-cmd="close"]').first().click();
  await settleFrames(p, 250);

  // 4) Pillar 1: Docked transparent build drawer + live 3D holographic ghost on hover + calm pins
  const calmPinCount = await p.locator(".pin.named.pin-calm").count();
  assert.ok(calmPinCount >= 2, `Expected calm building pins >= 2, got ${calmPinCount}`);
  await p.locator('button.pin[data-tile="6"]').click();
  await p.locator('dialog[open][data-page="lot"]').waitFor({ state: "visible" });
  await settleFrames(p, 260);
  const backdropBg = await p.evaluate(() => getComputedStyle(document.querySelector('dialog[data-page="lot"]'), "::backdrop").backgroundColor);
  assert.match(backdropBg, /rgba\(0,\s*0,\s*0,\s*0\)|transparent/, `Expected transparent lot drawer backdrop, got ${backdropBg}`);
  await p.locator('dialog[open] button.lot-build-card[data-cmd="preview0"]').hover();
  await settleFrames(p, 240);
  const ghostStats = await p.evaluate(() => window.__PORTSIM_GHOST_STATS__);
  assert.equal(ghostStats?.active, true, "Expected 3D ghost hologram active on lot card hover");
  assert.equal(ghostStats?.tile, 6);
  assert.equal(ghostStats?.kind, 0);
  await p.screenshot({ path: path.join(OUT, "1-insitu-ghost-drawer.png") });
  await p.locator('dialog[open] button[data-cmd="preview0"]').click();
  await p.locator('dialog[open][data-page="preview"]').waitFor({ state: "visible" });
  await p.locator('dialog[open] button[data-cmd="build"]').click();
  await settleFrames(p, 180);
  await p.screenshot({ path: path.join(OUT, "2-landing-shockwave.png") });

  // 5) Pillar 2: Dynamic quay bonus container stacks + 1.5s #weekSailBanner
  let busy = newCity(0, 42);
  busy = { ...busy, cash: 500, used: -1, day: 1 };
  busy = construct(busy, 6, 0); // 算力站
  busy = { ...busy, cash: 500, used: -1 };
  busy = construct(busy, 3, 3); // 独立电网
  busy = { ...busy, cash: 500, used: -1 };
  busy = construct(busy, 10, 2); // 无人港
  busy = { ...busy, cash: 500, used: -1 };
  busy.levels[0] = Math.min(8, busy.levels[0] + Math.max(0, economy(busy).remaining));
  assert.equal(blocker(busy), "", `Expected busy city to have no blocker, got ${blocker(busy)}`);
  assert.ok(economy(busy).cargo >= 17, `Expected cargo >= 17 for yardBonus >= 2, got ${economy(busy).cargo}`);
  await p.evaluate((city) => {
    localStorage.setItem("portsim-city-1-0", JSON.stringify({ c: city, area: 0, muted: true, undo: null }));
  }, busy);
  await p.goto(BASE + "?mode=0", { waitUntil: "domcontentloaded" });
  await settleFrames(p, 400);
  const yardBonus = await p.evaluate(() => window.__PORTSIM_PORT_STATS__?.yardBonusContainers ?? 0);
  assert.ok(yardBonus >= 2, `Expected diegetic yardBonusContainers >= 2, got ${yardBonus}`);
  await p.locator('[data-cmd="next"]').click();
  await p.locator("#weekSailBanner").waitFor({ state: "visible", timeout: 3000 });
  await settleFrames(p, 180);
  await p.screenshot({ path: path.join(OUT, "4-sail-banner-yard.png") });

  // 6) Mobile 390x844 & 320x640 docked bottom drawer overflow check
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const mCtx = await browser.newContext({ viewport: { width: w, height: h } });
    const mp = await mCtx.newPage();
    mp.on("pageerror", (e) => errors.push(`mobile ${w}x${h}: ${e.message}`));
    await mp.goto(BASE + "?mode=0", { waitUntil: "domcontentloaded" });
    await mp.evaluate((city) => {
      localStorage.setItem("portsim-city-1-0", JSON.stringify({ c: city, area: 0, muted: true, undo: null }));
      localStorage.setItem("portsim-tutorial-skip-v1", JSON.stringify({ standard: true, prologue: true }));
    }, newCity(0, 42));
    await mp.goto(BASE + "?mode=0", { waitUntil: "domcontentloaded" });
    await settleFrames(mp, 300);
    await mp.locator('button.pin[data-tile="6"]').click();
    await mp.locator('dialog[open][data-page="lot"]').waitFor({ state: "visible" });
    await settleFrames(mp, 200);
    const ov = await mp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(ov <= 1, `Mobile ${w}x${h} lot drawer overflow ${ov}px`);
    await mCtx.close();
  }

  // Generate 2x3 contact sheet
  const py = `
from PIL import Image, ImageDraw
import os
out = ${JSON.stringify(OUT)}
files = [
  ("1-insitu-ghost-drawer.png", "1. In-situ Drawer + 3D Ghost"),
  ("2-landing-shockwave.png", "2. Spring Landing + Dust Ring"),
  ("3-meadow-plinths.png", "3. Meadow Plinths & Curbs"),
  ("4-sail-banner-yard.png", "4. Yard Stacks + Sail Banner"),
  ("5-mutators-editorial.png", "5. Bay Mutators + Serif Dossier"),
  ("6-i18n-en-home.png", "6. Live EN i18n (Lazy Dict)"),
]
cw, ch, pad, top = 640, 400, 14, 28
sheet = Image.new("RGB", (pad + (cw + pad) * 3, pad + (ch + top + pad) * 2), (18, 42, 52))
draw = ImageDraw.Draw(sheet)
for idx, (fname, label) in enumerate(files):
    im = Image.open(os.path.join(out, fname)).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
    x = pad + (idx % 3) * (cw + pad)
    y = pad + (idx // 3) * (ch + top + pad)
    draw.text((x + 4, y + 6), label, fill=(255, 229, 174))
    sheet.paste(im, (x, y + top))
sheet.save(os.path.join(out, "x59-four-pillars-plate.png"))
`;
  execFileSync("python3", ["-c", py], { stdio: "inherit" });

  assert.equal(reqLog.filter((r) => r.status === 404).length, 0, "Unexpected 404s in dist-web/");
  assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);
  console.log(
    `[x59-apex-four-pillars] PASS initialJsBytes=${initialJsBytes} calmPins=${calmPinCount} yardBonus=${yardBonus} ghost=ok sailBanner=ok mutators=ok i18n=ok`,
  );
} finally {
  await browser.close();
  server.close();
}
