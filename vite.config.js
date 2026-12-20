import { readFileSync } from "node:fs";
import { viteSingleFile } from "vite-plugin-singlefile";
const license = readFileSync(
  new URL("./node_modules/three/LICENSE", import.meta.url),
  "utf8",
);
export default {
  plugins: [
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
