import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const ROOT = process.cwd();
const DIST_URL = pathToFileURL(path.join(ROOT, "dist/index.html")).href;
const ART_DIR = "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
const OUT = path.join(ART_DIR, "scratch/build-coach-x33");
const PLATE = path.join(ART_DIR, "tutorial-build-coach-plate.png");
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

async function checkDialogClearance(p, label) {
  const res = await p.evaluate(() => {
    const dlg = document.querySelector("#buildAnalysisDialog");
    const hdr = document.querySelector("header");
    const ftr = document.querySelector("footer");
    const aside = document.querySelector("aside");
    const doc = document.documentElement;
    if (!dlg || dlg.hidden) return { ok: false, reason: "hidden" };
    const dr = dlg.getBoundingClientRect();
    const hr = hdr?.getBoundingClientRect();
    const fr = ftr?.getBoundingClientRect();
    const ar = aside?.getBoundingClientRect();
    const overlap = (a, b) => {
      if (!a || !b) return 0;
      const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
      const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      return ox > 1 && oy > 1 ? ox * oy : 0;
    };
    return {
      ok:
        doc.scrollWidth <= doc.clientWidth + 1 &&
        dlg.scrollWidth <= dlg.clientWidth + 1 &&
        overlap(dr, hr) === 0 &&
        overlap(dr, fr) === 0 &&
        overlap(dr, ar) === 0,
      doc: `${doc.scrollWidth}/${doc.clientWidth}`,
      dlg: `${dlg.scrollWidth}/${dlg.clientWidth}`,
      ovHeader: overlap(dr, hr),
      ovFooter: overlap(dr, fr),
      ovAside: overlap(dr, ar),
    };
  });
  assert.ok(res.ok, `${label} clearance failed: ${JSON.stringify(res)}`);
  return res;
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
    // 1. Desktop 1280x800: Prologue zero-adj warning -> 1-click Undo -> port-side optimal -> Week 2 unmanned port tradeoff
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

    await p.goto(DIST_URL + "?mode=-1&fresh=1");
    await p.locator('dialog[open] [data-id="close"]').click();
    await settle(p, 200);

    // Zero-adjacency tile 0 -> caution dialog -> 1-click undo inside dialog
    await p.locator('[data-tile="0"]').click();
    await p.locator('[data-id="build"]').click();
    await p.locator("#buildAnalysisDialog:not([hidden])").waitFor({ state: "visible" });
    await settle(p, 180);
    const badTxt = await p.locator("#buildAnalysisDialog").innerText();
    assert.match(badTxt, /零邻接空地/);
    assert.match(badTxt, /利（本次收益）/);
    assert.match(badTxt, /弊（代价与风险）/);
    assert.match(badTxt, /机制点拨/);
    await checkDialogClearance(p, "desk prologue zero-adj");
    await p.screenshot({ path: path.join(OUT, "1-desk-prologue-caution.png") });
    await p.locator('[data-coach-act="undo"]').click();
    await settle(p, 140);
    assert.equal(await p.locator("#buildAnalysisDialog").isHidden(), true);
    const afterUndo = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-v1")).s);
    assert.equal(afterUndo.action, -1);
    assert.equal(afterUndo.cash, 320);
    console.log("[Prologue Zero-Adj -> 1-Click Undo] PASS");

    // Port-side tile 6 -> golden optimal dialog -> keep -> settle -> Week 2 unmanned port
    await p.locator('[data-id="suggest"]').click();
    await p.locator('[data-id="build"]').click();
    await p.locator("#buildAnalysisDialog:not([hidden])").waitFor({ state: "visible" });
    await settle(p, 160);
    const goodTxt = await p.locator("#buildAnalysisDialog").innerText();
    assert.match(goodTxt, /黄金选址/);
    assert.match(goodTxt, /\+3 箱/);
    assert.match(goodTxt, /热浪/);
    await p.locator('[data-coach-act="ok"]').last().click();
    await p.locator('[data-id="next"]').click();
    await p.locator('dialog[open] [data-id="close"]').click();
    await p.locator('[data-id="k2"]').click();
    await p.locator('[data-id="build"]').click();
    await p.locator("#buildAnalysisDialog:not([hidden])").waitFor({ state: "visible" });
    await settle(p, 180);
    const autoTxt = await p.locator("#buildAnalysisDialog").innerText();
    assert.match(autoTxt, /不可逆代价/);
    assert.match(autoTxt, /夜班永久撤销.*少开 2 家.*重开/);
    await checkDialogClearance(p, "desk prologue unmanned");
    await p.screenshot({ path: path.join(OUT, "2-desk-prologue-tradeoff.png") });
    console.log("[Prologue Unmanned Port Tradeoff] PASS");

    // 2. Standard mode: pre-confirm preview pros/cons card + post-build dialog + mute isolation
    await p.goto(DIST_URL + "?mode=0&fresh=1&seed=42");
    await p.locator('dialog[open] [data-cmd="close"]').click();
    await settle(p, 200);
    await p.locator('[data-tile="6"]').click();
    await p.locator('[data-cmd="preview0"]').click();
    await settle(p, 160);
    const prevTxt = await p.locator("dialog").innerText();
    assert.match(prevTxt, /参谋利弊速判/);
    assert.match(prevTxt, /黄金选址/);
    await p.screenshot({ path: path.join(OUT, "3-desk-std-preview.png") });

    await p.locator('dialog [data-cmd="build"]').click();
    await p.locator("#buildAnalysisDialog:not([hidden])").waitFor({ state: "visible" });
    await settle(p, 160);
    const stdDlg = await p.locator("#buildAnalysisDialog").innerText();
    assert.match(stdDlg, /算力站 · 旧港 7 号地/);
    assert.match(stdDlg, /港务产值 \+30/);
    assert.match(stdDlg, /算力集群/);
    await checkDialogClearance(p, "desk std post-build");

    // Verify mute persists in independent key without polluting portsim-city-1-0
    await p.locator('[data-coach-act="mute"]').click();
    await settle(p, 120);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-build-coach-v1")).muteStandard), true);
    assert.doesNotMatch(await p.evaluate(() => localStorage.getItem("portsim-city-1-0")), /buildCoach|muteStandard/);
    console.log("[Standard Preview + Post-Build + Mute Isolation] PASS");
    await ctx.close();

    // 3. Mobile 320x640 clearance & outside-click auto-dismiss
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
    await settle(mp, 160);
    await mp.locator('[data-id="suggest"]').click();
    await mp.locator('[data-id="build"]').click();
    await mp.locator("#buildAnalysisDialog:not([hidden])").waitFor({ state: "visible" });
    await settle(mp, 180);
    const mRes = await checkDialogClearance(mp, "m320 prologue analysis");
    await mp.screenshot({ path: path.join(OUT, "4-m320-prologue-dialog.png") });
    // Clicking footer next outside dialog must dismiss popup AND advance week smoothly
    await mp.locator('[data-id="next"]').click();
    await mp.locator("dialog[open]").waitFor({ state: "visible" });
    assert.equal(await mp.locator("#buildAnalysisDialog").isHidden(), true);
    console.log(`[Mobile 320×640] PASS: ${JSON.stringify(mRes)}`);
    await mctx.close();

    assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);

    const py = `
from PIL import Image, ImageDraw, ImageFont
import os
out = ${JSON.stringify(OUT)}
items = [
    ("1-desk-prologue-caution.png", "1. 序章 · 零邻接空地警示与一键撤销"),
    ("2-desk-prologue-tradeoff.png", "2. 序章 · 无人码头不可逆代价剖析"),
    ("3-desk-std-preview.png", "3. 主线 · 施工预览内置参谋利弊速判"),
    ("4-m320-prologue-dialog.png", "4. 手机 320×640 · 零遮挡响应式分析框"),
]
tw, th = 640, 400
pad, cap = 16, 36
canvas = Image.new("RGB", (tw * 2 + pad * 3, (th + cap) * 2 + pad * 3), (13, 31, 40))
draw = ImageDraw.Draw(canvas)
font = ImageFont.truetype("/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc", 18)
for idx, (fname, title) in enumerate(items):
    im = Image.open(os.path.join(out, fname)).convert("RGB")
    if im.width < im.height:
        bg = Image.new("RGB", (tw, th), (24, 58, 72))
        nh = th
        nw = int(im.width * (th / im.height))
        bg.paste(im.resize((nw, nh), Image.LANCZOS), ((tw - nw) // 2, 0))
        im = bg
    else:
        im = im.resize((tw, th), Image.LANCZOS)
    x = pad + (idx % 2) * (tw + pad)
    y = pad + (idx // 2) * (th + cap + pad)
    canvas.paste(im, (x, y))
    draw.rectangle([x, y + th, x + tw, y + th + cap], fill=(20, 46, 58))
    draw.text((x + 12, y + th + 8), title, fill=(247, 232, 194), font=font)
canvas.save(${JSON.stringify(PLATE)})
print("Saved plate:", ${JSON.stringify(PLATE)}, canvas.size)
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    console.log("ALL build-coach-check E2E PASSED!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
