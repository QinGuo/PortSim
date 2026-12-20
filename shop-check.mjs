#!/usr/bin/env node
/**
 * Dedicated automated acceptance suite for Phase 3 Task A: Ah Tang's Corner Breakfast Shop GLB.
 * Verifies GLB load/decode, required anchors, 3-tier LODs, open/closed/reopen & night coupling,
 * UI toggle ("精模店面" vs "原版方块") without mutating saves, simulated failure fallback (?shop=fail),
 * undo/restart, and Standard Game cross-district switching (no duplicate/overlapping instances).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";

const distUrl = pathToFileURL(path.resolve("dist/index.html")).href;

const REQUIRED_NODES = [
  "AhTangShop_Root",
  "Shop_LOD0",
  "Shop_LOD1",
  "Shop_LOD2",
  "RollerShutter_Pivot",
  "Awning_Pivot",
  "Interior_Light_Anchor",
  "Lantern_L",
  "Lantern_R",
  "ServiceCounter_Anchor",
  "RoofChimney_Steam",
  "Basket_Steam",
  "Props_OpenOnly",
  "Queue_Slot_0",
  "Queue_Slot_1",
  "Queue_Slot_2",
  "Queue_Slot_3",
];

async function waitShopStatus(page, target = null) {
  return page.evaluate(async (expected) => {
    for (let i = 0; i < 60; i++) {
      const st = window.__PORTSIM_SHOP_STATS__;
      if (st && (expected ? st.status === expected : st.status !== "loading")) return st;
      await new Promise((r) => setTimeout(r, 25));
    }
    return window.__PORTSIM_SHOP_STATS__;
  }, target);
}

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

try {
  // 1. Happy path: GLB load, anchors, LOD switching, open -> closed -> reopen, toggle, save isolation
  const p = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    offline: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(`console: ${m.text()}`);
  });

  await p.goto(distUrl);
  await p.locator("[data-tile]").first().waitFor({ state: "attached" });
  const initStats = await waitShopStatus(p, "ready");
  console.log("GLB loaded:", {
    status: initStats.status,
    bytes: initStats.bytes,
    decodeMs: initStats.decodeMs,
    instances: initStats.instances,
    lodOverview: initStats.lod,
  });
  assert.equal(initStats.status, "ready");
  assert.equal(initStats.mode, "hd");
  assert.equal(initStats.instances, 1);
  assert.equal(initStats.open, true);
  assert.equal(initStats.shutterScaleY, 0.05);
  assert.equal(initStats.propsVisible, false, "Open-only small props should cull at overview LOD2");
  assert.equal(initStats.lod, 2, "Overview zoom=1 at balanced quality should use LOD2");
  for (const req of REQUIRED_NODES) {
    assert.ok(initStats.nodes.includes(req), `Missing required GLB node: ${req}`);
  }

  // Test LOD transitions via zoom buttons
  await p.getByLabel("放大", { exact: true }).click();
  await p.waitForTimeout(80);
  let st = await p.evaluate(() => window.__PORTSIM_SHOP_STATS__);
  assert.equal(st.lod, 1, `Expected LOD1 at zoom~1.35, got ${st.lod}`);
  assert.equal(st.propsVisible, true, "Open-only props should appear at LOD1");
  await p.getByLabel("放大", { exact: true }).click();
  await p.getByLabel("放大", { exact: true }).click();
  await p.waitForTimeout(80);
  st = await p.evaluate(() => window.__PORTSIM_SHOP_STATS__);
  assert.equal(st.lod, 0, `Expected LOD0 at high zoom, got ${st.lod}`);
  console.log("LOD transitions verified: 2 -> 1 -> 0");

  // Toggle "原版方块" <-> "精模店面" without mutating portsim-v1 save
  const saveBefore = await p.evaluate(() => localStorage.getItem("portsim-v1"));
  await p.getByLabel("切换光照", { exact: true }).click();
  await p.locator(".lighting .models button").filter({ hasText: "原版方块" }).click();
  await p.waitForTimeout(80);
  st = await p.evaluate(() => window.__PORTSIM_SHOP_STATS__);
  assert.equal(st.mode, "legacy");
  assert.equal(st.instances, 0);
  assert.equal(await p.evaluate(() => localStorage.getItem("portsim-v1")), saveBefore);
  await p.locator(".lighting .models button").filter({ hasText: "精模店面" }).click();
  await p.waitForTimeout(80);
  st = await p.evaluate(() => window.__PORTSIM_SHOP_STATS__);
  assert.equal(st.mode, "hd");
  assert.equal(st.instances, 1);
  assert.equal(await p.evaluate(() => localStorage.getItem("portsim-v1")), saveBefore);
  await p.getByLabel("关闭光照设置", { exact: true }).click();
  console.log("UI toggle verified (原版方块 <-> 精模店面, save untouched)");

  // Drive real challenge gameplay: Day 1 station -> Day 2 automated dock (2 stores CLOSED) -> Night check -> Day 3 market (3 stores REOPENED)
  await p.locator('[data-id="suggest"]').click();
  await p.locator('[data-id="build"]').click();
  await p.locator('[data-id="undo"]').click();
  await p.locator('[data-id="suggest"]').click();
  await p.locator('[data-id="build"]').click();
  await p.locator('[data-id="next"]').click();
  await p.locator('[data-id="close"]').click();
  await p.locator('[data-id="k2"]').click();
  await p.locator('[data-id="build"]').click();
  await p.waitForTimeout(120);
  st = await p.evaluate(() => window.__PORTSIM_SHOP_STATS__);
  assert.equal(st.open, false, "Shop j=2 must close when automated dock drops stores to 2");
  assert.equal(st.shutterScaleY, 1);
  assert.equal(st.propsVisible, false);
  assert.equal(st.emissiveInterior, 0);
  assert.equal(st.emissiveLantern, 0);
  // Check closed shop remains 100% dark at Night 22:00
  await p.getByLabel("切换光照", { exact: true }).click();
  await p.locator(".lighting .moments button").filter({ hasText: "夜晚" }).click();
  await p.getByLabel("关闭光照设置", { exact: true }).click();
  await p.waitForTimeout(80);
  st = await p.evaluate(() => window.__PORTSIM_SHOP_STATS__);
  assert.equal(st.emissiveInterior, 0, "Closed shop interior must stay dark at night");
  assert.equal(st.emissiveLantern, 0, "Closed shop lanterns must stay dark at night");
  // End Day 2 -> Day 3 select节能冷却 -> build market at tile 4 -> stores=3 -> j=2 reopens!
  await p.locator('[data-id="next"]').click();
  await p.locator('[data-id="t2"]').click();
  await p.locator('[data-id="k1"]').click();
  await p.locator('[data-tile="4"]').click();
  await p.locator('[data-id="build"]').click();
  await p.waitForTimeout(120);
  st = await p.evaluate(() => window.__PORTSIM_SHOP_STATS__);
  assert.equal(st.open, true, "Shop j=2 must reopen when market lifts stores back to 3");
  assert.equal(st.emissiveInterior > 0, true, "Reopened shop must glow warmly at night");
  assert.equal(st.emissiveLantern > 0, true, "Reopened shop lanterns must glow warmly at night");
  assert.equal(st.instances, 1);
  console.log("State machine verified: 4-open -> 2-closed (night dark) -> 3-reopened (night lit)");

  // Restart resets cleanly with 1 instance
  await p.locator('[data-id="pause"]').click();
  await p.locator('[data-id="restart"]').click();
  await p.locator('[data-id="reset"]').click();
  await p.waitForTimeout(100);
  st = await p.evaluate(() => window.__PORTSIM_SHOP_STATS__);
  assert.equal(st.open, true);
  assert.equal(st.instances, 1);
  assert.deepEqual(errors, []);
  await p.close();

  // 2. Standard Game cross-district switching: never duplicate/overlap AhTangCornerShop
  const pStd = await browser.newPage({
    viewport: { width: 960, height: 640 },
    offline: true,
    reducedMotion: "reduce",
  });
  const errorsStd = [];
  pStd.on("pageerror", (e) => errorsStd.push(`pageerror: ${e.message}`));
  pStd.on("console", (m) => {
    if (m.type() === "error") errorsStd.push(`console: ${m.text()}`);
  });
  await pStd.goto(distUrl + "?mode=0");
  await pStd.locator("[data-tile]").first().waitFor({ state: "attached" });
  if (await pStd.locator("dialog[open]").count()) {
    await pStd.locator('[data-cmd="close"]').last().click();
  }
  await waitShopStatus(pStd, "ready");
  for (const area of [1, 2, 3, 0]) {
    await pStd.locator(`[data-cmd="area${area}"]`).click();
    await pStd.waitForTimeout(80);
    const stdSt = await pStd.evaluate(() => window.__PORTSIM_SHOP_STATS__);
    assert.equal(stdSt.instances, 1, `Expected 1 hero shop instance in area ${area}`);
  }
  assert.deepEqual(errorsStd, []);
  await pStd.close();
  console.log("Standard game cross-district switching verified (1 instance, zero overlap)");

  // 3. Simulated GLB load failure (?shop=fail): seamless fallback, zero pageerror, playable!
  const pFail = await browser.newPage({
    viewport: { width: 390, height: 844 },
    offline: true,
    reducedMotion: "reduce",
  });
  const failPageErrors = [];
  pFail.on("pageerror", (e) => failPageErrors.push(e.message));
  await pFail.goto(distUrl + "?shop=fail");
  await pFail.locator("[data-tile]").first().waitFor({ state: "attached" });
  const failSt = await waitShopStatus(pFail, "fallback");
  assert.equal(failSt.status, "fallback");
  assert.equal(failSt.instances, 0);
  await pFail.locator('[data-id="suggest"]').click();
  assert.match(await pFail.locator("#hint").innerText(), /13 批/);
  assert.deepEqual(failPageErrors, []);
  await pFail.close();
  console.log("Simulated load failure (?shop=fail) fallback verified cleanly");

  console.log("ALL TASK A SHOP ACCEPTANCE CHECKS PASSED");
} finally {
  await browser.close();
}
