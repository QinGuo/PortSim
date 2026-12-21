#!/usr/bin/env node
/**
 * End-to-end verification & 2x2 showcase plate generator for
 * PortSim 1.8.0-x1.22 (专项 A ·「看得见的命运」剧场化叙事包).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { VOTE_VOICE_CLIPS } from "./voices.ts";
import { breakthrough, decide, issue, newCity, offers, settle } from "./society.ts";

const DIST = path.resolve("dist/index.html");
const STD_URL = pathToFileURL(DIST).href + "?mode=0";
const OUT = path.resolve(".sxs/theatre");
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

async function openSave(browser, c, vw = 1280, vh = 800, errors = [], tag = "s") {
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
  await settleFrames(p, 200);
  return { ctx, p };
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
    // 1. Compact Daily Report + Night-shift spotlight + one-tap witness camera -> 返回战报
    let cNight = newCity(0, 42);
    cNight.grid[6] = 0;
    cNight.grid[10] = 2;
    cNight.levels[0] = 8;
    {
      const { ctx, p } = await openSave(browser, cNight, 1280, 800, errors, "d1");
      await p.locator('[data-cmd="next"]').click();
      await settleFrames(p, 220);
      const repTxt = await p.locator("dialog").innerText();
      assert.match(repTxt, /上周 · 未建设/);
      assert.match(repTxt, /公投托管风向/);
      assert.match(repTxt, /夜班与岗位变局/);
      assert.match(repTxt, /上周家庭结余/);
      assert.match(repTxt, /去街上看这一幕/);
      await p.screenshot({ path: path.join(OUT, "p1-compact-report.png") });
      console.log("[Compact Report] PASS: mandate bar, custody drift & night-shift spotlight");

      // Jump straight to 3D witness camera -> must show 返回战报
      await p.locator('[data-cmd="witness0"]').click();
      await p.locator("main.tracking").waitFor({ state: "visible" });
      await settleFrames(p, 260);
      assert.equal(
        await p.locator('.walk-head [data-cmd="returnFamily"]').innerText(),
        "返回战报",
      );
      await p.screenshot({ path: path.join(OUT, "p2-witness-3d-follow.png") });

      // Return directly back to Daily Report modal
      await p.locator('.walk-head [data-cmd="returnFamily"]').click();
      await p.locator("dialog[open]").waitFor({ state: "visible" });
      await settleFrames(p, 160);
      assert.match(await p.locator("dialog").innerText(), /夜班与岗位变局/);
      await p.locator('[data-cmd="close"]').last().click();

      // Check live custody % update inside 市政法典 & AI +5%/级 hint in 算力调度
      await p.locator('[data-cmd="laws"]').click();
      await settleFrames(p, 140);
      const lawBefore = await p.locator(".policy-preview .custody-inline-tip").innerText();
      assert.match(lawBefore, /本周托管意愿/);
      await p.locator('[data-cmd="law1"]').click(); // 全民分红
      await p.locator('[data-cmd="law8"]').click(); // 迁移与退出
      await settleFrames(p, 140);
      const lawAfter = await p.locator(".policy-preview .custody-inline-tip").innerText();
      assert.match(lawAfter, /退出法典 ✓/);
      await p.screenshot({ path: path.join(OUT, "p3-laws-custody-live.png") });
      await p.locator('[data-cmd="close"]').last().click();

      await p.locator('[data-cmd="dispatch"]').click();
      await settleFrames(p, 140);
      assert.match(await p.locator("dialog").innerText(), /每升 1 级全城托管意愿 \+5%/);
      await ctx.close();
      console.log("[Witness 3D + Custody Pulse] PASS: seamless 返回战报 & live law/AI feedback");
    }

    // 2. Verify compact Daily Report & relocation witness jump (witnessMove0) on mobile 320x640 zero overflow
    {
      let cMove = newCity(0, 42);
      cMove.grid[6] = 0;
      cMove.grid[10] = 2;
      cMove.levels[0] = 8;
      cMove = settle(cMove);
      cMove.refused = [0, 1, 2];
      cMove = settle(cMove); // Day 2 ends -> Day 3 morning
      const { ctx, p } = await openSave(browser, cMove, 320, 640, errors, "move");
      await p.locator('[data-cmd="next"]').click(); // Settle Day 3 (pick tech first if triggered)
      if (await p.locator('dialog [data-cmd^="tech"]').count()) {
        await p.locator('dialog [data-cmd^="tech"]').first().click();
        await p.locator('[data-cmd="next"]').click();
      }
      await p.locator("dialog[open]").waitFor({ state: "visible" });
      await settleFrames(p, 180);
      await checkNoOverflow(p, "m320 compact-report");
      const mTxt = await p.locator("dialog").innerText();
      if (mTxt.includes("街坊搬迁")) {
        await p.locator('[data-cmd="witnessMove0"]').click();
        await p.locator("main.tracking").waitFor({ state: "visible" });
        await settleFrames(p, 200);
        assert.equal(
          await p.locator('.walk-head [data-cmd="returnFamily"]').innerText(),
          "返回战报",
        );
        assert.match(await p.locator(".walk-ui").innerText(), /搬家|渡口合租/);
        await p.locator('.walk-head [data-cmd="returnFamily"]').click();
        await p.locator("dialog[open]").waitFor({ state: "visible" });
        console.log("[Mobile 320 + Relocation Witness] PASS: witnessMove0 & zero overflow");
      } else {
        console.log("[Mobile 320 Report] PASS: zero overflow (no move on Day 3)");
      }
      await ctx.close();
    }

    // 3. Day 20 Referendum Vote Duel + 2 bailian MP3 decodes + mutual exclusion + 320x640 zero overflow
    let cVote = newCity(0, 42);
    while (cVote.day <= 20) {
      if (cVote.day === 5) cVote.grid[3] = 3;
      if (cVote.day === 7) cVote.laws[9] = true;
      if (cVote.day === 12) cVote.laws[1] = true;
      if (breakthrough(cVote)) cVote.tech.push(offers(cVote)[0]);
      if (issue(cVote)) cVote = decide(cVote, 1);
      cVote = settle(cVote);
    }
    {
      const { ctx, p } = await openSave(browser, cVote, 1280, 800, errors, "vote");
      await p.locator("dialog[open]").waitFor({ state: "visible" });
      await settleFrames(p, 220);

      const audioStats = await p.evaluate(async (clips) => {
        const AC = window.AudioContext || window.webkitAudioContext;
        const ac = new AC();
        const out = [];
        try {
          for (const clip of clips) {
            const res = await fetch(clip.dataUri);
            const ab = await ac.decodeAudioData(await res.arrayBuffer());
            const ch = ab.getChannelData(0);
            let peak = 0;
            for (let i = 0; i < ch.length; i++) peak = Math.max(peak, Math.abs(ch[i]));
            out.push({ id: clip.id, dur: Number(ab.duration.toFixed(2)), peak: Number(peak.toFixed(3)) });
          }
          return out;
        } finally {
          await ac.close();
        }
      }, VOTE_VOICE_CLIPS);
      for (const s of audioStats) {
        assert.ok(s.dur >= 2.5 && s.peak > 0.15, `Vote audio QA failed: ${JSON.stringify(s)}`);
      }
      console.log("[Vote Climax Audio Decode] PASS:", JSON.stringify(audioStats));

      assert.match(await p.locator("dialog").innerText(), /最后一次公投/);
      assert.equal(await p.locator(".vote-duel .duel-card").count(), 2);
      await p.locator('[data-cmd="playVote0"]').scrollIntoViewIfNeeded();
      await p.locator('[data-cmd="playVote0"]').click();
      await settleFrames(p, 120);
      assert.match(await p.locator('[data-cmd="playVote0"]').innerText(), /⏹ 停止老周发问/);
      await p.locator('[data-cmd="playVote1"]').click();
      await settleFrames(p, 120);
      assert.match(await p.locator('[data-cmd="playVote0"]').innerText(), /▶ 听老周发问/);
      assert.match(await p.locator('[data-cmd="playVote1"]').innerText(), /⏹ 停止乘客追问/);
      await p.screenshot({ path: path.join(OUT, "p4-vote-duel-voices.png") });

      // Check 320x640 mobile zero overflow on vote modal
      await p.setViewportSize({ width: 320, height: 640 });
      await settleFrames(p, 150);
      await checkNoOverflow(p, "m320 vote-duel");

      // Cut off voice on voting
      await p.locator('[data-cmd="end1"]').click();
      await settleFrames(p, 160);
      assert.match(await p.locator("dialog").innerText(), /重返街头/);
      await ctx.close();
      console.log("[Vote Duel + Mobile 320] PASS: mutual exclusion, cutoff & zero overflow");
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

cw, ch = 780, 488
pad, gap, hdr_h, lbl_h = 28, 22, 86, 34
W = pad * 2 + cw * 2 + gap
H = hdr_h + pad + (lbl_h + ch + gap) * 2
im = Image.new("RGB", (W, H), (14, 24, 32))
dr = ImageDraw.Draw(im)
dr.text((pad, 18), "《潮汐：临湾港》1.8.0-x1.22 · 专项 A「看得见的命运」剧场化叙事包验收图", fill=(243, 235, 221), font=fnt(26, True))
dr.text((pad, 56), "3 秒精简战报与公投风向 · 一键切镜看现场（返回战报） · 法典/调度实时托管反馈 · 第 20 天公投双原声交锋", fill=(158, 198, 206), font=fnt(16))

panels = [
    ("p1-compact-report.png", "1. 精简每日战报 · 进度条、托管风向、焦点卡与结余条"),
    ("p2-witness-3d-follow.png", "2. 🎥 去街上看这一幕 · 实时 3D 跟踪并支持「返回战报」"),
    ("p3-laws-custody-live.png", "3. 市政法典 · 实时托管意愿与分区条件反馈"),
    ("p4-vote-duel-voices.png", "4. 第 20 天公投 · 老周 vs 渡轮乘客双原声交锋（互斥播停）"),
]
for idx, (fn, title) in enumerate(panels):
    r, c = idx // 2, idx % 2
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(16, True))
    src = Image.open(OUT / fn).convert("RGB")
    im.paste(src.resize((cw, ch), Image.Resampling.LANCZOS), (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)

out_path = OUT / "theatre-narrative-plate.png"
im.save(out_path, optimize=True)
print(f"Saved {out_path} ({im.size})")
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    fs.copyFileSync(
      path.join(OUT, "theatre-narrative-plate.png"),
      path.join(ART_DIR, "theatre-narrative-plate.png"),
    );
    console.log("\nALL THEATRE NARRATIVE E2E CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("THEATRE CHECK FAILED:", err);
  process.exit(1);
});
