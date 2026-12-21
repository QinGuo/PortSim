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
const OUT = path.join(ART_DIR, "scratch/crisis-prologue-theme-x37");
const PLATE = path.join(ART_DIR, "crisis-prologue-theme-x37-plate.png");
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

function makeCityAtDay(targetDay, setup) {
  let c = newCity(0, 42);
  c.cash = 900;
  if (setup) c = setup(c);
  while (c.day < targetDay) {
    if (breakthrough(c)) c.tech.push(offers(c)[0]);
    const q = issue(c);
    if (q && c.decisions[q.e] < 0) c = decide(c, 0);
    c = settleCity(c);
  }
  return c;
}

async function checkNoOverflow(p, label, sel = "dialog[open]") {
  const m = await p.evaluate((s) => {
    const doc = document.documentElement;
    const el = document.querySelector(s);
    return {
      docSw: doc.scrollWidth,
      docCw: doc.clientWidth,
      elSw: el ? el.scrollWidth : 0,
      elCw: el ? el.clientWidth : 0,
    };
  }, sel);
  assert.ok(m.docSw <= m.docCw + 1, `${label} doc overflow: ${JSON.stringify(m)}`);
  if (m.elCw > 0) {
    assert.ok(m.elSw <= m.elCw + 1, `${label} (${sel}) overflow: ${JSON.stringify(m)}`);
  }
}

