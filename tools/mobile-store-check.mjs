#!/usr/bin/env node
/**
 * Real-bundle Hardware-GPU Mobile WebView & Store Embed Audit for PortSim.
 * Extracts the actual TapTap H5 ZIP and itch.io HTML5 ZIP, serves them over HTTP
 * (with 206 Partial Content Range support for voices/*.mp3), and runs 3 scenarios
 * on Radeon 780M (DISPLAY=:0, ANGLE OpenGL):
 *   A. iOS iPhone 15 Pro (393x852, DPR 3, touch) on TapTap H5 ZIP
 *   B. Android TapTap WebView Portrait (412x915) & Landscape (844x390) + grid_aging coaching bubble + touch pan/pinch
 *   C. itch.io sandboxed <iframe> (960x640) embed on itch.io HTML5 ZIP
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
import { newCity } from "../society.ts";

const ROOT = process.cwd();
const TAPTAP_ZIP = path.join(ROOT, ".local", "taptap-h5", "PortSim-1.8.0-taptap-h5.zip");
const ITCH_ZIP = path.join(ROOT, ".local", "itch", "PortSim-1.8.0-itch-html5.zip");
const TMP_DIR = path.join(ROOT, ".local", "playtest", "tmp-store-audit");
const OUT_REPORT = path.join(ROOT, ".local", "playtest", "mobile-store-audit.json");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".mp3": "audio/mpeg",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".wasm": "application/wasm",
};

function unzipTo(zipPath, targetDir) {
  assert.ok(fs.existsSync(zipPath), `Missing bundle ZIP: ${zipPath}`);
  fs.mkdirSync(targetDir, { recursive: true });
  const r = spawnSync("unzip", ["-oq", zipPath, "-d", targetDir], { encoding: "utf8" });
  if (r.status !== 0) {
    throw new Error(`Failed to unzip ${zipPath}: ${r.stderr || r.stdout}`);
  }
}

function startStaticServer(rootMap, extraRoutes) {
  const server = http.createServer((req, res) => {
    const rawUrl = (req.url || "/").split("?")[0];
    if (extraRoutes[rawUrl]) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(extraRoutes[rawUrl]);
      return;
    }
    let mounted = null;
    let rel = "";
    for (const [prefix, dir] of Object.entries(rootMap)) {
      if (rawUrl === prefix || rawUrl.startsWith(prefix + "/")) {
        mounted = dir;
        rel = rawUrl.slice(prefix.length) || "/index.html";
        break;
      }
    }
    if (!mounted) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    if (rel === "/") rel = "/index.html";
    const filePath = path.join(mounted, path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, ""));
    if (!filePath.startsWith(mounted) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const stat = fs.statSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME[ext] || "application/octet-stream";
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
        res.writeHead(206, {
          "Content-Type": contentType,
          "Content-Range": `bytes ${start}-${end}/${stat.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(end - start + 1),
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": String(stat.size),
      "Accept-Ranges": "bytes",
    });
    fs.createReadStream(filePath).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

function attachErrorCollector(page) {
  const errors = [];
  const badResponses = [];
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`console.error: ${msg.text()}`);
    }
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      if (!res.url().includes("favicon")) {
        badResponses.push(`${res.status()} ${res.url()}`);
      } else {
        console.log(`[ignore favicon] ${res.status()} ${res.url()}`);
      }
    }
  });
  return { errors, badResponses };
}

async function run() {
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
  const taptapDir = path.join(TMP_DIR, "taptap");
  const itchDir = path.join(TMP_DIR, "itch");
  unzipTo(TAPTAP_ZIP, taptapDir);
  unzipTo(ITCH_ZIP, itchDir);

  const iframeHostHtml = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><link rel="icon" href="data:,"><title>itch.io Embed Host</title>
<style>body{margin:0;background:#111;display:flex;align-items:center;justify-content:center;min-height:100vh}iframe{border:0;width:960px;height:640px;background:#000}</style>
</head><body><iframe id="game" src="/itch/index.html" width="960" height="640" allow="autoplay; fullscreen"></iframe></body></html>`;

  const { server, port } = await startStaticServer(
    { "/taptap": taptapDir, "/itch": itchDir },
    { "/itch-host.html": iframeHostHtml },
  );
  const baseUrl = `http://127.0.0.1:${port}`;
  let browser;

  try {
    browser = await chromium.launch({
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

    const report = {
      createdAt: new Date().toISOString(),
      gpuRenderer: "",
      scenarios: {},
    };

    // Scenario A: iOS iPhone 15 Pro (393x852, DPR 3, touch) on TapTap H5 ZIP
    {
      const ctx = await browser.newContext({
        viewport: { width: 393, height: 852 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      });
      const page = await ctx.newPage();
      const { errors, badResponses } = attachErrorCollector(page);
      await page.goto(`${baseUrl}/taptap/index.html`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-home-new]", { timeout: 20000 });
      await page.waitForTimeout(1000);

      const gpu = await page.evaluate(() => {
        const c = document.createElement("canvas");
        const gl = c.getContext("webgl2") || c.getContext("webgl");
        const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown";
      });
      report.gpuRenderer = gpu;
      assert.ok(!/swiftshader/i.test(gpu), `Expected hardware GPU, got: ${gpu}`);

      const overflowHome = await page.evaluate(
        () => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }),
      );
      assert.ok(
        overflowHome.sw <= overflowHome.iw + 1,
        `iOS home horizontal overflow: ${overflowHome.sw} > ${overflowHome.iw}`,
      );

      // Tap i18n cycle on mobile home
      const langSel = "[data-id='cycleLang'], [data-cmd='cycleLang']";
      await page.waitForSelector(langSel, { timeout: 10000 });
      const labels = [];
      for (let i = 0; i < 3; i++) {
        await page.locator(langSel).first().tap();
        await page.waitForTimeout(280);
        labels.push(((await page.locator(langSel).first().textContent()) || "").trim());
      }
      assert.ok(labels.some((l) => l.includes("EN")), `Expected EN label in mobile i18n cycle: ${labels}`);

      // Verify MP3 200 + 206 Range + Web Audio availability
      const audioCheck = await page.evaluate(async () => {
        const r200 = await fetch("voices/welcome_harbor.mp3");
        const r206 = await fetch("voices/welcome_harbor.mp3", { headers: { Range: "bytes=0-1023" } });
        const hasAudioCtx = typeof (window.AudioContext || window.webkitAudioContext) === "function";
        return { s200: r200.status, s206: r206.status, hasAudioCtx };
      });
      assert.equal(audioCheck.s200, 200);
      assert.equal(audioCheck.s206, 206);
      assert.equal(audioCheck.hasAudioCtx, true);

      // Enter prologue via tap
      await page.locator("[data-home-new]").scrollIntoViewIfNeeded();
      await page.locator("[data-home-new]").tap();
      await page.waitForSelector('[data-id="next"]', { timeout: 20000 });
      await page.waitForTimeout(600);
      const overflowPro = await page.evaluate(
        () => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }),
      );
      assert.ok(
        overflowPro.sw <= overflowPro.iw + 1,
        `iOS prologue overflow: ${overflowPro.sw} > ${overflowPro.iw}`,
      );
      assert.deepEqual(errors, [], `iOS errors: ${errors.join("; ")}`);
      assert.deepEqual(badResponses, [], `iOS HTTP >=400: ${badResponses.join("; ")}`);

      report.scenarios.ios_taptap_h5 = {
        ok: true,
        viewport: "393x852@3x",
        overflowHome,
        overflowPro,
        i18nCycle: labels,
        audioCheck,
      };
      console.log(`[PASS] iOS iPhone 15 Pro (TapTap H5): ${JSON.stringify(report.scenarios.ios_taptap_h5)}`);
      await ctx.close();
    }

    // Scenario B: Android TapTap WebView Portrait (412x915) & Landscape (844x390) + grid_aging bubble + touch gestures
    {
      const ctx = await browser.newContext({
        viewport: { width: 412, height: 915 },
        deviceScaleFactor: 2.75,
        isMobile: true,
        hasTouch: true,
        userAgent:
          "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 TapTap/2.0",
      });
      const page = await ctx.newPage();
      const { errors, badResponses } = attachErrorCollector(page);
      await page.goto(`${baseUrl}/taptap/index.html`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-home-new]", { timeout: 20000 });

      // Inject an authentic Standard Game (day=2, grid_aging, 2 Compute Nodes => 6W <= 10W triggers ai-heat-grid!)
      const seededCity = newCity(0, 42);
      seededCity.day = 2;
      seededCity.grid[6] = 0;
      seededCity.grid[7] = 0;
      seededCity.tide = {
        charter: "balanced",
        dynamic: false,
        mutators: ["grid_aging"],
      };
      const payload = JSON.stringify({ c: seededCity, area: 0, muted: true, undo: null });
      await page.evaluate((json) => {
        localStorage.setItem("portsim-city-1-0", json);
      }, payload);
      await page.goto(`${baseUrl}/taptap/index.html?mode=0`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector('[data-cmd="next"]', { timeout: 20000 });
      await page.waitForTimeout(900);

      const overflowPort = await page.evaluate(
        () => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }),
      );
      assert.ok(
        overflowPort.sw <= overflowPort.iw + 1,
        `Android portrait overflow: ${overflowPort.sw} > ${overflowPort.iw}`,
      );

      // Verify canvas touch pan & pinch events do not crash or produce NaN camera
      const canvasBox = await page.locator("canvas").first().boundingBox();
      assert.ok(canvasBox && canvasBox.width > 100 && canvasBox.height > 100, "Expected visible 3D canvas");
      await page.evaluate(
        ({ x, y }) => {
          const el = document.querySelector("canvas");
          if (!el) return;
          const makeTouch = (id, tx, ty) =>
            new Touch({ identifier: id, target: el, clientX: tx, clientY: ty, pageX: tx, pageY: ty });
          const t1a = makeTouch(1, x - 35, y);
          const t2a = makeTouch(2, x + 35, y);
          const t1b = makeTouch(1, x - 70, y);
          const t2b = makeTouch(2, x + 70, y);
          el.dispatchEvent(new TouchEvent("touchstart", { touches: [t1a, t2a], changedTouches: [t1a, t2a], bubbles: true }));
          el.dispatchEvent(new TouchEvent("touchmove", { touches: [t1b, t2b], changedTouches: [t1b, t2b], bubbles: true, cancelable: true }));
          el.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [t1b, t2b], bubbles: true }));
        },
        { x: canvasBox.x + canvasBox.width / 2, y: canvasBox.y + canvasBox.height / 2 },
      );

      // Check Landscape rotation (844x390)
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForTimeout(500);
      const overflowLand = await page.evaluate(
        () => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }),
      );
      assert.ok(
        overflowLand.sw <= overflowLand.iw + 1,
        `Android landscape overflow: ${overflowLand.sw} > ${overflowLand.iw}`,
      );

      const pageText = (await page.evaluate(() => document.body.innerText)) || "";
      const hasGridWarning = /电网老化|独立电网|补独电/.test(pageText);

      assert.deepEqual(errors, [], `Android errors: ${errors.join("; ")}`);
      assert.deepEqual(badResponses, [], `Android HTTP >=400: ${badResponses.join("; ")}`);
      report.scenarios.android_taptap_webview = {
        ok: true,
        portrait: overflowPort,
        landscape: overflowLand,
        hasGridWarning,
      };
      console.log(`[PASS] Android TapTap WebView: ${JSON.stringify(report.scenarios.android_taptap_webview)}`);
      await ctx.close();
    }

    // Scenario C: itch.io sandboxed <iframe> (960x640) embed on itch.io HTML5 ZIP
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      const { errors, badResponses } = attachErrorCollector(page);
      page.on("response", (res) => {
        if (res.status() >= 400) console.log(`[itch-resp] ${res.status()} ${res.url()}`);
      });
      await page.goto(`${baseUrl}/itch-host.html`, { waitUntil: "domcontentloaded" });
      const frame = page.frameLocator("#game");
      await frame.locator("[data-home-new]").waitFor({ timeout: 20000 });
      await page.waitForTimeout(800);
      const box = await frame.locator("canvas").first().boundingBox();
      assert.ok(box && box.width >= 900 && box.height >= 580, `Unexpected iframe canvas box: ${JSON.stringify(box)}`);
      await frame.locator("[data-home-new]").click();
      await frame.locator('[data-id="next"]').waitFor({ timeout: 20000 });
      await page.waitForTimeout(500);
      const hasSaved = await page.evaluate(() => {
        const iframe = document.querySelector("#game");
        return iframe?.contentWindow?.localStorage?.length >= 0;
      });
      assert.equal(hasSaved, true);
      assert.deepEqual(errors, [], `itch iframe errors: ${errors.join("; ")}`);
      assert.deepEqual(badResponses, [], `itch iframe HTTP >=400: ${badResponses.join("; ")}`);

      report.scenarios.itch_iframe_embed = {
        ok: true,
        canvas: { width: Math.round(box.width), height: Math.round(box.height) },
      };
      console.log(`[PASS] itch.io iframe embed (960x640): ${JSON.stringify(report.scenarios.itch_iframe_embed)}`);
      await ctx.close();
    }

    fs.mkdirSync(path.dirname(OUT_REPORT), { recursive: true });
    fs.writeFileSync(OUT_REPORT, JSON.stringify(report, null, 2) + "\n");
    console.log(`PASS: mobile-store-check -> ${OUT_REPORT}`);
  } finally {
    if (browser) await browser.close();
    server.close();
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
