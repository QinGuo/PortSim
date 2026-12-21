#!/usr/bin/env node
/**
 * End-to-end verification & 2x2 showcase plate generator for
 * PortSim 1.8.0-x1.11 (Live-3D Home Voyage Hub & Widescreen Desktop Layout).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/home");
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
  const W = 1280,
    H = 800;

  try {
    // 1. Desktop Widescreen 1280x800 live-3D Home Screen check
    const ctx = await browser.newContext({
      viewport: { width: W, height: H },
      offline: true,
      reducedMotion: "no-preference",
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
    await p.addInitScript(() => {
      window.__PORTSIM_HOME_FRAMES__ = 0;
      const origBind = WebGL2RenderingContext.prototype.bindFramebuffer;
      WebGL2RenderingContext.prototype.bindFramebuffer = function (target, fb) {
        if (fb === null && target === this.FRAMEBUFFER) window.__PORTSIM_HOME_FRAMES__++;
        return origBind.call(this, target, fb);
      };
    });

    await p.goto(URL);
    await p.locator("#homeScreen").waitFor({ state: "visible" });
    assert.equal(await p.title(), "潮汐：临湾港");
    const f0 = await p.evaluate(() => window.__PORTSIM_HOME_FRAMES__);
    await p.waitForTimeout(700);
    const f1 = await p.evaluate(() => window.__PORTSIM_HOME_FRAMES__);
    assert.ok(f1 > f0, `Expected live 3D animation frames on Home Screen: ${f0} -> ${f1}`);
    console.log(`[Live 3D Home] PASS: frames advanced ${f0} -> ${f1}`);

    // Verify quick lighting & cinematic tour buttons work right from Home Screen
    await p.locator('[data-home-act="light"]').click();
    await p.locator(".lighting").waitFor({ state: "visible" });
    await p.getByLabel("关闭光照设置", { exact: true }).click();
    await p.locator('[data-home-act="tour"]').click();
    await p.waitForTimeout(250);
    assert.ok(await p.locator(".touring").count(), "Tour should start from Home Screen");
    await p.locator(".cinema").click();
    await p.getByLabel("观景模式", { exact: true }).click();
    await settleFrames(p, 200);
    console.log("[Home Quick Controls] PASS: Lighting panel & cinematic tour work directly");

    // Confirm 航程目录 is hidden from header and Home Screen
    assert.equal(await p.locator('header [data-id="modes"]').count(), 0);
    assert.doesNotMatch(await p.locator("header").innerText(), /航程目录/);
    assert.doesNotMatch(await p.locator("#homeScreen").innerText(), /航程目录/);
    assert.equal(await p.locator('#homeScreen [data-id="modes"]').count(), 1);
    console.log("[Minimal Menu Header] PASS: 航程目录 hidden, single 选择模式 in main menu");

    // Enter 二十日标准局 via 选择模式 and check 2-column widescreen command layout + pin non-overlap
    await p.locator('#homeScreen [data-id="modes"]').click();
    await p.locator("dialog .sail").nth(1).click();
    await p.locator('[data-cmd="close"]').last().waitFor({ state: "visible" });
    assert.equal(await p.title(), "潮汐：临湾港 · 二十日标准局");
    await p.locator('[data-cmd="close"]').last().click();
    await settleFrames(p, 260);

    const layout = await p.evaluate(() => {
      const c = document.querySelector("canvas").getBoundingClientRect();
      const h = document.querySelector("header").getBoundingClientRect();
      const f = document.querySelector("footer").getBoundingClientRect();
      const s = document.querySelector("section").getBoundingClientRect();
      const pins = [...document.querySelectorAll("[data-tile]")].map((el) => {
        const r = el.getBoundingClientRect();
        return {
          i: el.dataset.tile,
          hidden: el.hidden,
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
        };
      });
      return { c, h, f, s, pins };
    });
    assert.ok(layout.c.width >= 820, `Expected widescreen canvas >= 820px, got ${layout.c.width}`);
    assert.ok(layout.s.left >= layout.h.right - 2, "Section must sit right of header column");
    for (const pin of layout.pins) {
      if (pin.hidden) continue;
      assert.ok(pin.left >= layout.s.left - 2, `Pin ${pin.i} overlaps left sidebar (${pin.left} < ${layout.s.left})`);
      assert.ok(pin.right <= layout.s.right + 2, `Pin ${pin.i} clips right edge`);
      assert.ok(pin.top >= layout.s.top - 2 && pin.bottom <= layout.s.bottom + 2, `Pin ${pin.i} clips vertically`);
    }
    await p.screenshot({ path: path.join(OUT, "p2-widescreen-standard.png") });
    console.log(`[Widescreen 2-Col] PASS: canvas=${Math.round(layout.c.width)}×${Math.round(layout.c.height)}, all 12 pins clear`);

    // Make one build move on Day 1 so the save becomes active, then open Mode Menu for Panel 4
    await p.locator('[data-tile="6"]').click();
    await p.locator('[data-cmd="preview0"]').click();
    await p.locator('[data-cmd="build"]').click();
    await p.locator('[data-cmd="modes"]').first().click();
    await settleFrames(p, 200);
    const sailCount = await p.locator("dialog .sail").count();
    assert.equal(sailCount, 6);
    assert.match(await p.locator("dialog").innerText(), /进行中 · 第 1 \/ 20 天/);
    await p.screenshot({ path: path.join(OUT, "p4-mode-menu-badges.png") });
    console.log("[Mode Menu Badges] PASS: 6 .sail entries with live save badge");

    // Return to Home Screen via .home-return and verify 继续旅程 hero CTA
    await p.locator("dialog .home-return").click();
    await p.locator("#homeScreen").waitFor({ state: "visible" });
    await settleFrames(p, 280);
    const contText = await p.locator("[data-home-continue]").innerText();
    assert.match(contText, /继续旅程/);
    assert.match(contText, /二十日标准局 · 进行中 · 第 1 \/ 20 天/);
    await p.screenshot({ path: path.join(OUT, "p1-desktop-home.png") });
    console.log("[Home Resume CTA] PASS:", contText.replace(/\n/g, " | "));

    // Verify ✦ 新游戏 opens 2-choice dialog and starts a genuine fresh Day-1 Standard Game
    await p.locator('[data-id="newGame"]').click();
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    assert.match(await p.locator("dialog").innerText(), /开始新游戏/);
    assert.equal(await p.locator("dialog [data-new-mode]").count(), 2);
    await p.locator('dialog [data-new-mode="0"]').click();
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    assert.match(await p.locator("dialog").innerText(), /出任临湾市执政官 · 主线简报/);
    await p.locator('[data-cmd="close"]').last().click();
    await settleFrames(p, 160);
    const freshSave = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0") || "{}"));
    assert.equal(freshSave?.c?.day, 1);
    assert.equal(freshSave?.c?.used, -1);
    console.log("[New Game Fresh Reset] PASS: fresh=1 resets Standard Game to Day 1 intro");
    await ctx.close();

    // 2. Mobile 390x844 & 320x640 Home Screen zero horizontal overflow
    for (const [mw, mh, snap] of [
      [390, 844, true],
      [320, 640, false],
    ]) {
      const mctx = await browser.newContext({
        viewport: { width: mw, height: mh },
        offline: true,
        reducedMotion: "reduce",
      });
      const mp = await mctx.newPage();
      mp.on("pageerror", (e) => errors.push(`m${mw} pageerror: ${e.message}`));
      await mp.goto(URL);
      await mp.locator("#homeScreen").waitFor({ state: "visible" });
      await settleFrames(mp, 220);
      const ov = await mp.evaluate(() => ({
        docSw: document.documentElement.scrollWidth,
        docCw: document.documentElement.clientWidth,
        hsSw: document.querySelector("#homeScreen").scrollWidth,
        hsCw: document.querySelector("#homeScreen").clientWidth,
      }));
      assert.ok(ov.docSw <= ov.docCw + 1, `Viewport ${mw}x${mh} horizontal overflow: ${ov.docSw} > ${ov.docCw}`);
      assert.ok(ov.hsSw <= ov.hsCw + 1, `HomeScreen ${mw}x${mh} horizontal overflow: ${ov.hsSw} > ${ov.hsCw}`);
      if (snap) await mp.screenshot({ path: path.join(OUT, "p3-mobile-home.png") });
      console.log(`[Mobile ${mw}×${mh} Home] PASS: doc=${ov.docSw}/${ov.docCw}, sheet=${ov.hsSw}/${ov.hsCw}`);
      await mctx.close();
    }

    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);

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
dr.text((pad, 18), "《潮汐：临湾港》1.8.0-x1.27 · 经典极简主菜单与宽屏实景海港验收图", fill=(243, 235, 221), font=fnt(27, True))
dr.text((pad, 56), "隐藏航程目录 · 继续旅程 / 新游戏 / 选择模式 / 玩法指南 · 紧致悬浮卡片释放实景海港 · 竖屏零溢出", fill=(158, 198, 206), font=fnt(17))

panels = [
    ("p1-desktop-home.png", "1. 桌面宽屏首页 · 紧致主菜单卡片（继续旅程置顶，海港视野大幅释放）"),
    ("p2-widescreen-standard.png", "2. 二十日标准局 · 左 420px 指挥栏 + 右全高实时海港（零黑边）"),
    ("p3-mobile-home.png", "3. 手机竖屏 390×844 首页 · 上实景海港 + 下极简主菜单"),
    ("p4-mode-menu-badges.png", "4. 选择模式弹窗 · 实时显示各模式天数/章节进度与返回主菜单"),
]
for idx, (fn, title) in enumerate(panels):
    r, c = idx // 2, idx % 2
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(17, True))
    src = Image.open(OUT / fn).convert("RGB")
    if fn == "p3-mobile-home.png":
        scale = ch / src.height
        nw = int(src.width * scale)
        res = src.resize((nw, ch), Image.Resampling.LANCZOS)
        bg = Image.new("RGB", (cw, ch), (18, 36, 48))
        bg.paste(res, ((cw - nw) // 2, 0))
        im.paste(bg, (x, y + lbl_h))
    else:
        im.paste(src.resize((cw, ch), Image.Resampling.LANCZOS), (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)

out_path = OUT / "home-flow-plate.png"
im.save(out_path, optimize=True)
print(f"Saved {out_path} ({im.size})")
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    fs.copyFileSync(
      path.join(OUT, "home-flow-plate.png"),
      "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533/home-flow-plate.png",
    );
    console.log("\nALL HOME HUB & WIDESCREEN FLOW CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("HOME CHECK FAILED:", err);
  process.exit(1);
});
