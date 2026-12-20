#!/usr/bin/env node
/**
 * Non-invasive WebGL 2 & hardware performance benchmark for PortSim.
 * Measures renderer identity, cold/warm load time, draw calls, triangles,
 * active GPU texture/buffer bytes, JS heap, AMD DRM VRAM/GTT (if available),
 * shipped frame-paced FPS, and uncapped GPU render time (P50 / P95 ms).
 */
import { chromium } from "playwright-core";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

function readDrmBytes(name) {
  try {
    return Number(
      fs.readFileSync(`/sys/class/drm/card0/device/${name}`, "utf8").trim(),
    );
  } catch {
    return null;
  }
}

function parseArgs(argv) {
  const args = {
    dist: "dist/index.html",
    out: ".sxs/bench-baseline.json",
    mode: "auto", // auto | gpu | headless
    frames: 36,
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k.startsWith("--") && i + 1 < argv.length) args[k.slice(2)] = argv[++i];
  }
  args.frames = Number(args.frames);
  return args;
}

function pct(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p));
  return Number(sorted[idx].toFixed(2));
}

function makeStats(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const avg = s.reduce((a, b) => a + b, 0) / Math.max(1, s.length);
  return {
    samples: s.length,
    avgMs: Number(avg.toFixed(2)),
    p50Ms: pct(s, 0.5),
    p95Ms: pct(s, 0.95),
    minMs: Number((s[0] ?? 0).toFixed(2)),
    maxMs: Number((s[s.length - 1] ?? 0).toFixed(2)),
    estFpsP50: s.length && pct(s, 0.5) > 0 ? Number((1000 / pct(s, 0.5)).toFixed(1)) : 0,
  };
}

