#!/usr/bin/env node
/**
 * Builds an itch.io HTML5 upload bundle from dist-web/ into .local/itch/.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const WEB_DIR = path.join(ROOT, "dist-web");
const OUT_DIR = path.join(ROOT, ".local", "itch");
const ZIP_PATH = path.join(OUT_DIR, "PortSim-1.8.0-itch-html5.zip");

if (!fs.existsSync(path.join(WEB_DIR, "index.html"))) {
  console.error("dist-web/index.html missing — run npm run build:web first.");
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
if (fs.existsSync(ZIP_PATH)) fs.unlinkSync(ZIP_PATH);

execFileSync("zip", ["-qr", ZIP_PATH, "."], {
  cwd: WEB_DIR,
  stdio: "inherit",
});

const stat = fs.statSync(ZIP_PATH);
console.log(
  `itch.io bundle created: ${ZIP_PATH} (${(stat.size / 1024 / 1024).toFixed(2)} MiB)`,
);
