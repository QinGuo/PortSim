#!/usr/bin/env node
/**
 * Generates:
 * 1) A ready-to-compile Tauri v2 offline desktop wrapper project in .local/desktop-tauri/
 * 2) A zero-install Cross-Platform Standalone Portable Desktop App Archive
 *    (.local/desktop-portable/PortSim-1.8.0-desktop-portable.zip) with double-click
 *    chromeless 1440x900 launchers for macOS, Linux, and Windows.
 */
import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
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

const PORTABLE_DIR = path.join(ROOT, ".local", "desktop-portable");
const PORTABLE_APP_DIR = path.join(PORTABLE_DIR, "app");
const PORTABLE_ZIP = path.join(PORTABLE_DIR, "PortSim-1.8.0-desktop-portable.zip");

if (!fs.existsSync(path.join(WEB_DIR, "index.html"))) {
  console.error("dist-web/index.html missing — run npm run build:web first.");
  process.exit(1);
}

// 1. Tauri v2 scaffold
fs.rmSync(FRONTEND_DIR, { recursive: true, force: true });
fs.mkdirSync(SRC_DIR, { recursive: true });
fs.mkdirSync(CAP_DIR, { recursive: true });
fs.cpSync(WEB_DIR, FRONTEND_DIR, { recursive: true });

const DESKTOP_VERSION = "2.0.0-alpha.1";

