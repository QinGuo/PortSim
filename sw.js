const CACHE_NAME = "portsim-pwa-290ad7a9ad";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./apple-touch-icon.png",
  "./assets/ah_tang_shop.36cff721.glb",
  "./assets/governor-BcC2OjVx.js",
  "./assets/harbor_characters.7ad49f42.glb",
  "./assets/harbor_craft.6c334ec9.glb",
  "./assets/harbor_landmarks.ca4bec83.glb",
  "./assets/index-BzD19XA4.css",
  "./assets/index-DDQGWZZ_.js",
  "./assets/portrait-21466fc0.webp",
  "./assets/portrait-55c6df16.webp",
  "./assets/portrait-ac1df680.webp",
  "./assets/portrait-ae1dcbcf.webp",
  "./assets/portrait-d267aae5.webp",
  "./assets/portrait-dfd1d6f7.webp",
  "./assets/vendor-three-DcuZpo8m.js"
];
const WARM_ASSETS = [
  "./assets/adaptive-score-BbsQxOMU.js",
  "./assets/banner-073aef9a.webp",
  "./assets/banner-1c14641d.webp",
  "./assets/banner-5123c20a.webp",
  "./assets/banner-63a6ef38.webp",
  "./assets/banner-64485bd4.webp",
  "./assets/banner-773253ad.webp",
  "./assets/banner-97086626.webp",
  "./assets/banner-a9ee3322.webp",
  "./assets/banner-aab6146b.webp",
  "./assets/banner-af5641d9.webp",
  "./assets/banner-c50a774a.webp",
  "./assets/banner-d34c4aae.webp",
  "./assets/banner-d7d6f7fd.webp",
  "./assets/banner-e3138e3b.webp",
  "./assets/banner-ed8fb97c.webp",
  "./assets/banner-ff79157a.webp",
  "./assets/i18n-dict-BgBXq7ft.js",
  "./assets/mayor-poster-mJG6SA5l.js",
  "./assets/tang-film-R-spfyQM.js",
  "./assets/tang-shop-C3PD_Kpd.js",
  "./assets/voices-inline-Cn96s4pe.js"
];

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
