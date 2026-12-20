import { chromium } from "playwright-core";
import {
  newCity,
  settle,
  issue,
  decide,
  offers,
  breakthrough,
} from "./society.ts";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const old of [true, false]) {
    const out = ".sxs/council/" + (old ? "before" : "after");
    mkdirSync(out, { recursive: true });
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      offline: true,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(6000);
    const errors = [],
      views = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    const click = (id) =>
      p
        .locator('[data-cmd="' + id + '"]')
        .last()
        .click();
    const dialog = () => p.locator("dialog").innerText();
    const shot = async (id, label, compare = true) => {
      await p.waitForTimeout(180);
      await p.screenshot({ path: out + "/" + id + ".png" });
      if (compare)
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
      pathToFileURL(old ? ".sxs/council/v15.html" : "dist/index.html").href +
        "?mode=0",
    );
    const load = async (c) => {
      await p.evaluate(
        (data) =>
          localStorage.setItem("portsim-city-1-0", JSON.stringify(data)),
        { c, area: 0, muted: true, undo: null },
      );
      await p.reload();
    };
    const c = newCity();
    c.grid[6] = 0;
    c.grid[10] = 2;
    c.ai = 3;
    c.tech = [2];
    await load(c);
    await click("next");
    await shot("letters", "撤班后 · 来信");
    await click("close");
    await shot("map", "请愿提示");
    await click("people");
    await shot("people", "市民 · 请愿入口");
    if (!old) {
      await click("council");
      assert.match(await dialog(), /企业信任 60 → 52/);
      await shot("hearing", "三组听证", false);
      await click("respond0");
      assert.match(await dialog(), /老周撤回请愿/);
      assert.match(await dialog(), /阿棠等待答复/);
      await click("respond10");
      assert.match(await dialog(), /阿棠撤回请愿/);
      await click("respond20");
      await p.reload();
      await click("people");
      await click("council");
      assert.match(await dialog(), /林岚撤回请愿/);
      await click("close");
      await click("next");
      await shot("settled", "达成协议", false);
      await load(settle(c));
      await click("people");
      await click("council");
      await click("respond2");
      await click("respond12");
      await click("close");
      await click("next");
      await click("close");
      await p.reload();
      await click("people");
      await click("council");
      assert.match(await dialog(), /港工罢工/);
      assert.match(await dialog(), /商户罢市/);
      await shot("strike", "集体行动", false);
      await click("close");
      await click("next");
      await click("close");
      await click("log");
      assert.match(await dialog(), /明日复工/);
      await p.setViewportSize({ width: 320, height: 640 });
      await click("close");
      await click("people");
      await click("council");
      assert.ok(
        await p
          .locator("dialog")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      );
    }
    await load(
      old
        ? {
            ...settle(c),
            log: settle(c).log.map(({ voices, ...item }) => item),
          }
        : settle(c),
    );
    await p.setViewportSize({ width: 390, height: 844 });
    await click("log");
    await shot("archive", "年鉴 · 请愿记录");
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
