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
    const out = ".sxs/families/" + (old ? "before" : "after");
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
      pathToFileURL(old ? ".sxs/families/v14.html" : "dist/index.html").href +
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
    let c = newCity();
    c.grid[6] = 0;
    await load(c);
    await click("people");
    await shot("people", "三户人家");
    await click("close");
    await click("next");
    await shot("report", "昨日家庭结余");
    c = settle(c);
    c.grid[10] = 2;
    c.levels[0] = 8;
    await load(c);
    await click("layers");
    await click("layer5");
    await p.locator('[data-tile="10"]').click();
    await shot("port", "旧港撤夜班");
    await click("close");
    await click("laws");
    await click("law9");
    await shot("laws", "培训 · 预计结余");
    if (!old) {
      await click("close");
      await click("people");
      await click("family0");
      assert.match(await dialog(), /设备维修员/);
      await click("record1");
      assert.match(await dialog(), /码头夜班/);
      await click("switchFamily1");
      assert.match(await dialog(), /第 1 天 · 已结算/);
      await click("close");
      while (c.day <= 20) {
        if (c.day === 5) c.grid[3] = 3;
        if (c.day === 7) c.laws[9] = true;
        if (c.day === 9) c.grid[31] = 8;
        if (c.day === 12) c.laws[1] = true;
        if (breakthrough(c)) c.tech.push(offers(c)[0]);
        if (issue(c)) c = decide(c, 1);
        c = settle(c);
      }
      await load(c);
      await click("end1");
      await p.reload();
      await click("people");
      await click("family0");
      assert.match(await dialog(), /第 20 天 · 已结算/);
      await shot("zhou", "老周", false);
      await p.getByRole("button", { name: /查看第 19 天/ }).click();
      await click("switchFamily2");
      assert.match(await dialog(), /应急抢修/);
      await shot("lin", "林岚", false);
      await p.setViewportSize({ width: 320, height: 640 });
      await click("switchFamily1");
      await click("record18");
      assert.ok(
        await p
          .locator("dialog")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      );
      await shot("tang", "阿棠", false);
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
