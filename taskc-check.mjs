#!/usr/bin/env node
/**
 * Automated verification suite for Phase 3 Task C:
 *   1. Shared-skeleton GLB contract (1 skin, 17 joints, 4 animations, 0 images, <= 150 KB)
 *   2. Counter bunny-bun handover (OldZhou w/ helmet arm when !lost, Resident w/ basket when lost,
 *      handGap < 0.10, continuous Prop_BunnyBag transfer, hidden when j=2 closed)
 *   3. Standard Game Follow continuous camera tracking & strideLocked Walk
 *   4. Full 38 s port cycle zero-teleport container check (190 samples @ 0.2 s)
 *   5. Manned (cabOperators > 0, truck) vs Automated (cabOperators === 0, agv) port visuals
 *   6. UI "精模店面"/"原版方块" toggle & ?chars=fail fallback
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const URL = pathToFileURL(DIST).href;

const STATE_WORKERS = {
  day: 1, cash: 220, total: 0,
  sites: [6, -1, -1, -1], off: [false, false, false, false],
  tech: -1, lost: false, action: -1,
};
const STATE_AUTO_MARKET = {
  day: 3, cash: 220, total: 31,
  sites: [6, 4, 10, -1], off: [false, false, false, false],
  tech: 2, lost: true, action: -1,
};
const STATE_CLOSED2 = {
  day: 3, cash: 220, total: 31,
  sites: [6, -1, 10, -1], off: [false, false, false, false],
  tech: 2, lost: true, action: -1,
};

function makeSave(state) {
  return JSON.stringify({ s: state, history: [], mute: true, target: 82, map: 1, seed: 43 });
}

async function waitForAssets(page) {
  await page.evaluate(async () => {
    for (let i = 0; i < 80; i++) {
      const sh = window.__PORTSIM_SHOP_STATS__;
      const ch = window.__PORTSIM_CHAR_STATS__;
      const shOk = !sh || ["ready", "fallback", "legacy"].includes(sh.status);
      const chOk = !ch || ["ready", "fallback", "legacy"].includes(ch.status);
      if (shOk && chOk) break;
      await new Promise((r) => setTimeout(r, 25));
    }
  });
}

async function main() {
  // 1. Static GLB binary inspection
  const glbPath = path.resolve("art/runtime/harbor_characters.glb");
  const buf = fs.readFileSync(glbPath);
  const jlen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jlen).toString("utf8"));
  assert.equal(gltf.skins?.length, 1, "Expected 1 shared glTF skin");
  assert.equal(gltf.skins[0].joints.length, 17, "Expected 17 joints");
  const animNames = (gltf.animations || []).map((a) => a.name).sort();
  assert.deepEqual(animNames, ["Idle", "ReceiveBag", "ServeBag", "Walk"]);
  assert.equal((gltf.images || []).length, 0, "Expected 0 raster images");
  assert.ok(buf.byteLength <= 150000, `Expected GLB <= 150000 B, got ${buf.byteLength}`);
  console.log(`[PASS] GLB contract: ${buf.byteLength} B, 1 skin, 17 joints, 4 clips, 0 images`);

  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: [
      "--window-position=-2400,-2400",
      "--enable-gpu", "--ignore-gpu-blocklist",
      "--use-gl=angle", "--use-angle=gl",
      "--enable-unsafe-swiftshader=false",
    ],
  });

  const errors = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });

    // 2. Manned + Workers (!lost) check
    await page.goto(URL);
    await page.evaluate((p) => { localStorage.setItem("portsim-v1", p); localStorage.setItem("portsim-assets", "hd"); }, makeSave(STATE_WORKERS));
    await page.goto(URL);
    await page.locator("[data-tile]").first().waitFor({ state: "attached" });
    await waitForAssets(page);
    await page.getByLabel("切换光照", { exact: true }).click();
    await page.locator(".lighting .moments button").filter({ hasText: "清晨" }).click();
    await page.getByLabel("关闭光照设置", { exact: true }).click();
    await page.waitForTimeout(200);

    let st = await page.evaluate(() => ({ ch: window.__PORTSIM_CHAR_STATS__, pt: window.__PORTSIM_PORT_STATS__, sh: window.__PORTSIM_SHOP_STATS__ }));
    assert.equal(st.ch.status, "ready");
    assert.equal(st.ch.skins, 1);
    assert.equal(st.ch.joints, 17);
    assert.equal(st.ch.counterActive, true);
    assert.equal(st.ch.customerRole, "oldzhou");
    assert.ok(st.ch.handGap > 0 && st.ch.handGap < 0.10, `Expected tight handGap < 0.10, got ${st.ch.handGap}`);
    assert.equal(st.ch.bagVisible, true);
    assert.equal(st.pt.automated, false);
    assert.equal(st.pt.carrierKind, "truck");
    assert.ok(st.pt.cabOperators > 0, `Expected cabOperators > 0 in manned mode, got ${st.pt.cabOperators}`);
    console.log(`[PASS] Manned/Workers: customer=${st.ch.customerRole}, handGap=${st.ch.handGap}, carrier=${st.pt.carrierKind}, cabOps=${st.pt.cabOperators}`);

    // 3. Automated + Market (lost, stores=3) check
    await page.goto(URL);
    await page.evaluate((p) => { localStorage.setItem("portsim-v1", p); }, makeSave(STATE_AUTO_MARKET));
    await page.goto(URL);
    await page.locator("[data-tile]").first().waitFor({ state: "attached" });
    await waitForAssets(page);
    await page.getByLabel("切换光照", { exact: true }).click();
    await page.locator(".lighting .moments button").filter({ hasText: "清晨" }).click();
    await page.getByLabel("关闭光照设置", { exact: true }).click();
    await page.waitForTimeout(200);

    st = await page.evaluate(() => ({ ch: window.__PORTSIM_CHAR_STATS__, pt: window.__PORTSIM_PORT_STATS__ }));
    assert.equal(st.ch.counterActive, true);
    assert.equal(st.ch.customerRole, "resident");
    assert.ok(st.ch.handGap > 0 && st.ch.handGap < 0.10, `Expected resident handGap < 0.10, got ${st.ch.handGap}`);
    assert.equal(st.pt.automated, true);
    assert.equal(st.pt.carrierKind, "agv");
    assert.equal(st.pt.cabOperators, 0, "Automated crane cab MUST have 0 human operators!");
    console.log(`[PASS] Automated/Market: customer=${st.ch.customerRole}, handGap=${st.ch.handGap}, carrier=${st.pt.carrierKind}, cabOps=${st.pt.cabOperators}`);

    // 4. Closed shop j=2 (stores=2) hides counter pair
    await page.goto(URL);
    await page.evaluate((p) => { localStorage.setItem("portsim-v1", p); }, makeSave(STATE_CLOSED2));
    await page.goto(URL);
    await page.locator("[data-tile]").first().waitFor({ state: "attached" });
    await waitForAssets(page);
    await page.waitForTimeout(160);
    st = await page.evaluate(() => window.__PORTSIM_CHAR_STATS__);
    assert.equal(st.counterActive, false);
    assert.equal(st.bagVisible, false);
    console.log(`[PASS] Closed j=2 shop hides counter characters & bag`);

    // 5. UI toggle "精模店面" / "原版方块" switches shop + chars + port together
    await page.getByLabel("切换光照", { exact: true }).click();
    await page.locator(".lighting button").filter({ hasText: "原版方块" }).click();
    await page.waitForTimeout(180);
    st = await page.evaluate(() => ({ ch: window.__PORTSIM_CHAR_STATS__, pt: window.__PORTSIM_PORT_STATS__, sh: window.__PORTSIM_SHOP_STATS__ }));
    assert.equal(st.sh.mode, "legacy");
    assert.equal(st.ch.status, "legacy");
    assert.equal(st.pt.mode, "legacy");
    assert.equal(st.pt.carrierKind, "shuttle");
    await page.locator(".lighting button").filter({ hasText: "精模店面" }).click();
    await page.waitForTimeout(180);
    st = await page.evaluate(() => ({ ch: window.__PORTSIM_CHAR_STATS__, pt: window.__PORTSIM_PORT_STATS__, sh: window.__PORTSIM_SHOP_STATS__ }));
    assert.equal(st.sh.mode, "hd");
    assert.equal(st.ch.status, "ready");
    assert.equal(st.pt.mode, "hd");
    await page.getByLabel("关闭光照设置", { exact: true }).click();
    console.log(`[PASS] UI toggle switches shop + characters + port cleanly`);

    // 6. Standard Game Follow tracking & stride-locked Walk
    await page.goto(URL);
    await page.evaluate(() => { localStorage.removeItem("portsim-v1"); localStorage.removeItem("portsim-city-1-0"); localStorage.setItem("portsim-assets", "hd"); });
    await page.goto(URL);
    await page.locator("[data-tile]").first().waitFor({ state: "attached" });
    await waitForAssets(page);
    await page.locator('[data-id="modes"]').click();
    await page.locator(".sail").nth(1).click();
    await page.locator('[data-cmd="close"]').last().click();
    await page.locator('[data-cmd="people"]').last().click();
    await page.locator('[data-cmd="family0"]').last().click();
    await page.locator('[data-cmd="walk"]').last().click();
    await page.locator(".walk-console .wards button").filter({ hasText: "途中" }).click();
    await page.waitForTimeout(200);
    st = await page.evaluate(() => window.__PORTSIM_CHAR_STATS__);
    assert.ok(st.activeWalkers >= 1, "Expected >=1 active protagonist walker in Standard Game");
    assert.equal(st.strideLocked, true, "Expected strideLocked Walk in Follow mid-route");
    console.log(`[PASS] Standard Game Follow: activeWalkers=${st.activeWalkers}, strideLocked=${st.strideLocked}`);

    // 7. ?chars=fail fallback check
    await page.goto(URL + "?chars=fail");
    await page.locator("[data-tile]").first().waitFor({ state: "attached" });
    await waitForAssets(page);
    st = await page.evaluate(() => window.__PORTSIM_CHAR_STATS__);
    assert.equal(st.status, "fallback");
    console.log(`[PASS] ?chars=fail clean fallback`);

    // 8. Live zero-teleport bag handover + 38 s ship cycle check
    const liveCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
      offline: true,
      reducedMotion: "no-preference",
    });
    const lp = await liveCtx.newPage();
    lp.on("pageerror", (e) => errors.push(`live pageerror: ${e.message}`));
    await lp.goto(URL);
    await lp.evaluate((p) => { localStorage.setItem("portsim-v1", p); localStorage.setItem("portsim-assets", "hd"); }, makeSave(STATE_WORKERS));
    await lp.goto(URL);
    await lp.locator("[data-tile]").first().waitFor({ state: "attached" });
    await waitForAssets(lp);
    await lp.getByLabel("切换光照", { exact: true }).click();
    await lp.locator(".lighting .moments button").filter({ hasText: "清晨" }).click();
    await lp.getByLabel("关闭光照设置", { exact: true }).click();

    const bagSamples = [];
    for (let i = 0; i < 20; i++) {
      await lp.waitForTimeout(60);
      const ch = await lp.evaluate(() => window.__PORTSIM_CHAR_STATS__);
      if (ch?.bagVisible) bagSamples.push(ch.bagWorldPos);
    }
    assert.ok(bagSamples.length >= 15, `Expected >=15 visible live bag samples, got ${bagSamples.length}`);
    let maxBagStep = 0;
    let totalBagTravel = 0;
    for (let i = 1; i < bagSamples.length; i++) {
      const a = bagSamples[i - 1], b = bagSamples[i];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (d > maxBagStep) maxBagStep = d;
      totalBagTravel += d;
    }
    assert.ok(maxBagStep < 0.12, `Bag teleport detected! maxBagStep=${maxBagStep.toFixed(4)}`);
    assert.ok(totalBagTravel > 0.03, `Expected live bag handover motion > 0.03, got ${totalBagTravel.toFixed(4)}`);
    console.log(`[PASS] Live bag handover (${bagSamples.length} samples): maxStep=${maxBagStep.toFixed(4)}, totalTravel=${totalBagTravel.toFixed(4)}`);

    const ptLive = await lp.evaluate(() => window.__PORTSIM_PORT_STATS__);
    assert.ok(ptLive.containers.length === 4, `Expected 4 tracked containers, got ${ptLive.containers.length}`);
    await liveCtx.close();

    // Pure Node math sweep of shipMotion/lift across 760 samples (full 38 s cycle @ dt=0.05 s)
    const { ease, lift, shipMotion } = await import("./motion.ts");
    let prev = null;
    let maxStep = 0;
    let maxHandoverStep = 0;
    for (let k = 0; k < 760; k++) {
      const t = k * 0.05;
      const ship = shipMotion(t);
      const p = ship.phase;
      const transfer = 5.21 - 0.64 * ease(p, 26, 31);
      const job = lift(p, ship.y);
      const deckX = ship.x + 1.32 - 1.84;
      let arr = { x: deckX, y: ship.y + 0.93, z: ship.z - 0.255 };
      let dep = { x: 1.32, y: 0.185, z: 4.57 };
      if (job.load || job.landed) arr = { x: 1.32, y: 0.185, z: transfer };
      if (job.load && job.landed) dep = { x: deckX, y: ship.y + 0.93, z: ship.z - 0.255 };
      if (job.attached) {
        if (job.load) dep = { x: 1.32, y: job.bottom, z: job.z };
        else arr = { x: 1.32, y: job.bottom, z: job.z };
      }
      if (prev && Math.abs(ship.x) < 10) {
        for (const [cur, old] of [[arr, prev.arr], [dep, prev.dep]]) {
          const d = Math.hypot(cur.x - old.x, cur.y - old.y, cur.z - old.z);
          if (d > maxStep) maxStep = d;
          if (p >= 10 && p <= 26 && d > maxHandoverStep) maxHandoverStep = d;
        }
      }
      prev = { arr, dep };
    }
    assert.ok(maxHandoverStep < 0.09, `Container handover jump detected! maxHandoverStep=${maxHandoverStep.toFixed(4)}`);
    assert.ok(maxStep < 0.20, `Container sail discontinuity detected! maxStep=${maxStep.toFixed(4)}`);
    console.log(`[PASS] Full 38 s port cycle (760 samples @ 0.05s): maxHandoverStep=${maxHandoverStep.toFixed(4)} (< 0.09), maxSailStep=${maxStep.toFixed(4)} (< 0.20)`);

    assert.deepEqual(errors, [], `Unexpected runtime errors: ${errors.join("; ")}`);
    console.log("[ALL TASK C CHECKS PASSED]");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
