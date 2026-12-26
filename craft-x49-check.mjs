#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E check for PortSim 1.8.0-x1.49 («建模拉到顶»):
 *  1. Asserts window.__PORTSIM_CRAFT_STATS__ ready, bytes <= 420000, 0-texture GLB mounted counts
 *  2. Asserts LandmarkStats invariants (lighthouseMounted, powerMounted, pavilionMounted) intact
 *  3. Verifies live "精模店面" <-> "原版方块" toggle swaps craft/landmarks/fleet cleanly
 *  4. Verifies ?craft=fail fallback renders cleanly with zero console/page/shader errors
 *  5. Captures 3x3 facilities plate (.sxs/craft-x49/facilities-plate.png)
 *     and 2x4 fleet + wards plate (.sxs/craft-x49/fleet-wards-plate.png)
 */
import { chromium } from "playwright-core";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { newCity } from "./society.ts";

const DIST = path.resolve("dist/index.html");
const BASE_URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/craft-x49");
mkdirSync(OUT, { recursive: true });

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
    const txt = m.text();
    if (
      m.type() === "error" ||
      (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(txt))
    ) {
      errors.push(`${tag} console(${m.type()}): ${txt}`);
    }
  });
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
  // 1. Prologue checks (LandmarkStats: lighthouse, power, pavilion + craft fleet/turbines)
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    attachGuards(page, errors, "prologue");
    await page.goto(BASE_URL);
    await page.waitForFunction(
      () =>
        window.__PORTSIM_CRAFT_STATS__?.status === "ready" &&
        window.__PORTSIM_LANDMARK_STATS__?.status === "ready" &&
        window.__PORTSIM_SHOP_STATS__?.status === "ready",
    );
    await settle(page, 300);
    const proStats = await page.evaluate(() => ({
      craft: window.__PORTSIM_CRAFT_STATS__,
      lm: window.__PORTSIM_LANDMARK_STATS__,
    }));
    console.log("PROLOGUE_STATS:", JSON.stringify(proStats));
    assert.equal(proStats.craft.status, "ready");
    assert.ok(proStats.craft.bytes <= 420000, `GLB too large: ${proStats.craft.bytes}`);
    assert.ok(proStats.craft.turbinesMounted >= 3, "Expected >= 3 turbine towers+rotors");
    assert.ok(proStats.craft.fleetMounted >= 3, "Expected cargo ship, sailboat, skiff mounted");
    assert.equal(proStats.lm.lighthouseMounted, true);
    assert.equal(proStats.lm.powerMounted, true);
    assert.equal(proStats.lm.pavilionMounted, true);

    // Hide UI for clean hero fleet close-ups
    await page.getByRole("button", { name: "观景模式", exact: true }).click();
    await page.addStyleTag({
      content: ".photo :is(aside,nav,.cinema,.suntime){opacity:0!important}",
    });
    await page.getByRole("button", { name: "切换光照", exact: true }).click();
    await page.getByRole("button", { name: "高画质", exact: true }).click();
    await page.getByRole("button", { name: "清晨", exact: true }).click();
    await page.getByRole("button", { name: "关闭光照设置", exact: true }).click();
    await settle(page, 300);

    // Capture full harbor hero shot (CargoShip at dock + lighthouse + turbines + sailboats)
    await page.screenshot({ path: path.join(OUT, "pro-hero.png") });
    // Pan gently toward SW dock / CargoShip + gantry crane + zoom in
    await page.mouse.move(640, 400);
    await page.mouse.down();
    await page.mouse.move(790, 260, { steps: 8 });
    await page.mouse.up();
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, -180);
      await page.waitForTimeout(45);
    }
    await settle(page, 280);
    await page.screenshot({ path: path.join(OUT, "pro-dock.png") });

    // Live toggle hd -> legacy -> hd verification!
    await page.getByRole("button", { name: "切换光照", exact: true }).click();
    await page.getByRole("button", { name: "原版方块", exact: true }).click();
    await settle(page, 350);
    const legStats = await page.evaluate(() => window.__PORTSIM_CRAFT_STATS__);
    console.log("LEGACY_TOGGLE:", JSON.stringify(legStats));
    assert.equal(legStats.status, "legacy");
    assert.equal(legStats.mode, "legacy");
    assert.equal(legStats.facilitiesMounted, 0);
    assert.equal(legStats.homesMounted, 0);
    assert.equal(legStats.powersMounted, 0);

    await page.getByRole("button", { name: "精模店面", exact: true }).click();
    await settle(page, 350);
    const backStats = await page.evaluate(() => window.__PORTSIM_CRAFT_STATS__);
    console.log("RESTORED_HD:", JSON.stringify(backStats));
    assert.equal(backStats.status, "ready");
    assert.equal(backStats.mode, "hd");

    await ctx.close();
  }

  // 2. City 4 wards + all 9 playable facilities (active + paused) + fleet/wards plate
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    attachGuards(page, errors, "city");
    await page.goto(BASE_URL + "?mode=0");

    // Populate all 4 wards with distinct sculpted facilities (k = 4..13)
    // Reserved lots: shops=1, power=3, home=8, port=10; buildable = 0,2,4,5,6,7,9,11
    const c = newCity(0, 42);
    // Ward 0 (旧港): all 8 buildable lots -> Univ(4), Hosp(5), Work(6), Apt(8), Coop(9), Inst(10), Fact(11), Crea(12)
    c.grid[0] = 4; c.grid[2] = 6; c.grid[4] = 8; c.grid[5] = 9;
    c.grid[6] = 10; c.grid[7] = 11; c.grid[9] = 5; c.grid[11] = 12;
    c.off[6] = true; // Pause Inst(10) on lot 6 to verify dimmed paused windows/status!
    // Ward 1 (学园湾): SupplyCoop(13), Univ(4), Inst(10), Crea(12) + upgraded power
    c.grid[12 + 0] = 13; c.grid[12 + 2] = 4; c.grid[12 + 4] = 10; c.grid[12 + 5] = 12;
    c.grid[12 + 3] = 3;
    // Ward 2 (南岸): Hosp(5), Coop(9), Apt(8), Crea(12) + upgraded power (keep lot 11 free for Landmark_Pavilion!)
    c.grid[24 + 0] = 5; c.grid[24 + 2] = 9; c.grid[24 + 4] = 8; c.grid[24 + 5] = 12;
    c.grid[24 + 3] = 3;
    // Ward 3 (东堤): Fact(11), Inst(10), Work(6), Apt(8) + upgraded Landmark_Power
    c.grid[36 + 0] = 11; c.grid[36 + 2] = 10; c.grid[36 + 4] = 6; c.grid[36 + 5] = 8;
    c.grid[36 + 3] = 3;

    await page.evaluate(
      (city) =>
        localStorage.setItem(
          "portsim-city-1-0",
          JSON.stringify({ c: city, area: 0, muted: true, undo: null }),
        ),
      c,
    );
    await page.reload();
    await page.waitForFunction(
      () =>
        window.__PORTSIM_CRAFT_STATS__?.status === "ready" &&
        window.__PORTSIM_LANDMARK_STATS__?.status === "ready",
    );
    await page.getByRole("button", { name: "观景模式", exact: true }).click();
    await page.addStyleTag({
      content: ".photo :is(aside,nav,.cinema,.suntime){opacity:0!important}",
    });
    await page.getByRole("button", { name: "切换光照", exact: true }).click();
    await page.getByRole("button", { name: "高画质", exact: true }).click();
    await page.getByRole("button", { name: "清晨", exact: true }).click();
    await page.getByRole("button", { name: "关闭光照设置", exact: true }).click();
    await settle(page, 350);

    const cityStats = await page.evaluate(() => ({
      craft: window.__PORTSIM_CRAFT_STATS__,
      lm: window.__PORTSIM_LANDMARK_STATS__,
    }));
    console.log("CITY_STATS:", JSON.stringify(cityStats));
    assert.ok(cityStats.craft.facilitiesMounted >= 20, `Expected >= 20 facilities across 4 wards, got ${cityStats.craft.facilitiesMounted}`);
    assert.equal(cityStats.craft.homesMounted, 4, "Expected 4 ward waterfront homes");
    assert.equal(cityStats.craft.powersMounted, 3, "Expected 3 ward craft power stations (area 0,1,2)");
    assert.equal(cityStats.craft.beaconsMounted, 3, "Expected 3 ward craft beacons (area 1,2,3)");
    assert.equal(cityStats.craft.turbinesMounted, 6, "Expected 3 turbine towers + 3 rotors");
    assert.equal(cityStats.lm.lighthouseMounted, true, "Ward 0 Lighthouse landmark intact");
    assert.equal(cityStats.lm.powerMounted, true, "Ward 3 Power landmark intact");
    assert.equal(cityStats.lm.pavilionMounted, true, "Ward 2 Pavilion landmark intact");

    // Capture all 4 wards in daylight
    for (let a = 0; a < 4; a++) {
      if (a > 0) {
        await page.getByRole("button", { name: "观景模式", exact: true }).click();
        await page.locator(`[data-cmd="area${a}"]`).last().click();
        await page.getByRole("button", { name: "观景模式", exact: true }).click();
      }
      await settle(page, 320);
      await page.screenshot({ path: path.join(OUT, `ward-${a}-day.png`) });
    }
    // Nighttime check on Ward 0 (verify warm windows + paused dark lot 6!)
    await page.getByRole("button", { name: "观景模式", exact: true }).click();
    await page.locator('[data-cmd="area0"]').last().click();
    await page.getByRole("button", { name: "观景模式", exact: true }).click();
    await page.getByRole("button", { name: "切换光照", exact: true }).click();
    await page.getByRole("button", { name: "夜晚", exact: true }).click();
    await page.getByRole("button", { name: "关闭光照设置", exact: true }).click();
    await settle(page, 320);
    await page.screenshot({ path: path.join(OUT, "ward-0-night.png") });

    // Birdseye view across all 4 sculpted wards + ferry + cross-sea bridge
    await page.getByRole("button", { name: "观景模式", exact: true }).click();
    await page.locator('[data-birdseye="1"]').click();
    await settle(page, 600);
    await page.getByRole("button", { name: "观景模式", exact: true }).click();
    await page.getByRole("button", { name: "切换光照", exact: true }).click();
    await page.getByRole("button", { name: "清晨", exact: true }).click();
    await page.getByRole("button", { name: "关闭光照设置", exact: true }).click();
    await settle(page, 350);
    await page.screenshot({ path: path.join(OUT, "bigmap-birdseye.png") });

    await ctx.close();
  }

  // 3. ?craft=fail fallback check
  {
    const ctx = await browser.newContext({
      viewport: { width: 960, height: 640 },
      offline: true,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    attachGuards(page, errors, "craftFail");
    await page.goto(BASE_URL + "?craft=fail");
    await settle(page, 400);
    const fStats = await page.evaluate(() => window.__PORTSIM_CRAFT_STATS__);
    console.log("CRAFT_FAIL_STATS:", JSON.stringify(fStats));
    assert.equal(fStats.status, "fallback");
    assert.equal(fStats.facilitiesMounted, 0);
    await ctx.close();
  }

  // Compose diagnostic plates via Pillow
  const py = `
from PIL import Image, ImageDraw
import os
out = ${JSON.stringify(OUT)}

def make_grid(items, cols, title, dst, tw=620, th=388):
    rows = (len(items) + cols - 1) // cols
    pad = 12
    im = Image.new("RGB", (cols*(tw+pad)+pad, rows*(th+30+pad)+54+pad), (236, 231, 224))
    dr = ImageDraw.Draw(im)
    dr.text((pad, 16), title, fill=(28, 42, 54))
    for i, (fn, label) in enumerate(items):
        p = os.path.join(out, fn)
        if not os.path.exists(p): continue
        tile = Image.open(p).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
        c, r = i % cols, i // cols
        x0 = pad + c*(tw+pad)
        y0 = 54 + pad + r*(th+30+pad)
        im.paste(tile, (x0, y0))
        dr.rectangle((x0, y0+th, x0+tw, y0+th+26), fill=(30, 46, 58))
        dr.text((x0+10, y0+th+6), label, fill=(255, 245, 226))
    im.save(os.path.join(out, dst))

make_grid([
    ("ward-0-day.png", "Ward 0 OldPort: Univ/Hosp/Work/Apt/Coop/Inst(paused)/Fact/Crea + Power0 + Home0"),
    ("ward-1-day.png", "Ward 1 Campus: SupplyCoop/Univ/Inst/Crea + Power1 + Beacon1 + Home1"),
    ("ward-2-day.png", "Ward 2 South: Hosp/Coop/Apt/Crea + Power2 + Beacon2 + Home2 + Resort Sails"),
    ("ward-3-day.png", "Ward 3 East: Fact/Inst/Work/Apt + Landmark_Power + Beacon3 + Home3 + Turbines"),
    ("ward-0-night.png", "Ward 0 Night: Warm Windows + Paused Inst Dark + Beacon"),
    ("pro-hero.png", "Prologue Hero: CargoShip + Sailboat + Skiff + Turbines + Lighthouse"),
], 2, "PortSim 1.8.0-x1.49 · Facilities & 4-Ward Sculpted Craft Verification", "facilities-plate.png")

make_grid([
    ("pro-hero.png", "Prologue Hero Fleet & Wind Farm"),
    ("pro-dock.png", "CargoShip Dock Alignment & Crane Close-Up"),
    ("bigmap-birdseye.png", "4-Ward Horseshoe Bay Birdseye + Ferry + Cross-Sea Bridge"),
    ("ward-0-night.png", "Ward 0 Night Warm/Cold Balance & Lot 6 Paused"),
], 2, "PortSim 1.8.0-x1.49 · Fleet, Dock Alignment & Horseshoe Bay Overview", "fleet-wards-plate.png")
print("Saved plates to", out)
`;
  const res = spawnSync("python3", ["-c", py], { encoding: "utf8" });
  if (res.status !== 0) throw new Error(res.stderr || res.stdout);
  console.log(res.stdout.trim());

  assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);
  console.log("CRAFT_X49_CHECK: PASS");
} finally {
  await browser.close();
}
