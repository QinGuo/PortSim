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
    const out = ".sxs/walk/" + (old ? "before" : "after");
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
      pathToFileURL(old ? ".sxs/walk/v16.html" : "dist/index.html").href +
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
    const stage = async (name) =>
      p
        .locator(".walk-console")
        .getByRole("button", { name, exact: true })
        .click();
    const c = newCity();
    await load(c);
    await click("people");
    await click("family0");
    await shot("family", "家庭手记 · 入口");
    await click("close");
    await p.getByRole("button", { name: "观景模式" }).click();
    await p.getByRole("button", { name: "街坊", exact: true }).click();
    await shot("home", "灯塔巷");
    await p.getByRole("button", { name: "回到全景" }).click();
    await p.getByRole("button", { name: "观景模式" }).click();
    c.grid[6] = 0;
    c.grid[10] = 2;
    c.ai = 3;
    c.tech = [2];
    let day = settle(c);
    await load(day);
    await click("layers");
    await click("layer5");
    await shot("petition", "人物图层");
    if (!old) {
      const enter = async (state, i) => {
        await load(state);
        await click("people");
        await click("family" + i);
        await click("walk");
        await p.locator("main.tracking").waitFor();
      };
      await enter(newCity(), 0);
      await shot("zhou", "老周", false);
      await stage("途中");
      await shot("quay", "夜班", false);
      await click("returnFamily");
      assert.match(await dialog(), /老周/);
      await enter(newCity(), 1);
      await shot("tang", "阿棠", false);
      await stage("途中");
      await shot("street", "通勤", false);
      for (const frac of [130, 180, 310, 390]) {
        await p.locator(".walk-console input").evaluate((el, f) => {
          el.value = f;
          el.dispatchEvent(new Event("input"));
        }, frac);
        await shot("lane" + frac, "路口", false);
      }
      await stage("到达");
      await shot("shop", "早餐铺", false);
      await enter(newCity(), 2);
      await stage("到达");
      await shot("lin", "电站", false);
      await enter(day, 0);
      await stage("到达");
      await shot("search", "待业", false);
      day.laws[9] = true;
      await enter(day, 0);
      await stage("返程");
      await shot("child", "接女儿", false);
      day.laws[9] = false;
      day.refused = [0, 1, 2];
      const action = settle(day);
      await enter(action, 0);
      await stage("途中");
      await shot("march", "游行", false);
      await enter(action, 1);
      await stage("到达");
      await shot("rally", "罢市", false);
      const moved = settle(action);
      await enter(moved, 0);
      await click("returnFamily");
      await p.getByRole("button", { name: /查看第 3 天/ }).click();
      await click("relocate");
      await stage("途中");
      assert.match(await p.locator(".walk-ui").innerText(), /搬家途中/);
      await shot("move", "搬家", false);
      await click("returnFamily");
      await click("walk");
      await stage("途中");
      assert.match(await p.locator(".walk-ui").innerText(), /沿街游行/);
      await click("returnFamily");
      await click("close");
      assert.equal(await p.locator("main.tracking").count(), 0);
      await p.emulateMedia({ reducedMotion: "no-preference" });
      await enter(newCity(), 1);
      const slider = p.getByRole("slider", { name: "人物行程" });
      await p.waitForFunction(
        () => document.querySelector(".walk-console input").valueAsNumber > 12,
      );
      await stage("暂停");
      const paused = await slider.inputValue();
      await p.waitForTimeout(350);
      assert.equal(await slider.inputValue(), paused);
      await stage("播放");
      await p.waitForFunction(
        (n) =>
          document.querySelector(".walk-console input").valueAsNumber > n + 5,
        Number(paused),
      );
      await click("returnFamily");
      assert.equal(
        await p.evaluate(
          () => JSON.parse(localStorage.getItem("portsim-city-1-0")).c.day,
        ),
        1,
      );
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
