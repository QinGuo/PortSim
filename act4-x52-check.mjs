#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E check for PortSim 1.8.0-x1.52 (Milestone B):
 *  1. Ratify end3 (分区共存) at Week 20 -> verify result still has 委托达成 & startAct4
 *  2. Enter Act IV (day 21), verify __PORTSIM_ACT4_3D__ Dual-Grid split + FerryGate + Bird's-Eye rings
 *  3. Play Weeks 21-26 resolving Week 22 & Week 25 crises, toggling dual-grid levers
 *  4. Reach act4Result finale modal, launch 《多年后：小满归港》 & scrub slider 0 -> 500 -> 1000
 *  5. Verify 1280x800, 390x844, 320x640 overflow <= 1 & stitch 2x3 plate .sxs/act4-x52/act4-x52-plate.png
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { construct, decide, newCity, offers, settle } from "./society.ts";

const DIST = path.resolve("dist/index.html");
const BASE_URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/act4-x52");
fs.mkdirSync(OUT, { recursive: true });

function makeLaunchArgs() {
  return [
    "--window-position=-2400,-2400",
    "--enable-gpu",
    "--ignore-gpu-blocklist",
    "--use-gl=angle",
    "--use-angle=gl",
    "--enable-unsafe-swiftshader=false",
  ];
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

function makeReadyVoteCity() {
  let c = construct(newCity(0, 42), 6, 0);
  for (let day = 1; day <= 20; day++) {
    if (day === 2) {
      c = construct(c, 10, 2);
      c.levels[0] = 8;
      c.levels[4] = 4;
      c.laws[3] = true;
      c.laws[7] = true;
      c.laws[8] = true;
    }
    if (day === 3) c.contracts[1] = 2;
    if ([3, 7, 11, 15].includes(day)) c.tech.push(offers(c)[0]);
    if (day === 3) c = construct(c, 3, 3);
    if (day === 5) c = construct(c, 12 + 3, 3);
    if (day === 6) c = construct(c, 12 + 6, 0);
    if (day === 7) c = construct(c, 12 + 5, 5);
    if ([4, 8, 11, 14, 17].includes(day)) {
      if (day === 14) c.investigated = true;
      c = decide(c, day === 17 ? 0 : 2);
    }
    c = settle(c);
  }
  return c;
}

const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: makeLaunchArgs(),
});
const errors = [];

