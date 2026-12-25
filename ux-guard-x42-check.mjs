#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E check for PortSim 1.8.0-x1.42:
 *  1. Top-layer floating auto-voice CC subtitle (#voiceCaption) + Pause CC toggle
 *  2. Multi-touch pinch-to-zoom, anti-jump lift & post-pinch click suppression
 *  3. WebGL context loss/restore recovery + explicit 2D canvas fallback
 *  4. Desktop keyboard shortcuts (1-4, R, +, H, L, Z)
 *  5. Offline PS1: save backup code export, invalid rejection & cross-context import
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/ux-x42");
fs.mkdirSync(OUT, { recursive: true });

async function settle(page, ms = 180) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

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

function attachGuards(page, errors, tag, allowContextLost = false) {
  page.on("pageerror", (e) => errors.push(`${tag} pageerror: ${e.message}`));
  page.on("console", (m) => {
    const txt = m.text();
    if (allowContextLost && /Context Lost|context lost/i.test(txt)) return;
    if (
      m.type() === "error" ||
      (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(txt))
    ) {
      errors.push(`${tag} console(${m.type()}): ${txt}`);
    }
  });
}

async function run() {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: false,
    args: makeLaunchArgs(),
  });
  const errors = [];

  try {
    // 1. Floating CC Subtitle (Prologue intro + close cutoff + Pause CC toggle + 320px zero overflow)
    {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        offline: true,
        reducedMotion: "no-preference",
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(12000);
      attachGuards(p, errors, "cc");
      await p.goto(URL);
      await p.locator("[data-home-new]").click();
      await p.locator("dialog .intro-story").waitFor({ state: "visible" });
      await settle(p, 250);

      const capInfo = await p.evaluate(() => {
        const cap = document.getElementById("voiceCaption");
        const cs = cap ? getComputedStyle(cap) : null;
        return {
          exists: Boolean(cap),
          hidden: cap?.hidden ?? true,
          popover: cap?.getAttribute("popover"),
          text: cap?.textContent ?? "",
          pointerEvents: cs?.pointerEvents ?? "",
          badChildren: cap?.querySelectorAll("button, img, aside").length ?? -1,
          activeVoice: document.documentElement.dataset.activeVoice,
        };
      });
      assert.equal(capInfo.exists, true);
      assert.equal(capInfo.activeVoice, "100");
      assert.equal(capInfo.hidden, false, "Floating CC caption should appear during auto-narration");
      assert.equal(capInfo.popover, "manual");
      assert.equal(capInfo.pointerEvents, "none");
      assert.equal(capInfo.badChildren, 0);
      assert.match(capInfo.text, /林岚：/);
      assert.match(capInfo.text, /清晨五点半/);

      await p.screenshot({ path: path.join(OUT, "1-desk-cc-intro.png") });

      // Narrow 320x640 check for floating CC zero overflow
      await p.setViewportSize({ width: 320, height: 640 });
      await settle(p, 150);
      const ov320 = await p.evaluate(() => ({
        docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        capRect: document.getElementById("voiceCaption")?.getBoundingClientRect().toJSON(),
      }));
      assert.ok(ov320.docOverflow <= 1, `320px overflow with CC: ${ov320.docOverflow}`);
      assert.ok(ov320.capRect && ov320.capRect.right <= 321 && ov320.capRect.left >= -1);
      await p.screenshot({ path: path.join(OUT, "2-mobile320-cc.png") });

      // Close dialog -> CC hides immediately
      await p.setViewportSize({ width: 1280, height: 800 });
      await p.locator('[data-id="close"]').click();
      await settle(p, 140);
      assert.equal(await p.evaluate(() => document.getElementById("voiceCaption")?.hidden), true);

      // Pause menu CC toggle off -> re-opening intro plays voice without caption
      await p.locator('[data-id="pause"]').click();
      await p.locator('[data-id="cc"]').click();
      assert.match(await p.locator('[data-id="cc"]').innerText(), /开启语音字幕/);
      await p.locator('[data-id="intro"]').click();
      await settle(p, 200);
      assert.equal(await p.evaluate(() => document.documentElement.dataset.activeVoice), "100");
      assert.equal(await p.evaluate(() => document.getElementById("voiceCaption")?.hidden), true);
      await p.locator('[data-id="close"]').click();
      // Turn CC back on
      await p.locator('[data-id="pause"]').click();
      await p.locator('[data-id="cc"]').click();
      assert.match(await p.locator('[data-id="cc"]').innerText(), /关闭语音字幕/);
      await ctx.close();
      console.log("[1. Floating CC Subtitle + Toggle + 320px] PASS");
    }

    // 2. Multi-touch Pinch-to-Zoom, Anti-Jump & Post-Pinch Click Suppression
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        offline: true,
        reducedMotion: "no-preference",
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(12000);
      attachGuards(p, errors, "pinch");
      await p.goto(URL + "?mode=0&seed=42");
      await p.locator('[data-cmd="close"]').last().click();
      await settle(p, 240);

      const pinchResult = await p.evaluate(() => {
        const canvas = document.querySelector("canvas");
        const rect = canvas.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const fire = (type, id, x, y) => {
          canvas.dispatchEvent(
            new PointerEvent(type, {
              pointerId: id,
              pointerType: "touch",
              clientX: x,
              clientY: y,
              bubbles: true,
              cancelable: true,
            }),
          );
        };
        const cam0 = structuredClone(window.__PORTSIM_CAMERA__);
        fire("pointerdown", 1, cx - 60, cy);
        fire("pointerdown", 2, cx + 60, cy);
        fire("pointermove", 1, cx - 120, cy);
        fire("pointermove", 2, cx + 120, cy);
        const cam1 = structuredClone(window.__PORTSIM_CAMERA__);
        fire("pointerup", 2, cx + 120, cy);
        const cam2 = structuredClone(window.__PORTSIM_CAMERA__);
        fire("pointerup", 1, cx - 120, cy);
        canvas.dispatchEvent(
          new MouseEvent("click", {
            clientX: cx,
            clientY: cy,
            bubbles: true,
            cancelable: true,
          }),
        );
        const dialogOpen = document.querySelector("dialog")?.open ?? false;
        return { cam0, cam1, cam2, dialogOpen };
      });
      assert.ok(pinchResult.cam1.zoom >= pinchResult.cam0.zoom * 1.85, `Expected pinch zoom >=1.85x, got ${pinchResult.cam0.zoom} -> ${pinchResult.cam1.zoom}`);
      const jump = Math.hypot(
        pinchResult.cam2.focus[0] - pinchResult.cam1.focus[0],
        pinchResult.cam2.focus[2] - pinchResult.cam1.focus[2],
      );
      assert.ok(jump < 0.05, `Camera jumped on lifting one finger: ${jump}`);
      assert.equal(pinchResult.dialogOpen, false, "Post-pinch click should be suppressed");
      await ctx.close();
      console.log("[2. Pinch-to-Zoom + Anti-Jump + Click Suppression] PASS:", JSON.stringify({ z0: pinchResult.cam0.zoom, z1: pinchResult.cam1.zoom.toFixed(2), jump: jump.toFixed(4) }));
    }

    // 3. WebGL Context Loss & Restoration + 2D Fallback
    {
      const ctx = await browser.newContext({
        viewport: { width: 960, height: 640 },
        offline: true,
        reducedMotion: "no-preference",
      });
      await ctx.addInitScript(() => {
        const orig = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, attrs) {
          const res = orig.call(this, type, attrs);
          if (type === "webgl2" && res && !window.__CAPTURED_GL__) {
            window.__CAPTURED_GL__ = res;
          }
          return res;
        };
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(12000);
      attachGuards(p, errors, "webgl", true);
      await p.goto(URL + "?mode=0&seed=42");
      await p.locator('[data-cmd="close"]').last().click();
      await settle(p, 260);

      const lost = await p.evaluate(() => {
        const gl = window.__CAPTURED_GL__;
        const ext = gl?.getExtension("WEBGL_lose_context");
        if (!ext) return false;
        window.__TEST_LOSE_EXT__ = ext;
        ext.loseContext();
        return true;
      });
      assert.equal(lost, true, "WEBGL_lose_context extension should exist");
      await settle(p, 220);
      const guardLost = await p.evaluate(() => ({
        guard: window.__PORTSIM_WEBGL_GUARD__,
        bannerHidden: document.querySelector(".webgl-guard-banner")?.hidden ?? true,
      }));
      assert.equal(guardLost.guard.contextLost, true);
      assert.equal(guardLost.bannerHidden, false);

      await p.evaluate(() => window.__TEST_LOSE_EXT__.restoreContext());
      await settle(p, 480);
      const guardRestored = await p.evaluate(() => ({
        guard: window.__PORTSIM_WEBGL_GUARD__,
        bannerHidden: document.querySelector(".webgl-guard-banner")?.hidden ?? true,
      }));
      assert.equal(guardRestored.guard.contextLost, false);
      assert.ok(guardRestored.guard.restoreCount >= 1);
      assert.equal(guardRestored.bannerHidden, true);

      // Verify explicit 2D fallback button on a fresh Prologue page
      const p2 = await ctx.newPage();
      p2.setDefaultTimeout(12000);
      attachGuards(p2, errors, "fallback2d", true);
      await p2.goto(URL + "?mode=-1");
      await settle(p2, 240);
      await p2.evaluate(() => {
        const ext = window.__CAPTURED_GL__?.getExtension("WEBGL_lose_context");
        ext?.loseContext();
      });
      await p2.locator('[data-webgl-fallback="2d"]').waitFor({ state: "visible" });
      await p2.locator('[data-webgl-fallback="2d"]').click();
      await settle(p2, 260);
      const fb = await p2.evaluate(() => {
        const canvas = document.querySelector("canvas");
        const c2d = canvas.getContext("2d");
        let nonZero = 0;
        if (c2d && canvas.width > 0 && canvas.height > 0) {
          const sx = Math.max(0, Math.floor(canvas.width / 2) - 100);
          const sy = Math.max(0, Math.floor(canvas.height / 2) - 100);
          const sw = Math.min(200, canvas.width - sx);
          const sh = Math.min(200, canvas.height - sy);
          const data = c2d.getImageData(sx, sy, sw, sh).data;
          for (let i = 3; i < data.length; i += 4) if (data[i] > 0) nonZero++;
        }
        return {
          fallback2d: window.__PORTSIM_WEBGL_GUARD__?.fallback2d ?? false,
          hasThree: document.querySelector("section")?.classList.contains("three") ?? true,
          nonZero,
        };
      });
      assert.equal(fb.fallback2d, true);
      assert.equal(fb.hasThree, false);
      assert.ok(fb.nonZero > 0, "2D canvas should draw visible pixels after fallback");
      await p.screenshot({ path: path.join(OUT, "3-webgl-restored.png") });
      await p2.screenshot({ path: path.join(OUT, "4-fallback-2d.png") });
      await ctx.close();
      console.log("[3. WebGL Context Restore + 2D Fallback] PASS");
    }

    // 4. Desktop Keyboard Shortcuts + 5. Offline PS1: Save Code Export & Cross-Context Import
    let exportedCode = "";
    {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        offline: true,
        reducedMotion: "no-preference",
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(12000);
      attachGuards(p, errors, "hotkeys");
      await p.goto(URL + "?mode=0&seed=42");
      await p.locator('[data-cmd="close"]').last().click();
      await settle(p, 220);

      // Focus body so Space/hotkeys apply cleanly
      await p.evaluate(() => document.activeElement?.blur?.());
      await p.keyboard.press("2");
      await settle(p, 100);
      assert.equal((await p.locator("footer .wards button.dark").first().innerText()).trim(), "学园湾");
      await p.keyboard.press("4");
      await settle(p, 100);
      assert.equal((await p.locator("footer .wards button.dark").first().innerText()).trim(), "东堤");
      await p.keyboard.press("1");
      await settle(p, 100);
      assert.equal((await p.locator("footer .wards button.dark").first().innerText()).trim(), "旧港");

      const cam0 = await p.evaluate(() => window.__PORTSIM_CAMERA__);
      await p.keyboard.press("r");
      await settle(p, 100);
      const camR = await p.evaluate(() => window.__PORTSIM_CAMERA__);
      assert.ok(Math.abs(camR.yaw - (cam0.yaw + Math.PI / 2)) < 0.01);

      await p.keyboard.press("+");
      await settle(p, 100);
      const camZ = await p.evaluate(() => window.__PORTSIM_CAMERA__);
      assert.ok(camZ.zoom > 1.25);

      await p.keyboard.press("h");
      await settle(p, 100);
      const camH = await p.evaluate(() => window.__PORTSIM_CAMERA__);
      assert.equal(camH.zoom, 1);

      await p.keyboard.press("l");
      await settle(p, 100);
      assert.match(await p.locator("#goal").innerText(), /青线/);
      // Return to layer 0
      await p.locator("#goal").waitFor({ state: "visible" });
      await p.locator('[data-cmd="layers"]').click();
      await p.locator('[data-cmd="layer0"]').click();
      await settle(p, 140);

      // Build on lot 6 -> press Z to undo -> verify cash returns to 300
      await p.locator('[data-tile="6"]').click();
      await p.locator('[data-cmd="preview0"]').click();
      await p.locator('[data-cmd="build"]').click();
      await settle(p, 160);
      // Close optional build-analysis popover so keyboard shortcut applies cleanly
      const closeCoach = p.locator("#buildAnalysisDialog [data-coach-act='ok']").last();
      if (await closeCoach.count()) await closeCoach.click();
      await p.evaluate(() => document.activeElement?.blur?.());
      await p.keyboard.press("z");
      await settle(p, 160);
      const afterUndo = await p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c.cash);
      assert.equal(afterUndo, 300, "Z shortcut should undo the build and restore cash to 300");

      // Rebuild lot 6 so exported save has cash=215 & used=6
      await p.locator('[data-tile="6"]').click();
      await p.locator('[data-cmd="preview0"]').click();
      await p.locator('[data-cmd="build"]').click();
      await settle(p, 160);
      if (await closeCoach.count()) await closeCoach.click();
      await p.locator('[data-cmd="pause"]').click();
      await p.locator('[data-cmd="saveTransfer"]').click();
      await settle(p, 140);
      exportedCode = await p.locator("textarea[data-save-export]").inputValue();
      assert.ok(exportedCode.startsWith("PS1:"));
      await ctx.close();
      console.log("[4. Desktop Hotkeys (1-4, R, +, H, L, Z)] PASS");
    }

    // 5b. Brand-new incognito BrowserContext imports PS1: save code cleanly
    {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        offline: true,
        reducedMotion: "no-preference",
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(12000);
      attachGuards(p, errors, "import");
      await p.goto(URL);
      await p.locator('#homeScreen [data-id="modes"]').click();
      await p.locator('dialog [data-id="saveTransfer"]').click();
      await settle(p, 120);

      // Invalid code rejected without creating saves
      await p.locator("textarea[data-save-import]").fill("PS1:BAD!!!");
      await p.locator('[data-id="applySaveImport"]').click();
      await settle(p, 120);
      assert.equal(await p.locator(".save-transfer-msg.err").count(), 1);
      assert.equal(await p.evaluate(() => localStorage.length), 0);

      // Valid code imports cleanly
      await p.locator("textarea[data-save-import]").fill(exportedCode);
      await p.locator('[data-id="applySaveImport"]').click();
      await settle(p, 140);
      assert.match(await p.locator(".save-transfer-msg").innerText(), /已导入/);
      await p.locator('[data-id="close"]').click();
      await settle(p, 160);
      const contText = await p.locator("[data-home-continue]").innerText();
      assert.match(contText, /二十周标准局 · 进行中 · 第 1 \/ 20 周/);
      await p.locator("[data-home-continue]").click();
      await p.waitForFunction(() => document.title.includes("二十周标准局"));
      await settle(p, 200);
      const restored = await p.evaluate(() => {
        const c = JSON.parse(localStorage.getItem("portsim-city-1-0")).c;
        return { cash: c.cash, used: c.used };
      });
      assert.equal(restored.cash, 215);
      assert.equal(restored.used, 6);
      await ctx.close();
      console.log("[5. Offline PS1: Save Export/Reject/Cross-Context Import] PASS");
    }

    assert.deepEqual(errors, [], `Unexpected errors: ${errors.join(" | ")}`);
    console.log("ALL x1.42 CHECKS PASS");
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
