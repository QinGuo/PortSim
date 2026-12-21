import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const ROOT = process.cwd();
const DIST_URL = pathToFileURL(path.join(ROOT, "dist/index.html")).href;
const ART_DIR = "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
const OUT = path.join(ART_DIR, "scratch/narrative-x32");
const PLATE = path.join(ART_DIR, "cold-epic-narrative-plate.png");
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

async function checkNoOverflow(p, label) {
  const m = await p.evaluate(() => {
    const doc = document.documentElement;
    const dlg = document.querySelector("dialog[open]");
    const hs = document.querySelector("#homeScreen");
    return {
      docSw: doc.scrollWidth,
      docCw: doc.clientWidth,
      dlgSw: dlg ? dlg.scrollWidth : 0,
      dlgCw: dlg ? dlg.clientWidth : 0,
      hsSw: hs && !hs.hidden ? hs.scrollWidth : 0,
      hsCw: hs && !hs.hidden ? hs.clientWidth : 0,
    };
  });
  assert.ok(m.docSw <= m.docCw + 1, `${label} doc overflow: ${JSON.stringify(m)}`);
  if (m.dlgCw > 0)
    assert.ok(m.dlgSw <= m.dlgCw + 1, `${label} dlg overflow: ${JSON.stringify(m)}`);
  if (m.hsCw > 0)
    assert.ok(m.hsSw <= m.hsCw + 1, `${label} home overflow: ${JSON.stringify(m)}`);
}

