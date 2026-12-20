#!/usr/bin/env node
/**
 * End-to-end verification & 2x2 visual evidence plate generator for
 * PortSim 1.8.0-x1.9 (远期四 · 谁还留在岸上：《昂贵的自由》《数字附庸》).
 */
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  newCity,
  duration,
  breakthrough,
  offers,
  issue,
  decide,
  settle,
  ratify,
} from "./society.ts";

const DIST = path.resolve("dist/index.html");
const URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/epilogue");
fs.mkdirSync(OUT, { recursive: true });

function playToDay20(seed, mutate) {
  let c = newCity(0, seed);
  while (c.day <= duration(c)) {
    mutate(c);
    if (breakthrough(c)) {
      const opts = offers(c);
      c.tech.push(opts[0]);
    }
    const q = issue(c);
    if (q) c = decide(c, q.available ? 2 : 1);
    c = settle(c);
  }
  return c;
}

async function settleFrames(page, ms = 240) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

async function setLighting(page, hourLabel = "清晨") {
  await page.evaluate((label) => {
    const btn = document.querySelector('button[aria-label="切换光照"]');
    if (btn) btn.click();
    const moment = [...document.querySelectorAll(".lighting .moments button")].find(
      (b) => b.textContent?.includes(label),
    );
    if (moment) moment.click();
    const tier = [...document.querySelectorAll(".lighting .levels button")].find(
      (b) => b.textContent?.includes("高画质"),
    );
    if (tier) tier.click();
    const close = document.querySelector('button[aria-label="关闭光照设置"]');
    if (close) close.click();
  }, hourLabel);
}

async function enterCleanPhoto(page, hourLabel = "清晨") {
  await setLighting(page, hourLabel);
  await page.evaluate(() => {
    const main = document.querySelector("main");
    if (main && !main.classList.contains("photo")) {
      const photoBtn = document.querySelector('button[aria-label="观景模式"]');
      if (photoBtn) photoBtn.click();
    }
    let s = document.getElementById("__hide_ep__");
    if (!s) {
      s = document.createElement("style");
      s.id = "__hide_ep__";
      s.textContent =
        ".photo :is(aside,nav,.cinema,.suntime),footer,#goal,#hint,.pin,header{opacity:0!important}";
      document.head.appendChild(s);
    }
  });
  await settleFrames(page, 260);
}

async function exitCleanPhoto(page) {
  await page.evaluate(() => {
    document.getElementById("__hide_ep__")?.remove();
    const main = document.querySelector("main");
    if (main && main.classList.contains("photo")) {
      const photoBtn = document.querySelector('button[aria-label="观景模式"]');
      if (photoBtn) photoBtn.click();
    }
  });
  await settleFrames(page, 120);
}

