import { chromium } from "playwright-core";
import { newCity } from "./society.ts";
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const old of [true, false]) {
    const out = ".sxs/resilience/" + (old ? "before" : "after");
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
    const shot = async (id, label, compare = true) => {
      await p.waitForTimeout(230);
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
      pathToFileURL(old ? ".sxs/resilience/v13.html" : "dist/index.html").href +
        "?mode=0",
    );
    const load = async (day, area) => {
      const c = newCity();
      c.day = day;
      c.tech = [1];
      c.grid[43] = 6;
      c.grid[31] = 8;
      c.grid[16] = 0;
      c.grid[6] = 0;
      await p.evaluate(
        (data) =>
          localStorage.setItem("portsim-city-1-0", JSON.stringify(data)),
        { c, area, muted: true, undo: null },
      );
      await p.reload();
    };
    await load(5, 0);
    await shot("eve", "台风前夕");
    await p.locator('[data-tile="3"]').click();
    await click("preview3");
    if (!old)
      assert.match(await p.locator("dialog").innerText(), /供电 −8.*供电 −4/);
    await shot("protect", "独立电网 · 施工预览");
    await click("build");
    await click("next");
    await click("close");
    await click("area3");
    await shot("storm", "东堤 · 封桥日");
    if (!old) {
      await click("weather");
      await shot("radio", "气象台", false);
      await click("layer7");
      await shot("risk", "风险地图", false);
      assert.match(await p.locator('[data-tile="7"]').innerText(), /封桥/);
      await click("next");
      assert.match(await p.locator("dialog").innerText(), /昨日灾情/);
      await click("close");
      await p.reload();
      await click("log");
      assert.match(await p.locator("dialog").innerText(), /桥运 −2/);
    }
    await load(10, 2);
    if (!old) {
      await click("weather");
      await click("layer7");
    }
    await shot("flood", "南岸 · 洪水");
    await p.locator('[data-tile="6"]').click();
    await click("preview7");
    if (!old)
      assert.match(await p.locator("dialog").innerText(), /消费 −16.*消费 −8/);
    await shot("park", "公园 · 蓄洪预览");
    await load(16, 1);
    await shot("heat", "学园湾 · 过热日");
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
