// Service worker: aplikace funguje i offline.
// - statické soubory (JS/CSS/ikony): z cache, jinak ze sítě
// - stránky: ze sítě, při výpadku z cache (stránky jsou jen „kostra“, data jsou v IndexedDB/Supabase)
// Odpovědi Supabase API se nikdy necachují.
const CACHE = "finance-v3";
const PRECACHE = ["/", "/offline.html", "/icons/icon-192.png", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

const put = (req, res) => {
  if (res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy));
  }
  return res;
};

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/ocr/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => put(req, res))));
    return;
  }

  if (req.mode === "navigate" || url.pathname.endsWith(".txt")) {
    const key = url.origin + url.pathname; // bez query – ?id=… má stejnou stránku
    e.respondWith(
      fetch(req)
        .then((res) => put(key, res))
        .catch(() => caches.match(key).then((hit) => hit || (req.mode === "navigate" ? caches.match("/offline.html") : Response.error()))),
    );
  }
});
