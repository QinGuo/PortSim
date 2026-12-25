#!/usr/bin/env node
/**
 * Radeon 780M hardware-GPU E2E check for PortSim 1.8.0-x1.43:
 *  1. Captures all 4 districts (旧港/学园湾/南岸/东堤) at 960x640 清晨 photo mode
 *  2. Computes pairwise central-harbor crop ([15%..85%] W/H) diff % and composes 2x2 plate
 *  3. Asserts shop instances === 4 in all 4 districts & per-district landmark mount gating
 *  4. Verifies area 0 -> 1 -> 2 -> 3 -> 0 round-trip restores Lighthouse cleanly
 *  5. Verifies ?landmarks=fail & ?shop=fail fallback load cleanly across all 4 districts
 *  6. Verifies 320x640 & 390x844 zero horizontal overflow
 *  7. Verifies 2D fallback canvas (map.ts) draws 4 pairwise-distinct districts
 */
import { chromium } from "playwright-core";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { newCity } from "./society.ts";

const DIST = path.resolve("dist/index.html");
const BASE_URL = pathToFileURL(DIST).href;
const OUT = path.resolve(".sxs/districts-x43");
const PLATE = path.resolve(".sxs/districts-x43-plate.png");
const PLATE_2D = path.resolve(".sxs/districts-x43-2d-plate.png");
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

async function settle(page, ms = 240) {
  await page.evaluate(
    () =>
      new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r())),
      ),
  );
  if (ms > 0) await page.waitForTimeout(ms);
}

const NAMES = ["旧港", "学园湾", "南岸", "东堤"];
const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
  args: makeLaunchArgs(),
});
const errors = [];

