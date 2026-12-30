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
const RUNTIME_AUDIO_DIR = path.join(RUNTIME_DIR, "audio");
const RUNTIME_WEB_DIR = path.join(RUNTIME_DIR, "web");
const isDemoBuild = process.env.PORTSIM_DEMO === "1";
const isWebSplit = process.env.PORTSIM_WEB_SPLIT === "1" || isDemoBuild;
const outDirName = isDemoBuild ? "dist-demo" : isWebSplit ? "dist-web" : "dist";
const OUT_DIR = path.join(ROOT_DIR, outDirName);
const OUT_VOICES_DIR = path.join(OUT_DIR, "voices");
const OUT_AUDIO_DIR = path.join(OUT_DIR, "audio");
const OUT_ASSETS_DIR = path.join(OUT_DIR, "assets");
const WEB_ICON_FILES = [
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png",
  "og-cover.png",
];
const VIRTUAL_VOICES_INLINE_ID = "virtual:portsim-voices-inline";
const RESOLVED_VOICES_INLINE_ID = "\0" + VIRTUAL_VOICES_INLINE_ID;
const emittedWebp = new Map();
let inlineVoicesMap = {};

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
  define: {
    __PORTSIM_DEMO__: JSON.stringify(isDemoBuild),
    __PORTSIM_RELEASE_URL__: JSON.stringify(
      isDemoBuild
        ? process.env.PORTSIM_RELEASE_URL ||
            "https://github.com/QinGuo/PortSim/releases/latest"
        : "./",
    ),
    __PORTSIM_FULL_URL__: JSON.stringify(
      isDemoBuild
        ? process.env.PORTSIM_FULL_URL || "https://qinguo.github.io/PortSim/"
        : "./",
    ),
  },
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
              if (id === RESOLVED_VOICES_INLINE_ID) return "voices-inline";
              if (
                id.includes("/tang-film.") ||
                id.includes("/tang-actors.") ||
                id.includes("/tang-street.") ||
                id.includes("/tang-lens.")
              ) {
                return "tang-film";
              }
              if (id.includes("/mayor-poster.")) return "mayor-poster";
              if (id.includes("/adaptive-score.")) return "adaptive-score";
              if (id.includes("/i18n-dict.")) return "i18n-dict";
              if (
                id.includes("/tang-model.") ||
                id.includes("/tang-shop.") ||
                id.includes("/tang-props.") ||
                id.includes("/tang-neighbors.")
              ) {
                return "tang-shop";
              }
            },
          },
        },
      }
    : undefined,
  plugins: [
    ...(isWebSplit
      ? [
          {
            name: "portsim-web-media",
            enforce: "pre",
            resolveId(id) {
              if (id === VIRTUAL_VOICES_INLINE_ID) {
                return RESOLVED_VOICES_INLINE_ID;
              }
            },
            load(id) {
              if (id === RESOLVED_VOICES_INLINE_ID) {
                return `export const INLINE_VOICE_URIS = ${JSON.stringify(inlineVoicesMap)};`;
              }
            },
            transform(code, id) {
              const cleanId = id.split("?")[0];
              if (
                cleanId === path.join(ROOT_DIR, "banners.ts") ||
                cleanId === path.join(ROOT_DIR, "portraits.ts")
              ) {
                const isBanner = cleanId.endsWith("banners.ts");
                const kind = isBanner ? "banner" : "portrait";
                const expectedCount = isBanner ? 16 : 6;
                let count = 0;
                const transformed = code.replace(
                  /data:image\/webp;base64,([A-Za-z0-9+/=]+)/g,
                  (_match, b64) => {
                    count++;
                    const buf = Buffer.from(b64, "base64");
                    const hash8 = createHash("sha256")
                      .update(buf)
                      .digest("hex")
                      .slice(0, 8);
                    const fileName = `${kind}-${hash8}.webp`;
                    emittedWebp.set(fileName, buf);
                    return `./assets/${fileName}`;
                  },
                );
                if (count !== expectedCount) {
                  throw new Error(
                    `portsim-web-media: expected ${expectedCount} WebP URIs in ${kind}s.ts, got ${count}`,
                  );
                }
                return { code: transformed, map: null };
              }
              if (cleanId === path.join(ROOT_DIR, "voices.ts")) {
                const extracted = {};
                const pairRe =
                  /index:\s*(\d+),[\s\S]*?dataUri:\s*"(data:audio\/mpeg;base64,[A-Za-z0-9+/=]+)"/g;
                let m;
                while ((m = pairRe.exec(code)) !== null) {
                  extracted[Number(m[1])] = m[2];
                }
                const foundCount = Object.keys(extracted).length;
                if (foundCount !== 19) {
                  throw new Error(
                    `portsim-web-media: expected 19 voice dataUris in voices.ts, got ${foundCount}`,
                  );
                }
                inlineVoicesMap = extracted;
                const stripped =
                  code.replace(
                    /dataUri:\s*"data:audio\/mpeg;base64,[A-Za-z0-9+/=]+"/g,
                    'dataUri: ""',
                  ) +
                  `\nregisterInlineVoiceLoader((vid) => import(${JSON.stringify(VIRTUAL_VOICES_INLINE_ID)}).then((m) => m.INLINE_VOICE_URIS[vid] || ""));\n`;
                return { code: stripped, map: null };
              }
            },
            closeBundle() {
              mkdirSync(OUT_ASSETS_DIR, { recursive: true });
              for (const [fileName, buf] of emittedWebp.entries()) {
                writeFileSync(path.join(OUT_ASSETS_DIR, fileName), buf);
              }
            },
          },
        ]
      : []),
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
          const voiceMatch = reqPath.match(/^\/voices\/(?:(en|ja)\/)?([a-z0-9_]+\.mp3)$/i);
          const audioMatch = reqPath.match(/^\/audio\/([a-z0-9_]+\.mp3)$/i);
          if (!voiceMatch && !audioMatch) {
            next();
            return;
          }
          const target = voiceMatch
            ? voiceMatch[1]
              ? path.join(RUNTIME_VOICES_DIR, voiceMatch[1].toLowerCase(), voiceMatch[2])
              : path.join(RUNTIME_VOICES_DIR, voiceMatch[2])
            : path.join(RUNTIME_AUDIO_DIR, audioMatch[1]);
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
          for (const loc of ["en", "ja"]) {
            const locSrc = path.join(RUNTIME_VOICES_DIR, loc);
            if (existsSync(locSrc)) {
              const locDst = path.join(OUT_VOICES_DIR, loc);
              mkdirSync(locDst, { recursive: true });
              for (const f of readdirSync(locSrc)) {
                if (f.endsWith(".mp3")) {
                  copyFileSync(path.join(locSrc, f), path.join(locDst, f));
                }
              }
            }
          }
        }
        if (existsSync(RUNTIME_AUDIO_DIR)) {
          mkdirSync(OUT_AUDIO_DIR, { recursive: true });
          for (const f of readdirSync(RUNTIME_AUDIO_DIR)) {
            if (f.endsWith(".mp3")) {
              copyFileSync(
                path.join(RUNTIME_AUDIO_DIR, f),
                path.join(OUT_AUDIO_DIR, f),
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
    ...(isWebSplit
      ? [
          {
            name: "portsim-web-pwa",
            transformIndexHtml: {
              order: "post",
              handler(html) {
                const pwaHead = [
                  '<link rel="icon" type="image/png" sizes="192x192" href="./icon-192.png" />',
                  '<link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png" />',
                  '<link rel="manifest" href="./manifest.webmanifest" />',
                  '<meta name="apple-mobile-web-app-capable" content="yes" />',
                  '<meta name="apple-mobile-web-app-title" content="潮汐：临湾港" />',
                  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
                  '<meta property="og:type" content="website" />',
                  '<meta property="og:site_name" content="潮汐：临湾港" />',
                  `<meta property="og:title" content="${isDemoBuild ? "潮汐：临湾港 · 免费试玩序章 Demo" : "潮汐：临湾港 · PortSim"}" />`,
                  `<meta property="og:description" content="${isDemoBuild ? "免费体验六周海港序章、实机清晨短片与海湾漫游。完整版解锁二十周四港区主线、第四幕与四城战役。" : "收藏级近未来海港城市建设、策略经营与社会模拟。体验二十周标准局、五分钟六周序章、四城战役与自由沙盒。"}" />`,
                  '<meta property="og:url" content="https://qinguo.github.io/PortSim/" />',
                  '<meta property="og:image" content="https://qinguo.github.io/PortSim/og-cover.png" />',
                  '<meta property="og:image:width" content="1200" />',
                  '<meta property="og:image:height" content="630" />',
                  '<meta name="twitter:card" content="summary_large_image" />',
                  '<meta name="twitter:title" content="潮汐：临湾港 · PortSim" />',
                  '<meta name="twitter:description" content="收藏级近未来海港城市建设、策略经营与社会模拟。" />',
                  '<meta name="twitter:image" content="https://qinguo.github.io/PortSim/og-cover.png" />',
                ].join("\n    ");
                const swScript = `<script>
(function () {
  if (!("serviceWorker" in navigator)) return;
  var qs = new URLSearchParams(location.search);
  if (qs.get("sw") === "0") {
    navigator.serviceWorker.getRegistrations().then(function (regs) {
      regs.forEach(function (r) { r.unregister(); });
    });
    return;
  }
  if (navigator.webdriver && qs.get("sw") !== "1") return;
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  });
})();
</script>`;
                return html
                  .replace("</head>", `    ${pwaHead}\n  </head>`)
                  .replace("</body>", `${swScript}\n</body>`);
              },
            },
            closeBundle() {
              mkdirSync(OUT_DIR, { recursive: true });
              for (const icon of WEB_ICON_FILES) {
                const src = path.join(RUNTIME_WEB_DIR, icon);
                if (!existsSync(src)) {
                  throw new Error(`portsim-web-pwa: missing ${src}`);
                }
                copyFileSync(src, path.join(OUT_DIR, icon));
              }
              const manifest = {
                name: "潮汐：临湾港 · PortSim",
                short_name: "潮汐：临湾港",
                description:
                  "收藏级近未来海港城市建设、策略经营与社会模拟。",
                start_url: "./",
                scope: "./",
                display: "standalone",
                orientation: "any",
                background_color: "#113946",
                theme_color: "#175568",
                lang: "zh-CN",
                icons: [
                  {
                    src: "./icon-192.png",
                    sizes: "192x192",
                    type: "image/png",
                    purpose: "any maskable",
                  },
                  {
                    src: "./icon-512.png",
                    sizes: "512x512",
                    type: "image/png",
                    purpose: "any maskable",
                  },
                ],
              };
              writeFileSync(
                path.join(OUT_DIR, "manifest.webmanifest"),
                JSON.stringify(manifest, null, 2) + "\n",
              );

              const assetFiles = existsSync(OUT_ASSETS_DIR)
                ? readdirSync(OUT_ASSETS_DIR).sort()
                : [];
              const buildHash = createHash("sha256")
                .update(assetFiles.join("\n"))
                .digest("hex")
                .slice(0, 10);
              const shellAssets = [
                "./",
                "./index.html",
                "./manifest.webmanifest",
                "./icon-192.png",
                "./apple-touch-icon.png",
              ];
              const warmAssets = [];
              for (const f of assetFiles) {
                const rel = `./assets/${f}`;
                if (
                  f.startsWith("voices-inline-") ||
                  f.startsWith("banner-") ||
                  f.startsWith("tang-film-") ||
                  f.startsWith("tang-shop-") ||
                  f.startsWith("mayor-poster-") ||
                  f.startsWith("adaptive-score-") ||
                  f.startsWith("i18n-dict-")
                ) {
                  warmAssets.push(rel);
                } else if (
                  f.endsWith(".js") ||
                  f.endsWith(".css") ||
                  f.endsWith(".glb") ||
                  f.startsWith("portrait-")
                ) {
                  shellAssets.push(rel);
                }
              }
              const swCode = `const CACHE_NAME = "portsim-pwa-${buildHash}";
const SHELL_ASSETS = ${JSON.stringify(shellAssets, null, 2)};
const WARM_ASSETS = ${JSON.stringify(warmAssets, null, 2)};

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("portsim-pwa-") && k !== CACHE_NAME)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim())
      .then(() => {
        caches.open(CACHE_NAME).then((cache) => {
          Promise.allSettled(WARM_ASSETS.map((u) => cache.add(u)));
        });
      }),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  if (req.headers.has("range")) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const isNav =
    req.mode === "navigate" || url.pathname.endsWith("/index.html");
  if (isNav) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html").then((r) => r || caches.match("./"))),
    );
    return;
  }

  const isStaticAsset =
    url.pathname.includes("/assets/") ||
    url.pathname.endsWith("/manifest.webmanifest") ||
    url.pathname.endsWith("/icon-192.png") ||
    url.pathname.endsWith("/icon-512.png") ||
    url.pathname.endsWith("/apple-touch-icon.png") ||
    url.pathname.endsWith("/og-cover.png");
  if (isStaticAsset) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      }),
    );
  }
});
`;
              writeFileSync(path.join(OUT_DIR, "sw.js"), swCode);
            },
          },
        ]
      : [viteSingleFile()]),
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
