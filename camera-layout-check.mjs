import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

// PS-03 must work without the V shortcut. Test clipping as well as DOM visibility.
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ offline: true, reducedMotion: "reduce" });
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.locator("[data-home-new]").click();
  await page.locator('dialog[open] [data-id="close"]').click();
  const control = (name) => page.getByLabel(name, { exact: true });
  for (const [width, height] of [[1366, 768], [1280, 720], [980, 780], [1152, 900], [390, 720]]) {
    await page.setViewportSize({ width, height });
    for (const label of ["放大", "缩小", "旋转", "回到全景", "切换光照", "观景模式"]) {
      const button = control(label);
      const inside = await button.evaluate((el) => {
        const b = el.getBoundingClientRect();
        const map = el.closest("section").getBoundingClientRect();
        return b.left >= Math.max(map.left, 0) && b.right <= Math.min(map.right, innerWidth)
          && b.top >= Math.max(map.top, 0) && b.bottom <= Math.min(map.bottom, innerHeight);
      });
      assert.ok(inside, `${width}×${height} cropped ${label}`);
      await button.click();
      if (label === "切换光照") await control("关闭光照设置").click();
    }
    assert.ok(await page.locator("main.photo").isVisible());
    await control("观景模式").click();
    assert.ok(await page.locator("header").isVisible());
    console.log(`PASS ${width}×${height}`);
  }
} finally {
  await browser.close();
}
