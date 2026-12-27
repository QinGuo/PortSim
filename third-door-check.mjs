// Exercise the shipped offline build via visible controls, without seeding saves.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const url = pathToFileURL("dist/index.html").href;
for (const webgl of [false, true]) {
  const browser = await chromium.launch({ channel: "chrome", args: webgl ? [] : ["--disable-webgl"] });
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 640 },
      isMobile: true, hasTouch: true, offline: true, reducedMotion: "reduce",
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const click = (id) => page.locator(`[data-id="${id}"]`).tap();
    const coach = (id) => page.locator(`#buildAnalysisDialog:not([hidden]) [data-coach-act="${id}"]`).last();
    const keep = () => coach("ok").tap();
    const end = async () => { await click("next"); await click("close"); };
    const save = () => page.evaluate(() => localStorage.getItem("portsim-v1"));
    const state = async () => JSON.parse(await save()).s;
    const fits = async (selector) => {
      const over = await page.locator(selector).evaluate((el) => el.scrollWidth - el.clientWidth);
      assert.ok(over <= 1, `${selector} overflows by ${over}px`);
    };
    const onscreen = async (locator) => {
      const b = await locator.boundingBox();
      const { width, height } = page.viewportSize();
      assert.ok(b && b.x >= -1 && b.y >= -1 && b.x + b.width <= width + 1 && b.y + b.height <= height + 1,
        `Control clipped at ${width} × ${height}: ${JSON.stringify(b)}`);
    };
    await page.goto(url);
    await page.locator("[data-home-new]").tap();
    await click("close");
    assert.equal(await page.locator("section.three").count(), Number(webgl));
    await click("suggest"); await click("build"); await keep(); await end();
    await click("k3"); await click("build"); await keep(); await click("next"); await click("t0");
    for (const [width, height] of [[320, 640], [390, 844], [844, 390], [640, 320]]) {
      await page.setViewportSize({ width, height });
      await fits("#buildAnalysisDialog");
      await onscreen(coach("undo"));
      await onscreen(coach("ok"));
      await coach("details").tap();
      assert.equal(await coach("details").getAttribute("aria-expanded"), "true");
      await onscreen(coach("ok"));
      await coach("details").tap();
    }
    await coach("undo").tap();
    await click("t0"); await keep();
    await page.setViewportSize({ width: 390, height: 844 });
    await end(); await end();
    const atFive = await state();
    assert.equal(atFive.total, 56);
    await click("k2"); await click("build"); await keep();
    await click("manage");
    assert.match(await page.locator("dialog").innerText(), /周结将撤班/);
    await click("o2"); await click("close");
    assert.match(await page.locator("#goal").innerText(), /4 \/ 3 家/);
    await click("undo");
    assert.deepEqual(await state(), atFive);
    await click("k2"); await click("build"); await keep(); await click("next");
    assert.match(await page.locator("dialog .tang-ticket").innerText(), /暂停营业/);
    await click("close");
    await page.reload();
    assert.equal((await state()).lost, true);
    await click("manage"); await click("o2");
    assert.match(await page.locator("dialog").innerText(), /停机不恢复/);
    await click("o2"); await click("close");
    const before = await save();
    await click("marketPreview");
    assert.match(await page.locator("#hint").innerText(), /96 箱.*3 家店.*可达成/);
    assert.equal(await save(), before);
    await click("cancel");
    assert.equal(await save(), before);
    await click("marketPreview"); await click("build"); await keep();
    await click("next");
    assert.match(await page.locator("dialog").innerText(), /96 箱 · 3 家店/);
    const final = await save();
    await click("morning");
    const line = () => page.locator(".journal .tang-line").innerText();
    assert.match(await line(), /07:30.*暂停营业/);
    await page.locator("[data-morning-next]").tap();
    assert.match(await line(), /07:30.*街坊赶集/);
    for (const [width, height] of [[320, 640], [844, 390], [1366, 768]]) {
      await page.setViewportSize({ width, height });
      await fits("article.journal");
      await fits("main");
      const toggle = page.locator("[data-market-compare]");
      await toggle.tap();
      assert.match(await line(), /暂停营业/);
      assert.match(await toggle.innerText(), /96 箱.*2 家.*未达标/);
      await toggle.tap();
      assert.match(await line(), /街坊赶集/);
      assert.equal(await save(), final);
    }
    await page.keyboard.press("ArrowLeft");
    assert.match(await line(), /暂停营业/);
    await page.keyboard.press("ArrowRight");
    assert.match(await line(), /街坊赶集/);
    await page.keyboard.press("Escape");
    assert.equal(await save(), final);
    assert.match(await page.locator("dialog[open]").innerText(), /96 箱 · 3 家店/);
    await page.locator("[data-prologue-promote]").tap();
    const intro = page.locator("dialog[open] .promo-ribbon");
    assert.match(await intro.innerText(), /96 箱.*3 家店/);
    assert.match(await intro.innerText(), /标准局独立开局/);
    assert.match(await page.locator(".promo-echoes").innerText(), /又回到夜班/);
    await page.locator('dialog[open] [data-cmd="close"]').last().tap();
    assert.equal(await save(), final);
    assert.deepEqual(errors, []);
    console.log(`PASS ${webgl ? "3D" : "2D"} · tech details/reselect, W5 pause/undo, W6 reload/preview, replay + save identity, promotion`);
  } finally {
    await browser.close();
  }
}
