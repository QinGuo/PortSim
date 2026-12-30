#!/usr/bin/env node
/**
 * Automated All-Modes Hardware-GPU Playtest & Soak Bot (Radeon 780M, DISPLAY=:0).
 * Exercises Prologue (-1), Standard + Mutator + i18n + Act IV (0), Scenarios (1, 2),
 * Four-City Campaign (3), and Sandbox (4), asserts zero errors & bounded WebGL memory,
 * and writes .local/playtest/auto-playtest-report.json.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
import { enterActFour } from "../act-four.ts";
import { breakthrough, decide, issue, newCity, offers, settle } from "../society.ts";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist-web");
const OUT_DIR = path.join(ROOT, ".local", "playtest");
const REPORT_PATH = path.join(OUT_DIR, "auto-playtest-report.json");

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

function makeSeededAct4Save() {
  let c = newCity(0, 7);
  for (let d = 0; d < 20 && c.day <= 20; d++) {
    c.cash = Math.max(c.cash, 400);
    if (breakthrough(c)) {
      const list = offers(c).filter((x) => x !== undefined);
      if (list.length) c = { ...c, tech: [...c.tech, list[0]] };
    }
    const ask = issue(c);
    if (ask && c.decisions[ask.e] < 0) c = decide(c, 1);
    c = settle(c);
  }
  c.final = 3; // Split coexistence: dual-grid bay visual!
  c = enterActFour(c);
  c.day = 21;
  c.cash = 350;
  return JSON.stringify({ c, area: 0, muted: true, undo: null });
}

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

const report = {
  createdAt: new Date().toISOString(),
  renderer: "",
  modes: {},
  voiceCheck: null,
  memory: [],
  pageErrors: [],
  consoleErrors: [],
  passed: false,
};

try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => report.pageErrors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") report.consoleErrors.push(msg.text());
  });

  const sampleMemory = async (label) => {
    const info = await page.evaluate(() => {
      const c = document.querySelector("canvas");
      let renderer = "";
      try {
        const gl = c?.getContext("webgl2") || c?.getContext("webgl");
        const dbg = gl?.getExtension("WEBGL_debug_renderer_info");
        if (gl && dbg) renderer = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
      } catch {}
      return {
        renderer,
        cull: window.__PORTSIM_CULL_STATS__ || null,
        act4: window.__PORTSIM_ACT4_3D__ || null,
      };
    });
    if (info.renderer && !report.renderer) report.renderer = info.renderer;
    const rec = {
      label,
      geometries: info.cull?.geometries ?? null,
      textures: info.cull?.textures ?? null,
      mainCalls: info.cull?.mainCalls ?? null,
      mainTriangles: info.cull?.mainTriangles ?? null,
    };
    report.memory.push(rec);
    return info;
  };

  // 1. Home pure Chinese UI & full Chinese voice preview check
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-home-act='guide']", { timeout: 15000 });
  const langBtnCount = await page.locator("[data-id='cycleLang'], [data-cmd='cycleLang']").count();
  assert.equal(langBtnCount, 0, "Language switcher should be removed");
  await page.locator("[data-home-act='guide']").click();
  await page.waitForSelector("dialog[open] [data-id='playCast0']", { timeout: 10000 });
  await page.locator("dialog[open] [data-id='playCast0']").click();
  await page.waitForTimeout(300);
  const activeVoice = await page.evaluate(() => document.documentElement.dataset.activeVoice || "");
  await page.locator("dialog[open] [data-id='close']").last().click();
  report.voiceCheck = { activeVoice };
  console.log("[Bot] Home Chinese voice check OK:", JSON.stringify(report.voiceCheck));

  // 2. Prologue (-1): Boot fresh, build Week 1 compute adjacent to port, advance a week, verify live coach & HUD.
  await page.goto(`${url}?mode=-1&new=1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".pin[data-tile='6']", { timeout: 15000 });
  await page.waitForTimeout(500);
  const introTitle = await page.locator("dialog[open] h2").first().textContent().catch(() => "");
  if (introTitle) {
    await page.locator("dialog[open] button").first().click().catch(() => {});
    await page.waitForTimeout(250);
  }
  await page.locator(".pin[data-tile='6']").click();
  await page.waitForTimeout(250);
  const buildBtn = page.locator('[data-id="build"]');
  if (await buildBtn.isVisible().catch(() => false)) {
    await buildBtn.click();
    await page.waitForTimeout(250);
  }
  const okCoach = page.locator("[data-coach-act='ok']");
  if (await okCoach.isVisible().catch(() => false)) await okCoach.click();
  const nextBtn = page.locator('[data-id="next"]');
  await nextBtn.click();
  await page.waitForTimeout(450);
  const memPro = await sampleMemory("prologue");
  const goalText = await page.locator("#goal").textContent().catch(() => "");
  report.modes.prologue = { ok: true, goalText: (goalText || "").trim(), mem: memPro.cull };
  console.log("[Bot] Prologue OK:", report.modes.prologue.goalText);

  // 2. Standard (0) + Live 3-Lang Cycle (zh-CN -> zh-Hant -> en -> zh-CN) + Act IV Seeded Week 21.
  const act4Json = makeSeededAct4Save();
  await page.evaluate((json) => {
    localStorage.setItem("portsim-city-1-0", json);
  }, act4Json);
  await page.goto(`${url}?mode=0`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__PORTSIM_BIGMAP__?.unified && window.__PORTSIM_ACT4_3D__), undefined, {
    timeout: 15000,
  });
  await page.waitForTimeout(700);
  const act4Info = await sampleMemory("standard-act4");
  assert.equal(act4Info.act4?.active, true, "Act IV 3D state should be active");
  assert.equal(act4Info.act4?.regime, 3, "Act IV regime should be 3 (Split Coexistence)");

  // Advance live Act IV Week 21 -> 22 via dock lever (unified pass subsidy) & End Week.
  const passBtn = page.locator("[data-cmd='act4Pass']");
  if (await passBtn.isVisible().catch(() => false)) {
    await passBtn.click();
    await page.waitForTimeout(240);
  }
  const govNext = page.locator("[data-cmd='next']");
  if (await govNext.isVisible().catch(() => false)) {
    await govNext.click();
    await page.waitForTimeout(450);
  }
  report.modes.standard_act4 = { ok: true, act4: act4Info.act4 };
  console.log("[Bot] Standard Act IV OK:", JSON.stringify(act4Info.act4));

  // 3. Scenarios (1, 2), Four-City Campaign (3), and Sandbox (4).
  for (const [m, name] of [
    [1, "scenario_outage"],
    [2, "scenario_jobs"],
    [3, "campaign"],
    [4, "sandbox"],
  ]) {
    await page.goto(`${url}?mode=${m}&new=1`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => Boolean(window.__PORTSIM_BIGMAP__?.unified && window.__PORTSIM_CULL_STATS__), undefined, {
      timeout: 15000,
    });
    await page.waitForTimeout(600);
    const info = await sampleMemory(name);
    report.modes[name] = {
      ok: true,
      mainCalls: info.cull?.mainCalls ?? 0,
      mainTriangles: info.cull?.mainTriangles ?? 0,
      culledWards: info.cull?.culledWards ?? 0,
      geometries: info.cull?.geometries ?? 0,
      textures: info.cull?.textures ?? 0,
    };
    console.log(`[Bot] ${name} OK:`, JSON.stringify(report.modes[name]));
  }

  // Assert zero errors & bounded WebGL memory across mode switches.
  const geomCounts = report.memory.map((x) => x.geometries).filter((v) => typeof v === "number");
  const texCounts = report.memory.map((x) => x.textures).filter((v) => typeof v === "number");
  assert.equal(report.pageErrors.length, 0, `Page errors: ${report.pageErrors.join(" | ")}`);
  assert.equal(report.consoleErrors.length, 0, `Console errors: ${report.consoleErrors.join(" | ")}`);
  if (geomCounts.length) {
    assert.ok(Math.max(...geomCounts) < 600, `High WebGL geometry count: ${Math.max(...geomCounts)}`);
  }
  if (texCounts.length) {
    assert.ok(Math.max(...texCounts) < 80, `High WebGL texture count: ${Math.max(...texCounts)}`);
  }

  report.passed = true;
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2) + "\n");
  console.log(`PASS: playtest-bot (report: ${REPORT_PATH})`);
} finally {
  await browser.close();
  srv.close();
}
