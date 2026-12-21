#!/usr/bin/env node
/**
 * End-to-end verification & 2x2 UI showcase plate generator for
 * PortSim 1.8.0-x1.13 (6 Bailian miniature harbor character portraits).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const BASE_URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/portraits");
fs.mkdirSync(OUT, { recursive: true });

async function settleFrames(page, ms = 220) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

async function assertAllAvatarsDecoded(page, label, minCount = 1) {
  const res = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll("dialog img.avatar")];
    return imgs.map((im) => ({
      complete: im.complete,
      w: im.naturalWidth,
      h: im.naturalHeight,
    }));
  });
  assert.ok(res.length >= minCount, `${label}: expected >=${minCount} avatars, got ${res.length}`);
  for (const r of res) {
    assert.ok(r.complete && r.w === 256 && r.h === 256, `${label}: bad avatar ${JSON.stringify(r)}`);
  }
  return res.length;
}

async function clickCmd(page, cmd) {
  await page.evaluate((c) => {
    const el = document.querySelector(`[data-cmd="${c}"]`);
    if (!el) throw new Error(`Missing [data-cmd="${c}"]`);
    el.click();
  }, cmd);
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
    });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(`console: ${m.text()}`);
    });

    // 1. Six-day challenge briefing quote with 阿棠 avatar
    await p.goto(BASE_URL + "?mode=-1", { waitUntil: "domcontentloaded" });
    await settleFrames(p, 350);
    await p.evaluate(() => document.querySelector('[data-id="next"]').click());
    await settleFrames(p, 220);
    const qCount = await assertAllAvatarsDecoded(p, "6-day summary", 1);
    await p.screenshot({ path: path.join(OUT, "ui-sixday-quote.png") });

    // 2. Standard Game 三户人家 list (all 6 portraits in 3 pairs!)
    await p.goto(BASE_URL + "?mode=0", { waitUntil: "domcontentloaded" });
    await settleFrames(p, 350);
    await clickCmd(p, "close");
    await clickCmd(p, "people");
    await settleFrames(p, 220);
    const famCount = await assertAllAvatarsDecoded(p, "三户人家", 6);
    await p.screenshot({ path: path.join(OUT, "ui-households.png") });

    // 3. 家庭手记 dual-portrait banner (老周 + 小满)
    await clickCmd(p, "family0");
    await settleFrames(p, 220);
    const accCount = await assertAllAvatarsDecoded(p, "家庭手记", 2);
    await p.screenshot({ path: path.join(OUT, "ui-account.png") });

    // 4. 市民听证会 petition card with 林岚 avatar (set AI=L3, settle Day 1)
    await clickCmd(p, "close");
    await clickCmd(p, "dispatch");
    await clickCmd(p, "ai3");
    await clickCmd(p, "close");
    await clickCmd(p, "next");
    await settleFrames(p, 220);
    await clickCmd(p, "council");
    await settleFrames(p, 220);
    const hearCount = await assertAllAvatarsDecoded(p, "听证会", 1);
    await p.screenshot({ path: path.join(OUT, "ui-hearing.png") });

    // 5. Mobile 320x640 zero overflow check on 三户人家 & 家庭手记
    const mob = await browser.newContext({
      viewport: { width: 320, height: 640 },
      offline: true,
    });
    const mp = await mob.newPage();
    mp.on("pageerror", (e) => errors.push(`mob pageerror: ${e.message}`));
    await mp.goto(BASE_URL + "?mode=0", { waitUntil: "domcontentloaded" });
    await settleFrames(mp, 300);
    await clickCmd(mp, "close");
    await clickCmd(mp, "people");
    await settleFrames(mp, 200);
    await assertAllAvatarsDecoded(mp, "mob 三户人家", 6);
    const ovPeople = await mp.evaluate(() => {
      const dlg = document.querySelector("dialog");
      return {
        doc: document.documentElement.scrollWidth - window.innerWidth,
        dlg: dlg ? dlg.scrollWidth - dlg.clientWidth : 0,
      };
    });
    assert.ok(ovPeople.doc <= 1 && ovPeople.dlg <= 2, `mob people overflow ${JSON.stringify(ovPeople)}`);

    await clickCmd(mp, "family1");
    await settleFrames(mp, 200);
    await assertAllAvatarsDecoded(mp, "mob 家庭手记", 2);
    const ovAcc = await mp.evaluate(() => {
      const dlg = document.querySelector("dialog");
      return {
        doc: document.documentElement.scrollWidth - window.innerWidth,
        dlg: dlg ? dlg.scrollWidth - dlg.clientWidth : 0,
      };
    });
    assert.ok(ovAcc.doc <= 1 && ovAcc.dlg <= 2, `mob account overflow ${JSON.stringify(ovAcc)}`);
    await mob.close();
    await ctx.close();

    // Build 2x2 showcase plate cropped cleanly around centered modal dialogs
    const platePath = path.join(OUT, "portraits-ui-plate.png");
    const py = `
from PIL import Image, ImageDraw
files = [
  ("1. 6-day summary quote", "${path.join(OUT, "ui-sixday-quote.png")}"),
  ("2. 3 households (6 portraits)", "${path.join(OUT, "ui-households.png")}"),
  ("3. Family ledger dual banner", "${path.join(OUT, "ui-account.png")}"),
  ("4. Civic hearing petition", "${path.join(OUT, "ui-hearing.png")}"),
]
tw, th = 640, 480
pad = 8
plate = Image.new("RGB", (tw * 2 + pad * 3, th * 2 + pad * 3), (20, 28, 38))
draw = ImageDraw.Draw(plate)
for idx, (label, fp) in enumerate(files):
    im = Image.open(fp).convert("RGB")
    w, h = im.size
    # crop center modal region (approx 640x800) scaled nicely
    cw = 680
    left = max(0, (w - cw) // 2)
    crop = im.crop((left, 20, left + cw, min(h, 530))).resize((tw, th), Image.Resampling.LANCZOS)
    x = pad + (idx % 2) * (tw + pad)
    y = pad + (idx // 2) * (th + pad)
    plate.paste(crop, (x, y))
    draw.rectangle([x, y, x + 230, y + 22], fill=(15, 24, 34))
    draw.text((x + 6, y + 5), label, fill=(240, 245, 250))
plate.save("${platePath}")
print("saved", "${platePath}", plate.size)
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });

    assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);
    console.log("PASS portrait-check.mjs", { qCount, famCount, accCount, hearCount, ovPeople, ovAcc });
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
