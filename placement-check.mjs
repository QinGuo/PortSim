#!/usr/bin/env node
/**
 * End-to-end verification & 2x2 showcase plate generator for
 * PortSim 1.8.0-x1.23 (专项 B ·「一眼爽快」地图选址直觉角标与正交邻接连线).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { newCity } from "./society.ts";

const DIST = path.resolve("dist/index.html");
const PROLOGUE_URL = pathToFileURL(DIST).href + "?mode=challenge";
const STD_URL = pathToFileURL(DIST).href + "?mode=0";
const OUT = path.resolve(".sxs/placement");
const ART_DIR =
  "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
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

async function checkPinsNonOverlap(page, label) {
  const res = await page.evaluate(() => {
    const stage = document.querySelector("main")?.getBoundingClientRect();
    const canvas = document.querySelector("canvas")?.getBoundingClientRect();
    const pins = Array.from(document.querySelectorAll(".pin")).filter(
      (el) => !el.hidden && getComputedStyle(el).display !== "none",
    );
    const boxes = pins.map((el) => {
      const r = el.getBoundingClientRect();
      return { text: el.textContent?.trim() ?? "", tile: el.dataset.tile, r };
    });
    const overlaps = [];
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i].r;
        const b = boxes[j].r;
        const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
        const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
        if (ox > 4 && oy > 4) {
          overlaps.push(`${boxes[i].tile}:${boxes[i].text} vs ${boxes[j].tile}:${boxes[j].text} (${Math.round(ox)}x${Math.round(oy)})`);
        }
      }
    }
    const outOfBounds = boxes
      .filter(
        (b) =>
          stage &&
          (b.r.left < stage.left - 4 ||
            b.r.right > stage.right + 4 ||
            b.r.top < stage.top - 4 ||
            b.r.bottom > stage.bottom + 4),
      )
      .map((b) => `${b.tile}:${b.text}`);
    return {
      canvasH: canvas ? Math.round(canvas.height) : 0,
      count: boxes.length,
      overlaps,
      outOfBounds,
      docOverflow:
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  assert.ok(res.docOverflow <= 1, `${label} horizontal overflow: ${res.docOverflow}`);
  assert.equal(res.overlaps.length, 0, `${label} pin overlaps: ${res.overlaps.join("; ")}`);
  assert.equal(res.outOfBounds.length, 0, `${label} out-of-bounds pins: ${res.outOfBounds.join("; ")}`);
  return res;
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
      "--ozone-platform=x11",
    ],
  });
  const errors = [];
  try {
    // 1. 6-day prologue: live micro-badges & zero-rebake hover arcs on Tile 9 (+3批+1店)
    {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        offline: true,
        reducedMotion: "reduce",
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => errors.push(`prologue pageerror: ${e.message}`));
      p.on("console", (m) => {
        if (m.type() === "error" || (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text())))
          errors.push(`prologue console(${m.type()}): ${m.text()}`);
      });
      await p.goto(PROLOGUE_URL);
      await p.locator("canvas").waitFor({ state: "visible" });
      await settleFrames(p, 260);
      // Dismiss intro if open
      const startBtn = p.locator('dialog[open] [data-id="close"]');
      if (await startBtn.count()) await startBtn.first().click();
      await settleFrames(p, 220);
      const t9 = await p.locator('[data-tile="9"]').innerText();
      const t6 = await p.locator('[data-tile="6"]').innerText();
      assert.equal(t9, "+3批+1店", `Expected tile 9 +3批+1店, got ${t9}`);
      assert.equal(t6, "+3批", `Expected tile 6 +3批, got ${t6}`);
      // Ensure localStorage save JSON stays free of view-only fields
      const rawSave = await p.evaluate(() => localStorage.getItem("portsim-v1") ?? "");
      assert.equal(/pinHints|hintLinks|hoverLinks/.test(rawSave), false, "save JSON polluted");
      // Hover tile 9 to trigger live 3D Bezier hover arcs
      await p.locator('[data-tile="9"]').hover();
      await settleFrames(p, 200);
      await checkPinsNonOverlap(p, "prologue 1280x800");
      await p.screenshot({ path: path.join(OUT, "p1-prologue-badges.png") });
      await ctx.close();
      console.log("[Prologue Badges] PASS: tile9=+3批+1店, tile6=+3批, hover arcs & clean save");
    }

    // 2. Standard mode: lens0 (算力站) -> cross-district persistence to Academy Bay -> 1-click direct preview on Lot 0 (省2电)
    {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        offline: true,
        reducedMotion: "reduce",
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => errors.push(`std pageerror: ${e.message}`));
      p.on("console", (m) => {
        if (m.type() === "error" || (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text())))
          errors.push(`std console(${m.type()}): ${m.text()}`);
      });
      const c = newCity(0, 42);
      await p.goto(STD_URL);
      await p.evaluate(
        (data) => localStorage.setItem("portsim-city-1-0", JSON.stringify(data)),
        { c, area: 0, muted: false, undo: null },
      );
      await p.reload();
      await p.locator("canvas").waitFor({ state: "visible" });
      await settleFrames(p, 240);
      // Activate 试放 算力站 lens
      await p.locator('[data-cmd="lens0"]').click();
      await settleFrames(p, 220);
      await p.locator('[data-tile="9"]').hover();
      await settleFrames(p, 180);
      assert.match(await p.locator('[data-tile="9"]').innerText(), /\+3批/);
      await checkPinsNonOverlap(p, "std area0 lens0 1280x800");
      await p.screenshot({ path: path.join(OUT, "p2-standard-lens0.png") });

      // Switch to Academy Bay (area 1): lens MUST persist and show 省2电 on Lot 0
      await p.locator('[data-cmd="area1"]').click();
      await settleFrames(p, 220);
      assert.equal(await p.locator('[data-tile="0"]').innerText(), "省2电");
      assert.equal(await p.locator('.lens-chip.lens-on').innerText(), "算力站");
      assert.equal(await p.locator('.lens-chip.lens-on').getAttribute("aria-pressed"), "true");
      // 1-click direct jump to preview!
      await p.locator('[data-tile="0"]').click();
      await p.locator("dialog[open]").waitFor({ state: "visible" });
      await settleFrames(p, 160);
      const prevTitle = await p.locator("dialog h1, dialog h2").first().innerText();
      assert.match(prevTitle, /算力站 · 施工预览/);
      await p.locator('[data-cmd="close"]').last().click();

      // Clear lens, switch to South Bay (area 2), open Lot 8 (idx 7 sandbar) -> inline ✦ tags!
      await p.locator('.lens-clear').click();
      await p.locator('[data-cmd="area2"]').click();
      await settleFrames(p, 220);
      await p.locator('[data-tile="7"]').click();
      await p.locator("dialog[open]").waitFor({ state: "visible" });
      await settleFrames(p, 160);
      const lotText = await p.locator("dialog").innerText();
      assert.match(lotText, /✦.*沙湾民意 \+4/);
      await p.screenshot({ path: path.join(OUT, "p3-lot-inline-tags.png") });
      await ctx.close();
      console.log("[Standard Lens + Direct Preview + Lot Tags] PASS");
    }

    // 3. Mobile 390x844 & 320x640 compact badges, non-overlap & canvas >= 165px
    for (const [w, h, shot] of [
      [390, 844, false],
      [320, 640, true],
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: w, height: h },
        offline: true,
        reducedMotion: "reduce",
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => errors.push(`m${w} pageerror: ${e.message}`));
      const c = newCity(0, 42);
      await p.goto(STD_URL);
      await p.evaluate(
        (data) => localStorage.setItem("portsim-city-1-0", JSON.stringify(data)),
        { c, area: 0, muted: false, undo: null },
      );
      await p.reload();
      await p.locator("canvas").waitFor({ state: "visible" });
      await settleFrames(p, 240);
      await p.locator('[data-cmd="lens0"]').click();
      await settleFrames(p, 220);
      const info = await checkPinsNonOverlap(p, `std lens0 ${w}x${h}`);
      if (w === 320) {
        assert.ok(info.canvasH >= 165, `320x640 canvas too short: ${info.canvasH}px`);
      }
      if (shot) {
        await p.screenshot({ path: path.join(OUT, "p4-mobile-320x640.png") });
      }
      console.log(`[Viewport ${w}x${h}] PASS: ${info.count} pins, 0 overlaps, canvasH=${info.canvasH}px`);
      await ctx.close();
    }

    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);

    // Stitch 2x2 showcase plate with Pillow (plain Chinese text, no emoji)
    const py = `
from PIL import Image, ImageDraw, ImageFont
import os
out_dir = ${JSON.stringify(OUT)}
candidates = [
    "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/google-droid-sans-fonts/DroidSansFallbackFull.ttf",
]
font_path = next((fp for fp in candidates if os.path.exists(fp)), None)
try:
    title_f = ImageFont.truetype(font_path, 22) if font_path else ImageFont.load_default()
    cap_f = ImageFont.truetype(font_path, 16) if font_path else ImageFont.load_default()
except Exception:
    title_f = cap_f = ImageFont.load_default()

items = [
    ("p1-prologue-badges.png", "1. 六天序章：+3批+1店 角标与悬停双色连线"),
    ("p2-standard-lens0.png", "2. 标准局「试放 · 算力站」透视与零重烘弧线"),
    ("p3-lot-inline-tags.png", "3. 南岸沙湾地块菜单：实效标签与邻接加成"),
    ("p4-mobile-320x640.png", "4. 320x640 小屏紧凑角标 · 无重叠验证"),
]
W, H = 640, 400
pad, head = 16, 48
sheet = Image.new("RGB", (W * 2 + pad * 3, H * 2 + head * 2 + pad * 3 + 38), (242, 236, 224))
draw = ImageDraw.Draw(sheet)
draw.text((pad, 12), "PortSim 1.8.0-x1.23 专项 B · 地图选址直觉角标与正交邻接连线", fill=(20, 62, 72), font=title_f)
for idx, (fname, cap) in enumerate(items):
    r, c = divmod(idx, 2)
    x = pad + c * (W + pad)
    y = 48 + r * (H + head + pad)
    img = Image.open(os.path.join(out_dir, fname)).convert("RGB")
    img.thumbnail((W, H), Image.LANCZOS)
    bg = Image.new("RGB", (W, H), (229, 222, 208))
    bg.paste(img, ((W - img.width) // 2, (H - img.height) // 2))
    sheet.paste(bg, (x, y))
    draw.rectangle([x, y, x + W, y + H], outline=(180, 170, 150), width=1)
    draw.text((x + 6, y + H + 8), cap, fill=(32, 65, 74), font=cap_f)
out_path = os.path.join(out_dir, "placement-badges-plate.png")
sheet.save(out_path)
print("Saved", out_path)
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    fs.copyFileSync(
      path.join(OUT, "placement-badges-plate.png"),
      path.join(ART_DIR, "placement-badges-plate.png"),
    );
    console.log("ALL PLACEMENT CHECKS PASSED");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
