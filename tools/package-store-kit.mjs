#!/usr/bin/env node
/**
 * Unified Multi-Store Launch Kit Packager for PortSim.
 * Produces .local/taptap-xhs-kit/PortSim-TapTap-XHS-Kit.zip containing:
 *   - 01-TapTap上架物料/ (latest audited TapTap H5 ZIP + icon/banner/screenshots + updated checklist)
 *   - 02-小红书首发图文包/ (6 1080x1440 slides + copy)
 *   - 03-itch.io上架物料/ (cover-630x500.png + cover-1260x1000-2x.png + latest itch HTML5 & Portable Desktop ZIPs + screenshots + butler-push.sh + submission guide)
 * Runs a strict zero-PII / zero-host-leak audit across all text/markdown/shell files.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const KIT_DIR = path.join(ROOT, ".local", "taptap-xhs-kit");
const KIT_ZIP = path.join(KIT_DIR, "PortSim-TapTap-XHS-Kit.zip");
const MANIFEST = path.join(KIT_DIR, "store-kit-manifest.json");
const STAGE = path.join(KIT_DIR, "staged");

const TAPTAP_ZIP = path.join(ROOT, ".local", "taptap-h5", "PortSim-1.8.0-taptap-h5.zip");
const ITCH_ZIP = path.join(ROOT, ".local", "itch", "PortSim-1.8.0-itch-html5.zip");
const DESKTOP_ZIP = path.join(ROOT, ".local", "desktop-portable", "PortSim-1.8.0-desktop-portable.zip");

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function mustExec(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: "utf8", ...opts });
  if (r.status !== 0) {
    throw new Error(`Command failed: ${cmd} ${args.join(" ")}\n${r.stderr || r.stdout}`);
  }
  return r.stdout;
}

assert.ok(fs.existsSync(KIT_ZIP), `Missing base kit ZIP: ${KIT_ZIP}`);
assert.ok(fs.existsSync(TAPTAP_ZIP), `Missing TapTap H5 ZIP: ${TAPTAP_ZIP}`);
assert.ok(fs.existsSync(ITCH_ZIP), `Missing itch.io HTML5 ZIP: ${ITCH_ZIP}`);
assert.ok(fs.existsSync(DESKTOP_ZIP), `Missing portable desktop ZIP: ${DESKTOP_ZIP}`);

fs.rmSync(STAGE, { recursive: true, force: true });
fs.mkdirSync(STAGE, { recursive: true });
mustExec("unzip", ["-oq", KIT_ZIP, "-d", STAGE]);

// 1. Refresh 01-TapTap上架物料/
const tapDir = path.join(STAGE, "01-TapTap上架物料");
const tapBundleDst = path.join(tapDir, "PortSim-TapTap-H5-1.8.0.zip");
fs.copyFileSync(TAPTAP_ZIP, tapBundleDst);
const tapStat = fs.statSync(tapBundleDst);
const tapHash = sha256(tapBundleDst);
fs.writeFileSync(
  path.join(tapDir, "TapTap上架填写指南与合规清单.md"),
  [
    "# 《潮汐：临湾港》（PortSim）TapTap H5 / PC 试玩提审清单",
    "",
    `- 包体文件：\`PortSim-TapTap-H5-1.8.0.zip\`（\`${tapStat.size.toLocaleString()} B\` / \`${(tapStat.size / 1048576).toFixed(2)} MiB\`）`,
    `- SHA-256：\`${tapHash}\``,
    "- 自动化验收：`build:taptap` 6/6 合规审计 + `verify:mobile` 实包真机视口审计（iOS `393×852@3x` + Android `412×915` / `844×390`）",
    "- 一句话简介：在海雾与自动化浪潮间，守住老街清晨那盏亮着的早餐灯。",
    "- 类型标签：模拟经营 · 策略 · 城市建造 · 剧情 · 单机 · 独立游戏 · 低多边形",
    "- 隐私声明：纯前端离线运行，零账号登录、零内购、零广告 SDK、零第三方统计埋点、零敏感权限调用；进度仅存于本地浏览器 `localStorage`，支持 `PS1:` 存档码与 `.json` 备份。",
    "- 图集文件：`icon-512x512.png`、`banner-1920x1080.png`、`screenshots-1080x1920/01..05.png`。",
    "",
  ].join("\n"),
);

// 2. Build 03-itch.io上架物料/
const itchDir = path.join(STAGE, "03-itch.io上架物料");
const itchShots = path.join(itchDir, "screenshots-1080x1920");
fs.rmSync(itchDir, { recursive: true, force: true });
fs.mkdirSync(itchShots, { recursive: true });

const bannerSrc = path.join(tapDir, "banner-1920x1080.png");
const iconSrc = path.join(tapDir, "icon-512x512.png");
const shotsSrc = path.join(tapDir, "screenshots-1080x1920");

fs.copyFileSync(ITCH_ZIP, path.join(itchDir, "PortSim-1.8.0-itch-html5.zip"));
fs.copyFileSync(DESKTOP_ZIP, path.join(itchDir, "PortSim-1.8.0-desktop-portable.zip"));
fs.copyFileSync(bannerSrc, path.join(itchDir, "banner-1920x1080.png"));
fs.copyFileSync(iconSrc, path.join(itchDir, "icon-512x512.png"));
for (const name of fs.readdirSync(shotsSrc).sort()) {
  if (name.endsWith(".png")) {
    fs.copyFileSync(path.join(shotsSrc, name), path.join(itchShots, name));
  }
}

// Generate itch.io required 630x500 and 1260x1000 (@2x) cover images using Pillow
const pyScript = `
import sys
from PIL import Image
src, out1, out2 = sys.argv[1], sys.argv[2], sys.argv[3]
im = Image.open(src).convert("RGB")
tw, th = 1260, 1000
target_ratio = tw / th
sw, sh = im.size
src_ratio = sw / sh
if src_ratio > target_ratio:
    nw = int(round(sh * target_ratio))
    left = (sw - nw) // 2
    box = (left, 0, left + nw, sh)
else:
    nh = int(round(sw / target_ratio))
    top = (sh - nh) // 2
    box = (0, top, sw, top + nh)
cropped = im.crop(box)
hi = cropped.resize((1260, 1000), Image.Resampling.LANCZOS)
lo = cropped.resize((630, 500), Image.Resampling.LANCZOS)
hi.save(out2, optimize=True)
lo.save(out1, optimize=True)
print(f"cover saved: {lo.size} & {hi.size}")
`;
mustExec("python3", [
  "-c",
  pyScript,
  bannerSrc,
  path.join(itchDir, "cover-630x500.png"),
  path.join(itchDir, "cover-1260x1000-2x.png"),
]);

const itchHash = sha256(ITCH_ZIP);
const deskHash = sha256(DESKTOP_ZIP);
fs.writeFileSync(
  path.join(itchDir, "itch-上架填写指南.md"),
  [
    "# PortSim: Tide of Linwan — itch.io Launch Guide",
    "",
    "- **Title**: `PortSim: Tide of Linwan (潮汐：临湾港)`",
    "- **URL Slug**: `portsim-tide-of-linwan`",
    "- **Kind of project**: `HTML`",
    `- **HTML5 ZIP**: \`PortSim-1.8.0-itch-html5.zip\` (SHA-256: \`${itchHash}\`)`,
    `- **Desktop Portable ZIP**: \`PortSim-1.8.0-desktop-portable.zip\` (SHA-256: \`${deskHash}\`, macOS / Linux / Windows)`,
    "- **Cover Image**: `cover-630x500.png` (or Retina `cover-1260x1000-2x.png`)",
    "- **Screenshots**: `screenshots-1080x1920/01..05.png`",
    "- **Embed Viewport**: `960 × 600` · Enable `Mobile friendly`, `Automatically start on page load`, `Fullscreen button` · Keep `SharedArrayBuffer` **OFF**",
    "- **Tags**: `city-builder`, `strategy`, `simulation`, `3d`, `cozy`, `narrative`, `management`, `short`, `singleplayer`, `threejs`",
    "- **Languages**: Simplified Chinese / Traditional Chinese / English",
    "- **Short Tagline**: `A cozy yet sharp 3D harbor-governance sim: balance automated cranes, power grids, and a warm morning breakfast street over 26 weeks.`",
    "",
    "## CLI Upload via butler",
    "```bash",
    "butler login",
    'ITCH_TARGET="YOUR_USERNAME/portsim-tide-of-linwan" ./butler-push.sh',
    "```",
    "",
  ].join("\n"),
);

const butlerScript = path.join(itchDir, "butler-push.sh");
fs.writeFileSync(
  butlerScript,
  [
    "#!/usr/bin/env bash",
    "set -euo pipefail",
    'TARGET="${ITCH_TARGET:-}"',
    'if [[ -z "$TARGET" ]]; then',
    '  echo "Usage: ITCH_TARGET=<username>/<project-slug> ./butler-push.sh"',
    "  exit 1",
    "fi",
    'DIR="$(cd "$(dirname "$0")" && pwd)"',
    'VERSION="${PORT_VERSION:-1.8.0}"',
    'butler push "$DIR/PortSim-1.8.0-itch-html5.zip" "$TARGET:html5" --userversion "$VERSION"',
    'butler push "$DIR/PortSim-1.8.0-desktop-portable.zip" "$TARGET:desktop-portable" --userversion "$VERSION"',
    'echo "Uploaded html5 and desktop-portable channels to $TARGET ($VERSION)."',
    "",
  ].join("\n"),
);
fs.chmodSync(butlerScript, 0o755);

// 3. Zero-PII / Zero-Host-Leak Audit across every text/markdown/shell file
const FORBIDDEN = [
  "/home/",
  "x1-lite",
  "192.168.",
  "100.124.",
  "tail1393a5",
  "portsim-dev@",
  "qins-mac-mini",
];
function scanDir(dir) {
  let textCount = 0;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const fp = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      textCount += scanDir(fp);
    } else if (/\.(md|txt|sh|json)$/i.test(ent.name)) {
      textCount++;
      const body = fs.readFileSync(fp, "utf8");
      for (const bad of FORBIDDEN) {
        assert.ok(
          !body.toLowerCase().includes(bad.toLowerCase()),
          `PII/host leak "${bad}" found in ${path.relative(STAGE, fp)}`,
        );
      }
    }
  }
  return textCount;
}
const auditedTextFiles = scanDir(STAGE);

// 4. Re-zip deterministically
const tmpZip = KIT_ZIP + ".new";
fs.rmSync(tmpZip, { force: true });
mustExec("zip", ["-qr", tmpZip, "."], { cwd: STAGE });
fs.renameSync(tmpZip, KIT_ZIP);
fs.rmSync(STAGE, { recursive: true, force: true });

const finalStat = fs.statSync(KIT_ZIP);
const finalHash = sha256(KIT_ZIP);
const listing = mustExec("unzip", ["-Z1", KIT_ZIP]).trim().split("\n").filter(Boolean);
const manifestObj = {
  createdAt: new Date().toISOString(),
  kitZip: path.relative(ROOT, KIT_ZIP),
  bytes: finalStat.size,
  sha256: finalHash,
  entryCount: listing.length,
  auditedTextFiles,
  piiLeaks: 0,
  folders: [
    "01-TapTap上架物料/",
    "02-小红书首发图文包/",
    "03-itch.io上架物料/",
  ],
  bundles: {
    taptapSha256: tapHash,
    itchSha256: itchHash,
    desktopPortableSha256: deskHash,
  },
};
fs.writeFileSync(MANIFEST, JSON.stringify(manifestObj, null, 2) + "\n");
console.log(
  `PASS: build:store-kit (${(finalStat.size / 1048576).toFixed(2)} MiB, ${listing.length} entries, ${auditedTextFiles} text files zero-PII, sha256=${finalHash.slice(0, 12)}...)`,
);
