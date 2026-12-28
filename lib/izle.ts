// Google, Meta ve TikTok reklam takibi. Yalnızca panelde kimlik girilmişse ve müşteri onay verdiyse çalışır.
/* eslint-disable @typescript-eslint/no-explicit-any */
export type Kimlikler = { ga4: string; meta: string; tiktok: string };

// Kimlik biçimi tutmayan değer hiç kullanılmaz.
export const kimlikler = (ayar: Record<string, string>): Kimlikler => ({
  ga4: /^G-[A-Z0-9]{4,20}$/.test(ayar.ga4_id ?? "") ? ayar.ga4_id : "",
  meta: /^\d{5,20}$/.test(ayar.meta_pixel_id ?? "") ? ayar.meta_pixel_id : "",
  tiktok: /^[A-Z0-9]{10,30}$/.test(ayar.tiktok_pixel_id ?? "") ? ayar.tiktok_pixel_id : "",
});

let yuklu: Kimlikler | null = null;
const betik = (src: string) => { const s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); };

export function izlemeBaslat(k: Kimlikler) {
  if (yuklu || typeof window === "undefined") return;
  yuklu = k;
  const w = window as any;
  if (k.ga4) {
    w.dataLayer = w.dataLayer || [];
    // gtag, dizi değil "arguments" nesnesi bekler.
    w.gtag = function () { w.dataLayer.push(arguments); }; // eslint-disable-line prefer-rest-params
    w.gtag("js", new Date());
    w.gtag("config", k.ga4, { send_page_view: false });
    betik(`https://www.googletagmanager.com/gtag/js?id=${k.ga4}`);
  }
  if (k.meta) {
    const f: any = (w.fbq = function (...a: unknown[]) { if (f.callMethod) f.callMethod(...a); else f.queue.push(a); });
    w._fbq = f; f.push = f; f.loaded = true; f.version = "2.0"; f.queue = [];
    f("set", "autoConfig", false, k.meta); // formlardan otomatik bilgi toplanmasın
    f("init", k.meta);
    betik("https://connect.facebook.net/en_US/fbevents.js");
  }
  if (k.tiktok) {
    const q: any = (w.ttq = w.ttq || []);
    w.TiktokAnalyticsObject = "ttq";
    q.methods = ["page", "track"];
    for (const m of q.methods) q[m] = (...a: unknown[]) => q.push([m, ...a]);
    q._i = { [k.tiktok]: [] }; q._t = { [k.tiktok]: Date.now() }; q._o = { [k.tiktok]: {} };
    betik(`https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=${k.tiktok}&lib=ttq`);
  }
}

const adlar = {
  sayfa: ["page_view", "PageView", ""],
  urun: ["view_item", "ViewContent", "ViewContent"],
  sepet: ["add_to_cart", "AddToCart", "AddToCart"],
  satis: ["purchase", "Purchase", "CompletePayment"],
} as const;

// Ad, telefon, adres veya sipariş numarası gönderilmez; yalnızca ürün kodu ve tutar.
export function izle(olay: keyof typeof adlar, veri: { urun?: string; tutar?: number; sayfa?: string } = {}) {
  if (!yuklu) return;
  const w = window as any, [g, m, t] = adlar[olay];
  const para = veri.tutar ? { value: veri.tutar, currency: "TRY" } : {};
  if (yuklu.ga4) w.gtag("event", g, olay === "sayfa" ? { page_location: `${location.origin}/${veri.sayfa ?? ""}` } : { ...para, ...(veri.urun ? { items: [{ item_id: veri.urun }] } : {}) });
  if (yuklu.meta) w.fbq("track", m, { ...para, ...(veri.urun ? { content_ids: [veri.urun], content_type: "product" } : {}) });
  if (yuklu.tiktok) { if (olay === "sayfa") w.ttq.page(); else w.ttq.track(t, { ...para, ...(veri.urun ? { content_id: veri.urun, content_type: "product" } : {}) }); }
}