try {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    offline: true,
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" || (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(t))) {
      errors.push(`console(${m.type()}): ${t}`);
    }
  });

  const voteCity = makeReadyVoteCity();
  await p.goto(BASE_URL + "?mode=0");
  await p.evaluate(
    (c) =>
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({ c, area: 0, muted: true, undo: null }),
      ),
    voteCity,
  );
  await p.reload();
  await p.locator('[data-cmd="end3"]').waitFor({ state: "visible" });

  // 1. Ratify split coexistence -> result shows 委托达成 & startAct4
  await p.locator('[data-cmd="end3"]').click();
  await settleFrames(p, 200);
  const resTxt = await p.locator("dialog").innerText();
  assert.match(resTxt, /委托达成/);
  assert.match(resTxt, /开启第四幕/);
  await p.screenshot({ path: path.join(OUT, "1-w20-result-cta.png") });

  // 2. Start Act IV -> verify 3D Dual-Grid split + FerryGate + Bird's-Eye rings
  await p.locator('[data-cmd="startAct4"]').click();
  await settleFrames(p, 300);
  const a4Info = await p.evaluate(() => ({
    st: JSON.parse(localStorage.getItem("portsim-city-1-0")).c,
    vis: window.__PORTSIM_ACT4_3D__,
  }));
  assert.equal(a4Info.st.day, 21);
  assert.equal(a4Info.vis.active, true);
  assert.equal(a4Info.vis.gateVisible, true);
  assert.equal(a4Info.vis.custodyWards.length, 2);

  // Open Tactical Dock Tab 0 and toggle monthly pass subsidy + power transfer
  await p.locator("aside [data-tactical-dock]").click();
  await p.locator('[data-cmd="act4Pass"]').click();
  await p.locator('[data-cmd="act4Transfer"][data-arg="-1"]').click();
  await settleFrames(p, 200);
  await p.screenshot({ path: path.join(OUT, "2-act4-dock-levers.png") });
  await p.locator('#sandboxDeck .dock-close').click();

  // Bird's-Eye dual-grid bay rings
  await p.locator("aside [data-birdseye]").click();
  await settleFrames(p, 380);
  await p.screenshot({ path: path.join(OUT, "3-act4-birdseye-dualgrid.png") });
  await p.locator("aside [data-birdseye]").click();
  await settleFrames(p, 240);

  // 3. Play Weeks 21-26 (resolving Week 22 & Week 25 crises)
  for (let d = 21; d <= 26; d++) {
    if (d === 22 || d === 25) {
      await p.locator('[data-cmd="next"]').click();
      await p.locator('[data-cmd="resolve2"]').waitFor({ state: "visible" });
      if (d === 22) await p.screenshot({ path: path.join(OUT, "4-act4-week22-crisis.png") });
      await p.locator('[data-cmd="resolve2"]').click();
      await settleFrames(p, 160);
    }
    await p.locator('[data-cmd="next"]').click();
    await settleFrames(p, 160);
    if (d < 26) {
      await p.locator('[data-cmd="close"]').last().click();
      await settleFrames(p, 120);
    }
  }
  await p.locator('[data-cmd="xiaomanWalk"]').waitFor({ state: "visible" });
  const a4EndTxt = await p.locator("dialog").innerText();
  assert.match(a4EndTxt, /第四幕终章/);
  await p.screenshot({ path: path.join(OUT, "5-act4-finale-result.png") });

  // 4. Launch 《多年后：小满归港》 & scrub range slider
  await p.locator('[data-cmd="xiaomanWalk"]').click();
  await p.locator("#xiaomanMemoryCard").waitFor({ state: "visible" });
  await settleFrames(p, 220);
  const step0 = await p.locator("#xiaomanMemoryCard").getAttribute("data-step");
  assert.equal(step0, "1");

  await p.locator(".walk-console input[type='range']").fill("230");
  await p.locator(".walk-console input[type='range']").dispatchEvent("input");
  await settleFrames(p, 180);
  const stepMid = await p.locator("#xiaomanMemoryCard").getAttribute("data-step");
  assert.ok(stepMid === "2" || stepMid === "3", `Expected step 2 or 3 at 230, got ${stepMid}`);

  await p.locator(".walk-console input[type='range']").fill("1000");
  await p.locator(".walk-console input[type='range']").dispatchEvent("input");
  await settleFrames(p, 220);
  const stepEnd = await p.locator("#xiaomanMemoryCard").getAttribute("data-step");
  assert.equal(stepEnd, "4");
  await p.screenshot({ path: path.join(OUT, "6-xiaoman-return.png") });

  // 5. Responsive overflow check at 1280x800, 390x844, 320x640
  for (const [w, h] of [[1280, 800], [390, 844], [320, 640]]) {
    await p.setViewportSize({ width: w, height: h });
    await settleFrames(p, 160);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(ov <= 1, `${w}x${h} overflow on Xiao Man return: ${ov}`);
  }
  await ctx.close();

  // Stitch 2x3 showcase plate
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
cw, ch = 620, 388
pad, gap, hdr_h, lbl_h = 20, 16, 68, 30
im = Image.new("RGB", (pad * 2 + cw * 3 + gap * 2, hdr_h + pad + (lbl_h + ch + gap) * 2), (16, 28, 36))
dr = ImageDraw.Draw(im)
dr.text((pad, 14), "《潮汐：临湾港》1.8.0-x1.52 · Milestone B 第四幕《潮汐之后》与小满归港", fill=(244, 236, 222), font=fnt(23, True))
dr.text((pad, 44), "第 21–26 周四种可玩后日谈体制 · 双电网物理裂变 3D 光环与渡口闸机 · 《多年后：小满归港》互动尾声", fill=(154, 198, 206), font=fnt(15))
panels = [
    ("1-w20-result-cta.png", "1. 第 20 周公投结局 · 开启第四幕主入口"),
    ("2-act4-dock-levers.png", "2. 战术直控舱 · 双网购电与互通月票补贴"),
    ("3-act4-birdseye-dualgrid.png", "3. 环湾鸟瞰 · 淡青托管区 / 暖黄自治区光环"),
    ("4-act4-week22-crisis.png", "4. 第四幕第 22 周危机 · 渡轮月票互认"),
    ("5-act4-finale-result.png", "5. 第四幕终章答卷 · 一湾双网渡轮相通"),
    ("6-xiaoman-return.png", "6. 多年后：小满归港 · 阿棠窗口兔子包"),
]
for idx, (fn, label) in enumerate(panels):
    r, c = divmod(idx, 3)
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), label, fill=(116, 206, 202), font=fnt(15, True))
    src = Image.open(OUT / fn).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
    im.paste(src, (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)
out_p = OUT / "act4-x52-plate.png"
im.save(out_p, optimize=True)
print("Saved", out_p, im.size)
`;
  execFileSync("python3", ["-c", py], { stdio: "inherit" });
  assert.deepEqual(errors, [], `Errors:\n${errors.join("\n")}`);
  console.log("ALL x1.52 MILESTONE B ACT IV CHECKS PASSED.");
} finally {
  await browser.close();
}
