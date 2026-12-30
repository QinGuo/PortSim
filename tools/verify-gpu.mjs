#!/usr/bin/env node
/**
 * Tiered hardware-GPU verification runner for PortSim (X1 Lite / Radeon 780M).
 * Injects ANGLE OpenGL flags non-invasively for scripts that call chromium.launch().
 * Usage:
 *   node tools/verify-gpu.mjs --tier fast
 *   node tools/verify-gpu.mjs --tier full
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const TIERS = {
  fast: [
    "smoke.mjs",
    "standard.mjs",
    "home-check.mjs",
    "tutorial-check.mjs",
    "ux-guard-x42-check.mjs",
  ],
  full: [
    "smoke.mjs",
    "standard.mjs",
    "home-check.mjs",
    "tutorial-check.mjs",
    "ux-guard-x42-check.mjs",
    "coach-act-voice-x34-check.mjs",
    "polish-x30-check.mjs",
    "portrait-check.mjs",
    "placement-check.mjs",
    "bubbles-check.mjs",
    "theatre-check.mjs",
    "shutdown-check.mjs",
    "forensic-voice-check.mjs",
    "foundry-treaty-check.mjs",
    "finale-check.mjs",
    "social-compass-x36-check.mjs",
    "crisis-prologue-theme-x37-check.mjs",
    "finale-retro-x38-check.mjs",
    "districts.mjs",
    "district-identity-x43-check.mjs",
    "bigmap-x44-check.mjs",
    "apex-gameplay-x46-check.mjs",
    "craft-x49-check.mjs",
    "apex-check.mjs",
    "full-upgrade-x50-check.mjs",
    "cohesion-x51-check.mjs",
    "act4-x52-check.mjs",
    "rc3-release-x55-check.mjs",
    "shop-check.mjs",
    "camera-layout-check.mjs",
    "third-door-check.mjs",
    "tang-film-check.mjs",
    "x58-all-improvements-check.mjs",
    "x59-apex-four-pillars-check.mjs",
    "ga-v100-soak-check.mjs",
    "cull-48lot-x62-check.mjs",
    "tools/playtest-bot.mjs",
    "tools/mobile-store-check.mjs",
    "v2-apex-leap-check.mjs",
    "lighting.mjs",
  ],
};

const NON_GPU_LAUNCHERS = new Set([
  "smoke.mjs",
  "standard.mjs",
  "districts.mjs",
  "camera-layout-check.mjs",
  "third-door-check.mjs",
  "tang-film-check.mjs",
  "lighting.mjs",
]);

const tierIdx = process.argv.indexOf("--tier");
const tier = tierIdx >= 0 ? process.argv[tierIdx + 1] : "fast";
const scripts = TIERS[tier];
if (!scripts) {
  console.error(`Unknown tier "${tier}". Use --tier fast or --tier full.`);
  process.exit(1);
}

const env = { ...process.env, DISPLAY: process.env.DISPLAY || ":0" };
let totalMs = 0;

for (const script of scripts) {
  if (!fs.existsSync(script)) {
    console.warn(`[SKIP] ${script} not found`);
    continue;
  }
  const t0 = Date.now();
  process.stdout.write(`\n=== [${tier}] ${script} ===\n`);
  let res;
  if (NON_GPU_LAUNCHERS.has(script)) {
    const absScript = path.resolve(script);
    const code = `
      import { chromium } from "playwright-core";
      import { pathToFileURL } from "node:url";
      const origLaunch = chromium.launch.bind(chromium);
      chromium.launch = (opts = {}) => origLaunch({
        ...opts,
        channel: opts.channel ?? "chrome",
        headless: false,
        args: [
          "--window-position=-2400,-2400",
          "--enable-gpu",
          "--ignore-gpu-blocklist",
          "--use-gl=angle",
          "--use-angle=gl",
          "--enable-unsafe-swiftshader=false",
          ...(opts.args ?? []),
        ],
      });
      await import(pathToFileURL(${JSON.stringify(absScript)}).href);
    `;
    res = spawnSync(process.execPath, ["--input-type=module", "-e", code], {
      stdio: "inherit",
      env,
    });
  } else {
    res = spawnSync(process.execPath, ["--experimental-strip-types", script], {
      stdio: "inherit",
      env,
    });
  }
  const dt = Date.now() - t0;
  totalMs += dt;
  if (res.status !== 0) {
    console.error(`\n[FAIL] ${script} exited with ${res.status} (${(dt / 1000).toFixed(1)}s)`);
    process.exit(res.status ?? 1);
  }
  console.log(`[PASS] ${script} (${(dt / 1000).toFixed(1)}s)`);
}

console.log(
  `\nTier "${tier}" passed: ${scripts.length} scripts in ${(totalMs / 1000).toFixed(1)}s`,
);
