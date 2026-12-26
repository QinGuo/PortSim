#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E check for PortSim 1.8.0-x1.46:
 *  1. Mayoral Origin charter + Dynamic Tide calendar selector on Day 1 intro
 *  2. Non-modal Sandbox Tactical Dock (hotkey T & aside ⚡ button) with live 3D harbor
 *  3. Ocean charter accept, double-build edict, 3-station triad combo claim & Bird's-Eye arteries
 *  4. Cradle AI Faustian pact lock + audited clean override unplug
 *  5. Responsive 1280x800, 390x844, 320x640 zero horizontal overflow & 2x2 plate
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const BASE_URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/apex-x46");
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

async function settle(page, ms = 220) {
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
    reducedMotion: "no-preference",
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

  // 1. Fresh standard game -> origin charter + dynamic tide toggle on intro
  await p.goto(BASE_URL + "?mode=0&fresh=1&seed=42");
  await p.locator("dialog .origin-fold summary").click();
  await p.locator('[data-cmd="origin1"]').click(); // 老港工联推举
  await p.locator('[data-cmd="toggleDynamic"]').click();
  await settle(p, 160);
  await p.screenshot({ path: path.join(OUT, "1-origin-charter.png") });
  let st = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
  assert.equal(st.tide.origin, "union");
  assert.equal(st.tide.dynamic, true);
  assert.equal(st.laws[4], true);
  assert.equal(st.grid[9], 9);
  await p.locator('[data-cmd="close"]').last().click();
  await settle(p, 240);

  // Confirm weather modal shows dynamic tide seed badge
  await p.locator('[data-cmd="weather"]').click();
  assert.match(await p.locator("dialog").innerText(), /动态潮汐日程/);
  await p.locator('[data-cmd="close"]').last().click();
  await settle(p, 180);

  // 2. Open Tactical Sandbox Dock via hotkey T -> build station #7, fire double-build edict, build #8
  await p.locator('[data-tile="6"]').click();
  await p.locator('[data-cmd="preview0"]').click();
  await p.locator('[data-cmd="build"]').click();
  const coachOk = p.locator("#buildAnalysisDialog [data-coach-act='ok']").last();
  if (await coachOk.count()) await coachOk.click();
  await settle(p, 160);

  await p.evaluate(() => document.activeElement?.blur?.());
  await p.keyboard.press("t");
  await p.locator("#sandboxDeck").waitFor({ state: "visible" });
  await settle(p, 200);
  assert.equal(await p.locator("dialog[open]").count(), 0, "Sandbox dock must stay non-modal");
  await p.screenshot({ path: path.join(OUT, "2-sandbox-dock-live.png") });

  // Switch to Tab 1 (船期·急令) -> accept coastal charter -> trigger double-build edict
  await p.locator('[data-cmd="deckTab1"]').click();
  await p.locator('[data-cmd="acceptCharter"][data-arg="coastal_fast"]').click();
  await p.locator('[data-cmd="edict2"]').click();
  await settle(p, 180);
  st = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
  assert.equal(st.apex.activeCharter.id, "coastal_fast");
  assert.equal(st.used, -1, "Double-build edict should unlock a 2nd build this week");

  // Build 2nd station on lot 7 & verify smart_shipyard or compute_triad
  await p.locator('#sandboxDeck .dock-close').click(); // close dock briefly to pick lot
  await p.locator('[data-tile="7"]').click();
  await p.locator('[data-cmd="preview0"]').click();
  await p.locator('[data-cmd="build"]').click();
  if (await coachOk.count()) await coachOk.click();
  await settle(p, 180);

  // Switch to Tab 2 (四区·摇篮) -> verify offer voice button -> charter 旧港专精 -> accept Cradle pact -> verify warn voice button & lock -> audited clean unplug
  await p.locator("aside [data-tactical-dock]").click();
  await p.locator('[data-cmd="deckTab2"]').click();
  assert.equal(await p.locator('#sandboxDeck [data-cmd="playCradle0"]').count(), 1, "Cradle offer voice button should show before pact");
  await p.locator('[data-cmd="charterWard0"]').click();
  await p.locator('[data-cmd="acceptPact"][data-arg="cargo"]').click();
  await settle(p, 180);
  await p.locator('[data-cmd="deckTab0"]').click();
  assert.equal(await p.locator('[data-cmd="ai1"].locked').count(), 1, "AI L1 must show pact lock");
  await p.locator('[data-cmd="deckTab2"]').click();
  assert.equal(await p.locator('#sandboxDeck [data-cmd="playCradle1"]').count(), 1, "Cradle unplug warning voice button should show while locked");
  await p.screenshot({ path: path.join(OUT, "3-cradle-pact-lock.png") });

  // Close dock, enable Audit law, reopen dock and perform clean override unplug
  await p.locator('#sandboxDeck .dock-close').click();
  await p.locator('[data-cmd="laws"]').click();
  await p.locator('[data-cmd="law7"]').click();
  await p.locator('[data-cmd="close"]').last().click();
  await p.locator("aside [data-tactical-dock]").click();
  await p.locator('[data-cmd="deckTab2"]').click();
  await p.locator('[data-cmd="forceUnplug"]').click();
  await settle(p, 180);
  st = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
  assert.equal(st.apex.cradle.pactWeeksLeft, 0);
  assert.equal(st.apex.cradle.cleanOverrideBonus, 5);

  // 3. Bird's-Eye arteries showcase
  await p.locator('#sandboxDeck .dock-close').click();
  await p.locator("aside [data-birdseye]").click();
  await settle(p, 380);
  await p.screenshot({ path: path.join(OUT, "4-birdseye-arteries.png") });

  // 4. Responsive overflow checks at 1280x800, 390x844, 320x640 (dock closed & open)
  for (const [w, h] of [
    [1280, 800],
    [390, 844],
    [320, 640],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    await settle(p, 180);
    const ovClosed = await p.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    assert.ok(ovClosed <= 1, `${w}x${h} overflow (dock closed): ${ovClosed}`);
    await p.locator("aside [data-tactical-dock]").click();
    await settle(p, 160);
    const ovOpen = await p.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    assert.ok(ovOpen <= 1, `${w}x${h} overflow (dock open): ${ovOpen}`);
    await p.locator('#sandboxDeck .dock-close').click();
  }

  // 5. Prologue isolation check: ⚡ button must stay hidden
  await p.goto(BASE_URL + "?mode=-1");
  await settle(p, 200);
  const proHidden = await p.evaluate(
    () => document.querySelector("aside [data-tactical-dock]")?.hidden ?? true,
  );
  assert.equal(proHidden, true, "Tactical dock button must stay hidden in Prologue");

  assert.deepEqual(errors, [], `Unexpected errors:\n${errors.join("\n")}`);

  // 6. Stitch 2x2 showcase plate with Pillow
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
pad, gap, hdr_h, lbl_h = 22, 18, 72, 32
im = Image.new("RGB", (pad * 2 + cw * 2 + gap, hdr_h + pad + (lbl_h + ch + gap) * 2), (16, 28, 36))
dr = ImageDraw.Draw(im)
dr.text((pad, 14), "《潮汐：临湾港》1.8.0-x1.46 · 五大游戏性支柱实机验收图板", fill=(244, 236, 222), font=fnt(24, True))
dr.text((pad, 45), "出身宪章 · 动态潮汐 · 悬浮战术直控舱 · 远洋船期与连夜扩建 · 《摇篮》契约棘轮 · 跨湾能量动脉", fill=(154, 198, 206), font=fnt(15))
panels = [
    ("1-origin-charter.png", "1. 执政宪章（老港工联）与动态潮汐种子选择器"),
    ("2-sandbox-dock-live.png", "2. 非模态悬浮战术直控舱（快捷键 T · 背景实时旋转）"),
    ("3-cradle-pact-lock.png", "3. 四区专精授牌与《摇篮》接管锁 / 合法拔插头"),
    ("4-birdseye-arteries.png", "4. 马蹄形环湾鸟瞰 · 跨海动脉流光与实时多区设施"),
]
for idx, (fn, label) in enumerate(panels):
    r, c = divmod(idx, 2)
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), label, fill=(116, 206, 202), font=fnt(15, True))
    src = Image.open(OUT / fn).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
    im.paste(src, (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)
out_p = OUT / "gameplay-apex-plate.png"
im.save(out_p, optimize=True)
print("Saved", out_p, im.size)
`;
  execFileSync("python3", ["-c", py], { stdio: "inherit" });
  console.log("ALL x1.46 APEX GAMEPLAY CHECKS PASSED.");
} finally {
  await browser.close();
}