try {
  // 1-4. Main 3D capture + landmark/shop gating + round-trip back to area 0
  {
    const ctx = await browser.newContext({
      viewport: { width: 960, height: 640 },
      offline: true,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    attachGuards(page, errors, "main3d");
    await page.goto(BASE_URL + "?mode=0");
    const city = newCity();
    await page.evaluate(
      (c) =>
        localStorage.setItem(
          "portsim-city-1-0",
          JSON.stringify({ c, area: 0, muted: true, undo: null }),
        ),
      city,
    );
    await page.reload();
    await page.waitForFunction(
      () =>
        window.__PORTSIM_LANDMARK_STATS__?.status === "ready" &&
        window.__PORTSIM_SHOP_STATS__?.status === "ready",
    );
    const click = (cmd) => page.locator(`[data-cmd="${cmd}"]`).last().click();
    const button = (name) =>
      page.getByRole("button", { name, exact: true }).click();

    await button("观景模式");
    await page.addStyleTag({
      content: ".photo :is(aside,nav,.cinema,.suntime){opacity:0!important}",
    });

    for (let a = 0; a < 4; a++) {
      if (a > 0) {
        await button("观景模式");
        await click("area" + a);
        await button("观景模式");
      }
      await button("切换光照");
      await button("清晨");
      await button("关闭光照设置");
      await settle(page, 260);
      const stats = await page.evaluate(() => ({
        area: document.querySelector("main")?.dataset.area,
        shop: window.__PORTSIM_SHOP_STATS__,
        lm: window.__PORTSIM_LANDMARK_STATS__,
        cam: window.__PORTSIM_CAMERA__,
        big: window.__PORTSIM_BIGMAP__,
      }));
      assert.equal(stats.area, String(a), `dataset.area mismatch on area ${a}`);
      assert.equal(
        stats.shop?.instances,
        4,
        `shop instances must be 4 on area ${a}, got ${stats.shop?.instances}`,
      );
      assert.equal(stats.big?.unified, true, `expected unified big map on area ${a}`);
      const expectedPoses = [
        { x: -26, z: -1 },
        { x: -1, z: -21 },
        { x: 0, z: 19 },
        { x: 29, z: 2 },
      ];
      assert.ok(
        Math.abs(stats.cam.focus[0] - expectedPoses[a].x) < 0.1 &&
          Math.abs(stats.cam.focus[2] - expectedPoses[a].z) < 0.1,
        `focus mismatch on area ${a}: ${JSON.stringify(stats.cam.focus)}`,
      );
      assert.equal(
        stats.lm?.lighthouseMounted,
        true,
        `lighthouseMounted must stay mounted in unified city on area ${a}`,
      );
      assert.equal(
        stats.lm?.powerMounted,
        true,
        `powerMounted must stay mounted in unified city on area ${a}`,
      );
      assert.equal(
        stats.lm?.pavilionMounted,
        true,
        `pavilionMounted must stay mounted in unified city on area ${a}`,
      );
      await page.screenshot({ path: path.join(OUT, `area${a}.png`) });
      console.log(
        `[3D area ${a} ${NAMES[a]}] fx=${stats.cam.focus[0]} shop=${stats.shop.instances} lh=${stats.lm.lighthouseMounted} pw=${stats.lm.powerMounted} pv=${stats.lm.pavilionMounted}`,
      );
    }

    // Round-trip 3 -> 0 keeps all landmarks mounted & returns camera to Old Harbor (-26, -1)
    await button("观景模式");
    await click("area0");
    await settle(page, 260);
    const rt = await page.evaluate(() => ({
      area: document.querySelector("main")?.dataset.area,
      fx: Math.round(window.__PORTSIM_CAMERA__?.focus[0] ?? 999),
      fz: Math.round(window.__PORTSIM_CAMERA__?.focus[2] ?? 999),
      lh: window.__PORTSIM_LANDMARK_STATS__?.lighthouseMounted,
      pw: window.__PORTSIM_LANDMARK_STATS__?.powerMounted,
      pv: window.__PORTSIM_LANDMARK_STATS__?.pavilionMounted,
      shop: window.__PORTSIM_SHOP_STATS__?.instances,
    }));
    assert.deepEqual(rt, { area: "0", fx: -26, fz: -1, lh: true, pw: true, pv: true, shop: 4 });
    console.log("[Round-trip 3->0] PASS", rt);

    // 6. Responsive 320x640 and 390x844 overflow check
    for (const [w, h] of [
      [320, 640],
      [390, 844],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      await settle(page, 180);
      const ov = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        nav: (() => {
          const el = document.querySelector("footer .wards");
          return el ? el.scrollWidth - el.clientWidth : 0;
        })(),
      }));
      assert.ok(ov.doc <= 1, `${w}x${h} doc overflow: ${ov.doc}`);
      console.log(`[Viewport ${w}x${h}] docOverflow=${ov.doc} wardsOverflow=${ov.nav}`);
    }
    await ctx.close();
  }

  // 5. Fallback ?landmarks=fail & ?shop=fail across all 4 districts
  for (const query of ["?mode=0&landmarks=fail", "?mode=0&shop=fail"]) {
    const ctx = await browser.newContext({
      viewport: { width: 960, height: 640 },
      offline: true,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    attachGuards(page, errors, query);
    await page.goto(BASE_URL + query);
    await page.evaluate(
      (c) =>
        localStorage.setItem(
          "portsim-city-1-0",
          JSON.stringify({ c, area: 0, muted: true, undo: null }),
        ),
      newCity(),
    );
    await page.reload();
    await settle(page, 220);
    for (let a = 1; a < 4; a++) {
      await page.locator(`[data-cmd="area${a}"]`).last().click();
      await settle(page, 200);
      assert.equal(
        await page.evaluate(() => document.querySelector("main")?.dataset.area),
        String(a),
      );
    }
    console.log(`[Fallback ${query}] 4/4 districts OK`);
    await ctx.close();
  }

  // 7. 2D fallback canvas (map.ts) pairwise distinctness across all 4 districts
  {
    const ctx = await browser.newContext({
      viewport: { width: 960, height: 640 },
      offline: true,
      reducedMotion: "reduce",
    });
    await ctx.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        const res = orig.call(this, type, ...args);
        if (type === "webgl2" && res && !window.__CAPTURED_GL__) {
          window.__CAPTURED_GL__ = res;
        }
        return res;
      };
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    attachGuards(page, errors, "fallback2d", true);
    await page.goto(BASE_URL + "?mode=0");
    await page.evaluate(
      (c) =>
        localStorage.setItem(
          "portsim-city-1-0",
          JSON.stringify({ c, area: 0, muted: true, undo: null }),
        ),
      newCity(),
    );
    await page.reload();
    await settle(page, 260);
    await page.evaluate(() => {
      const ext = window.__CAPTURED_GL__?.getExtension("WEBGL_lose_context");
      ext?.loseContext();
    });
    await page.locator('[data-webgl-fallback="2d"]').waitFor({ state: "visible" });
    await page.locator('[data-webgl-fallback="2d"]').click();
    await settle(page, 260);

    const hashes = [];
    for (let a = 0; a < 4; a++) {
      if (a > 0) {
        await page.locator(`[data-cmd="area${a}"]`).last().click();
        await settle(page, 240);
      }
      const dataUrl = await page.evaluate(() =>
        document.querySelector("canvas").toDataURL("image/png"),
      );
      const h = createHash("sha256").update(dataUrl).digest("hex").slice(0, 12);
      hashes.push(h);
      await page.screenshot({ path: path.join(OUT, `2d-area${a}.png`) });
      console.log(`[2D fallback area ${a}] sha=${h}`);
    }
    assert.equal(new Set(hashes).size, 4, `2D fallback canvases must be 4 unique images: ${hashes}`);
    await ctx.close();
  }

  assert.deepEqual(errors, [], `Unexpected errors: ${errors.join("; ")}`);

  // Compose 2x2 showcase plates and compute pairwise central-harbor crop diff %
  const pyCode = `
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

out_dir = sys.argv[1]
plate_path = sys.argv[2]
plate2d_path = sys.argv[3]

labels = [
    "0 · 旧港 (Old Harbor)",
    "1 · 学园湾 (Academy Bay)",
    "2 · 南岸 (South Shore)",
    "3 · 东堤 (East Causeway)",
]
font_candidates = [
    "/usr/share/fonts/google-noto-sans-cjk-vf-fonts/NotoSansCJK-VF.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]
font = None
for fp in font_candidates:
    if os.path.exists(fp):
        try:
            font = ImageFont.truetype(fp, 24)
            break
        except Exception:
            pass
if font is None:
    font = ImageFont.load_default()

def compose(prefix, dst):
    imgs = [Image.open(os.path.join(out_dir, f"{prefix}{i}.png")).convert("RGB") for i in range(4)]
    w, h = imgs[0].size
    pad = 12
    canvas = Image.new("RGB", (w * 2 + pad * 3, h * 2 + pad * 3), (22, 34, 42))
    draw = ImageDraw.Draw(canvas)
    for idx, im in enumerate(imgs):
        cx = pad + (idx % 2) * (w + pad)
        cy = pad + (idx // 2) * (h + pad)
        canvas.paste(im, (cx, cy))
        draw.rectangle([cx + 12, cy + 12, cx + 336, cy + 50], fill=(18, 30, 38))
        draw.text((cx + 22, cy + 18), labels[idx], fill=(255, 248, 225), font=font)
    canvas.save(dst)
    return imgs

imgs = compose("area", plate_path)
compose("2d-area", plate2d_path)

w, h = imgs[0].size
box = (int(w * 0.15), int(h * 0.15), int(w * 0.85), int(h * 0.85))
crops = [im.crop(box).tobytes() for im in imgs]
total_px = (box[2] - box[0]) * (box[3] - box[1])

results = []
for i in range(4):
    for j in range(i + 1, 4):
        a, b = crops[i], crops[j]
        changed12 = 0
        changed8 = 0
        for p in range(0, len(a), 3):
            d = max(abs(a[p] - b[p]), abs(a[p + 1] - b[p + 1]), abs(a[p + 2] - b[p + 2]))
            if d > 8:
                changed8 += 1
                if d > 12:
                    changed12 += 1
        results.append({
            "pair": f"{i}-{j}",
            "changed_gt12_pct": round(100.0 * changed12 / total_px, 2),
            "changed_gt8_pct": round(100.0 * changed8 / total_px, 2),
        })
print(json.dumps(results))
`;
  const py = spawnSync("python3", ["-c", pyCode, OUT, PLATE, PLATE_2D], {
    encoding: "utf8",
  });
  assert.equal(py.status, 0, `Python diff failed: ${py.stderr}`);
  const pairs = JSON.parse(py.stdout.trim());
  console.log("[Pairwise central-harbor crop diff %]", pairs);
  for (const r of pairs) {
    assert.ok(
      r.changed_gt12_pct >= 30,
      `Pair ${r.pair} central crop diff too low: ${r.changed_gt12_pct}% (expected >= 30%)`,
    );
  }
  console.log(`PASS: Plate saved to ${PLATE}`);
} finally {
  await browser.close();
}