async function checkGoalSingleLine(p, label) {
  const g = await p.evaluate(() => {
    const el = document.querySelector("#goal");
    const sec = document.querySelector("section");
    if (!el || !sec) return null;
    const r = el.getBoundingClientRect();
    const sr = sec.getBoundingClientRect();
    const chip = el.querySelector(".goal-act-chip");
    const cr = chip ? chip.getBoundingClientRect() : null;
    return {
      w: Math.round(r.width),
      h: Math.round(r.height),
      left: Math.round(r.left - sr.left),
      right: Math.round(sr.right - r.right),
      secW: Math.round(sr.width),
      chipH: cr ? Math.round(cr.height) : 0,
      text: el.textContent?.trim(),
    };
  });
  assert.ok(g, `${label}: #goal missing`);
  assert.ok(g.left >= 0 && g.right >= 0, `${label}: #goal clipped horizontally ${JSON.stringify(g)}`);
  assert.ok(g.h <= 42, `${label}: #goal wrapped vertically ${JSON.stringify(g)}`);
  assert.ok(g.chipH <= 28, `${label}: .goal-act-chip too tall ${JSON.stringify(g)}`);
  return g;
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
    // 1. Desktop 1280x800: Home -> Prologue Intro -> Standard Act Modal -> Week 7 Act II & Week 14 Act III Transitions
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

    await p.goto(DIST_URL);
    await p.locator("#homeScreen").waitFor({ state: "visible" });
    await settle(p, 260);
    const homeTxt = await p.locator("#homeScreen").innerText();
    assert.match(homeTxt, /超级 AI 接管前夜，掌舵最后一座人类海港/);
    assert.match(homeTxt, /《摇篮协议》公投前夜 · 临湾市市长委任/);
    assert.doesNotMatch(homeTxt, /执政/);
    await checkNoOverflow(p, "desk home");
    await p.screenshot({ path: path.join(OUT, "1-desk-home.png") });

    // Prologue intro connects directly to 《摇篮协议》 & Mayor
    await p.locator("[data-home-new]").click();
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    await settle(p, 180);
    const prolTxt = await p.locator("dialog").innerText();
    assert.match(prolTxt, /出任临湾港市长 · 故事背景/);
    assert.match(prolTxt, /《摇篮协议》/);
    assert.match(prolTxt, /海港复兴/);
    assert.match(prolTxt, /老街留灯/);
    assert.doesNotMatch(prolTxt, /执政/);
    await checkNoOverflow(p, "desk prologue intro");

    // Standard mode: click #goal act chip -> standalone Three-Act strategic modal
    await p.goto(DIST_URL + "?mode=0&fresh=1&seed=42");
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    await settle(p, 180);
    const stdIntro = await p.locator("dialog").innerText();
    assert.match(stdIntro, /出任临湾市市长 · 主线简报/);
    assert.match(stdIntro, /市长二十周委托/);
    assert.doesNotMatch(stdIntro, /执政/);
    await p.locator('dialog [data-cmd="close"]').click();
    await settle(p, 220);

    const deskGoal = await checkGoalSingleLine(p, "desk std #goal");
    console.log(`[Desktop #goal] ${JSON.stringify(deskGoal)}`);
    await p.locator('[data-cmd="actBrief"]').click();
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    await settle(p, 180);
    const actTxt = await p.locator("dialog").innerText();
    assert.match(actTxt, /《摇篮协议》二十周倒计时/);
    assert.match(actTxt, /北极星总使命/);
    assert.match(actTxt, /第一幕 · 潮起：算力进港/);
    assert.match(actTxt, /第二幕 · 暗涌：云端代管/);
    assert.match(actTxt, /第三幕 · 终局：摇篮倒计时/);
    assert.match(actTxt, /双电网 · 分区共存/);
    assert.doesNotMatch(actTxt, /执政/);
    await checkNoOverflow(p, "desk act modal");
    await p.screenshot({ path: path.join(OUT, "2-desk-act-modal.png") });

    // Check pause menu title & Act button
    await p.locator('dialog [data-cmd="close"]').click();
    await p.locator('[data-cmd="pause"]').click();
    await settle(p, 140);
    const pauseTxt = await p.locator("dialog").innerText();
    assert.match(pauseTxt, /市长办公室/);
    assert.match(pauseTxt, /三幕纪事与终局战略/);
    assert.doesNotMatch(pauseTxt, /执政/);
    await p.locator('dialog [data-cmd="close"]').click();

    // Advance Weeks 1..6 -> Week 7 Act II Chapter Frontispiece
    await p.addInitScript(() => {
      window.__PORTSIM_SEED__ = 42;
    });
    const clickCmd = (cmd) => p.locator(`[data-cmd="${cmd}"]`).last().click();
    for (let day = 1; day <= 6; day++) {
      if (day === 1) {
        await p.locator('[data-tile="6"]').click();
        await clickCmd("preview0");
        await clickCmd("build");
      } else if (day === 2) {
        await p.locator('[data-tile="10"]').click();
        await clickCmd("preview2");
        await clickCmd("build");
        await clickCmd("laws");
        await clickCmd("law3");
        await clickCmd("law8");
        await clickCmd("close");
      } else if (day === 3) {
        await clickCmd("next");
        await p.locator("dialog [data-cmd^=tech]").first().click();
        await clickCmd("area0");
        await p.locator('[data-tile="3"]').click();
        await clickCmd("preview3");
        await clickCmd("build");
      } else if (day === 4) {
        await clickCmd("next");
        await clickCmd("resolve0");
      } else if (day === 5) {
        await clickCmd("area1");
        await p.locator('[data-tile="3"]').click();
        await clickCmd("preview3");
        await clickCmd("build");
      }
      await clickCmd("next");
      await settle(p, 160);
      if (day === 6) {
        const w7Txt = await p.locator("dialog").innerText();
        assert.match(w7Txt, /ACT II · 第二幕开启/);
        assert.match(w7Txt, /距《摇篮协议》公投 14 周/);
        assert.match(w7Txt, /第二幕 · 暗涌：云端代管/);
        assert.match(w7Txt, /踏入第二幕 · 开始第 7 周 ›/);
        assert.match(w7Txt, /上周 ·/);
        const b7 = await p.evaluate(() => {
          const img = document.querySelector("dialog .act-chapter-banner");
          return img ? { ok: img.complete, w: img.naturalWidth, h: img.naturalHeight } : null;
        });
        assert.deepEqual(b7, { ok: true, w: 800, h: 450 }, `Week 7 banner mismatch: ${JSON.stringify(b7)}`);
        await checkNoOverflow(p, "desk week 7 act II");
        await p.screenshot({ path: path.join(OUT, "3-desk-week7-act2.png") });
        console.log(`[Act II Week 7] PASS: banner=800x450`);
      }
      await clickCmd("close");
    }

    // Advance Weeks 7..13 -> Week 14 Act III Chapter Frontispiece + Week 14 Crisis header
    for (let day = 7; day <= 13; day++) {
      if (day === 7) {
        await clickCmd("next");
        await p.locator("dialog [data-cmd^=tech]").first().click();
        await p.locator('[data-tile="5"]').click();
        await clickCmd("preview5");
        await clickCmd("build");
      } else if (day === 8) {
        await clickCmd("next");
        await clickCmd("resolve0");
      } else if (day === 11) {
        await clickCmd("next");
        await p.locator("dialog [data-cmd^=tech]").first().click();
        await clickCmd("next");
        await clickCmd("resolve0");
      }
      await clickCmd("next");
      await settle(p, 160);
      if (day === 13) {
        const w14Txt = await p.locator("dialog").innerText();
        assert.match(w14Txt, /ACT III · 终局倒计时/);
        assert.match(w14Txt, /距《摇篮协议》公投仅剩 7 周/);
        assert.match(w14Txt, /第三幕 · 终局：摇篮倒计时/);
        assert.match(w14Txt, /踏入终局 · 开始第 14 周 ›/);
        const b14 = await p.evaluate(() => {
          const img = document.querySelector("dialog .act-chapter-banner");
          return img ? { ok: img.complete, w: img.naturalWidth, h: img.naturalHeight } : null;
        });
        assert.deepEqual(b14, { ok: true, w: 800, h: 450 }, `Week 14 banner mismatch: ${JSON.stringify(b14)}`);
        await checkNoOverflow(p, "desk week 14 act III");
        await p.screenshot({ path: path.join(OUT, "4-desk-week14-act3.png") });
        console.log(`[Act III Week 14] PASS: banner=800x450`);
      }
      await clickCmd("close");
    }

    // Trigger Week 14 crisis modal & assert countdown bar
    await clickCmd("next");
    await settle(p, 160);
    const crisisTxt = await p.locator("dialog").innerText();
    assert.match(crisisTxt, /第三幕·终局 · 主线抉择 4\/5/);
    assert.match(crisisTxt, /距《摇篮协议》公投 7 周/);
    assert.doesNotMatch(crisisTxt, /执政/);
    await checkNoOverflow(p, "desk week 14 crisis");
    console.log(`[Crisis Countdown Bar] PASS: Week 14 crisis 4/5`);

    await ctx.close();

    // 2. Narrowest mobile 320x640 check across Home, Prologue #goal, Standard #goal, Act modal & Week 7 card
    const mctx = await browser.newContext({
      viewport: { width: 320, height: 640 },
      isMobile: true,
      hasTouch: true,
      offline: true,
      reducedMotion: "reduce",
    });
    const mp = await mctx.newPage();
    mp.setDefaultTimeout(12000);
    mp.on("pageerror", (e) => errors.push(`m320 pageerror: ${e.message}`));

    await mp.goto(DIST_URL);
    await mp.locator("#homeScreen").waitFor({ state: "visible" });
    await settle(mp, 160);
    await checkNoOverflow(mp, "m320 home");

    await mp.goto(DIST_URL + "?mode=-1&fresh=1");
    await mp.locator("dialog[open]").waitFor({ state: "visible" });
    await settle(mp, 140);
    await checkNoOverflow(mp, "m320 prologue intro");
    await mp.locator('dialog [data-id="close"]').click();
    await settle(mp, 140);
    const mpGoal = await checkGoalSingleLine(mp, "m320 prologue #goal");
    console.log(`[Mobile 320 Prologue #goal] ${JSON.stringify(mpGoal)}`);

    await mp.goto(DIST_URL + "?mode=0&fresh=1&seed=42");
    await mp.locator("dialog[open]").waitFor({ state: "visible" });
    await settle(mp, 140);
    await checkNoOverflow(mp, "m320 std intro");
    await mp.locator('dialog [data-cmd="close"]').click();
    await settle(mp, 160);
    const msGoal = await checkGoalSingleLine(mp, "m320 std #goal");
    console.log(`[Mobile 320 Standard #goal] ${JSON.stringify(msGoal)}`);

    await mp.locator('[data-cmd="actBrief"]').click();
    await mp.locator("dialog[open]").waitFor({ state: "visible" });
    await settle(mp, 140);
    await checkNoOverflow(mp, "m320 act modal");
    await mctx.close();

    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);

    // Build 2x2 showcase plate with Pillow
    const py = `
from PIL import Image, ImageDraw, ImageFont
import os
out = ${JSON.stringify(OUT)}
items = [
    ("1-desk-home.png", "1. 极简冷峻首页 · 《摇篮协议》前夜与市长委任"),
    ("2-desk-act-modal.png", "2. 三幕纪事与终局战略（北极星 + 双电网核查）"),
    ("3-desk-week7-act2.png", "3. 第 7 周 · 第二幕扉页（暗涌：云端代管）"),
    ("4-desk-week14-act3.png", "4. 第 14 周 · 第三幕扉页（终局：摇篮倒计时）"),
]
tw, th = 640, 400
pad, cap = 16, 36
canvas = Image.new("RGB", (tw * 2 + pad * 3, (th + cap) * 2 + pad * 3), (13, 31, 40))
draw = ImageDraw.Draw(canvas)
font_path = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
font = ImageFont.truetype(font_path, 19) if os.path.exists(font_path) else ImageFont.load_default()
for idx, (fname, title) in enumerate(items):
    im = Image.open(os.path.join(out, fname)).convert("RGB").resize((tw, th), Image.LANCZOS)
    x = pad + (idx % 2) * (tw + pad)
    y = pad + (idx // 2) * (th + cap + pad)
    canvas.paste(im, (x, y))
    draw.rectangle([x, y + th, x + tw, y + th + cap], fill=(20, 46, 58))
    draw.text((x + 12, y + th + 7), title, fill=(247, 232, 194), font=font)
canvas.save(${JSON.stringify(PLATE)})
print("Saved plate:", ${JSON.stringify(PLATE)}, canvas.size)
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    console.log("ALL narrative-x32 checks PASSED!");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
