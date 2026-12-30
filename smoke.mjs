import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    offline: true,
  });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", (err) => errors.push(String(err)));
  p.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  const web = process.env.CHECK_SHARE;
  if (web)
    await p.route("https://play.test/**", (route) =>
      route.fulfill({ path: "dist/index.html", contentType: "text/html" }),
    );
  await p.goto(
    web ? "https://play.test/" : pathToFileURL("dist/index.html").href,
  );
  await p.locator("#homeScreen").waitFor({ state: "visible" });
  const homeText = await p.locator("#homeScreen").innerText();
  assert.match(homeText, /新游戏/);
  assert.match(homeText, /选择模式/);
  assert.doesNotMatch(homeText, /航程目录/);
  await p.locator("[data-home-new]").click();
  await p.locator("dialog[open]").waitFor({ state: "visible" });
  assert.match(await p.locator("dialog").innerText(), /故事背景/);
  await p.locator('dialog[open] [data-id="close"]').click();
  await p.locator('[data-id="suggest"]').waitFor({ state: "visible" });
  const click = (id) => p.locator('[data-id="' + id + '"]').click();
  const take = async (i) => {
    await p.locator('[data-tile="' + i + '"]').tap();
  };
  const end = async () => {
    await click("next");
    await click("close");
  };
  await p.screenshot({ path: "/tmp/port.png" });
  for (const night of [true, false]) {
    await click("suggest");
    assert.match(await p.locator("#hint").innerText(), /13 箱/);
    await click("build");
    await click("undo");
    await take(6);
    await click("build");
    await end();
    await p.reload();
    await click(night ? "k3" : "k2");
    await click("build");
    await click("next");
    await click(night ? "t0" : "t2");
    if (!night) {
      await click("k1");
      await take(4);
      await click("build");
    }
    await end();
    if (!night) {
      await click("next");
      await click("o1");
      await click("close");
    }
    await end();
    if (!night) {
      await click("manage");
      await click("o1");
      await click("close");
    }
    await end();
    await click("next");
    const result = await p.locator("dialog").innerText();
    console.log(result);
    assert(result.includes(night ? "86 箱 · 4 家店" : "103 箱 · 3 家店"));
    assert.match(result, /委托达成/);
    const save = () => p.evaluate(() => localStorage.getItem("portsim-v1"));
    const before = await save();
    await click("card");
    const img = p.locator(".harborCard");
    await img.evaluate((el) => el.decode());
    assert.deepEqual(
      await img.evaluate((el) => [el.naturalWidth, el.naturalHeight]),
      [1080, 1440],
    );
    const saving = p.waitForEvent("download");
    await click("download");
    await (
      await saving
    ).saveAs("/tmp/portsim-" + (night ? "night" : "ai") + ".png");
    if (web) {
      await click("invite");
      const link = await p.locator("dialog input").inputValue();
      assert.equal(
        link,
        "https://play.test/#port=" + (night ? "86-4" : "103-3"),
      );
      const friend = await b.newPage({ viewport: { width: 360, height: 780 } });
      await friend.route("https://play.test/**", (route) =>
        route.fulfill({ path: "dist/index.html", contentType: "text/html" }),
      );
      await friend.goto(link);
      assert.match(
        await friend.locator("#hint").innerText(),
        night ? /好友战报 · 86 箱/ : /好友战报 · 103 箱/,
      );
      assert.match(await friend.locator("#goal").innerText(), /0 \/ 82 箱/);
      await friend.close();
    }
    await click("close");
    assert.equal(await save(), before);
    await click("replay");
    const journal = p.locator(".journal");
    const tap = (key) => journal.locator("[" + key + "]").click();
    await tap("data-day='4'");
    await p.screenshot({ path: "/tmp/portsim-" + night + "-street.png" });
    await tap("data-day='5'");
    await p.screenshot({ path: "/tmp/portsim-" + night + "-end.png" });
    assert.match(
      await journal.innerText(),
      night ? /86 箱 \/ 4 家/ : /103 箱 \/ 3 家/,
    );
    assert.match(
      await journal.locator("[data-route='0']").innerText(),
      /已达标/,
    );
    assert.match(
      await journal.locator("[data-route='1']").innerText(),
      night ? /店铺不足/ : /装运不足/,
    );
    await tap("data-route='1'");
    assert.match(
      await journal.locator("blockquote").innerText(),
      night ? /女儿领我/ : /兔子包/,
    );
    await p.screenshot({ path: "/tmp/portsim-" + night + "-other.png" });
    assert.ok(await journal.evaluate((el) => el.scrollWidth <= el.clientWidth));
    if (night) {
      await tap("data-play");
      await journal.locator('[data-day="1"][aria-pressed="true"]').waitFor();
      await tap("data-play");
    }
    await tap("data-exit");
    assert.equal(await save(), before);
    const normVoice = (t) => t.replace(/⏹ 停止/g, "▶ 听");
    assert.equal(normVoice(await p.locator("dialog").innerText()), normVoice(result));
    await click("reset");
    await p.setViewportSize({ width: 320, height: 640 });
  }
  await end();
  await p.evaluate(() => {
    const key = "portsim-v1",
      save = JSON.parse(localStorage.getItem(key));
    delete save.target;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await p.reload();
  assert.match(await p.locator("#goal").innerText(), /72 箱/);
  await click("next");
  await click("t2");
  await end();
  await end();
  await end();
  await click("next");
  assert.match(await p.locator("dialog").innerText(), /还差 12 箱/);
  await click("replay");
  assert.match(await p.locator(".journal").innerText(), /示例路线/);
  await p.keyboard.press("Escape");
  await click("reset");
  assert.match(await p.locator("#goal").innerText(), /82 箱/);
  assert.deepEqual(errors, []);
  await take(9);
  await p.screenshot({ path: "/tmp/port2.png" });
} finally {
  await b.close();
}
