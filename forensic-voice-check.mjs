#!/usr/bin/env node
/**
 * End-to-end verification & 2x2 visual showcase plate generator for
 * PortSim 1.8.0-x1.16 (GDD 12.2/13.1 五次危机完整取证链 + 百炼 cosyvoice-v3-flash 原声证词).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { VOICE_CLIPS } from "./voices.ts";
import {
  newCity,
  duration,
  breakthrough,
  offers,
  issue,
  decide,
  settle,
  ratify,
} from "./society.ts";

const DIST = path.resolve("dist/index.html");
const BASE_URL = pathToFileURL(DIST).href + "?mode=0";
const OUT = path.resolve(".sxs/forensic-voice");
const ART_DIR = "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
fs.mkdirSync(OUT, { recursive: true });

function playToDay(targetDay, mutate) {
  let c = newCity(0, 137);
  while (c.day < targetDay && c.day <= duration(c)) {
    mutate?.(c);
    if (breakthrough(c)) c.tech.push(offers(c)[0]);
    const q = issue(c);
    if (q) c = decide(c, q.available ? 2 : 1);
    c = settle(c);
  }
  mutate?.(c);
  return c;
}

async function settleFrames(page, ms = 240) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

async function openSave(browser, save, W = 1280, H = 800, errors = [], label = "s") {
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    offline: true,
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(`${label} pageerror: ${e.message}`));
  p.on("console", (m) => {
    if (
      m.type() === "error" ||
      (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))
    ) {
      errors.push(`${label} console(${m.type()}): ${m.text()}`);
    }
  });
  await p.addInitScript(
    (payload) => {
      localStorage.setItem("portsim-city-1-0", JSON.stringify(payload));
    },
    { c: save, area: 0, muted: false, undo: null },
  );
  await p.goto(BASE_URL);
  await p.locator("canvas").waitFor({ state: "visible" });
  await settleFrames(p, 240);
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
      "--enable-unsafe-swiftshader=false",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  const errors = [];
  const click = (p, cmd) => p.locator(`[data-cmd="${cmd}"]`).last().click();
  const dlgText = (p) => p.locator("dialog").innerText();

  try {
    // 1. Day 11《十万份意见》+ 甲乙街电梯代办反例 + Voice decode & playback lifecycle
    const save11 = playToDay(11, (c) => {
      if (c.day === 1) {
        c.cash = 650;
        c.grid[3] = 3;
        c.grid[4] = 4;
        c.grid[6] = 6;
        c.laws[6] = true;
        c.laws[7] = true;
        c.contracts = [0, 0, 1];
      }
    });
    {
      const { ctx, p } = await openSave(browser, save11, 1280, 800, errors, "d11");
      // Decode all 6 MP3 data URIs inside real Chromium Web Audio API!
      const decoded = await p.evaluate(async (clips) => {
        const AC = window.AudioContext || window.webkitAudioContext;
        const ac = new AC();
        const out = [];
        for (const clip of clips) {
          const b64 = clip.dataUri.split(",")[1];
          const bin = atob(b64);
          const buf = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
          const ab = await ac.decodeAudioData(buf.buffer);
          const ch = ab.getChannelData(0);
          let peak = 0;
          for (let i = 0; i < ch.length; i++) {
            const v = Math.abs(ch[i]);
            if (v > peak) peak = v;
          }
          out.push({ id: clip.id, dur: Number(ab.duration.toFixed(2)), peak: Number(peak.toFixed(3)) });
        }
        await ac.close();
        return out;
      }, VOICE_CLIPS);
      for (const row of decoded) {
        assert.ok(row.dur >= 2.5 && row.peak > 0.05, `Bad decoded audio: ${JSON.stringify(row)}`);
      }
      console.log("[Audio Decode] PASS (6/6 Chromium MP3):", JSON.stringify(decoded));

      // Resolve Day 11 tech if waiting
      await click(p, "next");
      if (await p.locator('dialog [data-cmd^="tech"]').count()) {
        await p.locator('dialog [data-cmd^="tech"]').first().click();
        await click(p, "next");
      }
      const beforeCheck = await dlgText(p);
      assert.ok(!beforeCheck.includes("停在一楼"), "Must not spoil elevator before check");
      await click(p, "opinions");
      await click(p, "elevator");
      await click(p, "elevPolicy1");
      await settleFrames(p, 180);
      const d11Txt = await dlgText(p);
      assert.match(d11Txt, /18\.4 kWh\/日/);
      assert.match(d11Txt, /0\.2 kWh\/日/);
      assert.match(d11Txt, /停在一楼/);
      assert.match(d11Txt, /要求本人复核并排人工窗口/);

      // Play voice 1 -> active .dark chip -> click again stops -> replay & mute cuts off
      await click(p, "playVoice1");
      await settleFrames(p, 120);
      assert.match(await p.locator('[data-cmd="playVoice1"]').innerText(), /⏹ 停止原声/);
      await p.screenshot({ path: path.join(OUT, "p1-day11-elevator-voice.png") });
      await click(p, "playVoice1"); // toggle stop
      await settleFrames(p, 80);
      assert.match(await p.locator('[data-cmd="playVoice1"]').innerText(), /▶ 试听原声/);

      // Play voice 2 then close modal -> must stop cleanly
      await click(p, "playVoice2");
      await settleFrames(p, 80);
      assert.match(await p.locator('[data-cmd="playVoice2"]').innerText(), /⏹ 停止原声/);
      await click(p, "resolve2");
      await click(p, "next");
      const r12Txt = await dlgText(p);
      assert.match(r12Txt, /意见复核与电梯窗口/);
      console.log("[Day 11 + 12] PASS: opinions, elevator counter-example, voice toggle & stop");

      // Check 320x640 mobile overflow on Day 11 modal by opening dossier after checking
      await click(p, "dossier");
      await p.setViewportSize({ width: 320, height: 640 });
      await settleFrames(p, 180);
      const ovDos1 = await p.evaluate(() => {
        const d = document.querySelector("dialog");
        return { doc: document.documentElement.scrollWidth - window.innerWidth, dlg: d ? d.scrollWidth - d.clientWidth : 0 };
      });
      assert.ok(ovDos1.doc <= 1 && ovDos1.dlg <= 1, `d11 mobile dossier overflow ${JSON.stringify(ovDos1)}`);
      await ctx.close();
    }

    // 2. Day 17《不必上班的一代》+ Day 18 + Day 20 Pre-vote disclosure + Post-vote Trestle + 5-Volume Dossier
    const save17 = playToDay(17, (c) => {
      if (c.day === 1) {
        c.cash = 650;
        c.grid[3] = 3;
        c.grid[4] = 4;
        c.grid[6] = 6;
        c.laws[6] = true;
        c.laws[7] = true;
        c.laws[9] = true;
        c.contracts = [0, 0, 1];
      }
      if (c.day === 8) {
        c.dossier = { ...c.dossier, day8RosterChecked: true };
      }
      if (c.day === 11) {
        c.dossier = {
          ...c.dossier,
          day11OpinionsChecked: true,
          day11ElevatorChecked: true,
          elevatorPolicy: "recheck_window",
        };
      }
      if (c.day === 14) {
        c.investigated = true;
        c.dossier = {
          ...c.dossier,
          day14MeterChecked: true,
          day14KeeperAsked: true,
          protocol: "override",
        };
      }
    });
    {
      const { ctx, p } = await openSave(browser, save17, 1280, 800, errors, "d17");
      await click(p, "next");
      const raw17 = await dlgText(p);
      assert.ok(!raw17.includes("19:30–21:00"), "Must not spoil overlap before check");
      await click(p, "training");
      await click(p, "trainPolicy1");
      await settleFrames(p, 180);
      const d17Txt = await dlgText(p);
      assert.match(d17Txt, /19:30–21:00 观影双倍奖励时段/);
      assert.match(d17Txt, /已错开补贴时段排晚间实操班/);
      await p.screenshot({ path: path.join(OUT, "p2-day17-training.png") });
      await click(p, "resolve2");
      await click(p, "next");
      assert.match(await dlgText(p), /维修栈桥实操/);

      // Mobile 320x640 check on Day 18 follow-up + dossier
      await click(p, "dossier");
      await settleFrames(p, 180);
      const dosTxt = await dlgText(p);
      for (const vol of ["卷一", "卷二", "卷三", "卷四", "卷五"]) {
        assert.ok(dosTxt.includes(vol), `Missing ${vol} in 5-volume dossier`);
      }
      await p.screenshot({ path: path.join(OUT, "p3-dossier-five-vol.png") });
      await p.setViewportSize({ width: 320, height: 640 });
      await settleFrames(p, 180);
      const ovDos = await p.evaluate(() => {
        const d = document.querySelector("dialog");
        return { doc: document.documentElement.scrollWidth - window.innerWidth, dlg: d ? d.scrollWidth - d.clientWidth : 0 };
      });
      assert.ok(ovDos.doc <= 1 && ovDos.dlg <= 1, `5-vol dossier 320 overflow ${JSON.stringify(ovDos)}`);
      await p.screenshot({ path: path.join(OUT, "p4-mobile-320-dossier.png") });

      // Mute button (via pause menu) & dialog-close immediately stop active voice playback!
      await p.setViewportSize({ width: 1280, height: 800 });
      await click(p, "playVoice4");
      await settleFrames(p, 80);
      assert.match(await p.locator('[data-cmd="playVoice4"]').innerText(), /⏹ 停止原声/);
      await click(p, "close");
      await click(p, "pause");
      await click(p, "audio"); // mute
      await click(p, "close");
      await click(p, "log");
      await click(p, "dossier");
      assert.match(await p.locator('[data-cmd="playVoice4"]').innerText(), /▶ 试听原声/);
      await click(p, "close");
      await click(p, "pause");
      await click(p, "audio"); // unmute
      await click(p, "close");

      // Advance to Day 20 referendum -> verify pre-vote disclosure & post-vote Maintenance Trestle note
      for (let d = 18; d <= 20; d++) {
        await click(p, "next");
        if (d < 20) await click(p, "close");
      }
      assert.match(await dlgText(p), /公投前核验披露 · 十万份意见/);
      await click(p, "end1");
      await click(p, "epilogue");
      assert.match(await dlgText(p), /公投次周回访 · 维修栈桥值班/);
      console.log("[Day 17/18/20 + Post-Vote Trestle + 5-Vol Dossier] PASS");
      await ctx.close();
    }

    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);

    // Compose 2x2 showcase plate
    const py = `
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
def fnt(sz, bold=False):
    f = ImageFont.truetype(FONT, sz)
    if bold and hasattr(f, "set_variation_by_name"):
        try: f.set_variation_by_name("Bold")
        except Exception: pass
    return f

pad, gap, hdr, lbl = 24, 18, 84, 30
cw, ch = 680, 480
W = pad * 2 + cw * 2 + gap
H = hdr + pad + (lbl + ch + gap) * 2
im = Image.new("RGB", (W, H), (15, 24, 33))
dr = ImageDraw.Draw(im)
dr.text((pad, 16), "《潮汐：临湾港》1.8.0-x1.16 · 五次危机完整取证链与百炼 cosyvoice-v3-flash 原声", fill=(243, 235, 221), font=fnt(25, True))
dr.text((pad, 52), "GDD 12.2 甲乙街电梯代办反例 · 13.1 第 11/17 天取证 · 6 段 24kHz 20k 去静音 MP3（增量 +158.7 KiB）· 320×640 零溢出", fill=(158, 198, 206), font=fnt(15))

cards = [
    ("${path.join(OUT, "p1-day11-elevator-voice.png")}", "1. 第 11 天《十万份意见》· 甲乙街电梯反例与播放中状态", False),
    ("${path.join(OUT, "p2-day17-training.png")}", "2. 第 17 天《不必上班的一代》· 观影撞期核查与错峰排期", False),
    ("${path.join(OUT, "p3-dossier-five-vol.png")}", "3. 《谁能停机》五卷完整卷宗 · 离线原声证词统一入口", False),
    ("${path.join(OUT, "p4-mobile-320-dossier.png")}", "4. 手机竖屏 320×640 · 五卷卷宗与原声条零溢出", True),
]
for i, (fp, title, is_mob) in enumerate(cards):
    r, c = i // 2, i % 2
    x = pad + c * (cw + gap)
    y = hdr + r * (lbl + ch + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(16, True))
    src = Image.open(fp).convert("RGB")
    if is_mob:
        sc = ch / src.height
        nw = int(src.width * sc)
        bg = Image.new("RGB", (cw, ch), (20, 32, 42))
        bg.paste(src.resize((nw, ch), Image.Resampling.LANCZOS), ((cw - nw) // 2, 0))
        im.paste(bg, (x, y + lbl))
    else:
        left = max(0, (src.width - 700) // 2)
        im.paste(src.crop((left, 18, left + 700, min(src.height, 560))).resize((cw, ch), Image.Resampling.LANCZOS), (x, y + lbl))
    dr.rectangle([x, y + lbl, x + cw, y + lbl + ch], outline=(58, 86, 106), width=2)

out_p = Path("${path.join(OUT, "forensic-voice-plate.png")}")
im.save(out_p, optimize=True)
im.save(Path("${path.join(ART_DIR, "forensic-voice-plate.png")}"), optimize=True)
print("Saved", out_p, im.size)
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    console.log("\nALL FORENSIC CHAIN + BAILIAN VOICE CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("FORENSIC VOICE CHECK FAILED:", err);
  process.exit(1);
});
