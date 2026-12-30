#!/usr/bin/env node
/**
 * Packages and audits the standalone Free Web Prologue Demo (dist-demo/)
 * into .local/demo/PortSim-Prologue-Demo.zip.
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DEMO_DIR = path.join(ROOT, "dist-demo");
const OUT_DIR = path.join(ROOT, ".local", "demo");
const ZIP_PATH = path.join(OUT_DIR, "PortSim-Prologue-Demo.zip");
const AUDIT_PATH = path.join(OUT_DIR, "demo-audit.json");
const MAX_ZIP_BYTES = 12 * 1024 * 1024;

const indexPath = path.join(DEMO_DIR, "index.html");
if (!fs.existsSync(indexPath)) {
  console.error("dist-demo/index.html missing — run PORTSIM_DEMO=1 vite build first.");
  process.exit(1);
}

const html = fs.readFileSync(indexPath, "utf8");
const hasDemoMeta = /Demo|试玩序章/i.test(html);
const hasRelativeAssets = /(?:src|href)="\.\/assets\//i.test(html);

const cdnMatches = [];
const cdnRe = /https?:\/\/(?:fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare|ajax\.googleapis)[^\s"'`)]*/gi;
for (const m of html.matchAll(cdnRe)) cdnMatches.push({ file: "index.html", url: m[0] });

const assetsDir = path.join(DEMO_DIR, "assets");
let hasCompiledDemoFlag = false;
if (fs.existsSync(assetsDir)) {
  for (const name of fs.readdirSync(assetsDir)) {
    if (!name.endsWith(".css") && !name.endsWith(".js")) continue;
    const content = fs.readFileSync(path.join(assetsDir, name), "utf8");
    for (const m of content.matchAll(cdnRe)) cdnMatches.push({ file: `assets/${name}`, url: m[0] });
    if (content.includes("demo-result-cta") && content.includes("demo-cta-card")) {
      hasCompiledDemoFlag = true;
    }
  }
}

const voicesDir = path.join(DEMO_DIR, "voices");
const voiceFiles = fs.existsSync(voicesDir)
  ? fs.readdirSync(voicesDir).filter((f) => f.endsWith(".mp3"))
  : [];
const audioDir = path.join(DEMO_DIR, "audio");
const audioFiles = fs.existsSync(audioDir)
  ? fs.readdirSync(audioDir).filter((f) => f.endsWith(".mp3"))
  : [];

fs.mkdirSync(OUT_DIR, { recursive: true });
if (fs.existsSync(ZIP_PATH)) fs.unlinkSync(ZIP_PATH);

execFileSync("zip", ["-qr", ZIP_PATH, ".", "-x", "*.map", "*.DS_Store", "__MACOSX/*"], {
  cwd: DEMO_DIR,
  stdio: "inherit",
});

const zipBuf = fs.readFileSync(ZIP_PATH);
const sha256 = crypto.createHash("sha256").update(zipBuf).digest("hex");

const checks = {
  hasDemoMeta,
  hasRelativeAssets,
  hasCompiledDemoFlag,
  zeroExternalCdn: cdnMatches.length === 0,
  voicesCount: voiceFiles.length,
  voicesComplete: voiceFiles.length >= 58,
  audioStemsCount: audioFiles.length,
  audioStemsComplete: audioFiles.length >= 4,
  zipSizeBytes: zipBuf.length,
  zipSizeMiB: Number((zipBuf.length / 1024 / 1024).toFixed(2)),
  underBudget: zipBuf.length < MAX_ZIP_BYTES,
};

const passed =
  checks.hasDemoMeta &&
  checks.hasRelativeAssets &&
  checks.hasCompiledDemoFlag &&
  checks.zeroExternalCdn &&
  checks.voicesComplete &&
  checks.audioStemsComplete &&
  checks.underBudget;

const audit = {
  target: "web-prologue-demo",
  package: path.relative(ROOT, ZIP_PATH),
  sha256,
  createdAt: new Date().toISOString(),
  passed,
  checks,
  cdnMatches,
};

fs.writeFileSync(AUDIT_PATH, JSON.stringify(audit, null, 2) + "\n");
console.log(
  `Prologue Demo bundle ${passed ? "PASSED" : "FAILED"}: ${ZIP_PATH} (${checks.zipSizeMiB} MiB, voices=${checks.voicesCount}, stems=${checks.audioStemsCount}, sha256=${sha256.slice(0, 12)}...)`,
);
if (!passed) {
  console.error(JSON.stringify(audit, null, 2));
  process.exit(1);
}