function instrumentationScript() {
  const stats = {
    rendererInfo: {
      version: "",
      vendor: "",
      renderer: "",
      unmaskedVendor: "",
      unmaskedRenderer: "",
      hasFloatBuffer: false,
    },
    frame: {
      drawCalls: 0,
      instancedCalls: 0,
      triangles: 0,
      mainDrawCalls: 0,
      mainTriangles: 0,
      offscreenDrawCalls: 0,
      offscreenTriangles: 0,
      fboBinds: 0,
    },
    history: [],
    textureBytes: 0,
    textureCount: 0,
    bufferBytes: 0,
    bufferCount: 0,
    firstFrameAt: 0,
  };
  window.__PORTSIM_BENCH__ = stats;

  const texSizes = new WeakMap();
  const bufSizes = new WeakMap();
  let currentFbo = null;
  let glRef = null;

  const bpp = (internalFormat, format, type) => {
    // Common WebGL 2 texture formats
    if (type === 0x1406) return 16; // FLOAT
    if (type === 0x8d61) {
      // HALF_FLOAT
      if (internalFormat === 0x881a || format === 0x1908) return 8; // RGBA16F
      return 8;
    }
    if (internalFormat === 0x8229 || format === 0x1903) return 1; // R8 / RED
    if (internalFormat === 0x81a5 || internalFormat === 0x81a6 || internalFormat === 0x81a7) return 3; // DEPTH
    if (internalFormat === 0x88f0) return 4; // DEPTH24_STENCIL8
    return 4; // RGBA8 / default
  };

  const triCount = (mode, count) => {
    if (mode === 4) return Math.floor(count / 3); // TRIANGLES
    if (mode === 5 || mode === 6) return Math.max(0, count - 2); // STRIP / FAN
    return 0;
  };

  const P = WebGL2RenderingContext.prototype;
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const ctx = origGetContext.call(this, type, attrs);
    if (type === "webgl2" && ctx && !glRef) {
      glRef = ctx;
      stats.rendererInfo.version = ctx.getParameter(ctx.VERSION);
      stats.rendererInfo.vendor = ctx.getParameter(ctx.VENDOR);
      stats.rendererInfo.renderer = ctx.getParameter(ctx.RENDERER);
      const dbg = ctx.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        stats.rendererInfo.unmaskedVendor = ctx.getParameter(dbg.UNMASKED_VENDOR_WEBGL);
        stats.rendererInfo.unmaskedRenderer = ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
      }
      stats.rendererInfo.hasFloatBuffer = !!ctx.getExtension("EXT_color_buffer_float");
      stats.gl = ctx;
    }
    return ctx;
  };

  const origBindFB = P.bindFramebuffer;
  P.bindFramebuffer = function (target, fb) {
    if (target === 0x8d40 || target === 0x8ca9) {
      currentFbo = fb;
      stats.frame.fboBinds++;
    }
    return origBindFB.call(this, target, fb);
  };

  const recordDraw = (mode, count, instances = 1, isInstanced = false) => {
    const tris = triCount(mode, count) * instances;
    stats.frame.drawCalls++;
    if (isInstanced) stats.frame.instancedCalls++;
    stats.frame.triangles += tris;
    if (currentFbo) {
      stats.frame.offscreenDrawCalls++;
      stats.frame.offscreenTriangles += tris;
    } else {
      stats.frame.mainDrawCalls++;
      stats.frame.mainTriangles += tris;
    }
    if (!stats.firstFrameAt) stats.firstFrameAt = performance.now();
  };

  const origDE = P.drawElements;
  P.drawElements = function (mode, count, type, offset) {
    recordDraw(mode, count, 1, false);
    return origDE.call(this, mode, count, type, offset);
  };
  const origDEI = P.drawElementsInstanced;
  P.drawElementsInstanced = function (mode, count, type, offset, instances) {
    recordDraw(mode, count, instances, true);
    return origDEI.call(this, mode, count, type, offset, instances);
  };
  const origDA = P.drawArrays;
  P.drawArrays = function (mode, first, count) {
    recordDraw(mode, count, 1, false);
    return origDA.call(this, mode, first, count);
  };
  const origDAI = P.drawArraysInstanced;
  P.drawArraysInstanced = function (mode, first, count, instances) {
    recordDraw(mode, count, instances, true);
    return origDAI.call(this, mode, first, count, instances);
  };

  const origTex2D = P.texImage2D;
  P.texImage2D = function (...args) {
    const res = origTex2D.apply(this, args);
    const tex = this.getParameter(this.TEXTURE_BINDING_2D);
    if (tex && args.length >= 6) {
      const prev = texSizes.get(tex) || 0;
      const w = args.length >= 9 ? args[3] : (args[5]?.width || 0);
      const h = args.length >= 9 ? args[4] : (args[5]?.height || 0);
      const intFmt = args[2];
      const fmt = args.length >= 9 ? args[6] : args[3];
      const typ = args.length >= 9 ? args[7] : args[4];
      const sz = w * h * bpp(intFmt, fmt, typ);
      if (!prev) stats.textureCount++;
      stats.textureBytes += sz - prev;
      texSizes.set(tex, sz);
    }
    return res;
  };
  const origTexStorage2D = P.texStorage2D;
  P.texStorage2D = function (target, levels, internalFormat, width, height) {
    const res = origTexStorage2D.call(this, target, levels, internalFormat, width, height);
    const tex = this.getParameter(this.TEXTURE_BINDING_2D);
    if (tex) {
      const prev = texSizes.get(tex) || 0;
      let sz = 0;
      for (let l = 0; l < levels; l++) {
        const lw = Math.max(1, width >> l);
        const lh = Math.max(1, height >> l);
        sz += lw * lh * bpp(internalFormat, 0, internalFormat === 0x881a ? 0x8d61 : 0x1401);
      }
      if (!prev) stats.textureCount++;
      stats.textureBytes += sz - prev;
      texSizes.set(tex, sz);
    }
    return res;
  };
  const origDelTex = P.deleteTexture;
  P.deleteTexture = function (tex) {
    if (tex && texSizes.has(tex)) {
      stats.textureBytes -= texSizes.get(tex);
      stats.textureCount = Math.max(0, stats.textureCount - 1);
      texSizes.delete(tex);
    }
    return origDelTex.call(this, tex);
  };

  const origBufData = P.bufferData;
  P.bufferData = function (target, srcData, usage) {
    const res = origBufData.call(this, target, srcData, usage);
    const binding =
      target === this.ELEMENT_ARRAY_BUFFER
        ? this.ELEMENT_ARRAY_BUFFER_BINDING
        : this.ARRAY_BUFFER_BINDING;
    const buf = this.getParameter(binding);
    if (buf) {
      const prev = bufSizes.get(buf) || 0;
      const sz = typeof srcData === "number" ? srcData : (srcData?.byteLength || 0);
      if (!prev) stats.bufferCount++;
      stats.bufferBytes += sz - prev;
      bufSizes.set(buf, sz);
    }
    return res;
  };
  const origDelBuf = P.deleteBuffer;
  P.deleteBuffer = function (buf) {
    if (buf && bufSizes.has(buf)) {
      stats.bufferBytes -= bufSizes.get(buf);
      stats.bufferCount = Math.max(0, stats.bufferCount - 1);
      bufSizes.delete(buf);
    }
    return origDelBuf.call(this, buf);
  };

  // Capture per-RAF frame counters
  const origRAF = window.requestAnimationFrame.bind(window);
  window.__PORTSIM_RAF_HOOK__ = { mode: "normal", activeCb: null };
  window.requestAnimationFrame = function (cb) {
    if (window.__PORTSIM_RAF_HOOK__.mode === "capture") {
      return origRAF((t) => {
        stats.frame.drawCalls = 0;
        stats.frame.instancedCalls = 0;
        stats.frame.triangles = 0;
        stats.frame.mainDrawCalls = 0;
        stats.frame.mainTriangles = 0;
        stats.frame.offscreenDrawCalls = 0;
        stats.frame.offscreenTriangles = 0;
        stats.frame.fboBinds = 0;
        const t0 = performance.now();
        cb(t);
        const t1 = performance.now();
        if (stats.frame.drawCalls > 0) {
          stats.history.push({
            frameDt: t,
            cpuMs: t1 - t0,
            ...stats.frame,
          });
        }
      });
    }
    return origRAF(cb);
  };
}