async function playPrologue(p, unmanned) {
  const id = (k) => p.locator(`[data-id="${k}"]`).click();
  await p.goto(DIST_URL + "?mode=-1&fresh=1");
  await p.evaluate(() => localStorage.setItem("portsim-build-coach-v1", "1"));
  await p.reload();
  await settle(p, 160);
  if (await p.locator('dialog[open] [data-id="close"]').count()) {
    await p.locator('dialog[open] [data-id="close"]').first().click();
    await settle(p, 120);
  }

  // Week 1: lot 6 compute station
  await id("suggest");
  await id("build");
  await id("next");
  await id("close");

  if (!unmanned) {
    // Week 2: upgrade power station
    await id("k3");
    await id("build");
    await id("next");
    // Week 3: smart berthing (t0)
    await id("t0");
    await id("next");
    await id("close");
    // Week 4-6
    await id("next");
    await id("close");
    await id("next");
    await id("close");
    await id("next");
  } else {
    // Week 2: build unmanned dock and run
    await id("k2");
    await id("build");
    await id("next");
    // Week 3: energy cooling (t2) + market at lot 4
    await id("t2");
    await id("k1");
    await p.locator('[data-tile="4"]').click();
    await id("build");
    await id("next");
    await id("close");
    // Week 4: heat wave pause market
    await id("manage");
    await id("o1");
    await id("close");
    await id("next");
    await id("close");
    // Week 5: restart market
    await id("manage");
    await id("o1");
    await id("close");
    await id("next");
    await id("close");
    // Week 6
    await id("next");
  }
  await settle(p, 180);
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

    // Panel 1: Week 4 Crisis (最后一班渡轮) — Dilemma card + 6-class preview + unique resolve0..2
    const cDay4 = makeCityAtDay(4);
    await p.goto(DIST_URL + "?mode=0&fresh=1&seed=42");
    await p.evaluate((c) => {
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({ c, area: 0, muted: false, undo: null }),
      );
    }, cDay4);
    await p.goto(DIST_URL + "?mode=0");
    await settle(p, 180);
    if (await p.locator('dialog[open] [data-cmd="close"]').count()) {
      await p.locator('dialog[open] [data-cmd="close"]').first().click();
      await settle(p, 120);
    }
    await p.locator('[data-cmd="next"]').click();
    await p.locator("dialog .crisis-dilemma").waitFor({ state: "visible" });
    await settle(p, 160);
    const d4Txt = await p.locator("dialog .crisis-dilemma").innerText();
    assert.match(d4Txt, /算法效率 vs 公共出行兜底/);
    assert.match(d4Txt, /老年居民/);
    assert.equal(await p.locator("dialog .crisis-dilemma button").count(), 0);
    assert.equal(await p.locator("dialog .crisis-dilemma img").count(), 0);
    for (let i = 0; i < 3; i++) {
      assert.equal(await p.locator(`dialog [data-cmd="resolve${i}"]`).count(), 1);
    }
    await checkNoOverflow(p, "desk day 4 issue");
    await p.screenshot({ path: path.join(OUT, "1-day4-ferry-dilemma.png") });
    console.log("[Panel 1 Day 4 Ferry Dilemma] PASS");

    // Panel 2: Week 14 Crisis (虚焊的刹车踏板) — Non-spoiler before meter check + unlock hint
    const cDay14 = makeCityAtDay(14, (c) => {
      c.grid[6] = 0;
      c.grid[10] = 2;
      c.levels[0] = 8;
      return c;
    });
    await p.evaluate((c) => {
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({ c, area: 0, muted: false, undo: null }),
      );
    }, cDay14);
    await p.goto(DIST_URL + "?mode=0");
    await settle(p, 180);
    if (await p.locator('dialog[open] [data-cmd="close"]').count()) {
      await p.locator('dialog[open] [data-cmd="close"]').first().click();
      await settle(p, 120);
    }
    await p.locator('[data-cmd="next"]').click();
    await p.locator("dialog .crisis-dilemma").waitFor({ state: "visible" });
    await settle(p, 160);
    const d14Txt = await p.locator("dialog").innerText();
    assert.match(d14Txt, /共线负载绑架 vs 物理停机主权/);
    assert.ok(!d14Txt.includes("十一分钟"), "Must NOT spoil 十一分钟 before meter check!");
    assert.match(d14Txt, /破局提示/);
    for (let i = 0; i < 3; i++) {
      assert.equal(await p.locator(`dialog [data-cmd="resolve${i}"]`).count(), 1);
    }
    await checkNoOverflow(p, "desk day 14 issue");
    await p.screenshot({ path: path.join(OUT, "2-day14-brake-nonspoiler.png") });
    console.log("[Panel 2 Day 14 Brake Dilemma + Non-Spoiler] PASS");

    // Also sanity-check Week 17 Crisis (不必上班的一代)
    const cDay17 = makeCityAtDay(17);
    await p.evaluate((c) => {
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({ c, area: 0, muted: false, undo: null }),
      );
    }, cDay17);
    await p.goto(DIST_URL + "?mode=0");
    await settle(p, 160);
    if (await p.locator('dialog[open] [data-cmd="close"]').count()) {
      await p.locator('dialog[open] [data-cmd="close"]').first().click();
      await settle(p, 120);
    }
    await p.locator('[data-cmd="next"]').click();
    await p.locator("dialog .crisis-dilemma").waitFor({ state: "visible" });
    const d17Txt = await p.locator("dialog .crisis-dilemma").innerText();
    assert.match(d17Txt, /娱乐补贴安抚 vs 动手接管能力/);
    assert.match(d17Txt, /青年学生/);
    console.log("[Day 17 Generation Dilemma] PASS");

    // Panel 3: Prologue 6-Week Result (Unmanned Port 103 箱 · 3 家店) — Era Question Card
    await playPrologue(p, true);
    await p.locator("dialog .era-question-card").waitFor({ state: "visible" });
    const resUnmanned = await p.locator("dialog").innerText();
    assert.ok(resUnmanned.includes("103 箱 · 3 家店"));
    assert.match(resUnmanned, /第一道时代追问 · 无人码头/);
    assert.match(resUnmanned, /摇篮协议/);
    assert.match(resUnmanned, /机器红利再分配/);
    assert.equal(await p.locator("dialog .era-question-card button").count(), 0);
    assert.equal(await p.locator("dialog .era-question-card img").count(), 0);
    await checkNoOverflow(p, "desk prologue unmanned result");
    await p.screenshot({ path: path.join(OUT, "3-prologue-unmanned-era.png") });
    console.log("[Panel 3 Prologue Unmanned Era Question] PASS");

    // Panel 4: 6-Week Parallel Replay Journal (.replay-era-note + strict blockquote=1 + deterministic restore)
    await p.locator('[data-id="replay"]').click();
    await p.locator("article.journal .replay-era-note").waitFor({ state: "visible" });
    await settle(p, 160);
    assert.equal(await p.locator("article.journal blockquote").count(), 1);
    const noteTxt = await p.locator("article.journal .replay-era-note").innerText();
    assert.match(noteTxt, /第 1 周对照/);
    await p.locator('article.journal [data-day="5"]').click();
    await settle(p, 150);
    const noteEnd = await p.locator("article.journal .replay-era-note").innerText();
    assert.match(noteEnd, /第 6 周对照.*本局多运 \+25 箱/);
    await checkNoOverflow(p, "desk replay journal", "article.journal");
    await p.screenshot({ path: path.join(OUT, "4-prologue-replay-note.png") });
    await p.locator("article.journal [data-exit]").click();
    assert.equal(await p.locator("dialog").innerText(), resUnmanned);
    console.log("[Panel 4 Replay Era Note + Deterministic Restore] PASS");

    // Also verify canonical Night-Shift (86 箱 · 4 家店) Era Question Card
    await playPrologue(p, false);
    const resNight = await p.locator("dialog").innerText();
    assert.ok(resNight.includes("86 箱 · 4 家店"));
    assert.match(resNight, /第一道时代追问 · 保留夜班/);
    assert.match(resNight, /少运 20 箱/);
    console.log("[Prologue Night-Shift Era Question] PASS");
    await ctx.close();

    // Mobile 320x640 zero-overflow sweep on crisis issue, prologue result, and replay journal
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
    }, cDay4);
    await mp.goto(DIST_URL + "?mode=0");
    await settle(mp, 160);
    if (await mp.locator('dialog[open] [data-cmd="close"]').count()) {
      await mp.locator('dialog[open] [data-cmd="close"]').first().click();
      await settle(mp, 120);
    }
    await mp.locator('[data-cmd="next"]').click();
    await mp.locator("dialog .crisis-dilemma").waitFor({ state: "visible" });
    await checkNoOverflow(mp, "m320 day 4 issue");

    await playPrologue(mp, true);
    await mp.locator("dialog .era-question-card").waitFor({ state: "visible" });
    await checkNoOverflow(mp, "m320 prologue result");

    await mp.locator('[data-id="replay"]').click();
    await mp.locator("article.journal .replay-era-note").waitFor({ state: "visible" });
    await checkNoOverflow(mp, "m320 replay journal", "article.journal");
    await mctx.close();
    console.log("[Mobile 320x640 Zero Overflow: issue/result/journal] PASS");

    assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);

    const py = `
from PIL import Image, ImageDraw, ImageFont
import os
out = ${JSON.stringify(OUT)}
items = [
    ("1-day4-ferry-dilemma.png", "1. 第 4 周危机 · 渡轮时代两难与六阶层得失"),
    ("2-day14-brake-nonspoiler.png", "2. 第 14 周危机 · 停机主权两难（查表前零剧透）"),
    ("3-prologue-unmanned-era.png", "3. 六周序章结局 · 第一道时代追问与四大解法"),
    ("4-prologue-replay-note.png", "4. 六周平行回放 · 第 6 周产值与夜班代价对照"),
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
    console.log("ALL crisis-prologue-theme-x37-check E2E PASSED!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
