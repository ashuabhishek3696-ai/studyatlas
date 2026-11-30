const CACHE_NAME = "study-atlas-v1";
const APP_SHELL = ["./", "./index.html", "./manifest.json"];
const OPTIONAL_ASSETS = ["./icon-192.png", "./icon-512.png"];

const BYPASS_HOSTS = [
  "api.github.com",
  "gist.githubusercontent.com",
  "generativelanguage.googleapis.com",
  "en.wikipedia.org",
  "commons.wikimedia.org",
  "api.dictionaryapi.dev",
  "api.datamuse.com",
  "api.openverse.org",
  "api.artic.edu",
  "collectionapi.metmuseum.org",
  "images-api.nasa.gov"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(APP_SHELL);
      await Promise.allSettled(OPTIONAL_ASSETS.map((url) => cache.add(url)));
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Never cache live API / sync / AI endpoints
  if (BYPASS_HOSTS.some((h) => url.hostname.endsWith(h))) return;

  // Cache Google Fonts with stale-while-revalidate
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(req);
        const fetched = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || fetched;
      })
    );
    return;
  }

  // Same-origin files: network-first with offline cache fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("./index.html")))
    );
  }
});
