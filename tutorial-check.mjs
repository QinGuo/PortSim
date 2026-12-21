#!/usr/bin/env node
/**
 * End-to-end verification & 2x2 visual showcase plate generator for
 * PortSim 1.8.0-x1.17 (世界观背景介绍、图文指南与交互式分步教学引导).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CAST_VOICE_CLIPS, WELCOME_VOICE_CLIP } from "./voices.ts";

const DIST = path.resolve("dist/index.html");
const HOME_URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/tutorial");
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

async function checkGuideHeadingsSingleLine(page, label) {
  const report = await page.evaluate(() => {
    const els = [
      ...document.querySelectorAll(".world-guide h2, .world-guide h3, .guide-modes-summary > span"),
    ];
    return els.map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.35;
      return {
        text: el.textContent?.trim(),
        h: Number(r.height.toFixed(1)),
        lh: Number(lh.toFixed(1)),
        ok: r.height <= lh * 1.45,
      };
    });
  });
  for (const row of report) {
    assert.ok(
      row.ok,
      `${label}: heading wrapped/orphan -> ${JSON.stringify(row)}`,
    );
  }
  return report.length;
}

async function checkMobileOverflow(page, label) {
  const m = await page.evaluate(() => {
    const doc = document.documentElement;
    const canvas = document.querySelector("canvas");
    const hs = document.querySelector("#homeScreen");
    const dlg = document.querySelector("dialog");
    return {
      docSw: doc.scrollWidth,
      docCw: doc.clientWidth,
      canvasH: canvas ? canvas.getBoundingClientRect().height : 0,
      hsSw: hs && !hs.hidden ? hs.scrollWidth : 0,
      hsCw: hs && !hs.hidden ? hs.clientWidth : 0,
      dlgSw: dlg && dlg.open ? dlg.scrollWidth : 0,
      dlgCw: dlg && dlg.open ? dlg.clientWidth : 0,
    };
  });
  assert.ok(
    m.docSw <= m.docCw + 1,
    `${label}: document overflow ${m.docSw} > ${m.docCw}`,
  );
  if (m.hsCw > 0)
    assert.ok(
      m.hsSw <= m.hsCw + 1,
      `${label}: #homeScreen overflow ${m.hsSw} > ${m.hsCw}`,
    );
  if (m.dlgCw > 0)
    assert.ok(
      m.dlgSw <= m.dlgCw + 1,
      `${label}: dialog overflow ${m.dlgSw} > ${m.dlgCw}`,
    );
  return m;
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
    // 1. Desktop Home Screen -> Worldbuilding Guide Modal -> Guided 6-Day Prologue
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

    await p.goto(HOME_URL);
    await p.locator("#homeScreen").waitFor({ state: "visible" });
    await settleFrames(p, 260);
    assert.equal(await p.locator('header [data-id="modes"]').count(), 0);
    assert.doesNotMatch(await p.locator("header").innerText(), /航程目录/);
    assert.equal(await p.locator("#homeScreen .home-brief").count(), 0);
    assert.equal(await p.locator('[data-home-act="storyVoice"]').count(), 0);
    assert.equal(await p.locator('[data-home-new][data-home-tutorial="1"]').count(), 1);
    assert.equal(await p.locator('#homeScreen [data-id="modes"]').count(), 1);
    assert.equal(await p.locator('#homeScreen [data-home-act="guide"]').count(), 1);
    await p.screenshot({ path: path.join(OUT, "p1-home-brief.png") });
    console.log("[Pure Main Menu] PASS: 航程目录 & inline story hidden, pure 4-button menu");

    // Open Worldbuilding & Illustrated Guide Modal
    await p.locator('[data-home-act="guide"]').click();
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    await settleFrames(p, 220);
    const guideImg = await p.evaluate(() => {
      const imgs = [...document.querySelectorAll("dialog img")];
      return imgs.map((img) => ({
        complete: img.complete,
        nw: img.naturalWidth,
        nh: img.naturalHeight,
      }));
    });
    assert.ok(guideImg.length >= 7, `Expected banner + 6 avatars, got ${guideImg.length}`);
    for (const info of guideImg) {
      assert.ok(info.complete && info.nw > 0, `Image failed to decode: ${JSON.stringify(info)}`);
    }
    const dlgText = await p.locator("dialog").innerText();
    assert.match(dlgText, /《摇篮协议》公投/);
    assert.match(dlgText, /顶栏四大指标一眼看懂/);
    assert.match(dlgText, /六种模式怎么选？/);
    assert.match(dlgText, /老周与女儿小满/);
    const guideScrollTop = await p.evaluate(() => document.querySelector("dialog").scrollTop);
    assert.equal(guideScrollTop, 0, `World Guide modal should open at top, got scrollTop=${guideScrollTop}`);

    // Verify Web Audio MP3 decode of welcome narrator clip + 3 cast greeting clips
    const audioStats = await p.evaluate(async (uris) => {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ac = new AC();
      const out = [];
      try {
        for (const [id, dataUri] of uris) {
          const res = await fetch(dataUri);
          const buf = await res.arrayBuffer();
          const decoded = await ac.decodeAudioData(buf);
          const ch = decoded.getChannelData(0);
          let peak = 0;
          for (let i = 0; i < ch.length; i++) {
            const a = Math.abs(ch[i]);
            if (a > peak) peak = a;
          }
          out.push({ id, dur: Number(decoded.duration.toFixed(2)), peak: Number(peak.toFixed(3)) });
        }
        return out;
      } finally {
        await ac.close();
      }
    }, [
      [WELCOME_VOICE_CLIP.id, WELCOME_VOICE_CLIP.dataUri],
      ...CAST_VOICE_CLIPS.map((c) => [c.id, c.dataUri]),
    ]);
    for (const s of audioStats) {
      assert.ok(s.dur >= 5.0 && s.peak > 0.15, `Audio QA failed: ${JSON.stringify(s)}`);
    }

    // Check zero wrapped headings at 1280x800 & transcript folded by default
    const deskHeadings = await checkGuideHeadingsSingleLine(p, "1280x800 guide");
    assert.equal(await p.locator(".oral-transcript").evaluate((el) => el.open), false);
    // Screenshot Panel 2 showing the idle 🔊 听林岚口述故事背景 button at scrollTop=0
    await p.screenshot({ path: path.join(OUT, "p2-world-guide.png") });
    await p.screenshot({ path: path.join(OUT, "g1-desk-top.png") });

    // Verify play -> live subtitle -> transcript open-state preserved -> toggle active -> close cutoff
    await p.locator(".oral-transcript summary").click();
    await settleFrames(p, 80);
    assert.equal(await p.locator(".oral-transcript").evaluate((el) => el.open), true);
    await p.locator('[data-id="playWelcome"]').click();
    await settleFrames(p, 160);
    assert.match(await p.locator('[data-id="playWelcome"]').innerText(), /⏹ 停止背景口述/);
    assert.ok(await p.locator('[data-id="playWelcome"].dark').count());
    assert.match(await p.locator("dialog [data-oral-sub]").innerText(), /清晨五点半/);
    assert.equal(await p.locator(".oral-transcript").evaluate((el) => el.open), true);
    await p.locator('[data-id="playWelcome"]').click();
    await settleFrames(p, 120);
    assert.match(await p.locator('[data-id="playWelcome"]').innerText(), /🔊 听林岚口述故事背景/);

    // Expand 6-voyage table & verify 3 household voice auditions preserve open state + mutual exclusion
    await p.locator(".guide-modes-summary").click();
    await settleFrames(p, 120);
    assert.equal(await p.locator(".guide-mode-item").count(), 6);
    assert.equal(await p.locator(".guide-modes").evaluate((el) => el.open), true);
    await p.locator('[data-id="playCast0"]').scrollIntoViewIfNeeded();
    await p.locator('[data-id="playCast0"]').click();
    await settleFrames(p, 100);
    assert.match(await p.locator('[data-id="playCast0"]').innerText(), /⏹ 停止老周自述/);
    assert.equal(await p.locator(".guide-modes").evaluate((el) => el.open), true);
    await p.locator('[data-id="playCast1"]').click();
    await settleFrames(p, 100);
    assert.match(await p.locator('[data-id="playCast0"]').innerText(), /▶ 听老周自述/);
    assert.match(await p.locator('[data-id="playCast1"]').innerText(), /⏹ 停止阿棠自述/);
    await p.locator('[data-id="playCast2"]').click();
    await settleFrames(p, 100);
    assert.match(await p.locator('[data-id="playCast1"]').innerText(), /▶ 听阿棠自述/);
    assert.match(await p.locator('[data-id="playCast2"]').innerText(), /⏹ 停止林岚自述/);
    assert.equal(await p.locator(".guide-modes").evaluate((el) => el.open), true);
    await p.locator(".guide-modes").scrollIntoViewIfNeeded();
    await p.screenshot({ path: path.join(OUT, "g2-desk-cast-modes.png") });

    await p.locator('[data-id="close"]').click();
    await p.locator('[data-home-act="guide"]').click();
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    await settleFrames(p, 120);
    assert.match(await p.locator('[data-id="playWelcome"]').innerText(), /🔊 听林岚口述故事背景/);
    assert.match(await p.locator('[data-id="playCast2"]').innerText(), /▶ 听林岚自述/);
    console.log(`[World Guide Modal + 4 Voices + Modes] PASS: ${guideImg.length} images, ${deskHeadings} 1-line headings, scrollTop=0, audio=${JSON.stringify(audioStats)}`);

    // Close guide modal, click ▶ 新游戏 on Home Screen, and verify Story Background Intro modal
    await p.locator('[data-id="close"]').click();
    await p.locator("#homeScreen").waitFor({ state: "visible" });
    await p.locator("[data-home-new]").click();
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    await settleFrames(p, 240);
    const prolIntroText = await p.locator("dialog").innerText();
    assert.match(prolIntroText, /出任临湾港执政官 · 故事背景/);
    assert.match(prolIntroText, /老周/);
    assert.match(prolIntroText, /阿棠/);
    assert.match(prolIntroText, /无人码头/);
    const prolBannerInfo = await p.evaluate(() => {
      const img = document.querySelector("dialog .story-banner.intro-hero");
      return img ? { complete: img.complete, w: img.naturalWidth, h: img.naturalHeight } : null;
    });
    assert.deepEqual(prolBannerInfo, { complete: true, w: 960, h: 600 }, `Unexpected intro hero banner: ${JSON.stringify(prolBannerInfo)}`);
    await p.locator('[data-id="playWelcome"]').click();
    await settleFrames(p, 140);
    assert.match(await p.locator('[data-id="playWelcome"]').innerText(), /⏹ 停止背景口述/);
    assert.match(await p.locator("dialog [data-oral-sub]").innerText(), /清晨五点半/);
    await p.screenshot({ path: path.join(OUT, "p2-world-guide.png") });
    await p.locator('[data-id="close"]').click();
    await p.locator(".tutorial-coach").waitFor({ state: "visible" });
    await settleFrames(p, 260);
    assert.equal(await p.locator("main").getAttribute("data-coach-tile"), "6");
    assert.match(await p.locator(".tutorial-coach").innerText(), /新手引导 1\/5/);
    assert.ok(await p.locator('[data-id="suggest"].coach-pulse').count());
    // Toggle oral story inside coach card + live subtitle
    await p.locator('[data-id="coachStory"]').click();
    await settleFrames(p, 140);
    assert.match(await p.locator('[data-id="coachStory"]').innerText(), /⏹ 停止/);
    assert.match(await p.locator(".coach-oral-sub").innerText(), /清晨五点半/);
    await p.screenshot({ path: path.join(OUT, "p3-prologue-coach.png") });
    await p.locator('[data-id="coachStory"]').click();
    await settleFrames(p, 100);
    assert.match(await p.locator('[data-id="coachStory"]').innerText(), /🔊 听背景/);

    // Step 1 -> Step 2 (preview lot 6)
    await p.locator('[data-id="suggest"]').click();
    await settleFrames(p, 160);
    assert.match(await p.locator(".tutorial-coach").innerText(), /新手引导 2\/5/);
    assert.ok(await p.locator('[data-id="build"].coach-pulse').count());

    // Step 2 -> Step 3 (build)
    await p.locator('[data-id="build"]').click();
    await settleFrames(p, 160);
    assert.match(await p.locator(".tutorial-coach").innerText(), /新手引导 3\/5/);
    assert.ok(await p.locator('[data-id="next"].coach-pulse').count());

    // Step 3 -> Day 2 Step 4 (settle Day 1)
    await p.locator('[data-id="next"]').click();
    await p.locator('[data-id="close"]').click();
    await settleFrames(p, 180);
    assert.match(await p.locator(".tutorial-coach").innerText(), /新手引导 4\/5/);
    assert.ok(await p.locator('[data-id="k3"].coach-pulse').count());

    // Verify zero pollution in portsim-v1 save JSON
    const rawV1 = await p.evaluate(() => localStorage.getItem("portsim-v1"));
    assert.ok(rawV1);
    assert.doesNotMatch(rawV1, /skipPrologue|tutorial/i);

    // Verify skip & restart via pause menu
    await p.locator('[data-id="skipTutorial"]').click();
    await settleFrames(p, 120);
    assert.equal(await p.locator(".tutorial-coach").count(), 0);
    await p.locator('[data-id="pause"]').click();
    await p.locator('[data-id="restartTutorial"]').click();
    await settleFrames(p, 140);
    assert.equal(await p.locator(".tutorial-coach").count(), 1);
    console.log("[6-Day Coach] PASS: 1/5 -> 2/5 -> 3/5 -> 4/5 + skip/restart + clean save");

    // 2. 20-Day Standard Game (?mode=0&guide=1)
    await p.goto(HOME_URL + "?mode=0&guide=1");
    await p.locator("dialog[open]").waitFor({ state: "visible" });
    await settleFrames(p, 240);
    const introText = await p.locator("dialog").innerText();
    assert.match(introText, /出任临湾市执政官 · 主线简报/);
    assert.match(introText, /二十周委托/);
    assert.match(introText, /《摇篮协议》/);
    // Verify Standard Game intro welcome voice play -> close cutoff -> mute cutoff
    await p.locator('[data-cmd="playWelcome"]').click();
    await settleFrames(p, 120);
    assert.match(await p.locator('[data-cmd="playWelcome"]').innerText(), /⏹ 停止背景口述/);
    assert.match(await p.locator("dialog [data-oral-sub]").innerText(), /清晨五点半/);
    await p.locator('[data-cmd="close"]').last().click();
    await p.locator(".tutorial-coach").waitFor({ state: "visible" });
    await settleFrames(p, 200);
    await p.locator('[data-cmd="pause"]').click();
    await p.locator('[data-cmd="intro"]').click();
    await settleFrames(p, 120);
    assert.match(await p.locator('[data-cmd="playWelcome"]').innerText(), /🔊 听林岚口述故事背景/);
    await p.locator('[data-cmd="playWelcome"]').click();
    await settleFrames(p, 100);
    await p.locator('[data-cmd="close"]').last().click();
    // Also verify pause mute stops active voice
    await p.locator('[data-cmd="pause"]').click();
    await p.locator('dialog [data-cmd="worldGuide"]').click();
    await p.locator('[data-cmd="playWelcome"]').click();
    await settleFrames(p, 100);
    assert.match(await p.locator('[data-cmd="playWelcome"]').innerText(), /⏹ 停止背景口述/);
    await p.locator('[data-cmd="close"]').last().click();
    await p.locator('[data-cmd="pause"]').click();
    await p.locator('[data-cmd="audio"]').click();
    await p.locator('dialog [data-cmd="worldGuide"]').click();
    await p.locator('[data-cmd="playWelcome"]').click();
    await settleFrames(p, 100);
    assert.match(await p.locator('[data-cmd="playWelcome"]').innerText(), /🔊 听林岚口述故事背景/);
    await p.locator('[data-cmd="close"]').last().click();
    await p.locator('[data-cmd="pause"]').click();
    await p.locator('[data-cmd="audio"]').click();
    await p.locator('[data-cmd="close"]').last().click();
    await settleFrames(p, 180);
    assert.match(await p.locator(".tutorial-coach").innerText(), /执政引导 1\/4/);
    assert.equal(await p.locator("main").getAttribute("data-coach-tile"), "6");

    // Confirm 12 pins do not overlap left sidebar on widescreen
    const pinCheck = await p.evaluate(() => {
      const s = document.querySelector("section").getBoundingClientRect();
      return [...document.querySelectorAll("[data-tile]")].every((el) => {
        if (el.hidden) return true;
        const r = el.getBoundingClientRect();
        return r.left >= s.left - 2 && r.right <= s.right + 2 && r.top >= s.top - 2 && r.bottom <= s.bottom + 2;
      });
    });
    assert.ok(pinCheck, "Standard widescreen pins must stay clear of left sidebar");
    await p.screenshot({ path: path.join(OUT, "p4-standard-coach.png") });

    // Build Day 1 lot 6 -> coach advances to 2/4
    await p.locator('[data-tile="6"]').click();
    await p.locator('[data-cmd="preview0"]').click();
    await p.locator('[data-cmd="build"]').click();
    await settleFrames(p, 160);
    assert.match(await p.locator(".tutorial-coach").innerText(), /执政引导 2\/4/);
    const rawStd = await p.evaluate(() => localStorage.getItem("portsim-city-1-0"));
    assert.ok(rawStd);
    assert.doesNotMatch(rawStd, /skipStandard|tutorial/i);
    console.log("[20-Day Standard Coach] PASS: intro + 1/4 -> 2/4 + 12 pins clear + clean save");
    await ctx.close();

    // 3. Mobile 390x844 & 320x640 zero horizontal overflow & usable canvas height
    for (const [mw, mh] of [
      [390, 844],
      [320, 640],
    ]) {
      const mctx = await browser.newContext({
        viewport: { width: mw, height: mh },
        offline: true,
        reducedMotion: "reduce",
      });
      const mp = await mctx.newPage();
      mp.on("pageerror", (e) => errors.push(`m${mw} pageerror: ${e.message}`));

      await mp.goto(HOME_URL);
      await mp.locator("#homeScreen").waitFor({ state: "visible" });
      await settleFrames(mp, 160);
      await checkMobileOverflow(mp, `m${mw} home`);

      await mp.locator('[data-home-act="guide"]').click();
      await mp.locator("dialog[open]").waitFor({ state: "visible" });
      await settleFrames(mp, 140);
      await checkMobileOverflow(mp, `m${mw} guide-modal`);
      await checkGuideHeadingsSingleLine(mp, `m${mw} guide-modal`);
      if (mw === 390) await mp.screenshot({ path: path.join(OUT, "g3-m390-top.png") });
      await mp.locator(".guide-modes-summary").click();
      await settleFrames(mp, 120);
      await checkMobileOverflow(mp, `m${mw} guide-modal-expanded`);
      if (mw === 320) {
        await mp.locator(".guide-modes").scrollIntoViewIfNeeded();
        await mp.screenshot({ path: path.join(OUT, "g4-m320-expanded.png") });
      }

      await mp.locator('[data-id="close"]').click();
      await mp.locator("#homeScreen").waitFor({ state: "visible" });
      await mp.locator("[data-home-new]").click();
      await mp.locator("dialog[open]").waitFor({ state: "visible" });
      await settleFrames(mp, 160);
      await checkMobileOverflow(mp, `m${mw} prologue-intro`);
      await mp.locator('[data-id="close"]').click();
      await mp.locator(".tutorial-coach").waitFor({ state: "visible" });
      await settleFrames(mp, 180);
      const pm = await checkMobileOverflow(mp, `m${mw} prologue-coach`);
      assert.ok(
        pm.canvasH >= 165,
        `m${mw} prologue canvas too short: ${pm.canvasH}px`,
      );

      await mp.goto(HOME_URL + "?mode=0&guide=1");
      await mp.locator('[data-cmd="close"]').last().click();
      await mp.locator(".tutorial-coach").waitFor({ state: "visible" });
      await settleFrames(mp, 180);
      const sm = await checkMobileOverflow(mp, `m${mw} standard-coach`);
      assert.ok(
        sm.canvasH >= 165,
        `m${mw} standard canvas too short: ${sm.canvasH}px`,
      );
      console.log(
        `[Mobile ${mw}×${mh}] PASS: zero overflow, prologue canvas=${Math.round(pm.canvasH)}px, std canvas=${Math.round(sm.canvasH)}px`,
      );
      await mctx.close();
    }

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
dr.text((pad, 18), "《潮汐：临湾港》1.8.0-x1.29 · Retina 开场插画与周制时间尺度验收图", fill=(243, 235, 221), font=fnt(27, True))
dr.text((pad, 56), "02.png 压制 960×600 高清开场主图 · 六周序章 / 二十周标准局 · 重录百炼「二十周后」背景口述", fill=(158, 198, 206), font=fnt(17))

panels = [
    ("p1-home-brief.png", "1. 纯净极简主菜单（零背景冗余，实景海港完全敞开）"),
    ("p2-world-guide.png", "2. 新游戏故事背景 · 960×600 兔子包高清主图与实时口述"),
    ("p3-prologue-coach.png", "3. 六周序章 · 引导条内置「听背景」与实时字幕"),
    ("p4-standard-coach.png", "4. 二十周标准局 · 左栏非遮挡执政引导（全部 12 针零遮挡）"),
]
for idx, (fn, title) in enumerate(panels):
    r, c = idx // 2, idx % 2
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(17, True))
    src = Image.open(OUT / fn).convert("RGB")
    im.paste(src.resize((cw, ch), Image.Resampling.LANCZOS), (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)

out_path = OUT / "onboarding-tutorial-plate.png"
im.save(out_path, optimize=True)
print(f"Saved {out_path} ({im.size})")
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    fs.copyFileSync(
      path.join(OUT, "onboarding-tutorial-plate.png"),
      path.join(ART_DIR, "onboarding-tutorial-plate.png"),
    );
    const py2 = `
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

cw, ch = 760, 520
pad, gap, hdr_h, lbl_h = 28, 22, 86, 34
W = pad * 2 + cw * 2 + gap
H = hdr_h + pad + (lbl_h + ch + gap) * 2
im = Image.new("RGB", (W, H), (14, 24, 32))
dr = ImageDraw.Draw(im)
dr.text((pad, 18), "《潮汐：临湾港》1.8.0-x1.27 · 图解指南轻文字排版、六模式表与三户原声", fill=(243, 235, 221), font=fnt(25, True))
dr.text((pad, 56), "1280×800 / 390×844 / 320×640 零标题孤行零溢出 · 可折叠六航程对比表 · 老周/阿棠/林岚原声自述试听", fill=(158, 198, 206), font=fnt(16))

panels = [
    ("g1-desk-top.png", "1. 桌面 1280×800 指南顶部 · 单行主标题与欢迎导语（scrollTop=0）"),
    ("g2-desk-cast-modes.png", "2. 桌面 · 三户原声自述（互斥播停）与展开态六航程对比表"),
    ("g3-m390-top.png", "3. 手机 390×844 指南顶部 · 零孤行排版与自适应边距"),
    ("g4-m320-expanded.png", "4. 极限窄屏 320×640 · 展开六航程表与全宽按钮零溢出"),
]
for idx, (fn, title) in enumerate(panels):
    r, c = idx // 2, idx % 2
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(16, True))
    src = Image.open(OUT / fn).convert("RGB")
    if fn.startswith("g3-") or fn.startswith("g4-"):
        scale = ch / src.height
        nw = int(src.width * scale)
        res = src.resize((nw, ch), Image.Resampling.LANCZOS)
        bg = Image.new("RGB", (cw, ch), (18, 36, 48))
        bg.paste(res, ((cw - nw) // 2, 0))
        im.paste(bg, (x, y + lbl_h))
    else:
        im.paste(src.resize((cw, ch), Image.Resampling.LANCZOS), (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)

out2 = OUT / "world-guide-polish-plate.png"
im.save(out2, optimize=True)
print(f"Saved {out2} ({im.size})")
`;
    execFileSync("python3", ["-c", py2], { stdio: "inherit" });
    fs.copyFileSync(
      path.join(OUT, "world-guide-polish-plate.png"),
      path.join(ART_DIR, "world-guide-polish-plate.png"),
    );
    console.log("\nALL TUTORIAL & ONBOARDING E2E CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("TUTORIAL CHECK FAILED:", err);
  process.exit(1);
});
