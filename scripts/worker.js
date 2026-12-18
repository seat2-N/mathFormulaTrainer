// The build supplies the exact file list and its content hash.
const prefix = "vyrazi-" + self.registration.scope + "-";
const cacheName = prefix + revision;
const url = (path) => new URL(path, self.registration.scope).href;
const urls = new Set(files.map(url));
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll([...urls].map((u) => new Request(u, { cache: "reload" }))),
      ),
  );
});
// Existing clients finish their work on a single, consistent version.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const target = new URL(request.url);
  target.hash = "";
  target.search = "";
  const key =
    target.href === self.registration.scope ? url("index.html") : target.href;
  if (!urls.has(key)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      return (await cache.match(key)) || fetch(request);
    })(),
  );
});
