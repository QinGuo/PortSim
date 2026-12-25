#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E check for PortSim 1.8.0-x1.44:
 *  1. Full-city Bird's-Eye panorama (1280x800, 全城总览 button & M hotkey, morning + night)
 *  2. Cross-ward live construction visibility (real facilities across all 4 wards in Bird's-Eye)
 *  3. Smooth coastal fly-to transitions (ward pill click, footer ward switch, direct 3D ground click)
 *  4. Prologue isolation (?mode=-1 hides bird's-eye button & clamps zoom >= 1)
 *  5. Responsive 390x844 & 320x640 zero overflow in Bird's-Eye
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { newCity } from "./society.ts";

const DIST = path.resolve("dist/index.html");
const BASE_URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/bigmap-x44");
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
    const txt = m.text();
    if (
      m.type() === "error" ||
      (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(txt))
    ) {
      errors.push(`${tag} console(${m.type()}): ${txt}`);
    }
  });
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
  // 1-2 & 5. Bird's-Eye Panorama (Morning, Night, Live Built Facilities, Responsive)
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "reduce",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    attachGuards(p, errors, "birdseye");
    await p.goto(BASE_URL + "?mode=0");
    await p.evaluate(
      (c) =>
        localStorage.setItem(
          "portsim-city-1-0",
          JSON.stringify({ c, area: 0, muted: true, undo: null }),
        ),
      newCity(),
    );
    await p.reload();
    await p.waitForFunction(
      () =>
        window.__PORTSIM_LANDMARK_STATS__?.status === "ready" &&
        window.__PORTSIM_SHOP_STATS__?.status === "ready",
    );
    await settle(p, 260);

    // Trigger Bird's-Eye via toolbar button
    await p.locator("aside button[data-birdseye]").click();
    await settle(p, 300);

    const be = await p.evaluate(() => {
      const pills = [...document.querySelectorAll(".ward-pill")].filter((el) => !el.hidden);
      const hiddenPins = document.querySelectorAll(".pin.birdseye-hide").length;
      return {
        cam: window.__PORTSIM_CAMERA__,
        big: window.__PORTSIM_BIGMAP__,
        pillData: pills.map((el) => ({
          w: Number(el.dataset.wardPill),
          text: el.textContent?.trim(),
          left: Math.round(el.getBoundingClientRect().left),
        })),
        hiddenPins,
      };
    });
    assert.equal(be.big?.unified, true);
    assert.equal(be.big?.birdseye, true);
    assert.ok(be.cam.zoom < 0.4, `Expected birdseye zoom < 0.4, got ${be.cam.zoom}`);
    assert.equal(be.pillData.length, 4, "Expected all 4 ward pills visible in Bird's-Eye");
    assert.equal(be.hiddenPins, 12, "Expected 12 local tile pins hidden in Bird's-Eye");
    // Left-to-right screen order matches West -> East coastal layout
    for (let i = 0; i < 3; i++) {
      assert.ok(
        be.pillData[i].left < be.pillData[i + 1].left,
        `Ward pill ${i} not west of ${i + 1}: ${JSON.stringify(be.pillData)}`,
      );
    }
    await p.screenshot({ path: path.join(OUT, "1-birdseye-panorama.png") });
    console.log("[1. Bird's-Eye Morning] PASS", { zoom: be.cam.zoom.toFixed(3), pills: be.pillData });

    // Night Bird's-Eye panorama
    await p.getByRole("button", { name: "切换光照", exact: true }).click();
    await p.getByRole("button", { name: "夜晚", exact: true }).click();
    await p.getByRole("button", { name: "关闭光照设置", exact: true }).click();
    await settle(p, 260);
    await p.screenshot({ path: path.join(OUT, "2-birdseye-night.png") });
    console.log("[1b. Bird's-Eye Night] PASS");

    // Cross-ward live construction visibility
    const built = newCity();
    built.grid[6] = 0; // 旧港 算力站
    built.grid[12 + 5] = 4; // 学园湾 大学
    built.grid[24 + 6] = 7; // 南岸 公园
    built.grid[36 + 4] = 10; // 东堤 研究院
    built.grid[36 + 2] = 0; // 东堤 算力站
    await p.evaluate(
      (c) =>
        localStorage.setItem(
          "portsim-city-1-0",
          JSON.stringify({ c, area: 1, muted: true, undo: null }),
        ),
      built,
    );
    await p.reload();
    await p.waitForFunction(
      () =>
        window.__PORTSIM_LANDMARK_STATS__?.status === "ready" &&
        window.__PORTSIM_SHOP_STATS__?.status === "ready",
    );
    await p.evaluate(() => document.activeElement?.blur?.());
    await p.keyboard.press("m");
    await settle(p, 280);
    const builtPills = await p.evaluate(() =>
      [...document.querySelectorAll(".ward-pill")].map((el) => el.textContent?.trim()),
    );
    assert.match(builtPills[0], /1座/);
    assert.match(builtPills[1], /1座/);
    assert.match(builtPills[2], /1座/);
    assert.match(builtPills[3], /2座/);
    await p.getByRole("button", { name: "切换光照", exact: true }).click();
    await p.getByRole("button", { name: "清晨", exact: true }).click();
    await p.getByRole("button", { name: "关闭光照设置", exact: true }).click();
    await settle(p, 240);
    assert.equal(await p.evaluate(() => window.__PORTSIM_BIGMAP__?.birdseye), true, "3-birdseye-built must remain in Bird's-Eye");
    await p.screenshot({ path: path.join(OUT, "3-birdseye-built.png") });
    console.log("[2. Cross-Ward Live Construction + M Hotkey] PASS", builtPills);

    // Responsive mobile overflow in Bird's-Eye
    for (const [w, h] of [
      [390, 844],
      [320, 640],
    ]) {
      await p.setViewportSize({ width: w, height: h });
      await settle(p, 220);
      const ov = await p.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      assert.ok(ov <= 1, `${w}x${h} Bird's-Eye overflow: ${ov}`);
      console.log(`[5. Viewport ${w}x${h} Bird's-Eye] docOverflow=${ov}`);
    }
    await ctx.close();
  }

  // 3. Smooth fly-to transitions (ward pill click, footer switch, 3D canvas ground click)
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "no-preference",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    attachGuards(p, errors, "flyto");
    await p.goto(BASE_URL + "?mode=0");
    await p.evaluate(
      (c) =>
        localStorage.setItem(
          "portsim-city-1-0",
          JSON.stringify({ c, area: 0, muted: true, undo: null }),
        ),
      newCity(),
    );
    await p.reload();
    await p.waitForFunction(() => window.__PORTSIM_LANDMARK_STATS__?.status === "ready");
    await settle(p, 220);

    // Enter Bird's-Eye via hotkey M, click ward pill 2 (南岸) -> flies to x = +12, zoom = 1
    await p.evaluate(() => document.activeElement?.blur?.());
    await p.keyboard.press("m");
    await settle(p, 520);
    assert.equal(await p.evaluate(() => window.__PORTSIM_BIGMAP__?.birdseye), true);
    await p.locator('[data-ward-pill="2"]').click();
    await settle(p, 560);
    const at2 = await p.evaluate(() => ({
      area: document.querySelector("main")?.dataset.area,
      cam: window.__PORTSIM_CAMERA__,
    }));
    assert.equal(at2.area, "2");
    assert.ok(Math.abs(at2.cam.focus[0] - 12) < 0.15, `expected focus.x ≈ 12, got ${at2.cam.focus[0]}`);
    assert.ok(Math.abs(at2.cam.zoom - 1) < 0.05, `expected zoom ≈ 1, got ${at2.cam.zoom}`);

    // Click footer ward button area3 (东堤) -> observe mid-flight glide then settle at +36
    await p.locator('[data-cmd="area3"]').last().click();
    await pageWaitFrames(p, 3);
    const midX = await p.evaluate(() => window.__PORTSIM_CAMERA__?.focus[0] ?? 0);
    await settle(p, 520);
    const at3 = await p.evaluate(() => ({
      area: document.querySelector("main")?.dataset.area,
      fx: window.__PORTSIM_CAMERA__?.focus[0] ?? 0,
    }));
    assert.equal(at3.area, "3");
    assert.ok(midX > 12.1 && midX < 36.1, `expected fly-to midpoint in (12, 36], got ${midX}`);
    assert.ok(Math.abs(at3.fx - 36) < 0.15, `expected settled focus.x ≈ 36, got ${at3.fx}`);

    // Zoom out to Bird's-Eye, click directly on 旧港 (pill screen center) on the 3D <canvas>
    await p.locator("aside button[data-birdseye]").click();
    await settle(p, 520);
    const pill0Box = await p.locator('[data-ward-pill="0"]').boundingBox();
    assert.ok(pill0Box, "pill0 boundingBox missing");
    // Hide pill momentarily via pointer-events:none test click slightly below pill onto 3D ground pad
    const canvasBox = await p.locator("canvas").boundingBox();
    const clickX = pill0Box.x + pill0Box.width / 2;
    const clickY = Math.min(canvasBox.y + canvasBox.height - 20, pill0Box.y + pill0Box.height + 24);
    await p.mouse.click(clickX, clickY);
    await settle(p, 560);
    const afterCanvas = await p.evaluate(() => ({
      area: document.querySelector("main")?.dataset.area,
      fx: window.__PORTSIM_CAMERA__?.focus[0] ?? 999,
      birdseye: window.__PORTSIM_BIGMAP__?.birdseye,
    }));
    assert.equal(afterCanvas.area, "0", `3D canvas click should switch to 旧港, got ${JSON.stringify(afterCanvas)}`);
    assert.equal(afterCanvas.birdseye, false);
    assert.ok(Math.abs(afterCanvas.fx - -36) < 0.25);
    console.log("[3. Smooth Fly-To + Direct 3D Ground Click] PASS", { midX: midX.toFixed(2), afterCanvas });
    await ctx.close();
  }

  // 4. Prologue isolation (?mode=-1)
  {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "reduce",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(15000);
    attachGuards(p, errors, "prologue");
    await p.goto(BASE_URL + "?mode=-1");
    await settle(p, 260);
    const iso = await p.evaluate(() => ({
      hidden: document.querySelector("aside button[data-birdseye]")?.hidden ?? true,
      unified: window.__PORTSIM_BIGMAP__?.unified,
      zoomBefore: window.__PORTSIM_CAMERA__?.zoom,
    }));
    await p.mouse.move(640, 400);
    await p.mouse.wheel(0, 1200);
    await settle(p, 160);
    const zoomAfter = await p.evaluate(() => window.__PORTSIM_CAMERA__?.zoom);
    assert.equal(iso.hidden, true, "bird's-eye button must be hidden in Prologue");
    assert.equal(iso.unified, false, "unified big map must be false in Prologue");
    assert.ok(zoomAfter >= 1, `Prologue zoom must clamp >= 1, got ${zoomAfter}`);
    console.log("[4. Prologue Isolation] PASS", { ...iso, zoomAfter });
    await ctx.close();
  }

  assert.deepEqual(errors, [], `Unexpected errors: ${errors.join("; ")}`);
  console.log("ALL x1.44 BIG MAP CHECKS PASSED.");
} finally {
  await browser.close();
}

async function pageWaitFrames(page, n) {
  await page.evaluate(
    (count) =>
      new Promise((resolve) => {
        let i = 0;
        const step = () => (++i >= count ? resolve() : requestAnimationFrame(step));
        requestAnimationFrame(step);
      }),
    n,
  );
}