async function runProfile(distPath, useGpu, frames) {
  const launchArgs = useGpu
    ? [
        "--enable-gpu",
        "--ignore-gpu-blocklist",
        "--use-gl=angle",
        "--use-angle=gl",
        "--enable-unsafe-swiftshader=false",
      ]
    : [];

  const vramBefore = readDrmBytes("mem_info_vram_used");
  const gttBefore = readDrmBytes("mem_info_gtt_used");

  const browser = await chromium.launch({
    channel: "chrome",
    headless: !useGpu,
    args: launchArgs,
  });

  const result = {
    mode: useGpu ? "hardware-gpu" : "default-headless",
    drmDeltaBeforeAfterLaunch: {},
    rendererInfo: null,
    load: {},
    scenarios: [],
  };

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.addInitScript(instrumentationScript);

    const tNav = Date.now();
    await page.goto(pathToFileURL(distPath).href);
    await page.locator("[data-tile]").first().waitFor({ state: "attached" });
    await page.evaluate(() =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    const tReady = Date.now();

    const loadMetrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      const b = window.__PORTSIM_BENCH__;
      return {
        rendererInfo: b.rendererInfo,
        domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : null,
        loadEventMs: nav ? Math.round(nav.loadEventEnd) : null,
        firstWebglDrawMs: Math.round(b.firstFrameAt),
        textureCount: b.textureCount,
        textureMB: Number((b.textureBytes / 1048576).toFixed(2)),
        bufferCount: b.bufferCount,
        bufferMB: Number((b.bufferBytes / 1048576).toFixed(2)),
        jsHeapMB: performance.memory
          ? Number((performance.memory.usedJSHeapSize / 1048576).toFixed(2))
          : null,
      };
    });
    result.rendererInfo = loadMetrics.rendererInfo;
    result.load = {
      wallToInteractiveMs: tReady - tNav,
      ...loadMetrics,
    };
    delete result.load.rendererInfo;

    const configs = useGpu
      ? [
          { label: "桌面1280×800 · 节能 · 全景清晨", vp: { width: 1280, height: 800 }, dpr: 1, q: "节能", stop: null, light: "清晨", rain: false },
          { label: "桌面1280×800 · 均衡 · 全景清晨", vp: { width: 1280, height: 800 }, dpr: 1, q: "均衡", stop: null, light: "清晨", rain: false },
          { label: "桌面1280×800 · 高画质 · 全景清晨", vp: { width: 1280, height: 800 }, dpr: 1, q: "高画质", stop: null, light: "清晨", rain: false },
          { label: "桌面1280×800 · 高画质 · 早餐街", vp: { width: 1280, height: 800 }, dpr: 1, q: "高画质", stop: "早餐街", light: "清晨", rain: false },
          { label: "桌面1280×800 · 高画质 · 码头雨夜", vp: { width: 1280, height: 800 }, dpr: 1, q: "高画质", stop: "码头", light: "夜晚", rain: true },
          { label: "桌面1280×800 · 极致 · 全景清晨", vp: { width: 1280, height: 800 }, dpr: 1, q: "极致", stop: null, light: "清晨", rain: false },
          { label: "桌面1280×800 · 极致 · 早餐街", vp: { width: 1280, height: 800 }, dpr: 1, q: "极致", stop: "早餐街", light: "清晨", rain: false },
          { label: "手机390×844 · 均衡 · 竖屏", vp: { width: 390, height: 844 }, dpr: 1, q: "均衡", stop: null, light: "清晨", rain: false },
        ]
      : [
          { label: "桌面1280×800 · 节能 · 全景清晨 (SwiftShader)", vp: { width: 1280, height: 800 }, dpr: 1, q: "节能", stop: null, light: "清晨", rain: false },
          { label: "桌面1280×800 · 均衡 · 全景清晨 (SwiftShader)", vp: { width: 1280, height: 800 }, dpr: 1, q: "均衡", stop: null, light: "清晨", rain: false },
        ];
    const redrawIters = useGpu ? 16 : 4;

    for (const cfg of configs) {
      await page.setViewportSize(cfg.vp);
      const isPhoto = await page.locator("main").evaluate((el) => el.classList.contains("photo"));
      if (!isPhoto && cfg.stop) await page.getByLabel("观景模式", { exact: true }).click();
      if (isPhoto && !cfg.stop) await page.getByLabel("观景模式", { exact: true }).click();

      await page.getByLabel("切换光照", { exact: true }).click();
      await page.locator(".lighting .levels button").filter({ hasText: cfg.q }).click();
      await page.locator(".lighting .moments button").filter({ hasText: cfg.light }).click();
      await page.locator(".lighting .weathers button").filter({ hasText: cfg.rain ? "海边微雨" : "晴朗" }).click();
      await page.getByLabel("关闭光照设置", { exact: true }).click();

      if (cfg.stop) {
        await page.locator("nav.stops button").filter({ hasText: cfg.stop }).click();
      } else {
        await page.getByLabel("回到全景", { exact: true }).click();
      }

      // Let 4 frames settle
      await page.waitForTimeout(250);

      // Measure shipped live frame cadence (with main.ts interval cap)
      const measured = await page.evaluate(async ({ sampleFrames, iters }) => {
        const b = window.__PORTSIM_BENCH__;
        const canvas = document.querySelector("canvas");
        b.history.length = 0;
        window.__PORTSIM_RAF_HOOK__.mode = "capture";
        const startWall = performance.now();
        await new Promise((resolve) => {
          const check = () => {
            if (b.history.length >= sampleFrames || performance.now() - startWall > 4000) resolve();
            else setTimeout(check, 20);
          };
          check();
        });
        const elapsedMs = performance.now() - startWall;
        window.__PORTSIM_RAF_HOOK__.mode = "normal";

        // Now measure pure uncapped GPU cost by timing force redraws via lighting slider + readPixels sync barrier
        const gpuTimes = [];
        const syncPx = new Uint8Array(4);
        const slider = document.querySelector('.lighting input[type="range"]');
        const baseVal = Number(slider.value);
        const origEvent = new Event("input");
        for (let i = 0; i < iters; i++) {
          slider.value = String((baseVal + (i % 2)) % 1440);
          const t0 = performance.now();
          slider.dispatchEvent(origEvent);
          if (b.gl) {
            b.gl.bindFramebuffer(b.gl.FRAMEBUFFER, null);
            b.gl.readPixels(0, 0, 1, 1, b.gl.RGBA, b.gl.UNSIGNED_BYTE, syncPx);
          }
          const t1 = performance.now();
          if (i >= (iters > 4 ? 2 : 1)) gpuTimes.push(t1 - t0);
        }
        slider.value = String(baseVal);
        slider.dispatchEvent(origEvent);

        // Compute wall interval between successive rendered frames
        const frameIntervals = [];
        for (let i = 1; i < b.history.length; i++) {
          frameIntervals.push(b.history[i].frameDt - b.history[i - 1].frameDt);
        }
        const cpuTimes = b.history.map((h) => h.cpuMs);
        const lastH = b.history[b.history.length - 1] || {};
        const avgDC = b.history.reduce((a, h) => a + h.drawCalls, 0) / Math.max(1, b.history.length);
        const avgTris = b.history.reduce((a, h) => a + h.triangles, 0) / Math.max(1, b.history.length);

        return {
          canvasWidth: canvas.width,
          canvasHeight: canvas.height,
          canvasPixels: canvas.width * canvas.height,
          renderedFrames: b.history.length,
          elapsedMs: Math.round(elapsedMs),
          shippedFps: Number(((b.history.length * 1000) / Math.max(1, elapsedMs)).toFixed(1)),
          frameIntervals,
          cpuTimes,
          gpuTimes,
          drawCallsAvg: Number(avgDC.toFixed(1)),
          drawCallsSample: lastH.drawCalls ?? 0,
          instancedCallsSample: lastH.instancedCalls ?? 0,
          trianglesAvg: Math.round(avgTris),
          mainTrianglesSample: lastH.mainTriangles ?? 0,
          offscreenTrianglesSample: lastH.offscreenTriangles ?? 0,
          fboBindsSample: lastH.fboBinds ?? 0,
          textureCount: b.textureCount,
          textureMB: Number((b.textureBytes / 1048576).toFixed(2)),
          bufferCount: b.bufferCount,
          bufferMB: Number((b.bufferBytes / 1048576).toFixed(2)),
          jsHeapMB: performance.memory
            ? Number((performance.memory.usedJSHeapSize / 1048576).toFixed(2))
            : null,
        };
      }, { sampleFrames: useGpu ? frames : Math.min(6, frames), iters: redrawIters });

      const vramNow = readDrmBytes("mem_info_vram_used");
      const gttNow = readDrmBytes("mem_info_gtt_used");

      result.scenarios.push({
        label: cfg.label,
        canvas: `${measured.canvasWidth}×${measured.canvasHeight}`,
        megapixels: Number((measured.canvasPixels / 1e6).toFixed(2)),
        shippedFps: measured.shippedFps,
        intervalStats: makeStats(measured.frameIntervals),
        cpuRenderStats: makeStats(measured.cpuTimes),
        uncappedForceRedrawGpuStats: makeStats(measured.gpuTimes),
        drawCallsAvg: measured.drawCallsAvg,
        drawCallsSample: measured.drawCallsSample,
        instancedCallsSample: measured.instancedCallsSample,
        trianglesAvg: measured.trianglesAvg,
        mainTrianglesSample: measured.mainTrianglesSample,
        offscreenTrianglesSample: measured.offscreenTrianglesSample,
        fboBindsSample: measured.fboBindsSample,
        textureCount: measured.textureCount,
        textureMB: measured.textureMB,
        bufferCount: measured.bufferCount,
        bufferMB: measured.bufferMB,
        jsHeapMB: measured.jsHeapMB,
        drmVramUsedMB: vramNow !== null ? Number((vramNow / 1048576).toFixed(1)) : null,
        drmVramDeltaMB:
          vramNow !== null && vramBefore !== null
            ? Number(((vramNow - vramBefore) / 1048576).toFixed(1))
            : null,
        drmGttDeltaMB:
          gttNow !== null && gttBefore !== null
            ? Number(((gttNow - gttBefore) / 1048576).toFixed(1))
            : null,
      });
    }

    await context.close();
  } finally {
    await browser.close();
  }
  return result;
}

async function main() {
  const args = parseArgs(process.argv);
  const distPath = path.resolve(args.dist);
  const outPath = path.resolve(args.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const report = {
    createdAt: new Date().toISOString(),
    distPath,
    distBytes: fs.statSync(distPath).size,
    profiles: [],
  };

  if (args.mode === "gpu" || args.mode === "auto") {
    try {
      const gpu = await runProfile(distPath, true, args.frames);
      report.profiles.push(gpu);
    } catch (e) {
      report.gpuError = String(e?.message || e);
    }
  }
  if (args.mode === "headless" || args.mode === "auto") {
    const hl = await runProfile(distPath, false, Math.min(20, args.frames));
    report.profiles.push(hl);
  }

  fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
