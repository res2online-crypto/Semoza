// Müşteri grupları ve sipariş yoğunluğu. Hesaplar yalnızca iptal edilmemiş siparişlerden yapılır.
export type AnalizSiparis = { gonderen_adi: string; gonderen_telefon: string; toplam: number; durum: string; olusturma: string; kalemler: { tarih: string; saat_yazi: string }[] };
export type Musteri = { ad: string; telefon: string; adet: number; tutar: number; son: string; grup: "VIP" | "Düzenli" | "Yeni" | "Kaybedilen" | "Tek seferlik" };

const GUN = 86400_000;
export function musteriGruplari(siparisler: AnalizSiparis[], an = Date.now()): Musteri[] {
  const m = new Map<string, { ad: string; adet: number; tutar: number; ilk: number; son: number }>();
  for (const s of siparisler) {
    if (s.durum === "iptal") continue;
    const t = Date.parse(s.olusturma);
    const k = m.get(s.gonderen_telefon) ?? { ad: s.gonderen_adi, adet: 0, tutar: 0, ilk: t, son: t };
    k.adet++; k.tutar += s.toplam; k.ilk = Math.min(k.ilk, t);
    if (t >= k.son) { k.son = t; k.ad = s.gonderen_adi; }
    m.set(s.gonderen_telefon, k);
  }
  return [...m].map(([telefon, k]): Musteri => ({
    ad: k.ad, telefon, adet: k.adet, tutar: k.tutar, son: new Date(k.son).toISOString(),
    grup: an - k.son > 90 * GUN ? "Kaybedilen" : k.adet >= 5 || k.tutar >= 10000 ? "VIP" : an - k.ilk <= 30 * GUN ? "Yeni" : k.adet >= 2 ? "Düzenli" : "Tek seferlik",
  })).sort((a, b) => b.tutar - a.tutar);
}

export const gunAdlari = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
const trAni = (iso: string) => new Date(Date.parse(iso) + 3 * 3600_000);
const haftaGunu = (d: Date) => (d.getUTCDay() + 6) % 7;
const say = (l: string[]) => [...l.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())];

export function yogunluk(siparisler: AnalizSiparis[]) {
  const s = siparisler.filter((x) => x.durum !== "iptal");
  const teslim = s.map((x) => x.kalemler[0]).filter(Boolean);
  const gunSayilari = (l: number[]) => gunAdlari.map((ad, i): [string, number] => [ad, l.filter((g) => g === i).length]);
  return {
    teslimGunu: gunSayilari(teslim.map((k) => haftaGunu(new Date(`${k.tarih}T12:00:00Z`)))),
    teslimSaati: say(teslim.map((k) => k.saat_yazi)).sort((a, b) => b[1] - a[1]),
    siparisGunu: gunSayilari(s.map((x) => haftaGunu(trAni(x.olusturma)))),
    siparisSaati: say(s.map((x) => `${String(trAni(x.olusturma).getUTCHours()).padStart(2, "0")}:00`)).sort((a, b) => a[0].localeCompare(b[0])),
  };
}
