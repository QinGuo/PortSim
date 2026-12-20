import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 430, height: 900 },
    offline: true,
    deviceScaleFactor: 2,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await p.goto(pathToFileURL("dist/index.html").href);
  const tool = async (name) => p.getByLabel(name, { exact: true }).click();
  const snap = async (name) => {
    await p.waitForTimeout(300);
    await p.screenshot({ path: name + ".png" });
  };
  await p.locator("[data-tile]").first().waitFor({ state: "attached" });
  const choose = async (label) =>
    p.getByRole("button", { name: label, exact: true }).click();
  const light = async (label) => {
    await tool("切换光照");
    await choose(label);
    await tool("关闭光照设置");
  };
  await light("清晨");
  await snap("preview");
  await tool("观景模式");
  await p.setViewportSize({ width: 960, height: 810 });
  await snap("harbor");
  await light("落日");
  await snap("sunset");
  await tool("放大");
  await tool("放大");
  await tool("放大");
  await p.mouse.move(140, 350);
  await p.mouse.down();
  await p.mouse.move(675, 432, { steps: 5 });
  await p.mouse.up();
  await snap("terrace");
  await tool("回到全景");
  await light("蓝调");
  await snap("blue-hour");
  await light("夜晚");
  await snap("night");
  await tool("放大");
  await tool("旋转");
  await p.mouse.move(480, 350);
  await p.mouse.down();
  await p.mouse.move(400, 450, { steps: 4 });
  await p.mouse.up();
  await tool("回到全景");
  await tool("观景模式");
  assert(await p.locator("header").isVisible());
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
