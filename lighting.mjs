import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    offline: true,
  });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      if (errors.length < 3) console.log(m.text().slice(0, 1200));
    }
  });
  await p.goto(pathToFileURL("dist/index.html").href);
  const btn = (name) => p.getByRole("button", { name, exact: true }).click();
  const time = () => p.locator(".lighting output").innerText();
  const snap = async (name) => {
    await p.waitForTimeout(150);
    await p.screenshot({ path: "/tmp/light-" + name + ".jpg", quality: 92 });
  };
  await snap("start");
  await btn("切换光照");
  await snap("panel");
  await btn("定格");
  const frozen = await time();
  await p.waitForTimeout(510);
  assert.equal(await time(), frozen);
  for (const q of ["节能", "均衡", "高画质"]) {
    await btn(q);
    await p.waitForTimeout(160);
    console.log(q, await p.locator("canvas").evaluate((c) => c.width));
  }
  await btn("关闭光照设置");
  await btn("观景模式");
  await p.setViewportSize({ width: 752, height: 640 });
  for (const n of ["清晨", "落日", "蓝调", "夜晚"]) {
    await btn("切换光照");
    await btn(n);
    console.log(n, await time());
    await btn("关闭光照设置");
    await snap(n);
  }
  await btn("切换光照");
  await btn("延时");
  await p.waitForTimeout(630);
  assert.notEqual(await time(), "22:00");
  await btn("关闭光照设置");
  await btn("电影漫游");
  await p.waitForTimeout(1200);
  assert(await p.locator(".touring").count());
  await btn("电影漫游");
  await btn("观景模式");
  assert(await p.locator("header").isVisible());
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  await btn("切换光照");
  assert(await p.getByRole("button", { name: "延时" }).isDisabled());
  assert.equal(
    await p
      .getByRole("button", { name: "高画质" })
      .getAttribute("aria-pressed"),
    "true",
  );
  await btn("蓝调");
  await btn("关闭光照设置");
  await snap("reduce");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
