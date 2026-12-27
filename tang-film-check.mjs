// Use the shipped controls and a fresh, offline browser profile. No game hooks.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const url = pathToFileURL("dist/index.html").href;
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
    offline: true,
    reducedMotion: "no-preference",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const player = page.locator("dialog.tang-screen[open]");
  const bar = player.locator("input");
  const play = player.locator("[data-play]");
  const entry = page.locator("[data-home-act=morning]");
  const progress = async () => Number(await bar.inputValue());
  const saves = () =>
    page.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k === "portsim-v1" || k.startsWith("portsim-city-"))
        .sort()
        .map((k) => [k, localStorage[k]]),
    );
  await page.goto(url);
  await entry.waitFor();
  const before = await saves();
  await entry.click();
  await player.waitFor();
  await page.waitForFunction(() => Number(document.querySelector(".tang-screen input")?.value) > 0.35);
  await play.click();
  const held = await progress();
  await page.waitForTimeout(300);
  assert.equal(await progress(), held);
  assert.equal(await play.innerText(), "播放");
  await play.click();
  await player.getByRole("button", { name: "重播", exact: true }).waitFor({ timeout: 30000 });
  assert.equal(await progress(), 15);
  await play.click();
  await page.waitForFunction(() => {
    const x = Number(document.querySelector(".tang-screen input")?.value);
    return x > 0 && x < 5;
  });
  await page.keyboard.press("Escape");
  await player.waitFor({ state: "detached" });
  await entry.waitFor();
  assert.deepEqual(await saves(), before);
  console.log("Autoplay, pause, 15 s finish, replay, Escape and save comparison passed.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url + "#atang");
  await page.reload();
  await player.waitFor();
  assert.equal(await progress(), 0);
  assert.equal(await play.innerText(), "播放");
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [320, 640],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await bar.evaluate((el) => {
      el.value = "8.95";
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    assert.equal(await progress(), 8.95);
    const fits = await player.evaluate((d) =>
      [...d.querySelectorAll("button, input, output, canvas")].every((el) => {
        const b = el.getBoundingClientRect();
        return (
          b.left >= -1 &&
          b.top >= -1 &&
          b.right <= innerWidth + 1 &&
          b.bottom <= innerHeight + 1 &&
          b.width > 0 &&
          b.height > 0
        );
      }),
    );
    assert.ok(fits, `controls or canvas clipped in ${width} × ${height}`);
  }
  await player.locator("[data-exit]").click();
  await player.waitFor({ state: "detached" });
  await page.getByRole("button", { name: "观景模式", exact: true }).click();
  await page.evaluate(() => {
    document.documentElement.dataset.activeVoice = "100";
  });
  await page.locator(".stops .tang-entry").click();
  assert.equal(await progress(), 0);
  await page.waitForFunction(() => !document.documentElement.dataset.activeVoice);
  await player.locator("[data-exit]").click();
  await page.locator(".stops .tang-entry").waitFor();
  assert.deepEqual(await saves(), before);
  assert.deepEqual(errors, []);
  console.log("Reduced motion, direct entry, seek, four viewports and photo mode return passed.");
} finally {
  await browser.close();
}