const tauriConf = {
  $schema: "https://schema.tauri.app/config/2",
  productName: "Harbor & Hearth",
  version: DESKTOP_VERSION,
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
version = "${DESKTOP_VERSION}"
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

// 2. Zero-install Cross-Platform Portable Desktop App (.local/desktop-portable/)
fs.rmSync(PORTABLE_DIR, { recursive: true, force: true });
fs.mkdirSync(PORTABLE_APP_DIR, { recursive: true });
fs.cpSync(WEB_DIR, PORTABLE_APP_DIR, { recursive: true });

const macLauncher = `#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$ROOT/app"
PROFILE_DIR="$HOME/Library/Application Support/HarborAndHearth/profile"
mkdir -p "$PROFILE_DIR"
PORT="$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')"
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$APP_DIR" >/dev/null 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" >/dev/null 2>&1 || true' EXIT
URL="http://127.0.0.1:$PORT/"
for _ in $(seq 1 30); do
  if curl -fsS "$URL" >/dev/null 2>&1; then break; fi
  sleep 0.1
done
for BIN in \
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" \
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" \
  "/Applications/Chromium.app/Contents/MacOS/Chromium"; do
  if [[ -x "$BIN" ]]; then
    "$BIN" --app="$URL" --window-size=1440,900 --user-data-dir="$PROFILE_DIR"
    exit 0
  fi
done
open "$URL"
wait "$SERVER_PID"
`;

const linuxLauncher = `#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="$ROOT/app"
PROFILE_DIR="\${XDG_DATA_HOME:-$HOME/.local/share}/harbor-and-hearth/profile"
mkdir -p "$PROFILE_DIR"
PORT="$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1]); s.close()')"
python3 -m http.server "$PORT" --bind 127.0.0.1 --directory "$APP_DIR" >/dev/null 2>&1 &
SERVER_PID=$!
trap 'kill "$SERVER_PID" >/dev/null 2>&1 || true' EXIT
URL="http://127.0.0.1:$PORT/"
for _ in $(seq 1 30); do
  if curl -fsS "$URL" >/dev/null 2>&1; then break; fi
  sleep 0.1
done
if [[ "\${1:-}" == "--smoke-test" ]]; then
  curl -fsSI "\${URL}index.html" | grep -q "200"
  curl -fsSI "\${URL}voices/welcome_harbor.mp3" | grep -q "200"
  curl -fsSI "\${URL}audio/stem_harbor_warm.mp3" | grep -q "200"
  echo "Portable desktop Linux launcher smoke-test PASSED on $URL"
  exit 0
fi
for BIN in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge; do
  if command -v "$BIN" >/dev/null 2>&1; then
    "$BIN" --app="$URL" --window-size=1440,900 --user-data-dir="$PROFILE_DIR"
    exit 0
  fi
done
xdg-open "$URL"
wait "$SERVER_PID"
`;

const desktopEntry = `[Desktop Entry]
Type=Application
Name=Harbor & Hearth (潮汐：临湾港)
Comment=Coastal harbor city-builder & civic strategy game
Exec=bash -c 'cd "$(dirname "%k")" && ./launch-linux.sh'
Terminal=false
Categories=Game;Simulation;StrategyGame;
`;

const winLauncher = `@echo off
setlocal
set "APP_DIR=%~dp0app"
set "PROFILE_DIR=%LOCALAPPDATA%\\HarborAndHearth\\profile"
if not exist "%PROFILE_DIR%" mkdir "%PROFILE_DIR%"
for /f %%p in ('python -c "import socket; s=socket.socket(); s.bind(('127.0.0.1',0)); print(s.getsockname()[1]); s.close()"') do set "PORT=%%p"
start /b "" python -m http.server %PORT% --bind 127.0.0.1 --directory "%APP_DIR%" >nul 2>&1
timeout /t 1 /nobreak >nul
set "URL=http://127.0.0.1:%PORT%/"
if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (
  start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app=%URL% --window-size=1440,900 --user-data-dir="%PROFILE_DIR%"
) else if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
  start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app=%URL% --window-size=1440,900 --user-data-dir="%PROFILE_DIR%"
) else (
  start "" %URL%
)
`;

const portableReadme = `# Harbor & Hearth — Portable Offline Desktop App

- **macOS**: Double-click \`Harbor-and-Hearth-macOS.command\` (launches a 1440×900 chromeless app window with persistent local saves).
- **Linux**: Run \`./launch-linux.sh\` (or double-click \`harbor-and-hearth.desktop\`).
- **Windows**: Double-click \`Launch-Harbor-Windows.bat\` (requires Python 3 on PATH).
`;

const macPath = path.join(PORTABLE_DIR, "Harbor-and-Hearth-macOS.command");
const linuxPath = path.join(PORTABLE_DIR, "launch-linux.sh");
fs.writeFileSync(macPath, macLauncher, { mode: 0o755 });
fs.writeFileSync(linuxPath, linuxLauncher, { mode: 0o755 });
fs.writeFileSync(path.join(PORTABLE_DIR, "harbor-and-hearth.desktop"), desktopEntry);
fs.writeFileSync(path.join(PORTABLE_DIR, "Launch-Harbor-Windows.bat"), winLauncher);
fs.writeFileSync(path.join(PORTABLE_DIR, "README.txt"), portableReadme);

// Smoke-test the Linux portable launcher!
const smoke = spawnSync("bash", [linuxPath, "--smoke-test"], { encoding: "utf8" });
const portableSmokePassed = smoke.status === 0;
if (!portableSmokePassed) {
  console.error("Portable launcher smoke test failed:", smoke.stdout, smoke.stderr);
  process.exit(1);
}
console.log((smoke.stdout || "").trim());

execFileSync(
  "zip",
  [
    "-qr",
    PORTABLE_ZIP,
    "app",
    "Harbor-and-Hearth-macOS.command",
    "launch-linux.sh",
    "harbor-and-hearth.desktop",
    "Launch-Harbor-Windows.bat",
    "README.txt",
  ],
  { cwd: PORTABLE_DIR, stdio: "inherit" },
);

const portableBuf = fs.readFileSync(PORTABLE_ZIP);
const portableSha = crypto.createHash("sha256").update(portableBuf).digest("hex");

// Validate Tauri scaffold + portable archive
const parsedConf = JSON.parse(fs.readFileSync(path.join(TAURI_DIR, "tauri.conf.json"), "utf8"));
const parsedCap = JSON.parse(fs.readFileSync(path.join(CAP_DIR, "default.json"), "utf8"));
const voicesDir = path.join(FRONTEND_DIR, "voices");
const voicesCount = fs.existsSync(voicesDir)
  ? fs.readdirSync(voicesDir).filter((f) => f.endsWith(".mp3") || f.endsWith(".wav") || f.endsWith(".ogg")).length
  : 0;
const enVoicesDir = path.join(voicesDir, "en");
const enVoicesCount = fs.existsSync(enVoicesDir)
  ? fs.readdirSync(enVoicesDir).filter((f) => f.endsWith(".mp3")).length
  : 0;
const jaVoicesDir = path.join(voicesDir, "ja");
const jaVoicesCount = fs.existsSync(jaVoicesDir)
  ? fs.readdirSync(jaVoicesDir).filter((f) => f.endsWith(".mp3")).length
  : 0;
const audioDir = path.join(FRONTEND_DIR, "audio");
const audioStemsCount = fs.existsSync(audioDir)
  ? fs.readdirSync(audioDir).filter((f) => f.endsWith(".mp3")).length
  : 0;
const assetsCount = fs.existsSync(path.join(FRONTEND_DIR, "assets"))
  ? fs.readdirSync(path.join(FRONTEND_DIR, "assets")).length
  : 0;
const hasCargo = spawnSync("bash", ["-lc", "command -v cargo && command -v rustc"], { encoding: "utf8" }).status === 0;

const checks = {
  confValid: parsedConf.identifier === "studio.portsim.harbor" && parsedConf.version === DESKTOP_VERSION,
  capValid: parsedCap.identifier === "default",
  frontendIndexExists: fs.existsSync(path.join(FRONTEND_DIR, "index.html")),
  cargoExists: fs.existsSync(path.join(TAURI_DIR, "Cargo.toml")),
  mainRsExists: fs.existsSync(path.join(SRC_DIR, "main.rs")),
  voicesCount,
  enVoicesCount,
  jaVoicesCount,
  voicesComplete: voicesCount >= 19,
  audioStemsCount,
  audioStemsComplete: audioStemsCount >= 4,
  assetsCount,
  offlineCsp: String(parsedConf.app?.security?.csp || "").includes("connect-src 'self'"),
  rustToolchainReady: hasCargo,
  ciWorkflowTemplate: "docs/desktop-release.workflow.yml",
  portableSmokePassed,
  portableZipSizeBytes: portableBuf.length,
  portableZipSha256: portableSha,
};

const passed =
  checks.confValid &&
  checks.capValid &&
  checks.frontendIndexExists &&
  checks.cargoExists &&
  checks.mainRsExists &&
  checks.voicesComplete &&
  checks.audioStemsComplete &&
  checks.offlineCsp &&
  checks.portableSmokePassed;

const audit = {
  target: "tauri-v2-desktop-kit+portable",
  version: DESKTOP_VERSION,
  scaffoldDir: path.relative(ROOT, OUT_DIR),
  portableZip: path.relative(ROOT, PORTABLE_ZIP),
  createdAt: new Date().toISOString(),
  passed,
  checks,
};

fs.writeFileSync(AUDIT_PATH, JSON.stringify(audit, null, 2) + "\n");
console.log(
  `Desktop kit ${passed ? "PASSED" : "FAILED"}: Tauri v2 (${DESKTOP_VERSION}, rustLocal=${hasCargo}) + portable ZIP (${(portableBuf.length / 1024 / 1024).toFixed(2)} MiB, sha256=${portableSha.slice(0, 12)}..., voices=${voicesCount}+en:${enVoicesCount}+ja:${jaVoicesCount}, stems=${audioStemsCount})`,
);
if (!passed) {
  console.error(JSON.stringify(audit, null, 2));
  process.exit(1);
}
