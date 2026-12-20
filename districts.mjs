import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { newCity } from "./society.ts";
const out = process.argv[2] || ".sxs/districts/after";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const errors = [],
    views = [];
  const page = await browser.newPage({
    viewport: { width: 960, height: 640 },
    offline: true,
    reducedMotion: "reduce",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.setDefaultTimeout(8000);
  const url =
    pathToFileURL(process.argv[3] || "dist/index.html").href + "?mode=0";
  await page.goto(url);
  const click = (id) =>
    page
      .locator('[data-cmd="' + id + '"]')
      .last()
      .click();
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  async function load(c, area = 0) {
    await page.evaluate(
      ({ c, area }) =>
        localStorage.setItem(
          "portsim-city-1-0",
          JSON.stringify({ c, area, muted: true, undo: null }),
        ),
      { c, area },
    );
    await page.reload();
    await button("观景模式");
    await page.addStyleTag({
      content: ".photo :is(aside,nav,.cinema,.suntime){opacity:0!important}",
    });
  }
  async function capture(id, label, light = "清晨", stop = "") {
    if (stop) await button(stop);
    await button("切换光照");
    await button(light);
    await button("关闭光照设置");
    await page.waitForTimeout(180);
    await page.screenshot({ path: out + "/" + id + ".png" });
    views.push({
      id,
      label,
      file: id + ".png",
      viewport: { width: 960, height: 640 },
      light,
      stop,
      photo: true,
    });
    console.log(id);
  }
  const city = newCity();
  await load(city);
  for (const [a, n] of ["旧港", "学园湾", "南岸", "东堤"].entries()) {
    if (a) {
      await button("观景模式");
      await click("area" + a);
      await button("观景模式");
    }
    await capture("area" + a, n);
    if (!process.argv[3]) {
      await button("山海");
      await page.waitForTimeout(180);
      await page.screenshot({ path: out + "/coast" + a + ".png" });
      await button("回到全景");
    }
  }
  await capture("night", "东堤 · 夜晚", "夜晚");
  await capture("street", "早餐街 · 营业四家", "清晨", "早餐街");
  city.grid[6] = 0;
  city.grid[10] = 2;
  city.levels[0] = 8;
  await load(city);
  await capture("quiet", "夜班撤销 · 两家营业", "清晨", "早餐街");
  city.laws[3] = city.laws[1] = true;
  await load(city);
  await capture("busy", "分红与持股 · 客流恢复", "清晨", "早餐街");
  await capture("cross", "早高峰", "清晨", "斑马线");
  await capture("late", "深夜", "夜晚", "斑马线");
  if (!process.argv[3]) {
    city.grid[4] = 4;
    city.grid[5] = 5;
    city.log = Array.from({ length: 6 }, (_, i) => ({
      day: i + 1,
      income: 106,
      stores: 6,
      route: Array(6).fill(0),
      votes: Array(6).fill(30),
      cargo: 16,
      science: 0,
    }));
    city.day = 7;
    await load(city);
    await button("街坊");
    await button("切换光照");
    await button("落日");
    await button("关闭光照设置");
    await page.screenshot({ path: out + "/evolved.png" });
    await page.setViewportSize({ width: 320, height: 640 });
    assert.ok(
      await page
        .locator("nav.stops")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    out + "/manifest.json",
    JSON.stringify(
      {
        createdAt: new Date().toISOString(),
        views,
        errors,
        quality: "均衡",
        dpr: 1,
        live: false,
        distPath: "dist/index.html",
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
