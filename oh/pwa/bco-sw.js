// OHP Service Worker — PWA offline support
const CACHE_NAME = "ohp-v1";
const ASSETS = ["/", "/index.html", "/oh/ui/dashboard.css"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)));
});

self.addEventListener("fetch", e => {
  e.respondWith(
    caches.match(e.request).then(res => res || fetch(e.request))
  );
});
