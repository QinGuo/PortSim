// Capture the offline build at a controlled 30 Hz, without changing the gameplay code.
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const check = process.argv.includes("--check");
const browser = await chromium.launch({ channel: "chrome" });
const output = check
  ? null
  : spawn(
      "ffmpeg",
      [
        "-loglevel",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-framerate",
        "30",
        "-c:v",
        "mjpeg",
        "-i",
        "-",
        "-c:v",
        "libx264",
        "-threads",
        "3",
        "-preset",
        "veryfast",
        "-crf",
        "17",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "PortSim-0.5.0.mp4",
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
const end = output && once(output, "close");
try {
  const p = await browser.newPage({
    viewport: { width: 720, height: 405 },
    deviceScaleFactor: 1,
    offline: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.addInitScript(() => {
    let queue = [],
      frame = 0;
    window.requestAnimationFrame = (fn) => queue.push(fn);
    window.capture = (rate, grab) => {
      if (rate) {
        [...document.querySelectorAll(".rates button")]
          .find((b) => b.textContent === rate)
          .click();
      }
      let pending = queue;
      queue = [];
      const now = (++frame * 1000) / 30;
      for (const fn of pending) fn(now);
      return grab
        ? document
            .querySelector("canvas")
            .toDataURL("image/jpeg", 0.955)
            .split(",")[1]
        : null;
    };
  });
  await p.goto(pathToFileURL("dist/index.html").href);
  await p.evaluate(() =>
    document.querySelector('[aria-label="观景模式"]').click(),
  );
  await p.evaluate(() => {
    const choose = (text) =>
      [...document.querySelectorAll(".lighting button")]
        .find((b) => b.textContent === text)
        .click();
    choose("高画质");
    choose("黎明");
    document.querySelector(".cinema").click();
  });
  const cuts = {
    0: "自然流逝",
    420: "延时",
    990: "自然流逝",
    1470: "延时",
    1980: "自然流逝",
  };
  for (let i = 0; i < 2160; i++) {
    const rate = cuts[i];
    const save = [10, 338, 620, 1030, 1328, 1550, 1900, 2159].includes(i);
    const jpeg = await p.evaluate(
      (args) => window.capture(...args),
      [rate, save || !check],
    );
    if (jpeg) {
      const bytes = Buffer.from(jpeg, "base64");
      if (save) writeFileSync("/tmp/portsim-light-" + i + ".jpg", bytes);
      if (output && !output.stdin.write(bytes))
        await once(output.stdin, "drain");
    }
    if (rate) console.log(i, rate, await p.locator(".suntime").textContent());
    if (errors.length) throw Error(errors.join("\n"));
  }
} finally {
  output?.stdin.end();
  await browser.close();
}
if (end) assert.equal((await end)[0], 0);
