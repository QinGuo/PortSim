#!/usr/bin/env node
/**
 * Generates a ready-to-compile Tauri v2 offline desktop wrapper project
 * in .local/desktop-tauri/ wrapping dist-web/, with automated config verification.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const WEB_DIR = path.join(ROOT, "dist-web");
const OUT_DIR = path.join(ROOT, ".local", "desktop-tauri");
const FRONTEND_DIR = path.join(OUT_DIR, "frontend");
const TAURI_DIR = path.join(OUT_DIR, "src-tauri");
const SRC_DIR = path.join(TAURI_DIR, "src");
const CAP_DIR = path.join(TAURI_DIR, "capabilities");
const AUDIT_PATH = path.join(OUT_DIR, "desktop-audit.json");

if (!fs.existsSync(path.join(WEB_DIR, "index.html"))) {
  console.error("dist-web/index.html missing — run npm run build:web first.");
  process.exit(1);
}

fs.rmSync(FRONTEND_DIR, { recursive: true, force: true });
fs.mkdirSync(SRC_DIR, { recursive: true });
fs.mkdirSync(CAP_DIR, { recursive: true });
fs.cpSync(WEB_DIR, FRONTEND_DIR, { recursive: true });

const tauriConf = {
  $schema: "https://schema.tauri.app/config/2",
  productName: "Harbor & Hearth",
  version: "1.3.0",
  identifier: "studio.portsim.harbor",
  build: {
    frontendDist: "../frontend",
  },
  app: {
    windows: [
      {
        title: "潮汐：临湾港 · Tide: Linwan Harbor",
        width: 1440,
        height: 900,
        minWidth: 960,
        minHeight: 600,
        resizable: true,
        fullscreen: false,
      },
    ],
    security: {
      csp: "default-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'",
    },
  },
  bundle: {
    active: true,
    targets: "all",
    shortDescription: "Coastal harbor city-builder & civic strategy game.",
  },
};

const capabilities = {
  $schema: "../gen/schemas/desktop-schema.json",
  identifier: "default",
  description: "Minimal offline desktop capability for Harbor & Hearth",
  windows: ["main"],
  permissions: ["core:default"],
};

const cargoToml = `[package]
name = "harbor-and-hearth"
version = "1.3.0"
edition = "2021"
description = "Tide: Linwan Harbor (PortSim) offline desktop wrapper"

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = [] }
`;

const buildRs = `fn main() {
    tauri_build::build()
}
`;

const mainRs = `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running Harbor & Hearth");
}
`;

const readme = `# Harbor & Hearth — Tauri v2 Desktop Scaffold

Generated automatically from \`dist-web/\` via \`npm run build:desktop-kit\`.

## Build Native Installers (macOS / Windows / Linux)
\`\`\`bash
cd .local/desktop-tauri
npx @tauri-apps/cli@^2 build
\`\`\`
`;

fs.writeFileSync(path.join(TAURI_DIR, "tauri.conf.json"), JSON.stringify(tauriConf, null, 2) + "\n");
fs.writeFileSync(path.join(CAP_DIR, "default.json"), JSON.stringify(capabilities, null, 2) + "\n");
fs.writeFileSync(path.join(TAURI_DIR, "Cargo.toml"), cargoToml);
fs.writeFileSync(path.join(TAURI_DIR, "build.rs"), buildRs);
fs.writeFileSync(path.join(SRC_DIR, "main.rs"), mainRs);
fs.writeFileSync(path.join(OUT_DIR, "README.md"), readme);

// Validate generated files
const parsedConf = JSON.parse(fs.readFileSync(path.join(TAURI_DIR, "tauri.conf.json"), "utf8"));
const parsedCap = JSON.parse(fs.readFileSync(path.join(CAP_DIR, "default.json"), "utf8"));
const voicesDir = path.join(FRONTEND_DIR, "voices");
const voicesCount = fs.existsSync(voicesDir)
  ? fs.readdirSync(voicesDir).filter((f) => f.endsWith(".mp3") || f.endsWith(".wav") || f.endsWith(".ogg")).length
  : 0;
const assetsCount = fs.existsSync(path.join(FRONTEND_DIR, "assets"))
  ? fs.readdirSync(path.join(FRONTEND_DIR, "assets")).length
  : 0;

const checks = {
  confValid: parsedConf.identifier === "studio.portsim.harbor" && parsedConf.version === "1.3.0",
  capValid: parsedCap.identifier === "default",
  frontendIndexExists: fs.existsSync(path.join(FRONTEND_DIR, "index.html")),
  cargoExists: fs.existsSync(path.join(TAURI_DIR, "Cargo.toml")),
  mainRsExists: fs.existsSync(path.join(SRC_DIR, "main.rs")),
  voicesCount,
  voicesComplete: voicesCount >= 19,
  assetsCount,
  offlineCsp: String(parsedConf.app?.security?.csp || "").includes("connect-src 'self'"),
};

const passed =
  checks.confValid &&
  checks.capValid &&
  checks.frontendIndexExists &&
  checks.cargoExists &&
  checks.mainRsExists &&
  checks.voicesComplete &&
  checks.offlineCsp;

const audit = {
  target: "tauri-v2-desktop-kit",
  scaffoldDir: path.relative(ROOT, OUT_DIR),
  createdAt: new Date().toISOString(),
  passed,
  checks,
};

fs.writeFileSync(AUDIT_PATH, JSON.stringify(audit, null, 2) + "\n");
console.log(
  `Tauri v2 desktop kit ${passed ? "PASSED" : "FAILED"}: ${OUT_DIR} (assets=${assetsCount}, voices=${voicesCount})`,
);
if (!passed) {
  console.error(JSON.stringify(audit, null, 2));
  process.exit(1);
}
