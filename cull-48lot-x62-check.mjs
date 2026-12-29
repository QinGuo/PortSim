#!/usr/bin/env node
/**
 * v1.1.0 (1.8.0-x1.62) Hardware-GPU verification for 24x24 spatial coast chunking,
 * 48-lot dirty-digest batching, and sea-mirror-safe orthographic ward/cell frustum
 * culling on Radeon 780M.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
import { newCity } from "./society.ts";

const DIST = path.resolve("dist-web");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".glb": "model/gltf-binary",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

function makeFull48Save() {
  const c = newCity(4, 1);
  const pattern = [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12];
  for (let w = 0; w < 4; w++) {
    const base = w * 12;
    for (let i = 0; i < 12; i++) {
      if (i === 1 || i === 8) continue;
      if (i === 3) c.grid[base + i] = 3;
      else if (i === 10) c.grid[base + i] = 2;
      else c.grid[base + i] = pattern[(i + w * 2) % pattern.length];
      c.off[base + i] = false;
    }
  }
  c.cash = 9999;
  return JSON.stringify({ c, area: 0, muted: true, undo: null });
}

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(DIST, reqPath === "/" ? "index.html" : reqPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST, "index.html");
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      resolve({ srv, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function diffPercent(page, bufA, bufB) {
  const b64A = bufA.toString("base64");
  const b64B = bufB.toString("base64");
  return page.evaluate(
    async ({ a, b }) => {
      const load = (src) =>
        new Promise((res, rej) => {
          const img = new Image();
          img.onload = () => res(img);
          img.onerror = rej;
          img.src = `data:image/png;base64,${src}`;
        });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const w = ia.width,
        h = ia.height;
      const ca = document.createElement("canvas");
      ca.width = w;
      ca.height = h;
      const xa = ca.getContext("2d");
      xa.drawImage(ia, 0, 0);
      const da = xa.getImageData(0, 0, w, h).data;

      const cb = document.createElement("canvas");
      cb.width = w;
      cb.height = h;
      const xb = cb.getContext("2d");
      xb.drawImage(ib, 0, 0);
      const db = xb.getImageData(0, 0, w, h).data;

      let diff = 0;
      const total = w * h;
      for (let i = 0; i < da.length; i += 4) {
        if (
          Math.abs(da[i] - db[i]) > 6 ||
          Math.abs(da[i + 1] - db[i + 1]) > 6 ||
          Math.abs(da[i + 2] - db[i + 2]) > 6
        ) {
          diff++;
        }
      }
      return (diff / total) * 100;
    },
    { a: b64A, b: b64B },
  );
}

const fullSave = makeFull48Save();
const { srv, url } = await startServer();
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

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(`pageerror: ${e.message}`));

  await page.addInitScript((saveJson) => {
    try {
      localStorage.setItem("portsim-city-1-4", saveJson);
    } catch {}
  }, fullSave);

  await page.goto(`${url}?mode=4`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__PORTSIM_CULL_STATS__ && window.__PORTSIM_BIGMAP__?.unified), undefined, {
    timeout: 15000,
  });
  await page.waitForTimeout(900);

  // Measure culling ON vs OFF across all 4 wards with frozen animation time for exact pixel parity.
  const stats = {};
  const diffs = {};
  for (let w = 0; w < 4; w++) {
    if (w > 0) {
      await page.evaluate((area) => {
        delete window.__PORTSIM_FREEZE_TIME__;
        const pill = document.querySelector(`[data-ward-pill="${area}"]`);
        if (pill) pill.click();
        else {
          const tab = document.querySelector(`[data-area="${area}"]`) || document.querySelectorAll("button[data-ward]")[area];
          tab?.click();
        }
      }, w);
      await page.waitForTimeout(1050);
    }
    await page.evaluate(() => {
      window.__PORTSIM_FREEZE_TIME__ = 12.5;
      window.__PORTSIM_DISABLE_CULL__ = false;
    });
    await page.waitForTimeout(260);
    const on = await page.evaluate(() => window.__PORTSIM_CULL_STATS__);
    const imgOn = await page.locator("canvas").first().screenshot();

    await page.evaluate(() => {
      window.__PORTSIM_DISABLE_CULL__ = true;
    });
    await page.waitForTimeout(260);
    const off = await page.evaluate(() => window.__PORTSIM_CULL_STATS__);
    const imgOff = await page.locator("canvas").first().screenshot();

    await page.evaluate(() => {
      window.__PORTSIM_DISABLE_CULL__ = false;
    });
    await page.waitForTimeout(140);

    const triDrop = off.mainTriangles > 0 ? ((off.mainTriangles - on.mainTriangles) / off.mainTriangles) * 100 : 0;
    const callDrop = off.mainCalls > 0 ? ((off.mainCalls - on.mainCalls) / off.mainCalls) * 100 : 0;
    const mirrorTriDrop = off.mirrorTriangles > 0 ? ((off.mirrorTriangles - on.mirrorTriangles) / off.mirrorTriangles) * 100 : 0;
    stats[w] = { on, off, triDrop: +triDrop.toFixed(1), callDrop: +callDrop.toFixed(1), mirrorTriDrop: +mirrorTriDrop.toFixed(1) };
    diffs[w] = +(await diffPercent(page, imgOn, imgOff)).toFixed(4);
    console.log(
      `[Ward ${w}] ON: ${on.mainCalls} calls / ${on.mainTriangles} tris (mirror ${on.mirrorCalls}/${on.mirrorTriangles}) culled=${on.culledWards}W/${on.culledCells}C | OFF: ${off.mainCalls}/${off.mainTriangles} (mirror ${off.mirrorCalls}/${off.mirrorTriangles}) | triDrop=${triDrop.toFixed(1)}% mirrorTriDrop=${mirrorTriDrop.toFixed(1)}% | imgDiff=${diffs[w]}%`,
    );
  }

  assert.ok(stats[0].on.culledWards >= 1, `Ward 0 should cull >=1 distant ward, got ${stats[0].on.culledWards}`);
  assert.ok(stats[0].on.culledCells >= 24, `Ward 0 should cull >=24 cells, got ${stats[0].on.culledCells}`);
  assert.ok(stats[0].triDrop >= 30, `Expected >=30% triangle drop in Ward 0, got ${stats[0].triDrop}%`);
  assert.ok(stats[3].triDrop >= 30, `Expected >=30% triangle drop in Ward 3, got ${stats[3].triDrop}%`);
  for (let w = 0; w < 4; w++) {
    assert.ok(diffs[w] < 0.05, `Ward ${w} frozen culling pixel diff too high: ${diffs[w]}% (expected <0.05%)`);
  }

  // Release freeze & click Bird's-Eye button (forceShowAll) to confirm all 4 wards / 48 cells are visible.
  await page.evaluate(() => {
    delete window.__PORTSIM_FREEZE_TIME__;
    const btn = document.querySelector('[data-birdseye="1"]');
    if (btn) btn.click();
  });
  await page.waitForTimeout(750);
  const bird = await page.evaluate(() => window.__PORTSIM_CULL_STATS__);
  console.log("[Birdseye]", JSON.stringify(bird));
  assert.equal(bird.visibleWards, 4, "Bird's-Eye must render all 4 wards");
  assert.equal(bird.visibleCells, 48, "Bird's-Eye must render all 48 cells");
  assert.ok(bird.wardSyncsSkipped >= 6, `Expected wardSyncsSkipped >= 6, got ${bird.wardSyncsSkipped}`);
  assert.equal(errs.length, 0, `Unexpected page errors: ${errs.join("; ")}`);

  console.log("PASS: cull-48lot-x62-check");
} finally {
  await browser.close();
  srv.close();
}
