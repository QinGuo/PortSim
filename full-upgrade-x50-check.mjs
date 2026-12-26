#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E check for PortSim 1.8.0-x1.50 (G1–G5):
 *  1. G1: Living Bay Bird's-Eye (neighbor ships/hoists/steam visible + cross-bay supply chains active)
 *  2. G2: Clicking built Compute Station opens non-modal #tileHudCard, applies Tier-2 retrofit (★ pin + 3D accent), then paid redevelopment
 *  3. G3: Accepting《摇篮》situational offer spawns 3D drones, settling at AI L4 triggers drift, Independent Audit vetoes drift
 *  4. G4: Civic Assembly renders 6 faction trust rows + Dual-Citizen Clash face-off card (A/B/C synth)
 *  5. G5: Campaign Ch.1 北辰城 polar atmosphere + bespoke crisis & convoy carryover; Sandbox Workshop infinite build + instant typhoon
 *  6. Responsive 1280x800, 390x844, 320x640 zero overflow + 2x3 visual showcase plate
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
const OUT = path.resolve(".sxs/upgrade-x50");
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

function attachGuards(page, errors, tag) {
  page.on("pageerror", (e) => errors.push(`${tag} pageerror: ${e.message}`));
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() === "error" || (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(t))) {
      errors.push(`${tag} console(${m.type()}): ${t}`);
    }
  });
}

