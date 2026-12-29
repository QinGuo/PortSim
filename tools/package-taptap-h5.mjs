#!/usr/bin/env node
/**
 * Builds and audits a TapTap H5 submission archive from dist-web/
 * into .local/taptap-h5/PortSim-1.8.0-taptap-h5.zip.
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const WEB_DIR = path.join(ROOT, "dist-web");
const OUT_DIR = path.join(ROOT, ".local", "taptap-h5");
const ZIP_PATH = path.join(OUT_DIR, "PortSim-1.8.0-taptap-h5.zip");
const AUDIT_PATH = path.join(OUT_DIR, "taptap-audit.json");
const MAX_ZIP_BYTES = 10 * 1024 * 1024; // 10 MiB fast-load H5 target

const indexPath = path.join(WEB_DIR, "index.html");
if (!fs.existsSync(indexPath)) {
  console.error("dist-web/index.html missing — run npm run build:web first.");
  process.exit(1);
}

const html = fs.readFileSync(indexPath, "utf8");
const hasViewportFit = /viewport-fit=cover/i.test(html);
const hasRelativeAssets = /(?:src|href)="\.\/assets\//i.test(html);

// Scan HTML and CSS/JS assets for external runtime CDN references (ignoring XML namespaces & share text).
const cdnMatches = [];
const cdnRe = /https?:\/\/(?:fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|cdnjs\.cloudflare|ajax\.googleapis)[^\s"'`)]*/gi;
for (const m of html.matchAll(cdnRe)) cdnMatches.push({ file: "index.html", url: m[0] });

const assetsDir = path.join(WEB_DIR, "assets");
if (fs.existsSync(assetsDir)) {
  for (const name of fs.readdirSync(assetsDir)) {
    if (!name.endsWith(".css") && !name.endsWith(".js")) continue;
    const content = fs.readFileSync(path.join(assetsDir, name), "utf8");
    for (const m of content.matchAll(cdnRe)) cdnMatches.push({ file: `assets/${name}`, url: m[0] });
  }
}

// Verify offline voices exist
const voicesDir = path.join(WEB_DIR, "voices");
const voiceFiles = fs.existsSync(voicesDir)
  ? fs.readdirSync(voicesDir).filter((f) => f.endsWith(".mp3") || f.endsWith(".wav") || f.endsWith(".ogg"))
  : [];

// Verify no eager modulepreload on lazy chunks
const lazyNames = ["governor-", "i18n-dict-", "mayor-poster-", "adaptive-score-", "tang-shop-", "tang-film-", "voices-inline-"];
const eagerLazyPreloads = [];
for (const m of html.matchAll(/<link[^>]*rel="modulepreload"[^>]*href="([^"]+)"/gi)) {
  if (lazyNames.some((ln) => m[1].includes(ln))) eagerLazyPreloads.push(m[1]);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
if (fs.existsSync(ZIP_PATH)) fs.unlinkSync(ZIP_PATH);

execFileSync("zip", ["-qr", ZIP_PATH, ".", "-x", "*.map", "*.DS_Store", "__MACOSX/*"], {
  cwd: WEB_DIR,
  stdio: "inherit",
});

const zipBuf = fs.readFileSync(ZIP_PATH);
const zipSize = zipBuf.length;
const sha256 = crypto.createHash("sha256").update(zipBuf).digest("hex");

const checks = {
  hasViewportFit,
  hasRelativeAssets,
  zeroExternalCdn: cdnMatches.length === 0,
  zeroEagerLazyPreloads: eagerLazyPreloads.length === 0,
  voicesCount: voiceFiles.length,
  voicesComplete: voiceFiles.length >= 19,
  zipSizeBytes: zipSize,
  zipSizeMiB: Number((zipSize / 1024 / 1024).toFixed(2)),
  under10MiB: zipSize < MAX_ZIP_BYTES,
};

const passed =
  checks.hasViewportFit &&
  checks.hasRelativeAssets &&
  checks.zeroExternalCdn &&
  checks.zeroEagerLazyPreloads &&
  checks.voicesComplete &&
  checks.under10MiB;

const audit = {
  target: "taptap-h5",
  package: path.relative(ROOT, ZIP_PATH),
  sha256,
  createdAt: new Date().toISOString(),
  passed,
  checks,
  cdnMatches,
  eagerLazyPreloads,
};

fs.writeFileSync(AUDIT_PATH, JSON.stringify(audit, null, 2) + "\n");
console.log(
  `TapTap H5 bundle ${passed ? "PASSED" : "FAILED"}: ${ZIP_PATH} (${checks.zipSizeMiB} MiB, voices=${checks.voicesCount}, sha256=${sha256.slice(0, 12)}...)`,
);
if (!passed) {
  console.error(JSON.stringify(audit, null, 2));
  process.exit(1);
}
