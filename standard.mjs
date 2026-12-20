import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    offline: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(4500);
  await p.addInitScript(() => {
    window.__PORTSIM_SEED__ = 42;
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const click = async (id) =>
    p
      .locator('[data-cmd="' + id + '"]')
      .last()
      .click();
  const tile = (i) => p.locator('[data-tile="' + i + '"]').click();
  const text = () => p.locator("dialog").innerText();
  const snap = (name) => p.screenshot({ path: "/tmp/city-" + name + ".png" });
  const state = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
  await p.goto(pathToFileURL("dist/index.html").href);
  await p.locator('[data-id="modes"]').click();
  await p.locator(".sail").nth(1).click();
  await click("close");
  await snap("first");
  await tile(6);
  await click("preview0");
  await snap("preview");
  await click("build");
  await click("undo");
  await tile(6);
  await click("preview0");
  await click("build");
  for (let day = 1; day <= 20; day++) {
    assert.equal((await state()).day, day);
    if (day === 2) {
      await tile(10);
      await click("preview2");
      await click("build");
      await click("dispatch");
      await click("more0");
      await click("more0");
      await click("more4");
      await snap("dispatch");
      await click("close");
      await click("laws");
      await click("law3");
      await click("law7");
      await click("law8");
      await click("close");
    }
    if (day === 3) {
      await p.reload();
      await click("trade");
      await click("deal12");
      await click("close");
    }
    if ([3, 7, 11, 15].includes(day)) {
      await click("next");
      await p.locator("dialog [data-cmd^=tech]").first().click();
    }
    if (day === 3 || day === 5) {
      await click(day === 3 ? "area0" : "area1");
      await tile(3);
      await click("preview3");
      await click("build");
    }
    if (day === 6) {
      await tile(6);
      await click("preview0");
      await click("build");
    }
    if (day === 7) {
      await tile(5);
      await click("preview5");
      await click("build");
      await snap("hospital");
      await click("layers");
      await click("layer4");
      await snap("overlay");
      await click("layers");
      await click("layer5");
      await tile(1);
      assert.match(await text(), /阿棠/);
      await click("close");
      await click("layers");
      await click("layer0");
    }
    if (day === 9) {
      await click("ledger");
      await snap("ledger");
      await click("close");
    }
    if ([4, 8, 11, 14, 17].includes(day)) {
      await click("next");
      if (day === 14) {
        await click("check");
        await snap("check");
      }
      await click(day === 17 ? "resolve0" : "resolve2");
    }
    await click("next");
    if (day !== 20) {
      assert.match(await text(), /昨日/);
      await click("close");
    }
  }
  await snap("vote");
  assert.match(await text(), /最后一次公投/);
  await click("end3");
  assert.match(await text(), /委托达成/);
  await snap("end");
  await click("visit");
  await click("visitArea0");
  await snap("visit");
  await click("result");
  await p.reload();
  assert.match(await text(), /分区共存/);
  await click("log");
  await click("close");
  await click("reset");
  await click("fresh");
  await click("close");
  assert.equal((await state()).day, 1);
  await p.setViewportSize({ width: 320, height: 640 });
  await snap("small");
  await click("modes");
  await p.locator(".sail").last().click();
  await click("close");
  await click("pause");
  await click("sandbox");
  await click("fund");
  await click("unlock3");
  await click("close");
  await click("area2");
  await tile(5);
  await click("preview7");
  await click("build");
  await click("modes");
  await p.locator(".sail").first().click();
  await p.locator('[data-id="pause"]').waitFor();
  assert.deepEqual(errors, []);
  console.log("20 days, 4 techs, 5 events, split vote & reload OK");
} finally {
  await browser.close();
}
