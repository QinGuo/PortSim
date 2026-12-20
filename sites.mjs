import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
let legacy;
try {
  for (const old of [true, false]) {
    const out = ".sxs/sites/" + (old ? "before" : "after");
    mkdirSync(out, { recursive: true });
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      offline: true,
      reducedMotion: "reduce",
    });
    const errors = [],
      views = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    p.setDefaultTimeout(5500);
    const click = (id) =>
      p
        .locator('[data-cmd="' + id + '"]')
        .last()
        .click();
    const tile = (i) => p.locator('[data-tile="' + i + '"]').click();
    const state = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem("portsim-city-1-0")).c);
    const shot = async (id, label) => {
      await p.waitForTimeout(180);
      await p.screenshot({ path: out + "/" + id + ".png" });
      views.push({
        id,
        label,
        file: id + ".png",
        viewport: p.viewportSize(),
        light: "清晨",
        stop: "",
        photo: false,
      });
    };
    await p.goto(
      pathToFileURL(old ? ".sxs/sites/v12.html" : "dist/index.html").href +
        "?mode=0",
    );
    await click("close");
    if (!old) {
      await click("layers");
      await click("layer6");
    }
    for (const [a, k, price] of [
      [0, 0, 105],
      [1, 0, 85],
      [2, 8, 65],
      [3, 6, 55],
    ]) {
      await click("area" + a);
      if (a === 1) await shot("map", "学园湾 · 选址");
      const i = a < 2 ? 4 : 7;
      await tile(i);
      await click("preview" + k);
      await shot(
        "preview" + a,
        ["旧港 · 护坡", "学园湾 · 冷却", "南岸 · 住宅", "东堤 · 工坊"][a],
      );
      await click("build");
      assert.equal((await state()).cash, 300 - (old && a === 0 ? 85 : price));
      if (a === 0) {
        await p.reload();
        if (old)
          legacy = await p.evaluate(() =>
            localStorage.getItem("portsim-city-1-0"),
          );
        else {
          await click("layers");
          await click("layer6");
        }
      }
      if (a === 3 && !old) {
        await click("layers");
        await click("layer6");
        assert.match(await p.locator('[data-tile="7"]').innerText(), /装运/);
        await tile(7);
        await click("toggle");
        assert.equal((await state()).off[43], true);
        if (await p.locator("dialog").isVisible()) await click("close");
        assert.match(await p.locator('[data-tile="7"]').innerText(), /暂停/);
      }
      await click("undo");
      assert.equal((await state()).cash, 300);
    }
    if (!old) {
      await p.evaluate(
        (data) => localStorage.setItem("portsim-city-1-0", data),
        legacy,
      );
      await p.reload();
      await click("undo");
      assert.equal((await state()).cash, 300);
    }
    assert.deepEqual(errors, []);
    writeFileSync(
      out + "/manifest.json",
      JSON.stringify({
        views,
        errors,
        quality: "均衡",
        dpr: 1,
        live: false,
        createdAt: new Date().toISOString(),
      }),
    );
    await p.close();
    console.log(out, "OK");
  }
} finally {
  await browser.close();
}
