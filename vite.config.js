import { readFileSync } from "node:fs";
import { viteSingleFile } from "vite-plugin-singlefile";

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

export default {
  plugins: [
    {
      name: "portsim-inline-glb",
      resolveId(id) {
        if (id === VIRTUAL_SHOP_ID) return RESOLVED_SHOP_ID;
        if (id === VIRTUAL_CHARS_ID) return RESOLVED_CHARS_ID;
        if (id === VIRTUAL_LANDMARKS_ID) return RESOLVED_LANDMARKS_ID;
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
