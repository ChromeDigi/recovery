/* Offline copy of the app's files. It never sees the log. Bump V when any file changes. */
const V = "recovery-v1", F = ["./", "index.html", "styles.css", "core.js", "app.js", "manifest.webmanifest", "icons/icon.svg", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(F.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("recovery-") && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(V).then(async (c) => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r;
  }));
});
/* The page asks for this on launch, in case something else cleared the offline copy. */
self.addEventListener("message", (e) => { if (e.data === "refill") e.waitUntil(caches.open(V).then(async (c) => { for (const f of F) if (!(await c.match(f))) await c.add(f).catch(() => {}); })); });
