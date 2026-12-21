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

const ROOT = process.cwd();
const DIST_URL = pathToFileURL(path.join(ROOT, "dist/index.html")).href;
const ART_DIR =
  "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
const OUT = path.join(ART_DIR, "scratch/social-compass-x36");
const PLATE = path.join(ART_DIR, "social-compass-x36-plate.png");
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

function makeCrisisCity() {
  let c = newCity(0, 42);
  c.cash = 900;
  c = construct(c, 6, 0);
  c.used = -1;
  c = construct(c, 10, 2);
  c.used = -1;
  c.levels[0] = 8;
  c.grid[2] = 11;
  c.ai = 3;
  c.contracts[1] = 1;
  while (c.day < 5) {
    if (breakthrough(c)) c.tech.push(offers(c)[0]);
    const q = issue(c);
    if (q && c.decisions[q.e] < 0) c = decide(c, 0);
    c = settleCity(c);
  }
  // Now at Week 5 with unmanned port + factory + L3 AI + no welfare/training/audit laws
  return c;
}

async function checkNoOverflow(p, label) {
  const m = await p.evaluate(() => {
    const doc = document.documentElement;
    const dlg = document.querySelector("dialog[open]");
    return {
      docSw: doc.scrollWidth,
      docCw: doc.clientWidth,
      dlgSw: dlg ? dlg.scrollWidth : 0,
      dlgCw: dlg ? dlg.clientWidth : 0,
    };
  });
  assert.ok(m.docSw <= m.docCw + 1, `${label} doc overflow: ${JSON.stringify(m)}`);
  if (m.dlgCw > 0) {
    assert.ok(m.dlgSw <= m.dlgCw + 1, `${label} dlg overflow: ${JSON.stringify(m)}`);
  }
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

    const crisisCity = makeCrisisCity();
    await p.goto(DIST_URL + "?mode=0&fresh=1&seed=42");
    await p.evaluate((c) => {
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({ c, area: 0, muted: false, undo: null }),
      );
    }, crisisCity);
    await p.goto(DIST_URL + "?mode=0");
    await settle(p, 200);

    // Panel 1: 市政法典 — Diagnosis + Social Compass + 4 Law Schools (each law0..9 strictly once)
    await p.locator('[data-cmd="laws"]').click();
    await p.locator("dialog .social-diagnosis").waitFor({ state: "visible" });
    await settle(p, 180);
    const diagTxt = await p.locator("dialog .social-diagnosis").innerText();
    assert.match(diagTxt, /机器替代与夜班撤岗/);
    const compTxt = await p.locator("dialog .social-compass").innerText();
    assert.match(compTxt, /城市社会形态罗盘/);
    const schoolCount = await p.locator("dialog .law-school").count();
    assert.equal(schoolCount, 4, `Expected 4 law schools, got ${schoolCount}`);
    for (let k = 0; k < 10; k++) {
      assert.equal(
        await p.locator(`dialog [data-cmd="law${k}"]`).count(),
        1,
        `Expected law${k} button exactly once`,
      );
    }
    await checkNoOverflow(p, "desk laws diagnosis");
    await p.screenshot({ path: path.join(OUT, "1-desk-diagnosis-and-schools.png") });
    console.log("[Panel 1 Diagnosis + 4 Schools + Unique law0..9] PASS");

    // Panel 2: Click one-click prescription -> law-analysis-card at scrollTop=0 & trajectory shifts
    await p.locator('dialog [data-cmd="prescribe1"]').first().click();
    await p.locator("dialog .law-analysis-card").waitFor({ state: "visible" });
    await settle(p, 160);
    const scrollTop = await p.locator("dialog").evaluate((el) => el.scrollTop);
    assert.equal(scrollTop, 0, `Expected modal scrollTop=0, got ${scrollTop}`);
    await p.locator('dialog [data-cmd="law3"]').click();
    await settle(p, 140);
    const compAfter = await p.locator("dialog .social-compass").innerText();
    assert.match(compAfter, /共享繁荣/);
    await p.screenshot({ path: path.join(OUT, "2-desk-prescription-shift.png") });
    console.log("[Panel 2 Prescription -> Live Shift + scrollTop=0] PASS");
    await p.locator('dialog [data-cmd="close"]').last().click();

    // Panel 3: 沿街走访 — Class vote drivers + diagnosis prescription jump
    await p.locator('[data-cmd="people"]').click();
    await p.locator("dialog .sc-inline").waitFor({ state: "visible" });
    await settle(p, 160);
    const peopleTxt = await p.locator("dialog").innerText();
    assert.match(peopleTxt, /社会演化走向/);
    assert.match(peopleTxt, /看在岗与收入/);
    assert.match(peopleTxt, /看老街店数/);
    assert.equal(await p.locator("dialog .social-diagnosis img").count(), 0);
    await p.screenshot({ path: path.join(OUT, "3-desk-people-drivers.png") });
    // Clicking prescribe9 directly from people jumps to 市政法典 and enacts law9
    await p.locator('dialog [data-cmd="prescribe9"]').first().click();
    await p.locator("dialog .law-school").first().waitFor({ state: "visible" });
    await settle(p, 120);
    assert.equal(
      await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c.laws[9]),
      true,
    );
    await p.locator('dialog [data-cmd="close"]').last().click();
    console.log("[Panel 3 People Drivers + Direct Prescription Jump] PASS");

    // Panel 4: 市长总纲 — Social Compass above Three-Act Timeline
    await p.locator("#goal .goal-act-chip").click();
    await p.locator("dialog .act-overview .social-compass").waitFor({ state: "visible" });
    await settle(p, 160);
    await checkNoOverflow(p, "desk act overview compass");
    await p.screenshot({ path: path.join(OUT, "4-desk-act-compass.png") });
    console.log("[Panel 4 Act Overview Compass] PASS");
    await ctx.close();

    // 2. Mobile 320x640 zero-overflow sweep across laws, people, council, actBrief
    const mctx = await browser.newContext({
      viewport: { width: 320, height: 640 },
      isMobile: true,
      hasTouch: true,
      offline: true,
      reducedMotion: "reduce",
    });
    const mp = await mctx.newPage();
    mp.on("pageerror", (e) => errors.push(`m320 pageerror: ${e.message}`));
    await mp.goto(DIST_URL + "?mode=0&fresh=1&seed=42");
    await mp.evaluate((c) => {
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({ c, area: 0, muted: false, undo: null }),
      );
    }, crisisCity);
    await mp.goto(DIST_URL + "?mode=0");
    await settle(mp, 180);

    for (const [label, sel] of [
      ["m320 laws", '[data-cmd="laws"]'],
      ["m320 people", '[data-cmd="people"]'],
      ["m320 actBrief", "#goal .goal-act-chip"],
    ]) {
      await mp.locator(sel).click();
      await mp.locator("dialog[open]").waitFor({ state: "visible" });
      await settle(mp, 150);
      await checkNoOverflow(mp, label);
      if (label === "m320 people") {
        await mp.locator('dialog [data-cmd="council"]').click();
        await settle(mp, 150);
        await checkNoOverflow(mp, "m320 council");
      }
      await mp.locator('dialog [data-cmd="close"]').last().click();
      await settle(mp, 100);
    }
    console.log("[Mobile 320x640 Zero Overflow: laws/people/council/act] PASS");
    await mctx.close();

    assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);

    const py = `
from PIL import Image, ImageDraw, ImageFont
import os
out = ${JSON.stringify(OUT)}
items = [
    ("1-desk-diagnosis-and-schools.png", "1. 市政法典 · AI 症候诊断、罗盘与四大治港流派"),
    ("2-desk-prescription-shift.png", "2. 一键对症处方 · 弹出利弊分析且罗盘实时转向"),
    ("3-desk-people-drivers.png", "3. 沿街走访 · 六大群体投票动因与直达处方签"),
    ("4-desk-act-compass.png", "4. 市长总纲 · 实时社会形态罗盘与三幕时间轴"),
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
    console.log("ALL social-compass-x36-check E2E PASSED!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
