import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { viteSingleFile } from "vite-plugin-singlefile";

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const RUNTIME_VOICES_DIR = path.join(ROOT_DIR, "art", "runtime", "voices");
const DIST_VOICES_DIR = path.join(ROOT_DIR, "dist", "voices");

const license = readFileSync(
  new URL("./node_modules/three/LICENSE", import.meta.url),
  "utf8",
);
const VIRTUAL_SHOP_ID = "virtual:ah-tang-shop.glb";
const RESOLVED_SHOP_ID = "\0" + VIRTUAL_SHOP_ID;
const VIRTUAL_CHARS_ID = "virtual:harbor-characters.glb";
const RESOLVED_CHARS_ID = "\0" + VIRTUAL_CHARS_ID;
const VIRTUAL_LANDMARKS_ID = "virtual:harbor-landmarks.glb";
const RESOLVED_LANDMARKS_ID = "\0" + VIRTUAL_LANDMARKS_ID;
const VIRTUAL_CRAFT_ID = "virtual:harbor-craft.glb";
const RESOLVED_CRAFT_ID = "\0" + VIRTUAL_CRAFT_ID;

export default {
  plugins: [
    {
      name: "portsim-inline-glb",
      resolveId(id) {
        if (id === VIRTUAL_SHOP_ID) return RESOLVED_SHOP_ID;
        if (id === VIRTUAL_CHARS_ID) return RESOLVED_CHARS_ID;
        if (id === VIRTUAL_LANDMARKS_ID) return RESOLVED_LANDMARKS_ID;
        if (id === VIRTUAL_CRAFT_ID) return RESOLVED_CRAFT_ID;
      },
      load(id) {
        if (id === RESOLVED_SHOP_ID) {
          const buf = readFileSync(
            new URL("./art/runtime/ah_tang_shop.glb", import.meta.url),
          );
          return `export default ${JSON.stringify(buf.toString("base64"))};`;
        }
        if (id === RESOLVED_CHARS_ID) {
          const buf = readFileSync(
            new URL("./art/runtime/harbor_characters.glb", import.meta.url),
          );
          return `export default ${JSON.stringify(buf.toString("base64"))};`;
        }
        if (id === RESOLVED_LANDMARKS_ID) {
          const buf = readFileSync(
            new URL("./art/runtime/harbor_landmarks.glb", import.meta.url),
          );
          return `export default ${JSON.stringify(buf.toString("base64"))};`;
        }
        if (id === RESOLVED_CRAFT_ID) {
          const buf = readFileSync(
            new URL("./art/runtime/harbor_craft.glb", import.meta.url),
          );
          return `export default ${JSON.stringify(buf.toString("base64"))};`;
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
        if (!existsSync(RUNTIME_VOICES_DIR)) return;
        mkdirSync(DIST_VOICES_DIR, { recursive: true });
        for (const f of readdirSync(RUNTIME_VOICES_DIR)) {
          if (f.endsWith(".mp3")) {
            copyFileSync(
              path.join(RUNTIME_VOICES_DIR, f),
              path.join(DIST_VOICES_DIR, f),
            );
          }
        }
      },
    },
    viteSingleFile(),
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
