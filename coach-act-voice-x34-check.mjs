import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import {
  breakthrough,
  construct,
  decide,
  issue,
  newCity,
  offers,
  settle as settleCity,
} from "./society.ts";
import { ACT_VOICE_CLIPS } from "./voices.ts";

const ROOT = process.cwd();
const DIST_URL = pathToFileURL(path.join(ROOT, "dist/index.html")).href;
const ART_DIR =
  "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
const OUT = path.join(ART_DIR, "scratch/coach-act-voice-x34");
const PLATE = path.join(ART_DIR, "tech-law-actvoice-plate.png");
fs.mkdirSync(OUT, { recursive: true });

async function settle(p, ms = 180) {
  await p.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await p.waitForTimeout(ms);
}

function overlapArea(a, b) {
  if (!a || !b) return 0;
  const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return ox > 1 && oy > 1 ? ox * oy : 0;
}

async function checkTechClearance(p, label, { allowHeaderOverlap = false } = {}) {
  const res = await p.evaluate(() => {
    const dlg = document.querySelector("#buildAnalysisDialog");
    if (!dlg || dlg.hidden) return { ok: false, reason: "hidden" };
    const dr = dlg.getBoundingClientRect();
    const hr = document.querySelector("header")?.getBoundingClientRect();
    const fr = document.querySelector("footer")?.getBoundingClientRect();
    const ar = document.querySelector("aside")?.getBoundingClientRect();
    const doc = document.documentElement;
    const ov = (a, b) => {
      if (!a || !b) return 0;
      const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
      const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      return ox > 1 && oy > 1 ? Math.round(ox * oy) : 0;
    };
    const pins = [...document.querySelectorAll("[data-tile]")].map((el) => ({
      tile: el.getAttribute("data-tile"),
      ov: ov(dr, el.getBoundingClientRect()),
    }));
    const pinHits = pins.filter((x) => x.ov > 0);
    return {
      docOverflow: doc.scrollWidth > doc.clientWidth + 1,
      dlgOverflow: dlg.scrollWidth > dlg.clientWidth + 1,
      rect: {
        x: Math.round(dr.left),
        y: Math.round(dr.top),
        w: Math.round(dr.width),
        h: Math.round(dr.height),
      },
      ovHeader: ov(dr, hr),
      ovFooter: ov(dr, fr),
      ovAside: ov(dr, ar),
      pinCount: pins.length,
      pinHits,
    };
  });
  assert.equal(res.reason, undefined, `${label} dialog missing`);
  assert.equal(res.docOverflow, false, `${label} doc overflow: ${JSON.stringify(res)}`);
  assert.equal(res.dlgOverflow, false, `${label} dlg overflow: ${JSON.stringify(res)}`);
  if (!allowHeaderOverlap) {
    assert.equal(res.ovHeader, 0, `${label} header overlap: ${JSON.stringify(res)}`);
  }
  assert.equal(res.ovFooter, 0, `${label} footer overlap: ${JSON.stringify(res)}`);
  assert.equal(res.ovAside, 0, `${label} aside overlap: ${JSON.stringify(res)}`);
  assert.equal(res.pinHits.length, 0, `${label} tile pin overlap: ${JSON.stringify(res)}`);
  return res;
}

function makeCityAtDay(targetDay, { leaveTechPending = false } = {}) {
  let c = newCity(0, 42);
  c.cash = 900;
  c = construct(c, 3, 3);
  c.used = -1;
  c = construct(c, 6, 0);
  c.used = -1;
  c = construct(c, 15, 3);
  c.used = -1;
  c.laws[8] = targetDay >= 13;
  while (c.day < targetDay) {
    if (breakthrough(c)) c.tech.push(offers(c)[0]);
    const q = issue(c);
    if (q && c.decisions[q.e] < 0) c = decide(c, 0);
    c = settleCity(c);
  }
  if (!leaveTechPending && breakthrough(c)) c.tech.push(offers(c)[0]);
  const q = issue(c);
  if (q && c.decisions[q.e] < 0) c = decide(c, 0);
  return c;
}

