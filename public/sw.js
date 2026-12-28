// Mağaza ve panel uygulaması internet yokken de açılsın. Önce internet denenir (güncellemeler hemen gelir),
// ulaşılamazsa telefondaki kopya kullanılır. Müşteri verisi (başka adresteki sunucu) burada saklanmaz.
const KOVA = "semoza-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const istek = e.request;
  if (istek.method !== "GET" || new URL(istek.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const kova = await caches.open(KOVA);
    try {
      const cevap = await fetch(istek);
      if (cevap.ok) kova.put(istek, cevap.clone());
      return cevap;
    } catch (hata) {
      const kayitli = (await kova.match(istek)) || (istek.mode === "navigate" ? await kova.match("/") : undefined);
      if (kayitli) return kayitli;
      throw hata;
    }
  })());
});
