#!/usr/bin/env node
/**
 * End-to-end verification & showcase plate generator for
 * PortSim 1.8.0-x1.14 (远期五 · 下一代带走什么 + 9 张百炼事件/公投横幅 + 远景隔海三城 3D 天际线).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const BASE_URL = pathToFileURL(DIST).href + "?mode=0";
const OUT = path.resolve(".sxs/finale");
fs.mkdirSync(OUT, { recursive: true });

async function settleFrames(page, ms = 320) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

async function clickCmd(page, cmd) {
  await page.evaluate((c) => {
    const el = document.querySelector(`[data-cmd="${c}"]`);
    if (!el) throw new Error(`Missing [data-cmd="${c}"]`);
    el.click();
  }, cmd);
}

async function assertBannerDecoded(page, label) {
  const info = await page.evaluate(() => {
    const img = document.querySelector("dialog img.story-banner");
    if (!img) return null;
    return { complete: img.complete, w: img.naturalWidth, h: img.naturalHeight };
  });
  assert.ok(info, `${label}: missing img.story-banner`);
  assert.ok(info.complete && info.w === 480 && info.h === 270, `${label}: bad banner ${JSON.stringify(info)}`);
  return info;
}

async function main() {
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
  const errors = [];

  try {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "no-preference",
    });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    p.on("console", (m) => {
      if (m.type() === "error" || (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))) {
        errors.push(`console(${m.type()}): ${m.text()}`);
      }
    });

    await p.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await settleFrames(p, 500);
    await clickCmd(p, "close");

    // Verify distant cities hidden at default harbor view (0.0 baseline diff)
    const initSky = await p.evaluate(() => window.__PORTSIM_SKYLINE_3D__);
    assert.equal(initSky.visible, false, "distant cities hidden by default");
    assert.equal(initSky.coolingTowers, 12);
    assert.equal(initSky.mobiusSegments, 28);
    assert.equal(initSky.waterfallStreams, 2);

    // 1. Inspect all 3 distant 3D cities via 外交 -> lookCity0..2
    await clickCmd(p, "trade");
    await settleFrames(p, 200);
    await clickCmd(p, "lookCity0");
    await settleFrames(p, 520);
    const s0 = await p.evaluate(() => window.__PORTSIM_SKYLINE_3D__);
    assert.equal(s0.lookCity, 0);
    assert.equal(s0.visible, true);
    await p.screenshot({ path: path.join(OUT, "city0-beichen.png") });

    await clickCmd(p, "lookCity1");
    await settleFrames(p, 520);
    const s1 = await p.evaluate(() => window.__PORTSIM_SKYLINE_3D__);
    assert.equal(s1.lookCity, 1);
    await p.screenshot({ path: path.join(OUT, "city1-xinghe.png") });

    await clickCmd(p, "lookCity2");
    await settleFrames(p, 520);
    const s2 = await p.evaluate(() => window.__PORTSIM_SKYLINE_3D__);
    assert.equal(s2.lookCity, 2);
    await p.screenshot({ path: path.join(OUT, "city2-qingsha.png") });

    // Return to main harbor
    await clickCmd(p, "close");
    await settleFrames(p, 350);
    const sBack = await p.evaluate(() => window.__PORTSIM_SKYLINE_3D__);
    assert.equal(sBack.visible, false);

    // 2. Advance to Day 4 to verify crisis event banner (event0_ferry)
    for (let d = 1; d < 4; d++) {
      if (d === 3) {
        await clickCmd(p, "next");
        await p.evaluate(() => document.querySelector('dialog [data-cmd^="tech"]').click());
      }
      await clickCmd(p, "next");
      await clickCmd(p, "close");
    }
    await clickCmd(p, "next"); // opens Day 4 issue modal
    await settleFrames(p, 280);
    const evBanner = await assertBannerDecoded(p, "Day 4 event banner");
    await p.screenshot({ path: path.join(OUT, "ui-event-banner.png") });

    // 3. Fast-forward via localStorage save at Day 21 post-vote to inspect result banner + legacy choices
    await p.evaluate(() => {
      const save = JSON.parse(localStorage.getItem("portsim-city-1-0"));
      save.c.day = 21;
      save.c.final = 3; // 分区共存
      save.c.grid[3] = 3;
      save.c.grid[15] = 3;
      save.c.laws[8] = true;
      save.c.cash = 420;
      save.c.log = Array.from({ length: 20 }, (_, i) => ({
        day: i + 1,
        cargo: 17,
        income: 88,
        output: 190,
        stores: 4,
        rights: 80,
        mood: 76,
        science: 6,
        votes: [45, 45, 45, 45, 45, 45],
        route: [10, 20, 15, 35, 10, 5],
        story: "海湾渡轮照常开行。",
        decision: "",
        action: "未建设",
      }));
      localStorage.setItem("portsim-city-1-0", JSON.stringify(save));
    });
    await p.reload({ waitUntil: "domcontentloaded" });
    await settleFrames(p, 350);
    const resBanner = await assertBannerDecoded(p, "Result vote banner");
    const resText = await p.textContent("dialog");
    assert.match(resText, /下一代带走什么/);
    assert.match(resText, /公开船体总图与合作社试航规约/);
    await p.screenshot({ path: path.join(OUT, "ui-result-legacy.png") });

    // Launch next season with Blueprint inheritance -> verify Day 1 Lot 6 pre-built workshop & intro card
    await clickCmd(p, "launchHeir0");
    await settleFrames(p, 300);
    const heirState = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
    assert.equal(heirState.day, 1);
    assert.equal(heirState.grid[6], 6, "inherited workshop pre-built on lot 6");
    assert.equal(heirState.inheritance.kind, "blueprint");
    const introText = await p.textContent("dialog");
    assert.match(introText, /跨季传承/);
    assert.match(introText, /改用空白新档开局/);
    await p.screenshot({ path: path.join(OUT, "ui-intro-inherited.png") });

    // Close intro, open foundry modal -> confirm exclusive dispatch locked by legacy
    await clickCmd(p, "close");
    await clickCmd(p, "dispatch");
    await clickCmd(p, "foundry");
    await settleFrames(p, 220);
    const fdText = await p.textContent("dialog");
    assert.match(fdText, /公开船图传承期：不可签独家调度/);
    await p.screenshot({ path: path.join(OUT, "ui-foundry-locked.png") });

    // 4. Mobile 320x640 zero overflow check on result legacy & event banner
    const mob = await browser.newContext({ viewport: { width: 320, height: 640 }, offline: true });
    const mp = await mob.newPage();
    mp.on("pageerror", (e) => errors.push(`mob pageerror: ${e.message}`));
    await mp.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await mp.evaluate(() => {
      const save = {
        c: {
          mode: 0, seed: 7, chapter: 0, day: 21, cash: 420,
          grid: Array(48).fill(-1), off: Array(48).fill(false), lost: [false,false,false,false],
          used: -1, paid: 0, levels: [0,0,0,0,0,0], ai: 0, refused: [],
          laws: Array(10).fill(false), contracts: [0,0,0], tech: [], decisions: [-1,-1,-1,-1,-1],
          final: 3, capital: 0, investigated: false,
          log: [{ day: 20, cargo: 340, income: 88, output: 190, stores: 4, rights: 80, mood: 76, science: 6, votes: [45,45,45,45,45,45], route: [10,20,15,35,10,5], story: "", decision: "", action: "未建设" }],
        },
        area: 0, muted: true, undo: null,
      };
      localStorage.setItem("portsim-city-1-0", JSON.stringify(save));
    });
    await mp.reload({ waitUntil: "domcontentloaded" });
    await settleFrames(mp, 300);
    await assertBannerDecoded(mp, "mob result banner");
    const ovRes = await mp.evaluate(() => {
      const dlg = document.querySelector("dialog");
      return { doc: document.documentElement.scrollWidth - window.innerWidth, dlg: dlg ? dlg.scrollWidth - dlg.clientWidth : 0 };
    });
    assert.ok(ovRes.doc <= 1 && ovRes.dlg <= 2, `mob result overflow ${JSON.stringify(ovRes)}`);
    await mob.close();
    await ctx.close();

    // Compose 3-panel distant cities panoramic plate
    const citiesPlate = path.join(OUT, "distant-cities-plate.png");
    execFileSync("python3", ["-c", `
from PIL import Image, ImageDraw
files = [
  ("NW: Beichen (Bell Spire + 12 Cooling Towers)", "${path.join(OUT, "city0-beichen.png")}"),
  ("NE: Xinghe (Archipelago + Mobius Tower)", "${path.join(OUT, "city1-xinghe.png")}"),
  ("E: Qingsha (Warm-Red Waterfall Tower)", "${path.join(OUT, "city2-qingsha.png")}"),
]
tw, th, pad = 640, 400, 10
plate = Image.new("RGB", (tw * 3 + pad * 4, th + pad * 2 + 24), (18, 28, 38))
draw = ImageDraw.Draw(plate)
for i, (label, fp) in enumerate(files):
    im = Image.open(fp).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
    x = pad + i * (tw + pad)
    plate.paste(im, (x, pad))
    draw.text((x + 6, th + pad + 6), label, fill=(238, 244, 248))
plate.save("${citiesPlate}")
print("saved", "${citiesPlate}", plate.size)
`], { stdio: "inherit" });

    // Compose 2x2 finale legacy + banners plate
    const uiPlate = path.join(OUT, "finale-legacy-banners-plate.png");
    execFileSync("python3", ["-c", `
from PIL import Image, ImageDraw
files = [
  ("1. Day 4 crisis event banner", "${path.join(OUT, "ui-event-banner.png")}"),
  ("2. Vote result banner + Phase-5 choices", "${path.join(OUT, "ui-result-legacy.png")}"),
  ("3. Next season inherited Day 1 card", "${path.join(OUT, "ui-intro-inherited.png")}"),
  ("4. Foundry exclusive dispatch locked", "${path.join(OUT, "ui-foundry-locked.png")}"),
]
tw, th, pad = 640, 480, 8
plate = Image.new("RGB", (tw * 2 + pad * 3, th * 2 + pad * 3), (20, 28, 38))
draw = ImageDraw.Draw(plate)
for i, (label, fp) in enumerate(files):
    im = Image.open(fp).convert("RGB")
    w, h = im.size
    left = max(0, (w - 660) // 2)
    crop = im.crop((left, 20, left + 660, min(h, 540))).resize((tw, th), Image.Resampling.LANCZOS)
    x = pad + (i % 2) * (tw + pad)
    y = pad + (i // 2) * (th + pad)
    plate.paste(crop, (x, y))
    draw.rectangle([x, y, x + 280, y + 22], fill=(14, 22, 32))
    draw.text((x + 6, y + 5), label, fill=(240, 245, 250))
plate.save("${uiPlate}")
print("saved", "${uiPlate}", plate.size)
`], { stdio: "inherit" });

    assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);
    console.log("PASS finale-check.mjs", { s0, s1, s2, evBanner, resBanner, ovRes });
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
