import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const ROOT = process.cwd();
const DIST_URL = pathToFileURL(path.join(ROOT, "dist/index.html")).href;
const ART_DIR =
  "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
const OUT = path.join(ART_DIR, "scratch/economy-clarity-x35");
const PLATE = path.join(ART_DIR, "economy-clarity-x35-plate.png");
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

    // Panel 1: Prologue 6-week trial (+3箱/+3箱+1店, 结束本周 · +13箱 · 拨款+40, coach dialog)
    await p.goto(DIST_URL + "?mode=-1&fresh=1");
    await p.locator('dialog[open] [data-id="close"]').click();
    await settle(p, 200);
    assert.match(await p.locator("#goal").innerText(), /货运 0 \/ 82 箱/);
    assert.match(await p.locator('[data-tile="6"]').innerText(), /\+3箱/);
    assert.match(await p.locator('[data-tile="9"]').innerText(), /\+3箱\+1店/);
    await p.locator('[data-id="suggest"]').click();
    await p.locator('[data-id="build"]').click();
    await p.locator("#buildAnalysisDialog:not([hidden])").waitFor({ state: "visible" });
    await settle(p, 180);
    const nextLabel = await p.locator('[data-id="next"]').innerText();
    assert.match(nextLabel, /结束本周 · \+13箱 · 拨款\+40/);
    const coachTxt = await p.locator("#buildAnalysisDialog").innerText();
    assert.match(coachTxt, /\+3 箱/);
    assert.match(coachTxt, /拨款 \+40/);
    await p.screenshot({ path: path.join(OUT, "1-desk-prologue-clarity.png") });
    console.log("[Panel 1 Prologue Clarity] PASS:", nextLabel);

    // Panel 2: Standard Mode 施工预览 (货→产值 & 就业→收入→消费→民生留灯)
    await p.goto(DIST_URL + "?mode=0&fresh=1&seed=42");
    await p.locator('dialog[open] [data-cmd="close"]').click();
    await settle(p, 200);
    assert.match(await p.locator("#goal").innerText(), /货运 0\/320 箱/);
    const footerTxt = await p.locator("footer").innerText();
    assert.match(footerTxt, /产值 100/);
    assert.match(footerTxt, /在岗 80/);
    await p.locator('[data-tile="6"]').click();
    await p.locator('[data-cmd="preview0"]').click();
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    await settle(p, 180);
    const prevTxt = await p.locator("dialog").innerText();
    assert.match(prevTxt, /装运（港务产值）/);
    assert.match(prevTxt, /10 箱（100）/);
    assert.match(prevTxt, /13 箱（130）/);
    assert.match(prevTxt, /就业岗位/);
    assert.match(prevTxt, /民生留灯（早餐铺）/);
    assert.match(prevTxt, /港务产值 \+30/);
    await p.screenshot({ path: path.join(OUT, "2-desk-std-preview.png") });
    console.log("[Panel 2 Standard Preview] PASS");

    // Confirm build -> close coach -> Panel 3: Top-bar ♥ 民意、就业与老街留灯明细
    await p.locator('dialog [data-cmd="build"]').click();
    await p.locator("#buildAnalysisDialog:not([hidden])").waitFor({ state: "visible" });
    await p.locator('[data-coach-act="ok"]').last().click();
    await settle(p, 140);

    // Quick check stat0 has cargo->output->wages/profit
    await p.locator('header [data-cmd="stat0"]').click();
    await settle(p, 140);
    const st0Txt = await p.locator("dialog").innerText();
    assert.match(st0Txt, /本周货运 → 港务总产值/);
    assert.match(st0Txt, /13 箱 → 产值 130/);
    await p.locator('dialog [data-cmd="close"]').click();

    await p.locator('header [data-cmd="stat3"]').click();
    await settle(p, 160);
    const st3Txt = await p.locator("dialog").innerText();
    assert.match(st3Txt, /民意、就业与老街留灯明细/);
    assert.match(st3Txt, /全城在岗就业/);
    assert.match(st3Txt, /居民收入 → 街区消费/);
    await p.screenshot({ path: path.join(OUT, "3-desk-std-stat-jobs.png") });
    await p.locator('dialog [data-cmd="close"]').click();
    console.log("[Panel 3 Standard Stat Breakdown] PASS");

    // Panel 4: Weekly report mandate bar
    await p.locator('[data-cmd="next"]').last().click();
    await p.locator("dialog .report-mandate-card").waitFor({ state: "visible" });
    await settle(p, 180);
    const repTxt = await p.locator("dialog").innerText();
    assert.match(repTxt, /海港复兴 · 装运 13 \/ 320 箱/);
    assert.match(repTxt, /上周 \+13 箱（产值 130）/);
    assert.match(repTxt, /民生留灯 4 \/ 3 家/);
    assert.match(repTxt, /在岗 80 人/);
    await p.screenshot({ path: path.join(OUT, "4-desk-std-report.png") });
    console.log("[Panel 4 Standard Report] PASS");
    await ctx.close();

    // 2. Mobile 320x640 layout check (zero overflow, single-line #goal & primary CTA, canvas height)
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
    await settle(mp, 200);
    const pm = await mp.evaluate(() => {
      const doc = document.documentElement;
      const goal = document.querySelector("#goal").getBoundingClientRect();
      const btn = document.querySelector('[data-id="next"]').getBoundingClientRect();
      const canvas = document.querySelector("canvas").getBoundingClientRect();
      return {
        docOverflow: doc.scrollWidth > doc.clientWidth + 1,
        goalH: Math.round(goal.height),
        btnH: Math.round(btn.height),
        canvasH: Math.round(canvas.height),
        btnText: document.querySelector('[data-id="next"]').textContent?.trim(),
      };
    });
    assert.equal(pm.docOverflow, false, `m320 prologue overflow: ${JSON.stringify(pm)}`);
    assert.ok(pm.goalH <= 42, `m320 prologue #goal wrapped: ${JSON.stringify(pm)}`);
    assert.ok(pm.btnH <= 44, `m320 prologue primary btn wrapped: ${JSON.stringify(pm)}`);
    assert.ok(pm.canvasH >= 250, `m320 prologue canvas too short: ${JSON.stringify(pm)}`);
    console.log("[Mobile 320x640 Prologue] PASS:", JSON.stringify(pm));

    await mp.goto(DIST_URL + "?mode=0&fresh=1&seed=42");
    await mp.locator('dialog[open] [data-cmd="close"]').click();
    await settle(mp, 200);
    const sm = await mp.evaluate(() => {
      const doc = document.documentElement;
      const goal = document.querySelector("#goal").getBoundingClientRect();
      const canvas = document.querySelector("canvas").getBoundingClientRect();
      const subVisible = [...document.querySelectorAll(".stat-sub")].some(
        (el) => getComputedStyle(el).display !== "none",
      );
      return {
        docOverflow: doc.scrollWidth > doc.clientWidth + 1,
        goalH: Math.round(goal.height),
        canvasH: Math.round(canvas.height),
        subVisible,
      };
    });
    assert.equal(sm.docOverflow, false, `m320 std overflow: ${JSON.stringify(sm)}`);
    assert.ok(sm.goalH <= 42, `m320 std #goal wrapped: ${JSON.stringify(sm)}`);
    assert.ok(sm.canvasH >= 225, `m320 std canvas too short: ${JSON.stringify(sm)}`);
    assert.equal(sm.subVisible, false, `m320 .stat-sub should hide: ${JSON.stringify(sm)}`);
    console.log("[Mobile 320x640 Standard] PASS:", JSON.stringify(sm));
    await mctx.close();

    assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);

    const py = `
from PIL import Image, ImageDraw, ImageFont
import os
out = ${JSON.stringify(OUT)}
items = [
    ("1-desk-prologue-clarity.png", "1. 序章 · +3箱角标 / +13箱 · 拨款+40 主按钮与利弊框"),
    ("2-desk-std-preview.png", "2. 主线施工预览 · 货运→产值 与 岗位→收入→留灯因果表"),
    ("3-desk-std-stat-jobs.png", "3. 主线顶栏明细 · 全城在岗就业与老街留灯晴雨表"),
    ("4-desk-std-report.png", "4. 主线周报 · 装运箱数、港务产值与在岗人数同屏"),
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
    console.log("ALL economy-clarity-x35-check E2E PASSED!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
