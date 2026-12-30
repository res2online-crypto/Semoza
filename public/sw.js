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

// Telefon bildirimi
self.addEventListener("push", (e) => {
  let v = {};
  try { v = e.data.json(); } catch { /* boş bildirim */ }
  e.waitUntil(self.registration.showNotification(v.baslik || "Dizayn Çiçek", { body: v.govde || "", icon: "/magaza-192.png", data: { url: v.url || "/" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const hedef = new URL(e.notification.data?.url || "/", self.location.origin);
  if (hedef.origin !== self.location.origin) return;
  e.waitUntil((async () => {
    const acik = (await self.clients.matchAll({ type: "window" }))[0];
    if (!acik) return self.clients.openWindow(hedef.href);
    await acik.focus();
    if (hedef.pathname !== "/" || hedef.hash) await acik.navigate(hedef.href);
  })());
});