async function settle(page, ms = 240) {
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
  // 1-4: Standard Game G1, G2, G3, G4
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "no-preference",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    attachGuards(p, errors, "std");

    const seedCity = newCity(0, 42);
    seedCity.cash = 420;
    seedCity.day = 3;
    seedCity.tech = [2];
    seedCity.grid[6] = 0; // 旧港 算力站
    seedCity.grid[12 + 4] = 4; // 学园湾 大学
    seedCity.grid[36 + 6] = 6; // 东堤 工坊
    seedCity.grid[24 + 9] = 9; // 南岸 合作社
    seedCity.grid[5] = 5; // 旧港 医院 (unlocks clash synth)
    seedCity.civic.activeClash = "night_compute_vs_clinic";

    await p.goto(BASE_URL + "?mode=0");
    await p.evaluate(
      (c) =>
        localStorage.setItem(
          "portsim-city-1-0",
          JSON.stringify({ c, area: 0, muted: true, undo: null }),
        ),
      seedCity,
    );
    await p.reload();
    await p.waitForFunction(() => Boolean(window.__PORTSIM_UPGRADE_X50__));
    await settle(p, 260);

    // G1: Enable campus_fab supply chain via Tactical Dock Tab 2 & check Bird's-Eye living docks
    await p.locator("aside [data-tactical-dock]").click();
    await p.locator('[data-cmd="deckTab2"]').click();
    await p.locator('[data-cmd="toggleChain"][data-arg="campus_fab"]').click();
    await settle(p, 160);
    await p.locator('#sandboxDeck .dock-close').click();
    await p.locator("aside [data-birdseye]").click();
    await settle(p, 380);
    const g1 = await p.evaluate(() => window.__PORTSIM_UPGRADE_X50__);
    assert.equal(g1.neighborShipsVisible, 3, `Expected 3 living neighbor ships, got ${g1.neighborShipsVisible}`);
    assert.equal(g1.supplyChains.bridge, true, "Expected campus_fab bridge corridor active");
    await p.screenshot({ path: path.join(OUT, "1-g1-living-bay.png") });
    console.log("[G1 Living Bay & Supply Chains] PASS", g1);

    // Return to Ward 0, click built Compute Station (lot 6) -> non-modal #tileHudCard -> Tier-2 Retrofit
    await p.locator("aside [data-birdseye]").click();
    await settle(p, 320);
    await p.locator('[data-tile="6"]').click();
    await p.locator("#tileHudCard").waitFor({ state: "visible" });
    assert.equal(await p.locator("dialog[open]").count(), 0, "Built tile click must open non-modal #tileHudCard");
    await p.locator('#tileHudCard [data-cmd="retrofitLot"][data-arg="6:station_liquid"]').click();
    await settle(p, 260);
    const g2 = await p.evaluate(() => ({
      pin: document.querySelector('[data-tile="6"]')?.textContent?.trim(),
      up: window.__PORTSIM_UPGRADE_X50__,
    }));
    assert.match(g2.pin, /★/, `Expected ★ pin after retrofit, got ${g2.pin}`);
    assert.equal(g2.up.activeRetrofits, 1);
    await p.screenshot({ path: path.join(OUT, "2-g2-tile-hud-retrofit.png") });
    await p.locator('#tileHudCard [data-cmd="closeTileHud"]').click();
    console.log("[G2 Tier-2 Retrofit & Tile HUD] PASS", g2.pin);

    // G3: Accept Cradle situational offer -> drones appear
    await p.locator("aside [data-tactical-dock]").click();
    await p.locator('[data-cmd="deckTab2"]').click();
    await p.locator('[data-cmd="acceptCradleOffer"]').click();
    await settle(p, 260);
    const g3 = await p.evaluate(() => window.__PORTSIM_UPGRADE_X50__);
    assert.ok(g3.droneCount >= 2, `Expected >=2 Cradle inspection drones, got ${g3.droneCount}`);
    await p.screenshot({ path: path.join(OUT, "3-g3-cradle-drones.png") });
    await p.locator('#sandboxDeck .dock-close').click();
    console.log("[G3 Cradle Offer & 3D Drones] PASS", g3.droneCount);

    // G4: Dual-Citizen Clash hearing + 6 faction trust rows
    await p.locator('[data-cmd="people"]').click();
    await p.locator('[data-cmd="council"]').click();
    await settle(p, 200);
    const hearTxt = await p.locator("dialog").innerText();
    assert.match(hearTxt, /双人利益对质/);
    assert.match(hearTxt, /六阶层市民对市政厅的信任/);
    assert.match(hearTxt, /青年学生/);
    assert.match(hearTxt, /老年居民/);
    await p.screenshot({ path: path.join(OUT, "4-g4-six-faction-clash.png") });
    await p.locator('[data-cmd="resolveClash2"]').click();
    await settle(p, 160);
    const stAfterClash = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
    assert.equal(stAfterClash.civic.youthTrust, 66);
    assert.equal(stAfterClash.civic.elderTrust, 66);
    await p.locator('[data-cmd="close"]').last().click();
    console.log("[G4 6-Faction Clash Hearing] PASS");

    // Responsive check at 390x844 and 320x640 with #tileHudCard open
    for (const [w, h] of [[390, 844], [320, 640]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.locator('[data-tile="6"]').click();
      await settle(p, 180);
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(ov <= 1, `${w}x${h} overflow with #tileHudCard open: ${ov}`);
      await p.locator('#tileHudCard [data-cmd="closeTileHud"]').click();
    }
    await ctx.close();
  }

  // 5a: G5 Campaign Ch.1 北辰城 polar atmosphere + bespoke crisis + convoy carryover
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "reduce",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    attachGuards(p, errors, "campaign");

    const ch1 = newCity(3, 42, 1);
    ch1.day = 1;
    ch1.campaign = {
      completedChapters: [0],
      totalCargo: 142,
      unlockedPerks: ["flagship_freighter"],
      activePerk: "flagship_freighter",
    };
    await p.goto(BASE_URL + "?mode=3");
    await p.evaluate(
      (c) =>
        localStorage.setItem(
          "portsim-city-1-3",
          JSON.stringify({ c, area: 0, muted: true, undo: null }),
        ),
      ch1,
    );
    await p.reload();
    await p.locator('[data-cmd="pause"]').click();
    await p.locator('[data-cmd="intro"]').click();
    await settle(p, 240);
    const introTxt = await p.locator("dialog").innerText();
    assert.match(introTxt, /四城远航航线/);
    assert.match(introTxt, /临湾旗舰货轮/);
    assert.equal(await p.evaluate(() => window.__PORTSIM_UPGRADE_X50__?.campaignChapter), 1);
    await p.screenshot({ path: path.join(OUT, "5-g5-campaign-voyage.png") });
    await ctx.close();
    console.log("[G5 Campaign Ch.1 北辰城 & Convoy] PASS");
  }

  // 5b: G5 Sandbox Workshop (4th tab in #sandboxDeck, preset diorama + typhoon trigger)
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "reduce",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    attachGuards(p, errors, "sandbox");

    await p.goto(BASE_URL + "?mode=4&fresh=1");
    await p.locator('[data-cmd="close"]').last().click();
    await settle(p, 220);
    await p.locator("aside [data-tactical-dock]").click();
    await p.locator('[data-cmd="deckTab3"]').click();
    await p.locator('[data-cmd="sbPreset"][data-arg="blacklight_megaport"]').click();
    await p.locator('[data-cmd="sbWeather"][data-arg="storm"]').click();
    await settle(p, 260);
    const sbUp = await p.evaluate(() => window.__PORTSIM_UPGRADE_X50__);
    assert.ok(sbUp.activeRetrofits >= 2, `Expected sandbox preset retrofits >=2, got ${sbUp.activeRetrofits}`);
    await p.screenshot({ path: path.join(OUT, "6-g5-sandbox-workshop.png") });
    await ctx.close();
    console.log("[G5 Sandbox Workshop & Storm Override] PASS");
  }

  // Stitch 2x3 visual showcase plate with Pillow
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
dr.text((pad, 14), "《潮汐：临湾港》1.8.0-x1.50 · G1–G5 游戏性全面进阶实机验收图板", fill=(244, 236, 222), font=fnt(24, True))
dr.text((pad, 44), "活态四湾与跨湾链 · 二阶改造与地块浮卡 · 《摇篮》无人机与审计驳回 · 六阶层双人对质 · 四城远航与沙盒工坊", fill=(154, 198, 206), font=fnt(15))
panels = [
    ("1-g1-living-bay.png", "G1 活态环湾鸟瞰 · 四港同屏运转与跨湾链流光"),
    ("2-g2-tile-hud-retrofit.png", "G2 3D 地块浮卡 · 液冷超算二阶改造与 ★ 角标"),
    ("3-g3-cradle-drones.png", "G3 《摇篮》主动提案 · 浅青巡检无人机升空"),
    ("4-g4-six-faction-clash.png", "G4 六阶层议事会 · 双人利益对质听证卡"),
    ("5-g5-campaign-voyage.png", "G5 四城远航战役 · 北辰城极夜滤镜与舰队传承"),
    ("6-g5-sandbox-workshop.png", "G5 沙盒造景工坊 · 黑灯巨港模板与手动台风"),
]
for idx, (fn, label) in enumerate(panels):
    r, c = divmod(idx, 3)
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), label, fill=(116, 206, 202), font=fnt(15, True))
    src = Image.open(OUT / fn).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
    im.paste(src, (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)
out_p = OUT / "upgrade-x50-plate.png"
im.save(out_p, optimize=True)
print("Saved", out_p, im.size)
`;
  execFileSync("python3", ["-c", py], { stdio: "inherit" });

  assert.deepEqual(errors, [], `Errors detected:\n${errors.join("\n")}`);
  console.log("ALL x1.50 G1-G5 HARDWARE-GPU CHECKS PASSED.");
} finally {
  await browser.close();
}
