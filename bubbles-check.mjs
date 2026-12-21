#!/usr/bin/env node
/**
 * End-to-end verification & 2x2 showcase plate generator for
 * PortSim 1.8.0-x1.24 (专项 C · AI 主动提案与街头微气泡联动).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { newCity } from "./society.ts";

const DIST = path.resolve("dist/index.html");
const STD_URL = pathToFileURL(DIST).href + "?mode=0";
const OUT = path.resolve(".sxs/bubbles");
const ART_DIR =
  "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
fs.mkdirSync(OUT, { recursive: true });

async function settleFrames(page, ms = 240) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

async function checkBubblesClear(page, label) {
  const res = await page.evaluate(() => {
    const stage = document.querySelector("section")?.getBoundingClientRect();
    const canvas = document.querySelector("canvas")?.getBoundingClientRect();
    const vis = (el) =>
      el &&
      !el.hidden &&
      getComputedStyle(el).display !== "none" &&
      getComputedStyle(el).visibility !== "hidden" &&
      el.getBoundingClientRect().width > 1;
    const bubbles = [...document.querySelectorAll(".map-bubble")].filter(vis);
    const pins = [...document.querySelectorAll("[data-tile]")].filter(vis);
    const hud = [
      document.querySelector("#goal"),
      document.querySelector("#hint"),
      document.querySelector("aside"),
    ].filter(vis);
    const overlap = (a, b) => {
      const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
      const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      return ox > 1 && oy > 1 ? `${Math.round(ox)}x${Math.round(oy)}` : "";
    };
    const issues = [];
    for (let i = 0; i < bubbles.length; i++) {
      const br = bubbles[i].getBoundingClientRect();
      if (
        stage &&
        (br.left < stage.left - 2 ||
          br.right > stage.right + 2 ||
          br.top < stage.top - 2 ||
          br.bottom > stage.bottom + 2)
      ) {
        issues.push(`bubble${i} out of stage`);
      }
      for (let j = i + 1; j < bubbles.length; j++) {
        const ov = overlap(br, bubbles[j].getBoundingClientRect());
        if (ov) issues.push(`bubble${i} vs bubble${j}: ${ov}`);
      }
      for (const pin of pins) {
        const ov = overlap(br, pin.getBoundingClientRect());
        if (ov) issues.push(`bubble${i} vs pin${pin.dataset.tile}: ${ov}`);
      }
      for (const el of hud) {
        const ov = overlap(br, el.getBoundingClientRect());
        if (ov) issues.push(`bubble${i} vs ${el.id || el.tagName}: ${ov}`);
      }
    }
    return {
      bubbleCount: bubbles.length,
      texts: bubbles.map((b) => b.innerText.replace(/\n/g, " ")),
      canvasH: canvas ? Math.round(canvas.height) : 0,
      issues,
      docOverflow:
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  assert.ok(res.docOverflow <= 1, `${label} horizontal overflow: ${res.docOverflow}`);
  assert.ok(res.bubbleCount === 2, `${label} expected 2 bubbles, got ${res.bubbleCount}: ${res.texts.join(" | ")}`);
  assert.equal(res.issues.length, 0, `${label} layout issues: ${res.issues.join("; ")}`);
  return res;
}

async function openCity(browser, c, vw, vh, errors, tag) {
  const ctx = await browser.newContext({
    viewport: { width: vw, height: vh },
    offline: true,
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(`${tag} pageerror: ${e.message}`));
  p.on("console", (m) => {
    if (
      m.type() === "error" ||
      (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))
    ) {
      errors.push(`${tag} console(${m.type()}): ${m.text()}`);
    }
  });
  await p.goto(STD_URL);
  await p.evaluate(
    (data) => localStorage.setItem("portsim-city-1-0", JSON.stringify(data)),
    { c, area: 0, muted: false, undo: null },
  );
  await p.reload();
  await p.locator("canvas").waitFor({ state: "visible" });
  await settleFrames(p, 260);
  return { ctx, p };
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
    // 1. Desktop 1280x800 Day 1: advisor + warm street bubbles, hover ring + 1-click preview + clean save
    {
      const c = newCity(0, 42);
      const { ctx, p } = await openCity(browser, c, 1280, 800, errors, "p1");
      const raw = await p.evaluate(() => localStorage.getItem("portsim-city-1-0") ?? "");
      assert.equal(/bubbles|pinHints|hintLinks/.test(raw), false, "save JSON polluted");
      await p.locator('[data-cmd="bubble0"]').hover();
      await settleFrames(p, 200);
      const info = await checkBubblesClear(p, "d1 1280x800");
      await p.screenshot({ path: path.join(OUT, "p1-d1-dual-bubbles.png") });
      await p.locator('[data-cmd="bubble0"]').click();
      await p.locator("dialog[open]").waitFor({ state: "visible" });
      await settleFrames(p, 160);
      assert.match(await p.locator("dialog").innerText(), /施工预览/);
      await ctx.close();
      console.log(`[Panel 1 Day 1] PASS: 2 bubbles, hover, 1-click preview & clean save (${info.texts.join(" | ")})`);
    }

    // 2. Desktop 1280x800 AI L5 unmanned port auto-build warning vs Old Zhou strike -> witness & 返回港区
    {
      const c = newCity(0, 42);
      c.ai = 5;
      c.grid[6] = 0;
      c.grid[7] = 0;
      c.grid[11] = 0;
      c.grid[3] = 3;
      c.cash = 300;
      c.log = [
        {
          day: 1,
          action: "建设",
          cargo: 13,
          stores: 4,
          income: 72,
          spending: 60,
          science: 0,
          rights: 30,
          mood: 62,
          budget: 45,
          votes: [55, 50, 50, 50, 50, 50],
          route: [0, 0, 0, 0, 0, 0],
          story: "",
          voices: [
            { trust: 42, due: 0, strike: true, rest: 0, news: "" },
            { trust: 60, due: 0, strike: false, rest: 0, news: "" },
            { trust: 60, due: 0, strike: false, rest: 0, news: "" },
            { trust: 60, due: 0, strike: false, rest: 0, news: "" },
          ],
        },
      ];
      const { ctx, p } = await openCity(browser, c, 1280, 800, errors, "p2");
      const b0 = await p.locator('[data-cmd="bubble0"]').innerText();
      const b1 = await p.locator('[data-cmd="bubble1"]').innerText();
      assert.match(b0, /无人港|撤夜班/);
      assert.match(b1, /老周|罢工/);
      await checkBubblesClear(p, "l5 strike 1280x800");
      await p.screenshot({ path: path.join(OUT, "p2-l5-vs-strike.png") });
      await p.locator('[data-cmd="bubble1"]').click();
      await p.locator("main.tracking").waitFor({ state: "visible" });
      await settleFrames(p, 240);
      assert.equal(await p.locator('.walk-head [data-cmd="returnFamily"]').innerText(), "返回港区");
      await p.locator('.walk-head [data-cmd="returnFamily"]').click();
      await settleFrames(p, 180);
      assert.equal(await p.locator("dialog[open]").count(), 0);
      await ctx.close();
      console.log("[Panel 2 L5 vs Strike] PASS: trade-off bubble, witness jump & 返回港区");
    }

    // 3. Mobile 390x844 Day 9 pre-flood cross-district bubble (↗学园湾)
    {
      const c = newCity(0, 42);
      c.day = 9;
      c.grid[12] = 0;
      c.cash = 300;
      const { ctx, p } = await openCity(browser, c, 390, 844, errors, "p3");
      const b0 = await p.locator('[data-cmd="bubble0"]').innerText();
      assert.match(b0, /学园湾/);
      assert.match(b0, /防洪/);
      const info = await checkBubblesClear(p, "flood 390x844");
      assert.ok(info.canvasH >= 380, `390x844 canvasH too short: ${info.canvasH}`);
      await p.screenshot({ path: path.join(OUT, "p3-mobile-390-flood.png") });
      await ctx.close();
      console.log(`[Panel 3 390x844 Flood] PASS: ${info.texts.join(" | ")}, canvasH=${info.canvasH}px`);
    }

    // 4. Mobile 320x640 compact dual pills, 0 overlap & canvasH >= 200px
    {
      const c = newCity(0, 42);
      const { ctx, p } = await openCity(browser, c, 320, 640, errors, "p4");
      const info = await checkBubblesClear(p, "d1 320x640");
      assert.ok(info.canvasH >= 200, `320x640 canvasH too short: ${info.canvasH}`);
      await p.screenshot({ path: path.join(OUT, "p4-mobile-320x640.png") });
      await ctx.close();
      console.log(`[Panel 4 320x640] PASS: ${info.texts.join(" | ")}, canvasH=${info.canvasH}px`);
    }

    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);

    const py = `
from PIL import Image, ImageDraw, ImageFont
import os
out_dir = ${JSON.stringify(OUT)}
candidates = [
    "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc",
    "/usr/share/fonts/google-droid-sans-fonts/DroidSansFallbackFull.ttf",
]
font_path = next((fp for fp in candidates if os.path.exists(fp)), None)
title_f = ImageFont.truetype(font_path, 22) if font_path else ImageFont.load_default()
cap_f = ImageFont.truetype(font_path, 16) if font_path else ImageFont.load_default()

items = [
    ("p1-d1-dual-bubbles.png", "1. 标准局第 1 天：林岚提案与街头生活双气泡"),
    ("p2-l5-vs-strike.png", "2. 主题碰撞：L5 自建无人港预警 vs 老周罢工跟拍"),
    ("p3-mobile-390-flood.png", "3. 390x844 跨区预警：洪峰前建公园防洪（学园湾）"),
    ("p4-mobile-320x640.png", "4. 320x640 极窄屏紧凑双气泡 · 全图钉零遮挡"),
]
W, H = 640, 400
pad, head = 16, 48
sheet = Image.new("RGB", (W * 2 + pad * 3, H * 2 + head * 2 + pad * 3 + 38), (242, 236, 224))
draw = ImageDraw.Draw(sheet)
draw.text((pad, 12), "PortSim 1.8.0-x1.24 专项 C · AI 主动提案与街头微气泡联动", fill=(20, 62, 72), font=title_f)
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
out_path = os.path.join(out_dir, "ai-street-bubbles-plate.png")
sheet.save(out_path)
print("Saved", out_path)
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    fs.copyFileSync(
      path.join(OUT, "ai-street-bubbles-plate.png"),
      path.join(ART_DIR, "ai-street-bubbles-plate.png"),
    );
    console.log("ALL BUBBLES E2E CHECKS PASSED");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
