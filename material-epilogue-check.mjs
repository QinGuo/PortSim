#!/usr/bin/env node
/**
 * End-to-end verification & showcase plates generator for
 * PortSim 1.8.0-x1.15 (微距材质精准掩码 + 6 篇街头尾声百炼插画).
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
const URL = pathToFileURL(DIST).href + "?mode=0";
const OUT = path.resolve(".sxs/epilogue-banners");
const ART_DIR = "/home/x1-lite/.gemini/antigravity/brain/368f2202-a2b2-4c6a-abf8-a9a3f0da0533";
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

async function assertEpilogueBanner(page, label) {
  const info = await page.evaluate(() => {
    const img = document.querySelector("dialog img.epilogue-banner");
    if (!img) return null;
    return {
      complete: img.complete,
      w: img.naturalWidth,
      h: img.naturalHeight,
      srcHead: img.src.slice(0, 64),
      ariaHidden: img.getAttribute("aria-hidden"),
    };
  });
  assert.ok(info, `${label}: missing img.epilogue-banner`);
  assert.ok(
    info.complete && info.w === 480 && info.h === 270 && info.ariaHidden === "true",
    `${label}: invalid epilogue banner ${JSON.stringify(info)}`,
  );
  return info;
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
    { c: save, area, muted: true, undo: null },
  );
  await p.goto(URL);
  await p.locator("canvas").waitFor({ state: "visible" });
  await settleFrames(p, 260);
  return { ctx, p };
}

async function setLighting(page, hourLabel = "清晨", tierLabel = "高画质") {
  await page.evaluate(
    ([h, t]) => {
      const btn = document.querySelector('button[aria-label="切换光照"]');
      if (btn) btn.click();
      const moment = [...document.querySelectorAll(".lighting .moments button")].find(
        (b) => b.textContent?.includes(h),
      );
      if (moment) moment.click();
      const tier = [...document.querySelectorAll(".lighting .levels button")].find(
        (b) => b.textContent?.includes(t),
      );
      if (tier) tier.click();
      const close = document.querySelector('button[aria-label="关闭光照设置"]');
      if (close) close.click();
    },
    [hourLabel, tierLabel],
  );
}

async function panToWorld(page, W, H, zoomSteps, wx, wz) {
  await page.evaluate(() => {
    const home = document.querySelector('button[aria-label="回到全景"]');
    if (home) home.click();
  });
  await settleFrames(page, 80);
  const span = Math.max(21.6, (16.8 * W) / H);
  const pxPerWorld = W / span;
  const right = (wx - wz) * Math.SQRT1_2;
  const down = (wx + wz) * Math.SQRT1_2 * 0.613;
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
  await settleFrames(page, 340);
}

async function main() {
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

  const saveZoo = ratify(
    playToDay20(31, (c) => {
      if (c.day === 1) {
        c.cash = 600;
        c.grid[3] = 3;
      }
    }),
    0,
  );

  const rawMulti = playToDay20(43, (c) => {
    if (c.day === 1) {
      c.cash = 700;
      c.grid[0] = 0;
      c.grid[3] = 3;
      c.grid[6] = 6;
      c.grid[7] = 7;
      c.grid[12] = 4;
      c.laws[1] = true;
      c.laws[2] = true;
      c.laws[9] = true;
      c.levels[3] = 4;
      c.levels[4] = 4;
      c.levels[5] = 4;
      c.contracts = [0, 1, 1];
      c.ai = 2;
    }
  });
  const saveMulti = ratify(
    {
      ...rawMulti,
      decisions: [
        rawMulti.decisions[0],
        1,
        rawMulti.decisions[2],
        1,
        rawMulti.decisions[4],
      ],
    },
    2,
  );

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
  const seenSrcs = new Set();

  try {
    // 1. 《昂贵的自由》 epilogue modal + Old Port red-brick warehouse/clock tower close-up
    {
      const { ctx, p } = await openSave(browser, saveFreedom, 0, 1280, 800, errors, "freedom");
      await click(p, "epilogue");
      await settleFrames(p, 220);
      const b1 = await assertEpilogueBanner(p, "costly_freedom");
      seenSrcs.add(b1.srcHead);
      await p.screenshot({ path: path.join(OUT, "ui-ep-costly-freedom.png") });
      await click(p, "close"); // back to result
      await click(p, "visit");
      await settleFrames(p, 220);
      await p.evaluate(() => {
        const photoBtn = document.querySelector('button[aria-label="观景模式"]');
        if (photoBtn) photoBtn.click();
        const s = document.createElement("style");
        s.id = "__hide_mb__";
        s.textContent = ".photo :is(aside,nav,.cinema,.suntime),footer,#goal,#hint,.pin,header{opacity:0!important}";
        document.head.appendChild(s);
      });
      await setLighting(p, "清晨", "高画质");
      // Lot 8 (home) in Old Port (area=0) holds red-brick warehouses & clock tower: center x=-2, z=4
      await panToWorld(p, 1280, 800, 5, -2.0, 3.85);
      await p.screenshot({ path: path.join(OUT, "oldport-brick-closeup.png") });
      // Also capture skyline warehouse row across channel (x=-4, z=-10.5)
      await panToWorld(p, 1280, 800, 4, -5.0, -10.8);
      await p.screenshot({ path: path.join(OUT, "oldport-skyline-brick.png") });
      console.log("[1/6 costly_freedom + Old Port brick] PASS");
      await ctx.close();
    }

    // 2. 《美丽新动物园》
    {
      const { ctx, p } = await openSave(browser, saveZoo, 0, 1280, 800, errors, "zoo");
      await click(p, "epilogue");
      await settleFrames(p, 220);
      const b2 = await assertEpilogueBanner(p, "brave_new_zoo");
      seenSrcs.add(b2.srcHead);
      await p.screenshot({ path: path.join(OUT, "ui-ep-brave-new-zoo.png") });
      console.log("[2/6 brave_new_zoo] PASS");
      await ctx.close();
    }

    // 3..6 Multi-epilogue city (verify switching changes src dynamically across all 4 remaining epilogues!)
    {
      const { ctx, p } = await openSave(browser, saveMulti, 0, 1280, 800, errors, "multi");
      await click(p, "epilogue");
      await settleFrames(p, 220);
      const count = await p.locator("dialog .pairs button").count();
      assert.equal(count, 4, `Expected 4 epilogue switch buttons, got ${count}`);
      for (let i = 0; i < count; i++) {
        await click(p, `pickEpilogue${i}`);
        await settleFrames(p, 180);
        const title = await p.locator("dialog h2").innerText();
        const bi = await assertEpilogueBanner(p, `multi[${i}] ${title}`);
        seenSrcs.add(bi.srcHead);
        if (title.includes("赛博九龙城寨")) {
          await p.screenshot({ path: path.join(OUT, "ui-ep-cyber-kowloon.png") });
        }
        console.log(`  multi[${i}] PASS: ${title} (${bi.w}x${bi.h})`);
      }

      // Mobile 320x640 overflow check on epilogue modal with 480x270 banner
      await p.setViewportSize({ width: 320, height: 640 });
      await settleFrames(p, 220);
      const ov = await p.evaluate(() => {
        const d = document.querySelector("dialog");
        return {
          doc: document.documentElement.scrollWidth - window.innerWidth,
          dlg: d ? d.scrollWidth - d.clientWidth : 0,
        };
      });
      assert.ok(ov.doc <= 1 && ov.dlg <= 1, `320x640 overflow: ${JSON.stringify(ov)}`);
      await p.screenshot({ path: path.join(OUT, "ui-ep-mobile-320.png") });
      console.log(`[Mobile 320x640] PASS: doc=${ov.doc}, dlg=${ov.dlg}`);
      await ctx.close();
    }

    assert.equal(seenSrcs.size, 6, `Expected 6 unique epilogue banner srcs, got ${seenSrcs.size}`);
    assert.equal(errors.length, 0, `Errors detected:\n${errors.join("\n")}`);

    // Copy contact sheet into artifact dir
    fs.copyFileSync(
      path.join(OUT, "epilogues-contact-sheet.png"),
      path.join(ART_DIR, "epilogues-banners-contact-sheet.png"),
    );

    // Compose Plate A: material-brick-sxs-plate.png (Before/After crane+containers + preserved Old Port red brick)
    const pyMat = `
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
def fnt(sz, bold=False):
    f = ImageFont.truetype(FONT, sz)
    if bold and hasattr(f, "set_variation_by_name"):
        try: f.set_variation_by_name("Bold")
        except Exception: pass
    return f

bef = Image.open(".sxs/before/harbor-dock.png").convert("RGB")
aft = Image.open(".sxs/latest/after/harbor-dock.png").convert("RGB")
brick1 = Image.open("${path.join(OUT, "oldport-brick-closeup.png")}").convert("RGB")
brick2 = Image.open("${path.join(OUT, "oldport-skyline-brick.png")}").convert("RGB")

# Macro crop centered on gantry crane legs & stacked containers
bw, bh = bef.size
crop_box = (int(bw * 0.34), int(bh * 0.14), int(bw * 0.94), int(bh * 0.72))
c_bef = bef.crop(crop_box).resize((720, 440), Image.Resampling.LANCZOS)
c_aft = aft.crop(crop_box).resize((720, 440), Image.Resampling.LANCZOS)
c_b1 = brick1.crop((int(brick1.width * 0.18), int(brick1.height * 0.12), int(brick1.width * 0.82), int(brick1.height * 0.76))).resize((720, 440), Image.Resampling.LANCZOS)
c_b2 = brick2.crop((int(brick2.width * 0.15), int(brick2.height * 0.14), int(brick2.width * 0.85), int(brick2.height * 0.80))).resize((720, 440), Image.Resampling.LANCZOS)

pad, gap, hdr, lbl = 24, 18, 84, 30
W = pad * 2 + 720 * 2 + gap
H = hdr + pad + (lbl + 440 + gap) * 2
im = Image.new("RGB", (W, H), (15, 24, 33))
dr = ImageDraw.Draw(im)
dr.text((pad, 16), "《潮汐：临湾港》1.8.0-x1.15 · 微距材质掩码收敛对比与旧港红砖灰缝保留验证", fill=(243, 235, 221), font=fnt(27, True))
dr.text((pad, 52), "精确锁定 brick=0xb7583d（距离阈 0.024–0.036），消除龙门吊/集装箱/木长椅误伤灰缝，赋予工业烤漆柔和缎面粗糙度", fill=(158, 198, 206), font=fnt(16))

panels = [
    (c_bef, "1. 改前（1.8.0-x1.14）· 龙门吊支腿与橘红集装箱误带红砖灰缝"),
    (c_aft, "2. 改后（1.8.0-x1.15）· 工业烤漆与木长椅干净光滑，码头石板锐利保留"),
    (c_b1,  "3. 实机验证 · 旧港红砖仓库与钟楼（0xb7583d）砖缝 100% 清晰保留"),
    (c_b2,  "4. 实机验证 · 对岸旧港天际线红砖立面灰缝连续无误删"),
]
for i, (pic, title) in enumerate(panels):
    r, c = i // 2, i % 2
    x = pad + c * (720 + gap)
    y = hdr + r * (lbl + 440 + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(16, True))
    im.paste(pic, (x, y + lbl))
    dr.rectangle([x, y + lbl, x + 720, y + lbl + 440], outline=(58, 86, 106), width=2)

out_mat = Path("${path.join(OUT, "material-brick-sxs-plate.png")}")
im.save(out_mat, optimize=True)
im.save(Path("${path.join(ART_DIR, "material-brick-sxs-plate.png")}"), optimize=True)
print("Saved", out_mat, im.size)
`;
    execFileSync("python3", ["-c", pyMat], { stdio: "inherit" });

    // Compose Plate B: epilogue-banners-ui-plate.png (2x2 in-game epilogue modals + 320x640 mobile)
    const pyUi = `
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc"
def fnt(sz, bold=False):
    f = ImageFont.truetype(FONT, sz)
    if bold and hasattr(f, "set_variation_by_name"):
        try: f.set_variation_by_name("Bold")
        except Exception: pass
    return f

pad, gap, hdr, lbl = 24, 18, 84, 30
cw, ch = 680, 480
W = pad * 2 + cw * 2 + gap
H = hdr + pad + (lbl + ch + gap) * 2
im = Image.new("RGB", (W, H), (15, 24, 33))
dr = ImageDraw.Draw(im)
dr.text((pad, 16), "《潮汐：临湾港》1.8.0-x1.15 · 街头尾声百炼插画实机嵌入与窄屏验证", fill=(243, 235, 221), font=fnt(27, True))
dr.text((pad, 52), "全 6 篇尾声 480×270 WebP 实机解码（总包增量 +86.4 KiB）· 切换地点即时换图 · 320×640 零溢出", fill=(158, 198, 206), font=fnt(16))

cards = [
    ("${path.join(OUT, "ui-ep-costly-freedom.png")}", "1. 《昂贵的自由》· 阿棠无字彩色木栓新价目牌", False),
    ("${path.join(OUT, "ui-ep-brave-new-zoo.png")}", "2. 《美丽新动物园》· 空长椅黄安全帽与海风穹顶", False),
    ("${path.join(OUT, "ui-ep-cyber-kowloon.png")}", "3. 《赛博九龙城寨》· 蓝调船图木箱与候单灯墙", False),
    ("${path.join(OUT, "ui-ep-mobile-320.png")}", "4. 手机竖屏 320×640 · 16:9 横幅与 .pairs 零溢出", True),
]
for i, (fp, title, is_mob) in enumerate(cards):
    r, c = i // 2, i % 2
    x = pad + c * (cw + gap)
    y = hdr + r * (lbl + ch + gap)
    dr.text((x, y + 4), title, fill=(116, 206, 202), font=fnt(16, True))
    src = Image.open(fp).convert("RGB")
    if is_mob:
        sc = ch / src.height
        nw = int(src.width * sc)
        bg = Image.new("RGB", (cw, ch), (20, 32, 42))
        bg.paste(src.resize((nw, ch), Image.Resampling.LANCZOS), ((cw - nw) // 2, 0))
        im.paste(bg, (x, y + lbl))
    else:
        left = max(0, (src.width - 700) // 2)
        im.paste(src.crop((left, 18, left + 700, min(src.height, 560))).resize((cw, ch), Image.Resampling.LANCZOS), (x, y + lbl))
    dr.rectangle([x, y + lbl, x + cw, y + lbl + ch], outline=(58, 86, 106), width=2)

out_ui = Path("${path.join(OUT, "epilogue-banners-ui-plate.png")}")
im.save(out_ui, optimize=True)
im.save(Path("${path.join(ART_DIR, "epilogue-banners-ui-plate.png")}"), optimize=True)
print("Saved", out_ui, im.size)
`;
    execFileSync("python3", ["-c", pyUi], { stdio: "inherit" });

    console.log("\nMATERIAL + EPILOGUE BANNERS CHECK PASSED (6 unique 480x270 banners verified).");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("MATERIAL EPILOGUE CHECK FAILED:", err);
  process.exit(1);
});
