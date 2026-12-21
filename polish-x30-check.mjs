#!/usr/bin/env node
/**
 * End-to-end GPU verification & 2x2 showcase plate generator for
 * PortSim 1.8.0-x1.30 (手感音景 + 序章直通主线晋升 + 顶栏指标明细与四区一屏调度).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/polish-x30");
const ART_DIR =
  "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
fs.mkdirSync(OUT, { recursive: true });

async function settleFrames(page, ms = 180) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

async function checkNoOverflow(page, label) {
  const m = await page.evaluate(() => {
    const dlg = document.querySelector("dialog");
    return {
      doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      dlg: dlg && dlg.open ? dlg.scrollWidth - dlg.clientWidth : 0,
    };
  });
  assert.ok(m.doc <= 1 && m.dlg <= 1, `${label} overflow: ${JSON.stringify(m)}`);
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
    // 1. Desktop 1280x800: Music toggle, Prologue build toast + sail strip + complete 6 weeks -> Promotion Briefing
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

    await p.goto(URL);
    await p.locator("#homeScreen").waitFor({ state: "visible" });
    await p.locator('header [data-id="music"]').click();
    assert.equal(await p.evaluate(() => localStorage.getItem("portsim-music-v1")), "1");
    assert.match(await p.locator('header [data-id="music"]').innerText(), /配乐关/);
    await p.locator('header [data-id="music"]').click();
    assert.equal(await p.evaluate(() => localStorage.getItem("portsim-music-v1")), "0");
    console.log("[Music Toggle] PASS: independent portsim-music-v1 persisted cleanly");

    // Start fresh prologue
    await p.locator("[data-home-new]").click();
    await p.locator('dialog[open] [data-id="close"]').click();
    await settleFrames(p, 160);

    // Measure header height remains compact
    const hdrH = await p.evaluate(() => document.querySelector("header").getBoundingClientRect().height);
    assert.ok(hdrH > 60 && hdrH < 170, `Unexpected desktop header height: ${hdrH}`);

    // Click top-bar stat button in Prologue
    await p.locator('header [data-id="stat1"]').click();
    await settleFrames(p, 120);
    assert.match(await p.locator("dialog").innerText(), /余电供需明细/);
    await p.locator('dialog [data-id="close"]').click();

    // Build lot 6 -> check floating build toast immediately
    await p.locator('[data-id="suggest"]').click();
    await p.locator('[data-id="build"]').click();
    await p.locator(".fx-toast").waitFor({ state: "visible" });
    const toastTxt = await p.locator(".fx-toast").innerText();
    assert.match(toastTxt, /边缘算力站/);
    assert.match(toastTxt, /\+3 箱\/周/);
    await p.screenshot({ path: path.join(OUT, "p1-build-toast.png") });
    console.log("[Build Toast] PASS:", toastTxt.replace(/\n/g, " | "));

    // Play through to Week 6 result (human night shift 86/4)
    await p.locator('[data-id="next"]').click();
    assert.match(await p.locator(".week-sail-strip").innerText(), /第 1 周货轮鸣笛出港/);
    await p.locator('[data-id="close"]').click();
    await p.locator('[data-id="k3"]').click();
    await p.locator('[data-id="build"]').click();
    await p.locator('[data-id="next"]').click();
    await p.locator('[data-id="t0"]').click(); // Week 3 tech
    await p.locator('[data-id="next"]').click();
    await p.locator('[data-id="close"]').click();
    await p.locator('[data-id="next"]').click();
    await p.locator('[data-id="close"]').click();
    await p.locator('[data-id="next"]').click();
    await p.locator('[data-id="close"]').click();
    await p.locator('[data-id="next"]').click();
    const resTxt = await p.locator("dialog").innerText();
    assert.match(resTxt, /86 箱 · 4 家店/);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-prologue-grad-v1") || "{}").route), "night_shift");

    // Promote directly from Prologue result -> Standard Game Promotion Briefing!
    await p.locator('[data-prologue-promote="1"]').click();
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    await settleFrames(p, 220);
    const promoTxt = await p.locator("dialog").innerText();
    assert.match(promoTxt, /试用期满 · 正式接管四港区/);
    assert.match(promoTxt, /有人夜班烟火线/);
    assert.match(promoTxt, /没撤掉夜班/);
    await p.screenshot({ path: path.join(OUT, "p2-promotion-briefing.png") });
    await p.locator('dialog [data-cmd="close"]').click();
    console.log("[Prologue -> Main Promotion] PASS: night_shift echo briefing shown");

    // Build across all 4 wards in Standard Game, test clickable stat modal + one-screen 4-ward facility matrix
    await p.evaluate(() => {
      const save = JSON.parse(localStorage.getItem("portsim-city-1-0"));
      save.c.cash = 900;
      save.c.grid[6] = 0;       // 旧港 算力站
      save.c.grid[12 + 3] = 3;  // 学园湾 独立电网
      save.c.grid[24 + 5] = 5;  // 南岸 医院
      save.c.grid[36 + 6] = 6;  // 东堤 工坊
      save.c.off[36 + 6] = true; // paused for resumeAll check
      localStorage.setItem("portsim-city-1-0", JSON.stringify(save));
    });
    await p.reload();
    await settleFrames(p, 200);

    // Click top-bar 余电 stat
    await p.locator('header [data-cmd="stat1"]').click();
    await settleFrames(p, 160);
    const st1Txt = await p.locator("dialog").innerText();
    assert.match(st1Txt, /余电供需明细与一键启停/);
    assert.match(st1Txt, /旧港 #7 算力站/);
    assert.match(st1Txt, /一键恢复全部停机/);
    await p.screenshot({ path: path.join(OUT, "p3-stat-power-breakdown.png") });
    await p.locator('dialog [data-cmd="close"]').click();

    // Open dispatch -> inline 4-ward matrix auto-open due to paused facility
    await p.locator('[data-cmd="dispatch"]').click();
    await settleFrames(p, 160);
    assert.equal(await p.locator(".ward-matrix-fold").evaluate((el) => el.open), true);
    const matTxt = await p.locator(".ward-matrix-fold").innerText();
    for (const w of ["旧港", "学园湾", "南岸", "东堤"]) {
      assert.ok(matTxt.includes(w), `Missing ${w} in inline dispatch matrix`);
    }
    await p.locator(".ward-matrix-fold").scrollIntoViewIfNeeded();
    await settleFrames(p, 120);
    await p.screenshot({ path: path.join(OUT, "p4-dispatch-4ward-matrix.png") });

    // Batch resume all -> paused count clears
    await p.locator('[data-cmd="resumeAll"]').click();
    await settleFrames(p, 100);
    assert.equal(await p.locator('[data-cmd="resumeAll"]').count(), 0);

    // Jump straight to 东堤 #7 工坊 from facilities page
    await p.locator('[data-cmd="facilities"]').click();
    await settleFrames(p, 100);
    await p.locator('[data-cmd="jumpLot42"]').click();
    await settleFrames(p, 160);
    assert.equal(await p.locator("dialog[open]").count(), 0);
    assert.match(await p.locator('[data-tile="6"]').getAttribute("class"), /active/);
    console.log("[Stat Inspector + 4-Ward Matrix] PASS: live toggle, resumeAll, jumpLot42");

    // Check Standard Game weekly report has no escaped quote literals + ship sail strip
    await p.locator('[data-cmd="next"]').click();
    await settleFrames(p, 140);
    const repTxt = await p.locator("dialog").innerText();
    assert.match(repTxt, /第 1 周货轮鸣笛出港/);
    assert.match(repTxt, /开始第 2 周/);
    assert.doesNotMatch(repTxt, /c\.day|" \+/);
    await ctx.close();

    // 2. Mobile 320x640 zero horizontal overflow check on all new modals
    const mctx = await browser.newContext({
      viewport: { width: 320, height: 640 },
      offline: true,
      reducedMotion: "reduce",
    });
    const mp = await mctx.newPage();
    mp.on("pageerror", (e) => errors.push(`m320 pageerror: ${e.message}`));
    await mp.goto(URL + "?mode=0&fresh=1");
    await mp.evaluate(() => {
      localStorage.setItem(
        "portsim-prologue-grad-v1",
        JSON.stringify({ won: true, route: "unmanned_port", cargo: 103, stores: 3, tech: 2, mood: 62 }),
      );
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({
          c: {
            mode: 0, seed: 42, chapter: 0, day: 1, cash: 400,
            grid: [
              -1,-1,-1,-1,-1,-1,0,-1,-1,-1,-1,-1,
              -1,-1,-1,3,-1,-1,-1,-1,-1,-1,-1,-1,
              -1,-1,-1,-1,-1,5,-1,-1,-1,-1,-1,-1,
              -1,-1,-1,-1,-1,-1,6,-1,-1,-1,-1,-1,
            ],
            off: Array(48).fill(false).map((_, i) => i === 42),
            lost: [false,false,false,false], used: -1, paid: 0,
            levels: [0,0,0,0,0,0], ai: 0, refused: [],
            laws: Array(10).fill(false), contracts: [0,0,0],
            tech: [], decisions: [-1,-1,-1,-1,-1], log: [], final: -1, capital: 0, investigated: false,
          },
          area: 0, muted: false, undo: null,
        }),
      );
    });
    await mp.goto(URL + "?mode=0&fresh=1&promo=1");
    await mp.locator("dialog[open]").waitFor({ state: "visible" });
    await settleFrames(mp, 120);
    await checkNoOverflow(mp, "m320 promotion");
    await mp.evaluate(() => {
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({
          c: {
            mode: 0, seed: 42, chapter: 0, day: 1, cash: 400,
            grid: [
              -1,-1,-1,-1,-1,-1,0,-1,-1,-1,-1,-1,
              -1,-1,-1,3,-1,-1,-1,-1,-1,-1,-1,-1,
              -1,-1,-1,-1,-1,5,-1,-1,-1,-1,-1,-1,
              -1,-1,-1,-1,-1,-1,6,-1,-1,-1,-1,-1,
            ],
            off: Array(48).fill(false).map((_, i) => i === 42),
            lost: [false,false,false,false], used: -1, paid: 0,
            levels: [0,0,0,0,0,0], ai: 0, refused: [],
            laws: Array(10).fill(false), contracts: [0,0,0],
            tech: [], decisions: [-1,-1,-1,-1,-1], log: [], final: -1, capital: 0, investigated: false,
          },
          area: 0, muted: false, undo: null,
        }),
      );
    });
    await mp.goto(URL + "?mode=0");
    await settleFrames(mp, 120);
    await mp.locator('header [data-cmd="stat0"]').click();
    await checkNoOverflow(mp, "m320 stat0");
    await mp.locator('dialog [data-cmd="close"]').click();
    await mp.locator('header [data-cmd="stat1"]').click();
    await checkNoOverflow(mp, "m320 stat1");
    await mp.locator('dialog [data-cmd="close"]').click();
    await mp.locator('[data-cmd="dispatch"]').click();
    await checkNoOverflow(mp, "m320 dispatch");
    await mp.locator('[data-cmd="facilities"]').click();
    await checkNoOverflow(mp, "m320 facilities");
    console.log("[Mobile 320×640 Overflow] PASS: zero overflow across all new modals");
    await mctx.close();

    assert.equal(errors.length, 0, `Errors:\n${errors.join("\n")}`);

    // Build 2x2 showcase plate
    const py = `
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path("${OUT}")
FONT = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
def fnt(sz, bold=False):
    f = ImageFont.truetype(FONT, sz)
    if bold and hasattr(f, "set_variation_by_name"):
        try: f.set_variation_by_name("Bold")
        except Exception: pass
    return f

cw, ch = 800, 500
pad, gap, hdr_h, lbl_h = 28, 22, 86, 34
W = pad * 2 + cw * 2 + gap
H = hdr_h + pad + (lbl_h + ch + gap) * 2
im = Image.new("RGB", (W, H), (14, 24, 32))
dr = ImageDraw.Draw(im)
dr.text((pad, 18), "《潮汐：临湾港》1.8.0-x1.30 · 手感音景、序章晋升与四区一屏调度", fill=(243, 235, 221), font=fnt(27, True))
dr.text((pad, 56), "Web Audio 海港汽笛/微旋律（0 KB 膨胀） · 落子浮字与出港条 · 序章路线专属回响 · 指标明细与四区启停", fill=(158, 198, 206), font=fnt(16))

panels = [
    ("p1-build-toast.png", "1. 建造即时浮字与涟漪（✦ 边缘算力站 · +3 箱/周 · +12 算力）"),
    ("p2-promotion-briefing.png", "2. 序章通关直通主线 · 专属晋升简报与三户路线回响"),
    ("p3-stat-power-breakdown.png", "3. 顶栏指标点按明细（余电供需核算 + 一键启停）"),
    ("p4-dispatch-4ward-matrix.png", "4. 调度页内嵌 · 全城四区设施一屏启停与一键定位"),
]
for idx, (fn, title) in enumerate(panels):
    r, c = idx // 2, idx % 2
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(16, True))
    src = Image.open(OUT / fn).convert("RGB")
    im.paste(src.resize((cw, ch), Image.Resampling.LANCZOS), (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)

out_path = OUT / "experience-polish-plate.png"
im.save(out_path, optimize=True)
print(f"Saved {out_path} ({im.size})")
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    fs.copyFileSync(
      path.join(OUT, "experience-polish-plate.png"),
      path.join(ART_DIR, "experience-polish-plate.png"),
    );
    console.log("\nALL X1.30 POLISH E2E CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("POLISH X30 CHECK FAILED:", err);
  process.exit(1);
});
