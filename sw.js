// Nejdřív síť, při výpadku cache: nová verze se tak projeví hned po nahrání.
// Databáze (jiná doména) se necachuje. Při přidání souboru zvyš číslo verze.
const CACHE = "vote-app-v2";
const ASSETS = ["./", "manifest.webmanifest", "css/style.css", "img/kvety.svg", "js/app.js", "js/backend.js",
  "js/config.js", "js/qr.js", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  // Doménu github.io sdílí víc aplikací, proto mažeme jen vlastní staré cache.
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("vote-app-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(e.request, { cache: "no-store" });
      if (res.ok) {
        const copy = res.clone();
        e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
      }
      return res;
    } catch (err) {
      const hit = await caches.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
