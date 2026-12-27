import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { viteSingleFile } from "vite-plugin-singlefile";

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const RUNTIME_DIR = path.join(ROOT_DIR, "art", "runtime");
const RUNTIME_VOICES_DIR = path.join(RUNTIME_DIR, "voices");
const isWebSplit = process.env.PORTSIM_WEB_SPLIT === "1";
const outDirName = isWebSplit ? "dist-web" : "dist";
const OUT_DIR = path.join(ROOT_DIR, outDirName);
const OUT_VOICES_DIR = path.join(OUT_DIR, "voices");
const OUT_ASSETS_DIR = path.join(OUT_DIR, "assets");

const license = readFileSync(
  new URL("./node_modules/three/LICENSE", import.meta.url),
  "utf8",
);

const GLB_ENTRIES = [
  { id: "virtual:ah-tang-shop.glb", file: "ah_tang_shop.glb" },
  { id: "virtual:harbor-characters.glb", file: "harbor_characters.glb" },
  { id: "virtual:harbor-landmarks.glb", file: "harbor_landmarks.glb" },
  { id: "virtual:harbor-craft.glb", file: "harbor_craft.glb" },
];

const RESOLVED_MAP = new Map(
  GLB_ENTRIES.map((e) => {
    const abs = path.join(RUNTIME_DIR, e.file);
    const buf = readFileSync(abs);
    const hash8 = createHash("sha256").update(buf).digest("hex").slice(0, 8);
    const base = e.file.replace(/\.glb$/i, "");
    return [
      "\0" + e.id,
      {
        ...e,
        abs,
        buf,
        hashedName: `${base}.${hash8}.glb`,
      },
    ];
  }),
);
const ID_TO_RESOLVED = new Map(GLB_ENTRIES.map((e) => [e.id, "\0" + e.id]));

export default {
  base: isWebSplit ? "./" : "/",
  build: isWebSplit
    ? {
        outDir: outDirName,
        emptyOutDir: true,
        assetsInlineLimit: 0,
        chunkSizeWarningLimit: 900,
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (id.includes("node_modules/three")) return "vendor-three";
              if (id.endsWith("/banners.ts") || id.endsWith("/portraits.ts")) {
                return "media-art";
              }
              if (id.endsWith("/voices.ts")) return "voices-inline";
            },
          },
        },
      }
    : undefined,
  plugins: [
    {
      name: "portsim-inline-glb",
      resolveId(id) {
        return ID_TO_RESOLVED.get(id);
      },
      load(id) {
        const entry = RESOLVED_MAP.get(id);
        if (!entry) return;
        if (isWebSplit) {
          return `export default ${JSON.stringify(`url:./assets/${entry.hashedName}`)};`;
        }
        return `export default ${JSON.stringify(entry.buf.toString("base64"))};`;
      },
      closeBundle() {
        if (!isWebSplit) return;
        mkdirSync(OUT_ASSETS_DIR, { recursive: true });
        for (const entry of RESOLVED_MAP.values()) {
          copyFileSync(entry.abs, path.join(OUT_ASSETS_DIR, entry.hashedName));
        }
      },
    },
    {
      name: "portsim-voice-pack",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const reqPath = (req.url || "").split("?")[0];
          if (!reqPath.startsWith("/voices/") || !reqPath.endsWith(".mp3")) {
            next();
            return;
          }
          const name = path.basename(reqPath);
          if (!/^[a-z0-9_]+\.mp3$/i.test(name)) {
            res.statusCode = 403;
            res.end("Forbidden");
            return;
          }
          const target = path.join(RUNTIME_VOICES_DIR, name);
          if (!existsSync(target)) {
            res.statusCode = 404;
            res.end("Not Found");
            return;
          }
          const data = readFileSync(target);
          res.setHeader("Content-Type", "audio/mpeg");
          res.setHeader("Accept-Ranges", "bytes");
          res.setHeader("Content-Length", String(data.length));
          res.end(data);
        });
      },
      closeBundle() {
        if (existsSync(RUNTIME_VOICES_DIR)) {
          mkdirSync(OUT_VOICES_DIR, { recursive: true });
          for (const f of readdirSync(RUNTIME_VOICES_DIR)) {
            if (f.endsWith(".mp3")) {
              copyFileSync(
                path.join(RUNTIME_VOICES_DIR, f),
                path.join(OUT_VOICES_DIR, f),
              );
            }
          }
        }
        if (isWebSplit) {
          mkdirSync(OUT_DIR, { recursive: true });
          writeFileSync(path.join(OUT_DIR, ".nojekyll"), "");
        }
      },
    },
    ...(isWebSplit ? [] : [viteSingleFile()]),
    {
      name: "three-license",
      transformIndexHtml: {
        order: "post",
        handler(html) {
          return html.replace(
            "</body>",
            "<!-- Three.js\n" + license + "-->\n</body>",
          );
        },
      },
    },
  ],
};
