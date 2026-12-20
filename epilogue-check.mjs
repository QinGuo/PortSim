#!/usr/bin/env node
/**
 * End-to-end verification & visual evidence plates generator for
 * PortSim 1.8.0-x1.10 (远期四 · 谁还留在岸上：全六篇街头尾声闭环).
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

async function clickStop(page, label) {
  await page.evaluate((lbl) => {
    const b = [...document.querySelectorAll("nav.stops button")].find(
      (x) => x.textContent?.trim() === lbl,
    );
    if (b) b.click();
  }, label);
}

async function panToWorld(page, W, H, zoomSteps, wx, wz) {
  // Drag while zoomed out (overview focus = (0, 0.48, 0), span = max(21.6, 16.8*W/H) = 26.88 at 1280x800),
  // then zoom in so the target world coordinate stays locked at screen center!
  await page.evaluate(() => {
    const home = document.querySelector('button[aria-label="回到全景"]');
    if (home) home.click();
  });
  await settleFrames(page, 80);
  const span = Math.max(21.6, (16.8 * W) / H);
  const pxPerWorld = W / span;
  const right = (wx - wz) * Math.SQRT1_2;
  const down = (wx + wz) * Math.SQRT1_2 * 0.613; // sin(atan(31 / (40*sqrt(2))))
  const dx = -right * pxPerWorld;
  const dy = -down * pxPerWorld;
  const cx = W / 2,
    cy = H / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + dx, cy + dy, { steps: 6 });
  await page.mouse.up();
  await page.evaluate((n) => {
    const plus = document.querySelector('button[aria-label="放大"]');
    if (plus) for (let i = 0; i < n; i++) plus.click();
  }, zoomSteps);
  await settleFrames(page, 320);
}

async function openSave(browser, save, area = 0, W = 1280, H = 800, errors = [], label = "s") {
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    offline: true,
    reducedMotion: "reduce",
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => errors.push(`${label} pageerror: ${e.message}`));
  p.on("console", (m) => {
    if (
      m.type() === "error" ||
      (m.type() === "warning" && /Shader Error|GL_INVALID/i.test(m.text()))
    ) {
      errors.push(`${label} console(${m.type()}): ${m.text()}`);
    }
  });
  await p.addInitScript(
    (payload) => {
      localStorage.setItem("portsim-city-1-0", JSON.stringify(payload));
    },
    { c: save, area, muted: false, undo: null },
  );
  await p.goto(URL + "?mode=0");
  await p.locator("canvas").waitFor({ state: "visible" });
  await settleFrames(p, 220);
  return { ctx, p };
}

async function main() {
  // 1. 《昂贵的自由》 + 分区共存
  const saveFreedom = ratify(
    playToDay20(17, (c) => {
      if (c.day === 1) {
        c.cash = 600;
        c.grid[3] = 3;
        c.grid[15] = 3;
        c.laws[8] = true;
        c.laws[7] = true;
      }
    }),
    3,
  );

  // 2. 《美丽新动物园》 (批准托管 + 无返回通道)
  const saveZoo = ratify(
    playToDay20(31, (c) => {
      if (c.day === 1) {
        c.cash = 600;
        c.grid[3] = 3;
      }
    }),
    0,
  );

  // 3. Multi-epilogue city (4 simultaneous):
  //    《玻璃全景监狱》(lot 7 park) + 《赛博九龙城寨》(lot 6 workshop)
  //    + 《玻璃棺里的食莲人》(lot 10 ferry shelter) + 《数字附庸》(area 1 lot 0 university)
  const rawMulti = playToDay20(43, (c) => {
    if (c.day === 1) {
      c.cash = 700;
      c.grid[0] = 0;
      c.grid[3] = 3;
      c.grid[6] = 6; // 工坊
      c.grid[7] = 7; // 公园
      c.grid[12] = 4; // 学园湾大学
      c.laws[1] = true; // 全民分红
      c.laws[2] = true; // 公共服务
      c.laws[9] = true; // 职业培训
      c.levels[3] = 4; // 社区算力
      c.levels[4] = 4; // 交通算力
      c.levels[5] = 4; // 文娱算力
      c.contracts = [0, 1, 1]; // 星河洲公共云 + 晴沙港平台订单
      c.ai = 2;
    }
  });
  const saveMulti = ratify(
    {
      ...rawMulti,
      decisions: [
        rawMulti.decisions[0],
        1, // Day 8 优先港口
        rawMulti.decisions[2],
        1, // Day 14 继续运行
        rawMulti.decisions[4],
      ],
    },
    2, // 延期谈判 (also shows ExtensionSealSheet on Lot 3)
  );

  // 4. Legacy pre-1.8 save missing families & evidence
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
  const W = 1280,
    H = 800;

  try {
    // 0. 6-day challenge isolation check
    const c6 = await browser.newContext({
      viewport: { width: W, height: H },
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

    // 1. 《昂贵的自由》 + 分区共存
    {
      const { ctx, p } = await openSave(browser, saveFreedom, 0, W, H, errors, "freedom");
      await click(p, "epilogue");
      assert.match(await dialogText(p), /新价目牌与旧价餐券抽屉/);
      await click(p, "visitObject");
      await settleFrames(p, 260);
      const t3d = await p.evaluate(() => window.__PORTSIM_EPILOGUE_3D__);
      assert.equal(t3d.costlyFreedom, true);
      assert.equal(t3d.partitionMap, true);
      await enterCleanPhoto(p, "清晨");
      await clickStop(p, "早餐街");
      await settleFrames(p, 300);
      await p.screenshot({ path: path.join(OUT, "six-1-costly-freedom.png") });
      await exitCleanPhoto(p);
      console.log("[1/6 《昂贵的自由》] PASS:", JSON.stringify(t3d));
      await ctx.close();
    }

    // 2. 《美丽新动物园》 (批准托管 + 无返回通道)
    {
      const { ctx, p } = await openSave(browser, saveZoo, 0, W, H, errors, "zoo");
      assert.match(await dialogText(p), /美丽新动物园/);
      await click(p, "epilogue");
      assert.match(await dialogText(p), /空置晨班长椅与模拟海堤海风终端/);
      await p.screenshot({ path: path.join(OUT, "ui-3-brave-new-zoo.png") });
      await click(p, "visitObject");
      await settleFrames(p, 260);
      const t3d = await p.evaluate(() => window.__PORTSIM_EPILOGUE_3D__);
      assert.equal(t3d.braveNewZoo, true);
      await enterCleanPhoto(p, "落日");
      await panToWorld(p, W, H, 4, -3.75, 6.18);
      await p.screenshot({ path: path.join(OUT, "six-2-brave-new-zoo.png") });
      await exitCleanPhoto(p);
      console.log("[2/6 《美丽新动物园》] PASS:", JSON.stringify(t3d));
      await ctx.close();
    }

    // 3..6 Multi-epilogue city (4 simultaneous + .pairs yearbook + 320x640 mobile non-overflow)
    {
      const { ctx, p } = await openSave(browser, saveMulti, 0, W, H, errors, "multi");
      // Yearbook .pairs 2-column grid check
      await click(p, "log");
      const hasPairsYb = await p.locator("dialog .pairs button").count();
      assert.ok(hasPairsYb >= 4, `Expected >=4 epilogue buttons in yearbook .pairs, got ${hasPairsYb}`);
      await p.screenshot({ path: path.join(OUT, "ui-1-yearbook-pairs.png") });
      console.log(`[Multi Yearbook] PASS: ${hasPairsYb} epilogue buttons in .pairs grid`);

      // Open multi-epilogue modal and capture UI
      await click(p, "openEpilogue0");
      const hasPairsModal = await p.locator("dialog .pairs button").count();
      assert.ok(hasPairsModal >= 4);
      await p.screenshot({ path: path.join(OUT, "ui-2-multi-epilogue-modal.png") });

      // Check 3D state in District 0 (panopticon + kowloon + lotus + extensionSeal)
      await click(p, "visitObject");
      await settleFrames(p, 260);
      const t0 = await p.evaluate(() => window.__PORTSIM_EPILOGUE_3D__);
      assert.equal(t0.glassPanopticon, true);
      assert.equal(t0.cyberKowloon, true);
      assert.equal(t0.lotusInGlass, true);
      assert.equal(t0.digitalVassal, false);
      assert.equal(t0.extensionSeal, true);
      console.log("[Multi District 0 3D] PASS:", JSON.stringify(t0));

      // Capture 3/6 《玻璃全景监狱》 (Lot 7 park: x=5.08, z=1.62)
      await enterCleanPhoto(p, "清晨");
      await panToWorld(p, W, H, 4, 5.08, 1.62);
      await p.screenshot({ path: path.join(OUT, "six-3-glass-panopticon.png") });
      console.log("[3/6 《玻璃全景监狱》] PASS");

      // Capture 4/6 《赛博九龙城寨》 (Lot 6 workshop east alley: x=3.52, z=0.72)
      await setLighting(p, "夜晚");
      await panToWorld(p, W, H, 4, 3.52, 0.72);
      await p.screenshot({ path: path.join(OUT, "six-4-cyber-kowloon.png") });
      console.log("[4/6 《赛博九龙城寨》] PASS");

      // Capture 5/6 《玻璃棺里的食莲人》 (Lot 10 ferry promenade: x=-1.75, z=6.18)
      await setLighting(p, "蓝调");
      await panToWorld(p, W, H, 4, -1.75, 6.18);
      await p.screenshot({ path: path.join(OUT, "six-5-lotus-in-glass.png") });
      await exitCleanPhoto(p);
      console.log("[5/6 《玻璃棺里的食莲人》] PASS");

      // Switch to District 1 (学园湾) to capture 6/6 《数字附庸》 (Lot 0 university SE corner: x=-4.66, z=-2.38)
      await click(p, "visitArea1");
      await settleFrames(p, 260);
      const t1 = await p.evaluate(() => window.__PORTSIM_EPILOGUE_3D__);
      assert.equal(t1.digitalVassal, true);
      assert.equal(t1.vassalLot, 0);
      assert.equal(t1.lotusInGlass, false);
      await enterCleanPhoto(p, "清晨");
      await panToWorld(p, W, H, 4, -4.66, -2.38);
      await p.screenshot({ path: path.join(OUT, "six-6-digital-vassal.png") });
      await exitCleanPhoto(p);
      console.log("[6/6 《数字附庸》] PASS:", JSON.stringify(t1));

      // Mobile 320x640 non-overflow check for .pairs multi-epilogue modal
      await p.setViewportSize({ width: 320, height: 640 });
      await click(p, "epilogue");
      await settleFrames(p, 200);
      const overflow = await p.evaluate(() => {
        const d = document.querySelector("dialog");
        return d ? { sw: d.scrollWidth, cw: d.clientWidth } : { sw: 0, cw: 0 };
      });
      assert.ok(
        overflow.sw <= overflow.cw + 1,
        `320x640 modal horizontal overflow: scrollWidth=${overflow.sw} > clientWidth=${overflow.cw}`,
      );
      await p.screenshot({ path: path.join(OUT, "ui-4-mobile-320.png") });
      console.log(`[Mobile 320×640] PASS: scrollWidth=${overflow.sw} <= clientWidth=${overflow.cw}`);
      await ctx.close();
    }

    // Legacy pre-1.8 save fallback
    {
      const { ctx, p } = await openSave(browser, saveLegacy, 0, W, H, errors, "legacy");
      const resLeg = await dialogText(p);
      assert.match(resLeg, /分区共存/);
      assert.ok(!resLeg.includes("街头尾声 · 《昂贵的自由》"));
      await click(p, "epilogue");
      assert.match(await dialogText(p), /旧版存档/);
      await click(p, "close");
      await click(p, "visit");
      await click(p, "visitArea0");
      await click(p, "result");
      console.log("[Legacy Save] PASS: Pre-1.8 save falls back cleanly");
      await ctx.close();
    }

    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);

    // Generate 3x2 all-six 3D plate and 2x2 UI plate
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

# Plate A: 3x2 All-Six 3D Street Epilogue Showcase
cw, ch = 640, 400
pad, gap, hdr_h, lbl_h = 26, 20, 86, 32
W = pad * 2 + cw * 3 + gap * 2
H = hdr_h + pad + (lbl_h + ch + gap) * 2
im = Image.new("RGB", (W, H), (14, 24, 32))
dr = ImageDraw.Draw(im)
dr.text((pad, 18), "《潮汐：临湾港》1.8.0-x1.10 · 远期四《谁还留在岸上》全六篇三维街头物件验收图", fill=(243, 235, 221), font=fnt(28, True))
dr.text((pad, 56), "全六篇与发展方向（t.path）解耦 · 各自落脚可回访微缩物件 · 覆盖清晨 / 落日 / 蓝调 / 夜晚实时光影", fill=(158, 198, 206), font=fnt(17))

six = [
    ("six-1-costly-freedom.png", "1. 《昂贵的自由》· 旧港早餐街新价目牌与餐券抽屉"),
    ("six-2-brave-new-zoo.png", "2. 《美丽新动物园》· 旧港海堤空长椅与海风终端"),
    ("six-3-glass-panopticon.png", "3. 《玻璃全景监狱》· 公园公告栏、探头与取号机"),
    ("six-4-cyber-kowloon.png", "4. 《赛博九龙城寨》· 工坊船图木箱与候单灯墙"),
    ("six-5-lotus-in-glass.png", "5. 《玻璃棺里的食莲人》· 渡口冰箱收据与追剧屏"),
    ("six-6-digital-vassal.png", "6. 《数字附庸》· 学园湾大学排队凭证打印机终端"),
]
for idx, (fn, title) in enumerate(six):
    r, c = idx // 3, idx % 3
    x = pad + c * (cw + gap)
    y = hdr_h + r * (lbl_h + ch + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(16, True))
    src = Image.open(OUT / fn).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
    im.paste(src, (x, y + lbl_h))
    dr.rectangle([x, y + lbl_h, x + cw, y + lbl_h + ch], outline=(52, 78, 96), width=2)

p_six = OUT / "epilogue-all-six-plate.png"
im.save(p_six, optimize=True)
print(f"Saved {p_six} ({im.size})")

# Plate B: 2x2 Multi-Epilogue UI & Mobile Verification
cw2, ch2 = 760, 475
W2 = pad * 2 + cw2 * 2 + gap
H2 = hdr_h + pad + (lbl_h + ch2 + gap) * 2
im2 = Image.new("RGB", (W2, H2), (14, 24, 32))
dr2 = ImageDraw.Draw(im2)
dr2.text((pad, 18), "《潮汐：临湾港》1.8.0-x1.10 · 多篇尾声年鉴切换、家庭路由与手机端防溢出验收", fill=(243, 235, 221), font=fnt(26, True))
dr2.text((pad, 56), "两列 .pairs 网格支持 3–6 篇同时成立 · 堆叠「决定 → 结果」追溯链 · 320×640 竖屏零横向溢出", fill=(158, 198, 206), font=fnt(17))

uis = [
    ("ui-1-yearbook-pairs.png", "1. 城市年鉴 · 4 篇尾声两列 .pairs 切换入口"),
    ("ui-2-multi-epilogue-modal.png", "2. 街头尾声页 · 多地点切换与追溯因果链"),
    ("ui-3-brave-new-zoo.png", "3. 《美丽新动物园》· 批准托管无返回通道核对"),
    ("ui-4-mobile-320.png", "4. 手机竖屏 320×640 · 两列尾声按钮零溢出"),
]
for idx, (fn, title) in enumerate(uis):
    r, c = idx // 2, idx % 2
    x = pad + c * (cw2 + gap)
    y = hdr_h + r * (lbl_h + ch2 + gap)
    dr2.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(17, True))
    src = Image.open(OUT / fn).convert("RGB")
    if fn == "ui-4-mobile-320.png":
        # Preserve mobile aspect ratio centered on dark slate backdrop
        scale = ch2 / src.height
        nw = int(src.width * scale)
        resized = src.resize((nw, ch2), Image.Resampling.LANCZOS)
        canvas = Image.new("RGB", (cw2, ch2), (18, 30, 39))
        canvas.paste(resized, ((cw2 - nw) // 2, 0))
        im2.paste(canvas, (x, y + lbl_h))
    else:
        im2.paste(src.resize((cw2, ch2), Image.Resampling.LANCZOS), (x, y + lbl_h))
    dr2.rectangle([x, y + lbl_h, x + cw2, y + lbl_h + ch2], outline=(52, 78, 96), width=2)

p_ui = OUT / "epilogue-ui-plate.png"
im2.save(p_ui, optimize=True)
print(f"Saved {p_ui} ({im2.size})")
`;
    execFileSync("python3", ["-c", py], { stdio: "inherit" });
    console.log("\nALL SIX STREET EPILOGUE CHECKS PASSED.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("EPILOGUE CHECK FAILED:", err);
  process.exit(1);
});
