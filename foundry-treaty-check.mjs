#!/usr/bin/env node
/**
 * End-to-end verification & 2x2 showcase plate generator for
 * PortSim 1.8.0-x1.12 (远期二 · 谁能开厂 + 远期三 · 谁能退出).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const BASE_URL = pathToFileURL(DIST).href + "?mode=0";
const OUT = path.resolve(".sxs/foundry-treaty");
fs.mkdirSync(OUT, { recursive: true });

async function settleFrames(page, ms = 260) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

async function clickCmd(page, cmd) {
  await page.evaluate((c) => {
    const el = document.querySelector(`[data-cmd="${c}"]`);
    if (!el) throw new Error(`Missing [data-cmd="${c}"]`);
    el.click();
  }, cmd);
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
    ],
  });
  const errors = [];

  try {
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "no-preference",
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    p.on("console", (m) => {
      if (
        m.type() === "error" ||
        (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))
      ) {
        errors.push(`console(${m.type()}): ${m.text()}`);
      }
    });

    await p.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await settleFrames(p, 500);

    // Dismiss intro modal
    await clickCmd(p, "close");
    await settleFrames(p, 200);

    // Default untouched standard game keeps both 3D props hidden (0.0 baseline diff)
    const initFoundry = await p.evaluate(() => window.__PORTSIM_FOUNDRY_3D__);
    const initTreaty = await p.evaluate(() => window.__PORTSIM_TREATY_3D__);
    assert.equal(initFoundry.visible, false, "foundry cradle hidden at default");
    assert.equal(initTreaty.visible, false, "treaty relay hidden at default");

    // 1. Open Dispatch -> 《谁能开厂》 -> switch to apprentice trial -> settle day -> verify hull_ready
    await clickCmd(p, "dispatch");
    await settleFrames(p, 150);
    await clickCmd(p, "foundry");
    await settleFrames(p, 200);
    await clickCmd(p, "foundryRoute2"); // apprentice
    await settleFrames(p, 200);
    const foundryModalText = await p.textContent("dialog");
    assert.match(foundryModalText, /学徒工坊试船/);
    assert.match(foundryModalText, /最早重分配周/);
    assert.match(foundryModalText, /将要延迟的订单与科研/);
    assert.match(foundryModalText, /断供补救手段/);

    await p.screenshot({ path: path.join(OUT, "panel-foundry.png") });

    // Close modal & advance Day 1 -> Day 2 to finish prototype hull
    await clickCmd(p, "close");
    await clickCmd(p, "next");
    await settleFrames(p, 220);
    const reportText = await p.textContent("dialog");
    assert.match(reportText, /成品船壳已落架/);

    // Go to foundry modal and choose 公开图纸
    await clickCmd(p, "close");
    await clickCmd(p, "dispatch");
    await clickCmd(p, "foundry");
    await settleFrames(p, 180);
    await clickCmd(p, "blueprint0"); // public blueprint
    await settleFrames(p, 180);

    // Inspect 3D dockyard slipway cradle (hull_ready + publicBp flag)
    await clickCmd(p, "inspectFoundry");
    await settleFrames(p, 450);
    const hull3d = await p.evaluate(() => window.__PORTSIM_FOUNDRY_3D__);
    assert.equal(hull3d.visible, true);
    assert.equal(hull3d.stage, "hull_ready");
    assert.equal(hull3d.hullVisible, true);
    assert.equal(hull3d.publicBp, true);
    await p.screenshot({ path: path.join(OUT, "scene-hull-ready.png") });

    // 2. Test Treaty lifecycle + forcedQuotaLock at AI=L0 + 3D BayTreatyRelayPost
    await clickCmd(p, "close"); // leave visit mode
    await clickCmd(p, "dispatch");
    // Allocate 8 compute to research while AI stays L0
    await clickCmd(p, "more1");
    await clickCmd(p, "more1");
    await clickCmd(p, "close");

    await clickCmd(p, "trade");
    await settleFrames(p, 200);
    // Sign 北辰城 ordinary (deal01), 星河洲 ordinary (deal11), 晴沙港 hosted (deal22)
    await clickCmd(p, "deal01");
    await clickCmd(p, "deal11");
    await clickCmd(p, "deal22");
    await settleFrames(p, 220);

    // Check 星河洲 detail modal -> must show 强制配额锁 at AI=L0
    await clickCmd(p, "exitPreview1");
    await settleFrames(p, 200);
    const treatyDetailText = await p.textContent("dialog");
    assert.match(treatyDetailText, /强制配额锁/);
    assert.match(treatyDetailText, /AI 委托.*L0/);
    assert.match(treatyDetailText, /实际受益者/);
    assert.match(treatyDetailText, /实际付款者/);
    assert.match(treatyDetailText, /数据带走范围/);
    await p.screenshot({ path: path.join(OUT, "panel-treaty.png") });

    // Enable map network lens for 星河洲 and view 3D scene with BayTreatyRelayPost
    await clickCmd(p, "mapTreaty1");
    await settleFrames(p, 450);
    const tr3d = await p.evaluate(() => window.__PORTSIM_TREATY_3D__);
    assert.equal(tr3d.visible, true);
    assert.equal(tr3d.lensCity, 1);
    assert.deepEqual(tr3d.tiers, [1, 1, 2]);
    assert.equal(tr3d.alertCity, 1);
    await p.screenshot({ path: path.join(OUT, "scene-treaty-relay.png") });

    // 3. Mobile 320x640 zero horizontal overflow check on both modals
    const mob = await browser.newContext({
      viewport: { width: 320, height: 640 },
      offline: true,
    });
    const mp = await mob.newPage();
    mp.on("pageerror", (e) => errors.push(`mob pageerror: ${e.message}`));
    await mp.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await settleFrames(mp, 300);
    await clickCmd(mp, "close");
    await clickCmd(mp, "dispatch");
    await clickCmd(mp, "foundry");
    await settleFrames(mp, 200);
    const ovFoundry = await mp.evaluate(() => {
      const dlg = document.querySelector("dialog");
      return { doc: document.documentElement.scrollWidth - window.innerWidth, dlg: dlg ? dlg.scrollWidth - dlg.clientWidth : 0 };
    });
    assert.ok(ovFoundry.doc <= 1, `mobile foundry doc overflow ${ovFoundry.doc}`);
    assert.ok(ovFoundry.dlg <= 2, `mobile foundry dialog overflow ${ovFoundry.dlg}`);
    await clickCmd(mp, "close");
    await clickCmd(mp, "trade");
    await clickCmd(mp, "exitPreview0");
    await settleFrames(mp, 200);
    const ovTreaty = await mp.evaluate(() => {
      const dlg = document.querySelector("dialog");
      return { doc: document.documentElement.scrollWidth - window.innerWidth, dlg: dlg ? dlg.scrollWidth - dlg.clientWidth : 0 };
    });
    assert.ok(ovTreaty.doc <= 1, `mobile treaty doc overflow ${ovTreaty.doc}`);
    assert.ok(ovTreaty.dlg <= 2, `mobile treaty dialog overflow ${ovTreaty.dlg}`);
    await mob.close();
    await ctx.close();

    // Build 2x2 evidence plate with Pillow
    const platePath = path.join(OUT, "foundry-treaty-plate.png");
    const py = `
from PIL import Image, ImageDraw
files = [
  ("1. hull_ready 3D 船坞 + 公开图纸旗", "${path.join(OUT, "scene-hull-ready.png")}"),
  ("2. 海湾协定中继站 + 星河洲网络透视", "${path.join(OUT, "scene-treaty-relay.png")}"),
  ("3. 《谁能开厂》切换与结算前预览", "${path.join(OUT, "panel-foundry.png")}"),
  ("4. 《谁能退出》六维条款与强制配额锁", "${path.join(OUT, "panel-treaty.png")}"),
]
tw, th = 640, 400
pad = 8
plate = Image.new("RGB", (tw * 2 + pad * 3, th * 2 + pad * 3), (18, 26, 36))
draw = ImageDraw.Draw(plate)
for idx, (label, fp) in enumerate(files):
    im = Image.open(fp).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
    x = pad + (idx % 2) * (tw + pad)
    y = pad + (idx // 2) * (th + pad)
    plate.paste(im, (x, y))
    draw.rectangle([x, y, x + 280, y + 24], fill=(12, 20, 28))
    draw.text((x + 8, y + 6), f"Panel {idx+1}", fill=(240, 245, 250))
plate.save("${platePath}")
print("saved", "${platePath}", plate.size)
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });

    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);
    console.log("PASS foundry-treaty-check.mjs", { hull3d, tr3d, ovFoundry, ovTreaty });
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
