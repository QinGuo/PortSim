#!/usr/bin/env node
/**
 * End-to-end verification & 2x2 visual evidence plate generator for
 * PortSim 1.8.0-x1.8 (远期一 · 谁能停机).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIST = path.resolve("dist/index.html");
const URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/shutdown");
fs.mkdirSync(OUT, { recursive: true });

async function settle(page, ms = 220) {
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

async function focusLot3Kiosk(page, width, height) {
  // Enter photo mode, reset overview, zoom in 3 steps, pan to NE corner Lot 3 (power SW apron).
  const isPhoto = await page.locator("main").evaluate((el) => el.classList.contains("photo"));
  if (!isPhoto) await page.getByLabel("观景模式", { exact: true }).click();
  await page.getByLabel("切换光照", { exact: true }).click();
  await page.locator(".lighting .moments button").filter({ hasText: "清晨" }).click();
  await page.locator(".lighting .levels button").filter({ hasText: "高画质" }).click();
  await page.getByLabel("关闭光照设置", { exact: true }).click();

  await page.getByLabel("回到全景", { exact: true }).click();
  for (let i = 0; i < 3; i++) await page.getByLabel("放大", { exact: true }).click();
  const cx = width / 2, cy = height / 2;
  // At yaw = PI/4 (+X points up-right, -Z points up-left): Lot 3 (4.6, -2.4) is right-up from origin.
  await page.mouse.move(cx + 180, cy - 110);
  await page.mouse.down();
  await page.mouse.move(cx - 80, cy + 40, { steps: 6 });
  await page.mouse.up();
  await settle(page, 280);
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
  const click = (p, cmd) => p.locator(`[data-cmd="${cmd}"]`).last().click();
  const tile = (p, i) => p.locator(`[data-tile="${i}"]`).click();
  const dialogText = (p) => p.locator("dialog").innerText();

  try {
    // 1. Verify 6-day challenge hides 3D Substation Kiosk completely
    const c6 = await browser.newContext({ viewport: { width: 1280, height: 800 }, offline: true, reducedMotion: "reduce" });
    const p6 = await c6.newPage();
    p6.on("pageerror", (e) => errors.push(`c6 pageerror: ${e.message}`));
    await p6.goto(URL);
    await p6.locator("canvas").waitFor({ state: "visible" });
    await settle(p6, 180);
    const k6 = await p6.evaluate(() => window.__PORTSIM_SHUTDOWN_3D__);
    assert.equal(k6?.visible, false, "Kiosk must stay hidden in 6-day challenge");
    console.log("[Isolation] PASS: 6-day challenge kiosk hidden");
    await c6.close();

    // 2. Full Standard Game (?mode=0) investigative walkthrough + 3D evidence captures
    const W = 1280, H = 800;
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, offline: true, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(`std pageerror: ${e.message}`));
    p.on("console", (m) => {
      if (m.type() === "error" || (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))) {
        errors.push(`console(${m.type()}): ${m.text()}`);
      }
    });

    await p.goto(URL + "?mode=0");
    await p.locator("canvas").waitFor({ state: "visible" });
    await click(p, "close");

    // Day 1: compute station on 6
    await tile(p, 6);
    await click(p, "preview0");
    await click(p, "build");
    await click(p, "next");
    await click(p, "close");

    // Day 2: laws (居民持股 + 独立审计)
    await click(p, "laws");
    await click(p, "law3");
    await click(p, "law7");
    await click(p, "close");
    await click(p, "next");
    await click(p, "close");

    // Day 3: pick first tech + build independent grid on 3
    await click(p, "next");
    await p.locator("dialog [data-cmd^=tech]").first().click();
    await tile(p, 3);
    await click(p, "preview3");
    await click(p, "build");
    await click(p, "next");
    await click(p, "close");

    // Day 4: keep ferry (resolve0)
    await click(p, "next");
    await click(p, "resolve0");
    await click(p, "next");
    await click(p, "close");

    // Days 5..7
    for (let d = 5; d <= 7; d++) {
      if (d === 7) {
        await click(p, "next");
        await p.locator("dialog [data-cmd^=tech]").first().click();
      }
      await click(p, "next");
      await click(p, "close");
    }

    // Day 8: inspect Duty Roster!
    await click(p, "next");
    assert.match(await dialogText(p), /云端静默四十分钟/);
    await click(p, "roster");
    const r8Txt = await dialogText(p);
    assert.match(r8Txt, /值班表 · 云端静默夜诊与吊机记录/);
    assert.match(r8Txt, /第 4 天早班船补贴留存/);
    await click(p, "resolve0");
    await settle(p, 160);
    const k8 = await p.evaluate(() => window.__PORTSIM_SHUTDOWN_3D__);
    assert.equal(k8.rosterPosted, true);
    assert.equal(k8.stage, "local_roster");
    console.log("[Day 8] PASS: Duty roster checked & posted on 3D kiosk:", JSON.stringify(k8));

    // Settle to Day 9 & verify follow-up card
    await click(p, "next");
    const r9Txt = await dialogText(p);
    assert.match(r9Txt, /次日回访 · 变电站值班表/);
    await click(p, "close");
    console.log("[Day 9] PASS: Morning follow-up card verified");

    // Advance Days 9..13
    for (let d = 9; d <= 13; d++) {
      if (d === 11) {
        await click(p, "next");
        await p.locator("dialog [data-cmd^=tech]").first().click();
        await click(p, "next");
        await click(p, "resolve2");
      }
      await click(p, "next");
      await click(p, "close");
    }

    // Day 14: verify 3D desync_alert BEFORE deciding
    await settle(p, 200);
    const k14Before = await p.evaluate(() => window.__PORTSIM_SHUTDOWN_3D__);
    assert.equal(k14Before.stage, "desync_alert");
    console.log("[Day 14] PASS: 3D kiosk shows desync_alert:", JSON.stringify(k14Before));

    // Capture Panel 1: 3D Kiosk Day 14 desync_alert (hide photo UI)
    await focusLot3Kiosk(p, W, H);
    await p.evaluate(() => {
      const s = document.createElement("style");
      s.id = "__hide_sd__";
      s.textContent = ".photo :is(aside,nav,.cinema,.suntime){opacity:0!important}";
      document.head.appendChild(s);
    });
    await settle(p, 80);
    await p.screenshot({ path: path.join(OUT, "p1-kiosk-day14-alert.png") });
    await p.evaluate(() => document.getElementById("__hide_sd__")?.remove());
    await p.getByLabel("观景模式", { exact: true }).click();

    // Open Day 14 issue, check meter + ask keeper + revise protocol + reload persistence!
    await click(p, "next");
    await click(p, "check");
    await click(p, "keeper");
    await click(p, "protocol2");
    const d14Txt = await dialogText(p);
    assert.match(d14Txt, /电表比通知晚十一分钟才开始降载/);
    assert.match(d14Txt, /三家医院会签条款/);
    assert.match(d14Txt, /值班工程师可单方拉闸/);
    // Capture Panel 3: Day 14 Investigation UI
    await p.screenshot({ path: path.join(OUT, "p3-day14-investigation-ui.png") });

    // Reload mid-Day-14 & confirm dossier persisted!
    await p.reload();
    await p.locator("canvas").waitFor({ state: "visible" });
    await click(p, "next");
    const d14Reload = await dialogText(p);
    assert.match(d14Reload, /已修订本地停机权/);
    assert.match(d14Reload, /晚十一分钟/);
    await click(p, "resolve2");
    console.log("[Day 14] PASS: Meter + keeper + protocol revision persisted across reload");

    // Settle to Day 15: verify follow-up card, dossier, and 3D isolated_safe seal!
    await click(p, "next");
    const r15Txt = await dialogText(p);
    assert.match(r15Txt, /次日回访 · 配电室封条与刀闸/);
    assert.match(r15Txt, /独立审计封条/);
    await click(p, "dossier");
    const dosTxt = await dialogText(p);
    assert.match(dosTxt, /谁能停机/);
    assert.match(dosTxt, /卷一/);
    assert.match(dosTxt, /卷二/);
    assert.match(dosTxt, /卷三/);
    // Capture Panel 4: Dossier Modal
    await p.screenshot({ path: path.join(OUT, "p4-dossier-modal.png") });
    await click(p, "inspectGrid");
    await settle(p, 200);
    const k15 = await p.evaluate(() => window.__PORTSIM_SHUTDOWN_3D__);
    assert.equal(k15.stage, "isolated_safe");
    assert.ok(["audit", "dual"].includes(k15.sealKind), `Unexpected sealKind ${k15.sealKind}`);
    console.log("[Day 15] PASS: 3D kiosk isolated_safe + seal:", JSON.stringify(k15));

    // Capture Panel 2: 3D Kiosk Day 15 isolated_safe
    await focusLot3Kiosk(p, W, H);
    await p.evaluate(() => {
      const s = document.createElement("style");
      s.id = "__hide_sd__";
      s.textContent = ".photo :is(aside,nav,.cinema,.suntime){opacity:0!important}";
      document.head.appendChild(s);
    });
    await settle(p, 80);
    await p.screenshot({ path: path.join(OUT, "p2-kiosk-day15-safe.png") });
    await p.evaluate(() => document.getElementById("__hide_sd__")?.remove());
    await p.getByLabel("观景模式", { exact: true }).click();

    // Advance Days 15..20 -> referendum -> visit
    for (let d = 15; d <= 20; d++) {
      if (d === 15) {
        await click(p, "next");
        await p.locator("dialog [data-cmd^=tech]").first().click();
      }
      if (d === 17) {
        await click(p, "next");
        await click(p, "resolve0");
      }
      await click(p, "next");
      if (d < 20) await click(p, "close");
    }
    assert.match(await dialogText(p), /最后一次公投/);
    await click(p, "end1");
    assert.match(await dialogText(p), /谁能停机/);
    await click(p, "visit");
    await settle(p, 140);
    await click(p, "dossier");
    assert.match(await dialogText(p), /值班工程师可单方拉闸/);
    console.log("[Day 20] PASS: Referendum & 重返街头 dossier accessible");
    await ctx.close();

    // 3. No-spoiler skip branch check (skip Day 8 & Day 14 check)
    const skCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, offline: true, reducedMotion: "reduce" });
    const ps = await skCtx.newPage();
    ps.setDefaultTimeout(12000);
    ps.on("pageerror", (e) => errors.push(`skip pageerror: ${e.message}`));
    await ps.goto(URL + "?mode=0");
    await ps.locator("canvas").waitFor({ state: "visible" });
    await click(ps, "close");
    for (let d = 1; d <= 15; d++) {
      if ([3, 7, 11, 15].includes(d)) {
        await click(ps, "next");
        await ps.locator("dialog [data-cmd^=tech]").first().click();
      }
      if ([4, 8, 14].includes(d)) {
        await click(ps, "next");
        await click(ps, "resolve1");
      }
      if (d === 11) {
        await click(ps, "next");
        await click(ps, "resolve1");
      }
      await click(ps, "next");
      if (d === 14) {
        const rep15 = await dialogText(ps);
        assert.ok(!rep15.includes("十一分钟"), "Day 15 follow-up must NOT spoil 11 minutes when unchecked");
        assert.match(rep15, /待核实/);
        await click(ps, "dossier");
        const dosSkip = await dialogText(ps);
        assert.ok(!dosSkip.includes("十一分钟"), "Dossier must NOT spoil 11 minutes when unchecked");
        assert.match(dosSkip, /待核实/);
        await click(ps, "close");
      } else {
        await click(ps, "close");
      }
    }
    console.log("[Non-Spoiler] PASS: Skipping investigation shows 待核实 and never spoils 十一分钟");
    await skCtx.close();

    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);

    // Build 2x2 verification plate with generous header spacing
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

cw, ch = 800, 500
pad, gap, hdr_h, lbl_h = 28, 22, 84, 34
W = pad * 2 + cw * 2 + gap
H = hdr_h + pad + (lbl_h + ch + gap) * 2
im = Image.new("RGB", (W, H), (14, 24, 32))
dr = ImageDraw.Draw(im)
dr.text((pad, 18), "《潮汐：临湾港》1.8.0-x1.8 · 远期一《谁能停机》实机证据联动验收图", fill=(243, 235, 221), font=fnt(27, True))
dr.text((pad, 55), "第 8 天值班表 · 第 14 天电表与三院会签条款 · 第 15 天配电室封条 · 三维配电柜现场联动", fill=(158, 198, 206), font=fnt(17))

panels = [
    ("p1-kiosk-day14-alert.png", "1. 第 14 天 · 3D 配电柜告警态（红灯闪烁、电表持续走字）"),
    ("p2-kiosk-day15-safe.png", "2. 第 15 天 · 3D 配电柜安全隔离态（刀闸断开、审计封条在位）"),
    ("p3-day14-investigation-ui.png", "3. 第 14 天调查界面（11 分钟电表延迟 + 三院会签与停机权修订）"),
    ("p4-dossier-modal.png", "4. 《谁能停机》三卷调查卷宗（关联第 4 / 8 / 14 天可查证记录）"),
]
for idx, (fn, title) in enumerate(panels):
    r, c = idx // 2, idx % 2
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(17, True))
    src = Image.open(OUT / fn).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
    im.paste(src, (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)

out_path = OUT / "shutdown-evidence-plate.png"
im.save(out_path, optimize=True)
print(f"Saved {out_path} ({im.size})")
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    console.log("\nALL WHO-CAN-SHUT-DOWN CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("SHUTDOWN CHECK FAILED:", err);
  process.exit(1);
});
