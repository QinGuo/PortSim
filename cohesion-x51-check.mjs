#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E check for PortSim 1.8.0-x1.51 (Milestone A):
 *  1. Diegetic 3D .field-spot markers appear in Act II+ (kiosk, slipway, relay, clash, evidence)
 *  2. Clicking spots smoothly focuses camera & opens non-modal #fieldHudCard (dialog[open] === 0)
 *  3. In-place actions work without full-screen modal interruption (fieldFoundryRoute, fieldKioskAct, fieldClash2, applyRemedy)
 *  4. Responsive overflow <= 1 at 1280x800, 390x844, 320x640
 *  5. Captures 2x2 showcase plate .sxs/cohesion-x51/cohesion-x51-plate.png
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { newCity } from "./society.ts";

const DIST = path.resolve("dist/index.html");
const BASE_URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/cohesion-x51");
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

async function settle(page, ms = 260) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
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

  // Seed Act II Week 14 city with active clash, foundry, kiosk & §12.3 evidences
  const c = newCity(0, 42);
  c.day = 14;
  c.cash = 320;
  c.ai = 3;
  c.grid[6] = 0;
  c.grid[5] = 5;
  c.grid[7] = 6;
  c.grid[3] = 3;
  c.lost[0] = true;
  c.contracts = [1, 1, 0];
  c.civic.activeClash = "night_compute_vs_clinic";

  await p.goto(BASE_URL + "?mode=0");
  await p.evaluate(
    (city) =>
      localStorage.setItem(
        "portsim-city-1-0",
        JSON.stringify({ c: city, area: 0, muted: true, undo: null }),
      ),
    c,
  );
  await p.reload();
  await p.locator(".field-spot").first().waitFor({ state: "visible" });
  await settle(p, 260);

  // 1. Capture overview with live .field-spot badges
  const spotCount = await p.locator(".field-spot").count();
  assert.ok(spotCount >= 2 && spotCount <= 3, `Expected 2..3 field spots, got ${spotCount}`);
  await p.screenshot({ path: path.join(OUT, "1-field-spots.png") });

  // 2. Click clash field spot -> non-modal #fieldHudCard -> resolve synth in-place
  await p.locator('.field-spot[data-arg="clash"]').click();
  await p.locator("#fieldHudCard").waitFor({ state: "visible" });
  assert.equal(await p.locator("dialog[open]").count(), 0, "Field HUD must remain non-modal");
  await p.screenshot({ path: path.join(OUT, "2-clash-hud.png") });
  await p.locator('#fieldHudCard [data-cmd="fieldClash2"]').click();
  await settle(p, 200);
  const afterClash = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
  assert.equal(afterClash.civic.activeClash, null);
  assert.equal(afterClash.civic.youthTrust, 66);

  // 3. Reset camera to ward overview, then click kiosk field spot -> inspect meter in-place
  await p.locator('aside [title="回到全景"]').click();
  await settle(p, 260);
  await p.locator('.field-spot[data-arg="kiosk"]').click();
  await p.locator('#fieldHudCard[data-spot="kiosk"]').waitFor({ state: "visible" });
  await p.locator('#fieldHudCard [data-cmd="fieldKioskAct"][data-arg="check"]').click();
  await settle(p, 180);
  await p.screenshot({ path: path.join(OUT, "3-kiosk-hud.png") });
  const afterKiosk = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
  assert.equal(afterKiosk.dossier.day14MeterChecked, true);

  // 4. Reset camera to ward overview, then click slipway field spot -> toggle apprentice route
  await p.locator('#fieldHudCard [data-cmd="closeFieldHud"]').click();
  await p.locator('aside [title="回到全景"]').click();
  await settle(p, 260);
  await p.locator('.field-spot[data-arg="slipway"]').click();
  await p.locator('#fieldHudCard[data-spot="slipway"]').waitFor({ state: "visible" });
  await p.locator('#fieldHudCard [data-cmd="fieldFoundryRoute"][data-arg="2"]').click();
  await settle(p, 180);
  await p.screenshot({ path: path.join(OUT, "4-slipway-hud.png") });
  const afterSlip = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
  assert.equal(afterSlip.foundry.route, "apprentice");

  // 5. Responsive overflow check at 1280x800, 390x844, 320x640
  for (const [w, h] of [[1280, 800], [390, 844], [320, 640]]) {
    await p.setViewportSize({ width: w, height: h });
    await settle(p, 160);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(ov <= 1, `${w}x${h} overflow with #fieldHudCard: ${ov}`);
  }
  await p.locator('#fieldHudCard [data-cmd="closeFieldHud"]').click();
  await ctx.close();

  // Stitch 2x2 plate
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
cw, ch = 640, 400
pad, gap, hdr_h, lbl_h = 20, 16, 68, 30
im = Image.new("RGB", (pad * 2 + cw * 2 + gap, hdr_h + pad + (lbl_h + ch + gap) * 2), (16, 28, 36))
dr = ImageDraw.Draw(im)
dr.text((pad, 14), "《潮汐：临湾港》1.8.0-x1.51 · Milestone A 3D 现场化交互与跨系统咬合", fill=(244, 236, 222), font=fnt(22, True))
dr.text((pad, 44), "三幕渐进节奏 · 非模态 #fieldHudCard · 配电室/船坞/海缆/对质 3D 直点 · GDD §12.3 长期证物", fill=(154, 198, 206), font=fnt(15))
panels = [
    ("1-field-spots.png", "1. 第二/三幕 3D 场景直点锚标（限 3 枚防遮挡）"),
    ("2-clash-hud.png", "2. 街头对质非模态浮卡 · 原地裁决不弹窗"),
    ("3-kiosk-hud.png", "3. 配电室封条现场取证 · 一键比对电表差值"),
    ("4-slipway-hud.png", "4. 学徒船坞现场浮卡 · 路线直切与跨系统咬合"),
]
for idx, (fn, label) in enumerate(panels):
    r, c = divmod(idx, 2)
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), label, fill=(116, 206, 202), font=fnt(15, True))
    src = Image.open(OUT / fn).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
    im.paste(src, (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)
out_p = OUT / "cohesion-x51-plate.png"
im.save(out_p, optimize=True)
print("Saved", out_p, im.size)
`;
  execFileSync("python3", ["-c", py], { stdio: "inherit" });
  assert.deepEqual(errors, [], `Errors:\n${errors.join("\n")}`);
  console.log("ALL x1.51 MILESTONE A COHESION CHECKS PASSED.");
} finally {
  await browser.close();
}