async function main() {
  // Build real deterministic 20-day saves directly from society.ts
  const rawFreedom = playToDay20(17, (c) => {
    if (c.day === 1) {
      c.cash = 600;
      c.grid[3] = 3;
      c.grid[15] = 3;
      c.laws[8] = true;
      c.laws[7] = true;
    }
  });
  const saveFreedom = ratify(rawFreedom, 3); // 分区共存

  const rawBoth = playToDay20(19, (c) => {
    if (c.day === 1) {
      c.cash = 600;
      c.grid[3] = 3; // District 0 island grid
      c.grid[12] = 4; // District 1 (学园湾) lot 0 大学 with NO island grid
      c.laws[8] = true; // 迁移与退出
      c.contracts = [0, 1, 0]; // ordinary public cloud contract
    }
  });
  const saveBoth = ratify(
    {
      ...rawBoth,
      decisions: [
        rawBoth.decisions[0],
        1, // Day 8 优先港口
        rawBoth.decisions[2],
        1, // Day 14 继续运行
        rawBoth.decisions[4],
      ],
    },
    2, // 延期谈判
  );

  const saveLegacy = JSON.parse(JSON.stringify(saveFreedom));
  for (const row of saveLegacy.log) {
    delete row.families;
    delete row.evidence;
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

  const errors = [];
  const click = (p, cmd) => p.locator(`[data-cmd="${cmd}"]`).last().click();
  const dialogText = (p) => p.locator("dialog").innerText();

  try {
    // 0. 6-day challenge isolation check
    const c6 = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      offline: true,
      reducedMotion: "reduce",
    });
    const p6 = await c6.newPage();
    p6.on("pageerror", (e) => errors.push(`c6 pageerror: ${e.message}`));
    await p6.goto(URL);
    await p6.locator("canvas").waitFor({ state: "visible" });
    await settleFrames(p6, 180);
    const ep6 = await p6.evaluate(() => window.__PORTSIM_EPILOGUE_3D__);
    assert.equal(ep6?.active, false, "Epilogue props must stay hidden in 6-day mode");
    console.log("[Isolation] PASS: 6-day challenge epilogue props hidden");
    await c6.close();

    // 1. Scenario 1: 《昂贵的自由》 + 分区共存
    const W = 1280,
      H = 800;
    const ctx1 = await browser.newContext({
      viewport: { width: W, height: H },
      offline: true,
      reducedMotion: "reduce",
    });
    const p1 = await ctx1.newPage();
    p1.setDefaultTimeout(12000);
    p1.on("pageerror", (e) => errors.push(`s1 pageerror: ${e.message}`));
    p1.on("console", (m) => {
      if (
        m.type() === "error" ||
        (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))
      ) {
        errors.push(`s1 console(${m.type()}): ${m.text()}`);
      }
    });
    await p1.addInitScript((payload) => {
      localStorage.setItem("portsim-city-1-0", JSON.stringify(payload));
    }, { c: saveFreedom, area: 0, muted: false, undo: null });
    await p1.goto(URL + "?mode=0");
    await p1.locator("canvas").waitFor({ state: "visible" });
    await settleFrames(p1, 220);

    const res1 = await dialogText(p1);
    assert.match(res1, /分区共存/);
    assert.match(res1, /昂贵的自由/);
    await click(p1, "epilogue");
    const ep1Txt = await dialogText(p1);
    assert.match(ep1Txt, /新价目牌与旧价餐券抽屉/);
    assert.match(ep1Txt, /可追溯因果链/);
    assert.match(ep1Txt, /二十日实际账目/);
    assert.match(ep1Txt, /公投次日估算/);
    await p1.screenshot({ path: path.join(OUT, "p3-costly-freedom-ui.png") });
    console.log("[Scenario 1 UI] PASS: 《昂贵的自由》 modal + traceability verified");

    // Walk straight to object on Ah Tang's breakfast street
    await click(p1, "visitObject");
    await settleFrames(p1, 260);
    const prop1 = await p1.evaluate(() => window.__PORTSIM_EPILOGUE_3D__);
    assert.equal(prop1.active, true);
    assert.equal(prop1.costlyFreedom, true);
    assert.equal(prop1.partitionMap, true);
    console.log("[Scenario 1 3D] PASS:", JSON.stringify(prop1));

    // Close-up of Ah Tang's breakfast street showing the new price board & voucher drawer
    await enterCleanPhoto(p1, "清晨");
    await p1.evaluate(() => {
      const b = [...document.querySelectorAll("nav.stops button")].find(
        (x) => x.textContent?.trim() === "早餐街",
      );
      if (b) b.click();
    });
    await settleFrames(p1, 300);
    await p1.screenshot({ path: path.join(OUT, "p1-ah-tang-price-board-3d.png") });
    await exitCleanPhoto(p1);
    await ctx1.close();

    // 2. Scenario 2: Multi-epilogue yearbook switching -> 《数字附庸》 + 延期谈判
    const ctx2 = await browser.newContext({
      viewport: { width: W, height: H },
      offline: true,
      reducedMotion: "reduce",
    });
    const p2 = await ctx2.newPage();
    p2.setDefaultTimeout(12000);
    p2.on("pageerror", (e) => errors.push(`s2 pageerror: ${e.message}`));
    p2.on("console", (m) => {
      if (
        m.type() === "error" ||
        (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))
      ) {
        errors.push(`s2 console(${m.type()}): ${m.text()}`);
      }
    });
    await p2.addInitScript((payload) => {
      localStorage.setItem("portsim-city-1-0", JSON.stringify(payload));
    }, { c: saveBoth, area: 0, muted: false, undo: null });
    await p2.goto(URL + "?mode=0");
    await p2.locator("canvas").waitFor({ state: "visible" });
    await settleFrames(p2, 220);

    // Open yearbook and verify multi-epilogue location switching
    await click(p2, "log");
    const ybTxt = await dialogText(p2);
    assert.match(ybTxt, /昂贵的自由/);
    assert.match(ybTxt, /数字附庸/);
    await click(p2, "openEpilogue1");
    const ep2Txt = await dialogText(p2);
    assert.match(ep2Txt, /数字附庸/);
    assert.match(ep2Txt, /优先接电申请表与排队凭证打印机/);
    assert.match(ep2Txt, /延期谈判/);
    await p2.screenshot({ path: path.join(OUT, "p4-digital-vassal-ui.png") });
    console.log("[Scenario 2 UI] PASS: Yearbook flip -> 《数字附庸》 + 延期谈判 verified");

    // Jump directly to District 1 (学园湾) university lot 0
    await click(p2, "visitObject");
    await settleFrames(p2, 280);
    const prop2 = await p2.evaluate(() => window.__PORTSIM_EPILOGUE_3D__);
    assert.equal(prop2.active, true);
    assert.equal(prop2.digitalVassal, true);
    assert.equal(prop2.vassalLot, 0);
    assert.equal(prop2.extensionSeal, true);
    console.log("[Scenario 2 3D] PASS:", JSON.stringify(prop2));

    // Frame District 1 lot 0 SE corner apron (-4.66, 0.06, -2.38) cleanly
    await enterCleanPhoto(p2, "清晨");
    await p2.evaluate(() => {
      const home = document.querySelector('button[aria-label="回到全景"]');
      if (home) home.click();
      const plus = document.querySelector('button[aria-label="放大"]');
      if (plus) {
        plus.click();
        plus.click();
        plus.click();
      }
    });
    const cx = W / 2,
      cy = H / 2;
    await p2.mouse.move(cx - 170, cy - 120);
    await p2.mouse.down();
    await p2.mouse.move(cx + 80, cy + 75, { steps: 6 });
    await p2.mouse.up();
    await settleFrames(p2, 320);
    await p2.screenshot({ path: path.join(OUT, "p2-vassal-queue-terminal-3d.png") });
    await exitCleanPhoto(p2);
    await ctx2.close();

    // 3. Scenario 3: Legacy pre-1.8 save missing families/evidence
    const ctx3 = await browser.newContext({
      viewport: { width: W, height: H },
      offline: true,
      reducedMotion: "reduce",
    });
    const p3 = await ctx3.newPage();
    p3.setDefaultTimeout(12000);
    p3.on("pageerror", (e) => errors.push(`s3 pageerror: ${e.message}`));
    await p3.addInitScript((payload) => {
      localStorage.setItem("portsim-city-1-0", JSON.stringify(payload));
    }, { c: saveLegacy, area: 0, muted: false, undo: null });
    await p3.goto(URL + "?mode=0");
    await p3.locator("canvas").waitFor({ state: "visible" });
    await settleFrames(p3, 180);
    const resLeg = await dialogText(p3);
    assert.match(resLeg, /分区共存/);
    assert.ok(!resLeg.includes("街头尾声 · 《昂贵的自由》"), "Legacy save must NOT fabricate epilogue preview");
    await click(p3, "epilogue");
    assert.match(await dialogText(p3), /旧版存档/);
    await click(p3, "close");
    await click(p3, "visit");
    await click(p3, "visitArea0");
    await click(p3, "result");
    console.log("[Legacy Save] PASS: Pre-1.8 save falls back cleanly with post-vote visit");
    await ctx3.close();

    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);

    // Build 2x2 verification plate (generous 84px header margin)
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
dr.text((pad, 18), "《潮汐：临湾港》1.8.0-x1.9 · 远期四《谁还留在岸上》街头尾声实机验收图", fill=(243, 235, 221), font=fnt(27, True))
dr.text((pad, 55), "《昂贵的自由》阿棠新价目牌 · 《数字附庸》排队凭证打印机 · 年鉴多地点翻阅 · 四项公投次日回访", fill=(158, 198, 206), font=fnt(17))

panels = [
    ("p1-ah-tang-price-board-3d.png", "1. 《昂贵的自由》· 旧港早餐街 3D 新价目牌与餐券抽屉"),
    ("p2-vassal-queue-terminal-3d.png", "2. 《数字附庸》· 学园湾大学 3D 排队凭证打印机终端"),
    ("p3-costly-freedom-ui.png", "3. 《昂贵的自由》尾声页（可追溯因果链 + 分区共存账目）"),
    ("p4-digital-vassal-ui.png", "4. 《数字附庸》尾声页（年鉴切换 + 延期谈判账目核对）"),
]
for idx, (fn, title) in enumerate(panels):
    r, c = idx // 2, idx % 2
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(17, True))
    src = Image.open(OUT / fn).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
    im.paste(src, (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)

out_path = OUT / "epilogue-evidence-plate.png"
im.save(out_path, optimize=True)
print(f"Saved {out_path} ({im.size})")
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    console.log("\nALL WHO-STAYS-ASHORE EPILOGUE CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("EPILOGUE CHECK FAILED:", err);
  process.exit(1);
});