async function run() {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: [
      "--window-position=-2400,-2400",
      "--enable-gpu",
      "--ignore-gpu-blocklist",
      "--use-gl=angle",
      "--use-angle=gl",
      "--ozone-platform=x11",
    ],
  });
  const errors = [];
  try {
    // 1. Desktop 1280x800
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "reduce",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(`desk pageerror: ${e.message}`));
    p.on("console", (m) => {
      if (
        m.type() === "error" ||
        (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))
      ) {
        errors.push(`desk console(${m.type()}): ${m.text()}`);
      }
    });

    // A. Decode both act voice MP3 data URIs offline via Web Audio API
    await p.goto(DIST_URL + "?mode=-1&fresh=1");
    const decodeInfo = await p.evaluate(async (uris) => {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ac = new AC();
      const out = [];
      for (const u of uris) {
        const bin = atob(u.split(",")[1]);
        const buf = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        const decoded = await ac.decodeAudioData(buf.buffer.slice(0));
        out.push({ duration: Number(decoded.duration.toFixed(2)), sampleRate: decoded.sampleRate });
      }
      await ac.close();
      return out;
    }, ACT_VOICE_CLIPS.map((c) => c.dataUri));
    assert.ok(decodeInfo[0].duration >= 10, `act2 decode too short: ${JSON.stringify(decodeInfo)}`);
    assert.ok(decodeInfo[1].duration >= 10, `act3 decode too short: ${JSON.stringify(decodeInfo)}`);
    console.log("[MP3 Decode] PASS:", JSON.stringify(decodeInfo));

    // B. Prologue Week 3 tech choice analysis (.kind-tech) + zero pin overlap + Undo
    await p.locator('dialog[open] [data-id="close"]').click();
    // Week 1: build port-side edge station -> settle
    await p.locator('[data-id="suggest"]').click();
    await p.locator('[data-id="build"]').click();
    await p.locator('[data-coach-act="ok"]').last().click();
    await p.locator('[data-id="next"]').click();
    await p.locator('dialog[open] [data-id="close"]').click();
    // Week 2: upgrade power -> settle -> Week 3 opens tech modal directly
    await p.locator('[data-id="k3"]').click();
    await p.locator('[data-id="build"]').click();
    await p.locator('[data-coach-act="ok"]').last().click();
    await p.locator('[data-id="next"]').click();
    await p.locator('dialog[open] [data-id="t0"]').waitFor({ state: "visible" });
    await p.locator('dialog[open] [data-id="t0"]').click();
    await p.locator("#buildAnalysisDialog.kind-tech:not([hidden])").waitFor({ state: "visible" });
    await settle(p, 180);
    const ptTxt = await p.locator("#buildAnalysisDialog").innerText();
    assert.match(ptTxt, /智能排泊 · 第 3 周科技/);
    assert.match(ptTxt, /↩ 重选科技/);
    const deskTechClear = await checkTechClearance(p, "desk prologue kind-tech");
    await p.screenshot({ path: path.join(OUT, "1-desk-prologue-tech.png") });
    await p.locator('[data-coach-act="undo"]').click();
    await p.locator('dialog[open] [data-id="t2"]').waitFor({ state: "visible" });
    const afterUndoTech = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-v1")).s.tech);
    assert.equal(afterUndoTech, -1);
    await p.locator('dialog[open] [data-id="t2"]').click();
    await p.locator("#buildAnalysisDialog:not([hidden])").waitFor({ state: "visible" });
    assert.match(await p.locator("#buildAnalysisDialog").innerText(), /节能冷却/);
    await p.locator('[data-coach-act="ok"]').last().click();
    console.log("[Prologue Week 3 .kind-tech + Zero-Pin-Overlap + Undo] PASS:", JSON.stringify(deskTechClear));

    // C. Standard Mode Laws inline .law-analysis-card + live custody shift + Undo
    await p.goto(DIST_URL + "?mode=0&fresh=1&seed=42");
    await p.locator('dialog[open] [data-cmd="close"]').click();
    await p.locator('[data-cmd="laws"]').click();
    await p.locator('dialog[open] [data-cmd="law8"]').click();
    await p.locator("dialog .law-analysis-card").waitFor({ state: "visible" });
    await settle(p, 160);
    const l8Txt = await p.locator("dialog .law-analysis-card").innerText();
    assert.match(l8Txt, /迁移与退出 · 已颁布/);
    assert.match(l8Txt, /本周托管意愿/);
    assert.match(l8Txt, /双电网 · 分区共存/);
    await p.screenshot({ path: path.join(OUT, "2-desk-std-law.png") });

    await p.locator('dialog[open] [data-cmd="law1"]').click();
    await settle(p, 120);
    const l1Txt = await p.locator("dialog .law-analysis-card").innerText();
    assert.match(l1Txt, /全民分红 · 已颁布/);
    await p.locator('dialog .law-analysis-card [data-cmd="undoLaw"]').click();
    await settle(p, 100);
    assert.equal(await p.locator("dialog .law-analysis-card").count(), 0);
    const savedLaws = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c.laws);
    assert.equal(savedLaws[8], true);
    assert.equal(savedLaws[1], false);
    console.log("[Standard Laws Inline Card + Live Custody + Undo] PASS");

    // C2. Standard Mode Week 3 tech choice analysis (.kind-tech) + zero pin overlap + Undo
    const city3 = makeCityAtDay(3, { leaveTechPending: true });
    await p.evaluate((c) => {
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({ c, area: 0, muted: false, undo: null }),
      );
    }, city3);
    await p.goto(DIST_URL + "?mode=0");
    await settle(p, 180);
    await p.locator('[data-cmd="next"]').last().click();
    await p.locator("dialog [data-cmd^=tech]").first().waitFor({ state: "visible" });
    await p.locator("dialog [data-cmd^=tech]").first().click();
    await p.locator("#buildAnalysisDialog.kind-tech:not([hidden])").waitFor({ state: "visible" });
    await settle(p, 160);
    const stdTechTxt = await p.locator("#buildAnalysisDialog").innerText();
    assert.match(stdTechTxt, /科技突破/);
    assert.match(stdTechTxt, /↩ 重选科技/);
    const stdTechClear = await checkTechClearance(p, "desk standard kind-tech");
    await p.locator('[data-coach-act="undo"]').click();
    await p.locator("dialog [data-cmd^=tech]").first().waitFor({ state: "visible" });
    const afterStdTechUndo = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c.tech.length);
    assert.equal(afterStdTechUndo, 0);
    await p.locator("dialog [data-cmd^=tech]").first().click();
    await p.locator("#buildAnalysisDialog.kind-tech:not([hidden])").waitFor({ state: "visible" });
    await p.locator('[data-coach-act="ok"]').last().click();
    console.log("[Standard Week 3 .kind-tech + Zero-Pin-Overlap + Undo] PASS:", JSON.stringify(stdTechClear));

    // D. Week 7 Act II Frontispiece + Direct Auto-Play (no redundant button) + Close Cutoff
    const city6 = makeCityAtDay(6);
    await p.evaluate((c) => {
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({ c, area: 0, muted: false, undo: null }),
      );
    }, city6);
    await p.goto(DIST_URL + "?mode=0");
    await settle(p, 180);
    await p.locator('[data-cmd="next"]').last().click();
    await p.locator("dialog .act-chapter-card").waitFor({ state: "visible" });
    await settle(p, 250);
    assert.equal(await p.locator('dialog .act-chapter-card [data-cmd^="playAct"]').count(), 0);
    assert.equal(await p.evaluate(() => document.documentElement.dataset.activeVoice), "106");
    await p.screenshot({ path: path.join(OUT, "3-desk-week7-act2.png") });
    // Close report -> cuts off voice & verify Act Overview has Act II only
    await p.locator('dialog [data-cmd="close"]').click();
    await settle(p, 120);
    assert.equal(await p.evaluate(() => document.documentElement.dataset.activeVoice), undefined);
    await p.locator("#goal .goal-act-chip").click();
    await p.locator("dialog .act-overview").waitFor({ state: "visible" });
    assert.equal(await p.locator('dialog [data-cmd="playAct0"]').count(), 1);
    assert.equal(await p.locator('dialog [data-cmd="playAct1"]').count(), 0);
    assert.match(await p.locator('dialog [data-cmd="playAct0"]').innerText(), /▶ 听第二幕幕间旁白/);
    console.log("[Week 7 Act II Auto-Play + Decluttered Frontispiece + Close Cutoff + Overview] PASS");

    // E. Week 14 Act III Frontispiece + Direct Auto-Play (no redundant button) + Overview unlocks both
    const city13 = makeCityAtDay(13);
    await p.evaluate((c) => {
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({ c, area: 0, muted: false, undo: null }),
      );
    }, city13);
    await p.goto(DIST_URL + "?mode=0");
    await settle(p, 180);
    await p.locator('[data-cmd="next"]').last().click();
    await p.locator("dialog .act-chapter-card").waitFor({ state: "visible" });
    await settle(p, 250);
    assert.equal(await p.locator('dialog .act-chapter-card [data-cmd^="playAct"]').count(), 0);
    assert.equal(await p.evaluate(() => document.documentElement.dataset.activeVoice), "107");
    await p.screenshot({ path: path.join(OUT, "4-desk-week14-act3.png") });
    await p.locator('dialog [data-cmd="close"]').click();
    await settle(p, 120);
    assert.equal(await p.evaluate(() => document.documentElement.dataset.activeVoice), undefined);
    await p.locator("#goal .goal-act-chip").click();
    await p.locator("dialog .act-overview").waitFor({ state: "visible" });
    assert.equal(await p.locator('dialog [data-cmd="playAct0"]').count(), 1);
    assert.equal(await p.locator('dialog [data-cmd="playAct1"]').count(), 1);
    console.log("[Week 14 Act III Auto-Play + Decluttered Frontispiece + Both Overview Buttons] PASS");
    await ctx.close();

    // 2. Mobile 320x640 check for .kind-tech
    const mctx = await browser.newContext({
      viewport: { width: 320, height: 640 },
      isMobile: true,
      hasTouch: true,
      offline: true,
      reducedMotion: "reduce",
    });
    const mp = await mctx.newPage();
    mp.on("pageerror", (e) => errors.push(`m320 pageerror: ${e.message}`));
    await mp.goto(DIST_URL + "?mode=-1&fresh=1");
    await mp.locator('dialog[open] [data-id="close"]').click();
    await mp.locator('[data-id="suggest"]').click();
    await mp.locator('[data-id="build"]').click();
    await mp.locator('[data-coach-act="ok"]').last().click();
    await mp.locator('[data-id="next"]').click();
    await mp.locator('dialog[open] [data-id="close"]').click();
    await mp.locator('[data-id="k3"]').click();
    await mp.locator('[data-id="build"]').click();
    await mp.locator('[data-coach-act="ok"]').last().click();
    await mp.locator('[data-id="next"]').click();
    await mp.locator('dialog[open] [data-id="t0"]').click();
    await mp.locator("#buildAnalysisDialog.kind-tech:not([hidden])").waitFor({ state: "visible" });
    await settle(mp, 160);
    const mClear = await checkTechClearance(mp, "m320 kind-tech", { allowHeaderOverlap: true });
    console.log("[Mobile 320x640 .kind-tech] PASS:", JSON.stringify(mClear));
    await mctx.close();

    assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);

    const py = `
from PIL import Image, ImageDraw, ImageFont
import os
out = ${JSON.stringify(OUT)}
items = [
    ("1-desk-prologue-tech.png", "1. 序章第 3 周 · 科技利弊分析（零遮挡 12 针脚）"),
    ("2-desk-std-law.png", "2. 主线市政法典 · 内联利弊卡与托管票实时变化"),
    ("3-desk-week7-act2.png", "3. 第 7 周第二幕 · 扉页自动播报与旁白开关"),
    ("4-desk-week14-act3.png", "4. 第 14 周终局 · 扉页自动播报与倒计时"),
]
tw, th = 640, 400
pad, cap = 16, 36
canvas = Image.new("RGB", (tw * 2 + pad * 3, (th + cap) * 2 + pad * 3), (13, 31, 40))
draw = ImageDraw.Draw(canvas)
font = ImageFont.truetype("/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc", 18)
for idx, (fname, title) in enumerate(items):
    im = Image.open(os.path.join(out, fname)).convert("RGB").resize((tw, th), Image.LANCZOS)
    x = pad + (idx % 2) * (tw + pad)
    y = pad + (idx // 2) * (th + cap + pad)
    canvas.paste(im, (x, y))
    draw.rectangle([x, y + th, x + tw, y + th + cap], fill=(20, 46, 58))
    draw.text((x + 12, y + th + 8), title, fill=(247, 232, 194), font=font)
canvas.save(${JSON.stringify(PLATE)})
print("Saved plate:", ${JSON.stringify(PLATE)}, canvas.size)
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    console.log("ALL coach-act-voice-x34-check E2E PASSED!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
