import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 800, height: 500 },
    offline: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto(pathToFileURL("dist/index.html").href);
  await p.getByLabel("观景模式").click();
  for (const name of ["斑马线", "早餐街", "码头", "海湾"]) {
    await p.locator("nav button").filter({ hasText: name }).click();
    await p.waitForTimeout(300);
    await p.screenshot({ path: "/tmp/" + name + ".png" });
  }
  await p.getByLabel("观景模式").click();
  assert(await p.locator("header").isVisible());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
