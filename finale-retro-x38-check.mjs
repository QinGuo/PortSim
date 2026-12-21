import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { newCity } from "./society.ts";

const ROOT = process.cwd();
const DIST_URL = pathToFileURL(path.join(ROOT, "dist/index.html")).href;
const ART_DIR =
  "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
const OUT = path.join(ART_DIR, "scratch/finale-retro-x38");
const PLATE = path.join(ART_DIR, "finale-retro-x38-plate.png");
fs.mkdirSync(OUT, { recursive: true });

async function settle(p, ms = 200) {
  await p.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await p.waitForTimeout(ms);
}

function makeShiftedSave(finalOpt = 3, withZoo = false, legacy = false) {
  const c = newCity(0, 42);
  c.day = 21;
  c.final = finalOpt;
  c.cash = 380;
  if (!withZoo) {
    c.grid[3] = 3;
    c.grid[15] = 3;
    c.laws[8] = true;
  }
  c.laws[1] = true; // 全民分红
  c.laws[3] = true; // 居民持股
  c.grid[6] = 0;
  c.grid[10] = 2;
  c.levels[0] = 8;
  c.ai = withZoo ? 4 : 2;
  c.decisions = [2, 2, 0, 1, 0];
  c.log = Array.from({ length: 20 }, (_, i) => ({
    day: i + 1,
    cargo: 17,
    income: 86,
    output: 190,
    stores: 4,
    rights: withZoo ? 46 : 74,
    mood: 72,
    science: 5,
    votes: withZoo ? [62, 62, 62, 62, 62, 62] : [46, 46, 46, 46, 46, 46],
    route: i < 10 ? [35, 10, 5, 5, 5, 5] : [10, 65, 5, 5, 5, 5],
    story: "海湾渡轮照常开行。",
    decision: "",
    action: "未建设",
    families: legacy
      ? undefined
      : [
          { day: i + 1, job: withZoo ? "待业" : "设备维修员", address: "旧港 · 灯塔巷", wage: 15, dividend: 6, share: 3, rent: 4, living: 10, extra: 0, opening: 24, balance: 30, note: "老周。", change: "", trained: !withZoo },
          { day: i + 1, job: "早餐铺老板", address: "南岸 · 榕树里", wage: 12, dividend: 6, share: 3, rent: 4, living: 10, extra: 0, opening: 18, balance: 28, note: "阿棠。", change: "", trained: false },
          { day: i + 1, job: "本地运维工程师", address: "东堤 · 风车路", wage: 15, dividend: 6, share: 3, rent: 4, living: 10, extra: 0, opening: 22, balance: 32, note: "林岚。", change: "", trained: false },
        ],
  }));
  return { c, area: 0, muted: true, undo: null };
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

    // Panel 1: Week 20 pre-vote screen — .sc-inline social archetype badge above vote tally
    const voteSave = makeShiftedSave(-1, false, false);
    await p.goto(DIST_URL + "?mode=0");
    await p.evaluate((s) => localStorage.setItem("portsim-city-1-0", JSON.stringify(s)), voteSave);
    await p.reload();
    await p.locator("dialog .sc-inline").waitFor({ state: "visible" });
    await settle(p, 180);
    const voteTxt = await p.locator("dialog").innerText();
    assert.match(voteTxt, /社会演化走向/);
    assert.match(voteTxt, /共享繁荣/);
    await checkNoOverflow(p, "desk vote");
    await p.screenshot({ path: path.join(OUT, "1-vote-pre-compass.png") });
    console.log("[Panel 1 Pre-Vote Social Compass] PASS");

    // Panel 2: Week 20 result screen — Finale Governance Answer Card (shifted arc + 5 crises + 4 schools + 4 branches)
    const resSave = makeShiftedSave(3, false, false);
    await p.evaluate((s) => localStorage.setItem("portsim-city-1-0", JSON.stringify(s)), resSave);
    await p.reload();
    await p.locator("dialog .finale-answer-card").waitFor({ state: "visible" });
    await settle(p, 180);
    const faTxt = await p.locator("dialog .finale-answer-card").innerText();
    assert.match(faTxt, /前期「超级企业」→ 终局定格「共享繁荣」/);
    assert.match(faTxt, /五次危机两难立场轨迹/);
    assert.match(faTxt, /四大治港法典流派投入/);
    assert.match(faTxt, /公投四路平行次周回溯对比/);
    assert.match(faTxt, /✓ 本局决议/);
    assert.equal(await p.locator("dialog .finale-answer-card button").count(), 0);
    assert.equal(await p.locator("dialog .finale-answer-card img").count(), 0);
    assert.equal(await p.locator("dialog .finale-answer-card .pairs").count(), 0);
    await checkNoOverflow(p, "desk result finale answer");
    await p.locator("dialog .finale-answer-card").scrollIntoViewIfNeeded();
    await settle(p, 160);
    await p.screenshot({ path: path.join(OUT, "2-result-finale-answer.png") });
    console.log("[Panel 2 Finale Governance Answer Card] PASS");

    // Panel 3: Epilogue modal (《美丽新动物园》) — Retrospective card with counterfactual rewrite & 4-branch comparison
    const zooSave = makeShiftedSave(0, true, false);
    await p.evaluate((s) => localStorage.setItem("portsim-city-1-0", JSON.stringify(s)), zooSave);
    await p.reload();
    await p.locator('[data-cmd="epilogue"]').click();
    await p.locator("dialog .epilogue-retro-card").waitFor({ state: "visible" });
    await settle(p, 200);
    const zooTxt = await p.locator("dialog .epilogue-retro-card").innerText();
    assert.match(zooTxt, /公投后回溯对比/);
    assert.match(zooTxt, /分区共存/);
    assert.match(zooTxt, /✓ 当前决议/);
    assert.equal(await p.locator("dialog .epilogue-retro-card button").count(), 0);
    assert.equal(await p.locator("dialog .epilogue-retro-card img").count(), 0);
    const banInfo = await p.evaluate(() => {
      const im = document.querySelector("dialog img.epilogue-banner");
      return im ? { ok: im.complete, w: im.naturalWidth, h: im.naturalHeight } : null;
    });
    assert.deepEqual(banInfo, { ok: true, w: 800, h: 450 });
    await checkNoOverflow(p, "desk epilogue zoo retro");
    await p.locator("dialog .epilogue-retro-card").scrollIntoViewIfNeeded();
    await settle(p, 160);
    await p.screenshot({ path: path.join(OUT, "3-epilogue-zoo-retro.png") });
    console.log("[Panel 3 Epilogue Zoo Retrospective] PASS");

    // Panel 4: Legacy pre-1.8 save omits retrospective card safely
    const legSave = makeShiftedSave(3, false, true);
    await p.evaluate((s) => localStorage.setItem("portsim-city-1-0", JSON.stringify(s)), legSave);
    await p.reload();
    await p.locator("dialog .finale-answer-card").waitFor({ state: "visible" });
    const legResTxt = await p.locator("dialog").innerText();
    assert.ok(!legResTxt.includes("街头尾声 · 《昂贵的自由》"));
    await p.locator('[data-cmd="epilogue"]').click();
    await settle(p, 160);
    assert.equal(await p.locator("dialog .epilogue-retro-card").count(), 0);
    console.log("[Legacy Save] PASS: Retrospective omitted cleanly");
    await ctx.close();

    // Mobile 320x640 zero-overflow sweep across vote, result, and epilogue
    const mctx = await browser.newContext({
      viewport: { width: 320, height: 640 },
      isMobile: true,
      hasTouch: true,
      offline: true,
      reducedMotion: "reduce",
    });
    const mp = await mctx.newPage();
    mp.on("pageerror", (e) => errors.push(`m320 pageerror: ${e.message}`));

    await mp.goto(DIST_URL + "?mode=0");
    await mp.evaluate((s) => localStorage.setItem("portsim-city-1-0", JSON.stringify(s)), voteSave);
    await mp.reload();
    await mp.locator("dialog .sc-inline").waitFor({ state: "visible" });
    await checkNoOverflow(mp, "m320 vote");

    await mp.evaluate((s) => localStorage.setItem("portsim-city-1-0", JSON.stringify(s)), resSave);
    await mp.reload();
    await mp.locator("dialog .finale-answer-card").waitFor({ state: "visible" });
    await checkNoOverflow(mp, "m320 result");

    await mp.evaluate((s) => localStorage.setItem("portsim-city-1-0", JSON.stringify(s)), zooSave);
    await mp.reload();
    await mp.locator('[data-cmd="epilogue"]').click();
    await mp.locator("dialog .epilogue-retro-card").waitFor({ state: "visible" });
    await settle(mp, 160);
    await checkNoOverflow(mp, "m320 epilogue zoo");
    await mp.locator("dialog .epilogue-retro-card").scrollIntoViewIfNeeded();
    await settle(mp, 160);
    await mp.screenshot({ path: path.join(OUT, "4-mobile-320-result-retro.png") });
    await mctx.close();
    console.log("[Mobile 320x640 Zero Overflow: vote/result/epilogue] PASS");

    assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);

    const py = `
from PIL import Image, ImageDraw, ImageFont
import os
out = ${JSON.stringify(OUT)}
items = [
    ("1-vote-pre-compass.png", "1. 第 20 周公投前 · 社会演化走向提示"),
    ("2-result-finale-answer.png", "2. 终局结算 · 社会演化答卷与四路平行回溯"),
    ("3-epilogue-zoo-retro.png", "3. 街头尾声 · 《美丽新动物园》改写路径推演"),
    ("4-mobile-320-result-retro.png", "4. 320×640 竖屏 · 尾声回溯单列零溢出"),
]
tw, th = 640, 400
pad, cap = 16, 36
canvas = Image.new("RGB", (tw * 2 + pad * 3, (th + cap) * 2 + pad * 3), (13, 31, 40))
draw = ImageDraw.Draw(canvas)
font = ImageFont.truetype("/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc", 18)
for idx, (fname, title) in enumerate(items):
    src = Image.open(os.path.join(out, fname)).convert("RGB")
    if src.width < src.height:
        # Center portrait screenshot nicely inside 640x400 card
        ratio = th / src.height
        nw = int(src.width * ratio)
        resized = src.resize((nw, th), Image.LANCZOS)
        tile = Image.new("RGB", (tw, th), (18, 38, 48))
        tile.paste(resized, ((tw - nw) // 2, 0))
    else:
        tile = src.resize((tw, th), Image.LANCZOS)
    x = pad + (idx % 2) * (tw + pad)
    y = pad + (idx // 2) * (th + cap + pad)
    canvas.paste(tile, (x, y))
    draw.rectangle([x, y + th, x + tw, y + th + cap], fill=(20, 46, 58))
    draw.text((x + 12, y + th + 8), title, fill=(247, 232, 194), font=font)
canvas.save(${JSON.stringify(PLATE)})
print("Saved plate:", ${JSON.stringify(PLATE)}, canvas.size)
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    console.log("ALL finale-retro-x38-check E2E PASSED!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
