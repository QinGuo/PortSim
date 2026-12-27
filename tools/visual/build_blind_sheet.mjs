#!/usr/bin/env node
/**
 * Generate unlabeled 3-morning Breakfast Street blind readability sheet
 * (.local/playtest/three-mornings-blind-sheet.png) matching docs/PLAYTEST_KIT.md Part A:
 *  - 样本甲: 3 open / 1 closed (临湾云吞 closed, no steam), resident market crowd
 *  - 样本乙: 4 open, night-shift hard-hat worker queue
 *  - 样本丙: 2 open / 2 closed (阿棠早点 & 临湾云吞 closed, no steam), retired night shift empty queue
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { start } from "../../game.ts";

const OUT_DIR = path.resolve(".local/playtest");
const RAW_DIR = path.join(OUT_DIR, ".raw");
const SHEET = path.join(OUT_DIR, "three-mornings-blind-sheet.png");
fs.mkdirSync(RAW_DIR, { recursive: true });

const DIST_URL = pathToFileURL(path.resolve("dist/index.html")).href;

const samples = [
  {
    key: "jia",
    label: "样本甲",
    state: { ...start(), day: 3, tech: 0, sites: [-1, 4, 10, -1], off: [false, false, false, false], lost: true },
  },
  {
    key: "yi",
    label: "样本乙",
    state: { ...start(), day: 1, tech: -1, sites: [-1, -1, -1, -1], off: [false, false, false, false], lost: false },
  },
  {
    key: "bing",
    label: "样本丙",
    state: { ...start(), day: 3, tech: 0, sites: [-1, -1, 10, -1], off: [false, false, false, false], lost: true },
  },
];

async function settleFrames(p, ms = 420) {
  await p.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
      ),
  );
  if (ms > 0) await p.waitForTimeout(ms);
}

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

try {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    offline: true,
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);

  for (const s of samples) {
    await p.goto(DIST_URL + "?mode=prologue", { waitUntil: "domcontentloaded" });
    await p.evaluate((st) => {
      localStorage.setItem("portsim-v1", JSON.stringify({ s: st, history: [], mute: true }));
      localStorage.setItem("portsim-last-mode", "-1");
      localStorage.setItem("portsim-tutorial-skip-v1", JSON.stringify({ prologue: true, standard: true }));
    }, s.state);
    await p.goto(DIST_URL + "?mode=prologue", { waitUntil: "domcontentloaded" });
    await p.waitForFunction(
      () => window.__PORTSIM_SHOP_STATS__?.status === "ready",
      { timeout: 15000 },
    );
    await settleFrames(p, 400);

    const closeBtn = p.locator('dialog[open] button[data-id="close"], dialog[open] button[data-cmd="close"]');
    if (await closeBtn.count()) {
      await closeBtn.first().click();
      await settleFrames(p, 250);
    }
    if (await p.locator("dialog[open]").count()) {
      await p.evaluate(() => document.querySelector("dialog[open]")?.close());
      await settleFrames(p, 150);
    }

    const isPhoto = await p.locator("main").evaluate((el) => el.classList.contains("photo"));
    if (!isPhoto) {
      await p.getByLabel("观景模式", { exact: true }).click();
      await settleFrames(p, 220);
    }
    await p.locator("nav.stops button").filter({ hasText: "早餐街" }).click();
    await settleFrames(p, 420);

    const lightPanel = p.locator(".lighting");
    if (!(await lightPanel.isVisible())) {
      await p.getByLabel("切换光照", { exact: true }).click();
      await lightPanel.waitFor({ state: "visible" });
    }
    await p.locator(".lighting .levels button").filter({ hasText: "极致" }).click();
    await p.locator(".lighting .moments button").filter({ hasText: "清晨" }).click();
    await p.getByLabel("关闭光照设置", { exact: true }).click();
    await settleFrames(p, 480);

    await p.evaluate(() => {
      let st = document.getElementById("__blind_hide__");
      if (!st) {
        st = document.createElement("style");
        st.id = "__blind_hide__";
        document.head.appendChild(st);
      }
      st.textContent =
        ".photo :is(aside,nav,.cinema,.suntime,.lighting,.stops),footer,#goal,#hint,.pin,header,.build-lens-bar,.bubble-layer,#voiceCaption,#fieldHudCard,#tileHudCard,dialog{opacity:0!important;pointer-events:none!important;}";
    });
    await settleFrames(p, 600);
    await p.screenshot({ path: path.join(RAW_DIR, `${s.key}.png`) });
  }
  await ctx.close();
} finally {
  await browser.close();
}

execFileSync(
  "python3",
  [
    "-c",
    `
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

raw = Path(${JSON.stringify(RAW_DIR)})
out = Path(${JSON.stringify(SHEET)})
panels = [("jia.png", "样本甲"), ("yi.png", "样本乙"), ("bing.png", "样本丙")]

def load_font(sz, bold=False):
    for fp in [
        "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc",
        "/usr/share/fonts/google-droid-sans-fonts/DroidSansFallbackFull.ttf",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]:
        if Path(fp).exists():
            f = ImageFont.truetype(fp, sz)
            if bold:
                try:
                    f.set_variation_by_name("Bold")
                except Exception:
                    pass
            return f
    return ImageFont.load_default()

pw, ph = 900, 620
pad = 24
head = 96
foot = 48
cw = pw * 3 + pad * 4
ch = head + ph + foot + pad * 2
canvas = Image.new("RGB", (cw, ch), (242, 238, 229))
draw = ImageDraw.Draw(canvas)
f_title = load_font(34, bold=True)
f_sub = load_font(20, bold=False)
f_lbl = load_font(26, bold=True)

draw.text((pad, 18), "三个早晨 · 盲测刺激图（07:30 早餐街）", fill=(31, 45, 58), font=f_title)
draw.text((pad, 62), "请勿提前提示：观察 4 间早餐铺的开/关状态与门前人群特征（每张 ≤ 15 秒）", fill=(90, 102, 114), font=f_sub)

for idx, (fn, lbl) in enumerate(panels):
    im = Image.open(raw / fn).convert("RGB")
    iw, ih = im.size
    tr = pw / ph
    ir = iw / ih
    if ir > tr:
        nw = int(ih * tr)
        x0 = (iw - nw) // 2
        im = im.crop((x0, 0, x0 + nw, ih))
    else:
        nh = int(iw / tr)
        y0 = (ih - nh) // 2
        im = im.crop((0, y0, iw, y0 + nh))
    im = im.resize((pw, ph), Image.Resampling.LANCZOS)
    x = pad + idx * (pw + pad)
    y = head + pad
    draw.rectangle((x - 2, y - 2, x + pw + 2, y + ph + 2), outline=(196, 188, 174), width=2)
    canvas.paste(im, (x, y))
    draw.text((x + pw // 2 - 42, y + ph + 12), lbl, fill=(31, 45, 58), font=f_lbl)

canvas.save(out)
print(f"Saved {out} ({cw}x{ch})")
`,
  ],
  { stdio: "inherit" },
);
fs.rmSync(RAW_DIR, { recursive: true, force: true });
