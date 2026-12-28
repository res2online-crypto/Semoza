// Rapor hesapları. Tarihler Gaziantep saatine göredir.
import { bugun } from "./teslimat";

export type Kalem = { urun_kodu: string; ad: string; adet: number; birim_fiyat: number; tarih: string; saat_yazi: string };
export type Siparis = {
  id: string; no: string; durum: string; olusturma: string; toplam: number; ara_toplam: number; sorun?: string; mahalle: string; ilce: string;
  gonderen_adi: string; gonderen_telefon: string; kalemler: Kalem[];
  gorev?: { kurye_id: string | null; teslim_zamani: string | null } | null;
};
export type Iade = { siparis_id: string; tutar: number; sebep: string; tarih: string };

export const gecerli = (s: Siparis) => s.durum !== "iptal";
export const siparisGunu = (s: Siparis) => bugun(new Date(s.olusturma));
export const netTutar = (s: Siparis, iade: Map<string, number>) => (gecerli(s) ? Math.max(0, s.toplam - (iade.get(s.id) ?? 0)) : 0);
export const gunEkle = (gun: string, n: number) => new Date(Date.parse(`${gun}T12:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
export const haftaBasi = (gun: string) => gunEkle(gun, -((new Date(`${gun}T12:00:00Z`).getUTCDay() + 6) % 7));

export type Toplam = { ad: string; adet: number; tutar: number };
export function topla(liste: Siparis[], anahtar: (s: Siparis) => string, iade: Map<string, number>): Toplam[] {
  const m = new Map<string, Toplam>();
  for (const s of liste.filter(gecerli)) {
    const ad = anahtar(s);
    const t = m.get(ad) ?? { ad, adet: 0, tutar: 0 };
    t.adet += 1; t.tutar += netTutar(s, iade);
    m.set(ad, t);
  }
  return [...m.values()];
}

// Ürün bazlı satış ve kâr: yalnızca teslim edilenler; indirim ve iade satırlara oranla dağıtılır.
export function urunKari(liste: Siparis[], maliyet: Map<string, number>, iade: Map<string, number>) {
  const m = new Map<string, { kod: string; ad: string; adet: number; satis: number }>();
  for (const s of liste.filter((x) => x.durum === "teslim_edildi")) {
    const ara = s.ara_toplam || s.kalemler.reduce((t, k) => t + k.birim_fiyat * k.adet, 0);
    const oran = ara ? netTutar(s, iade) / ara : 0;
    for (const k of s.kalemler) {
      const u = m.get(k.urun_kodu) ?? { kod: k.urun_kodu, ad: k.ad, adet: 0, satis: 0 };
      u.adet += k.adet; u.satis += k.birim_fiyat * k.adet * oran;
      m.set(k.urun_kodu, u);
    }
  }
  return [...m.values()].map((u) => {
    const birim = maliyet.get(u.kod);
    const gider = birim == null ? null : birim * u.adet;
    return { ...u, satis: Math.round(u.satis), gider, kar: gider == null ? null : Math.round(u.satis - gider) };
  }).sort((a, b) => b.satis - a.satis);
}

// Teslimat saatinin sonu geçilmeden teslim edildiyse zamanında. Saati belli değilse null.
export function zamaninda(s: Siparis): boolean | null {
  const k = s.kalemler[0];
  const saatler = k?.saat_yazi.match(/\d{2}:\d{2}/g);
  if (!k || !saatler || !s.gorev?.teslim_zamani) return null;
  return Date.parse(s.gorev.teslim_zamani) <= Date.parse(`${k.tarih}T${saatler[saatler.length - 1]}:00+03:00`);
}

export const musteriAnahtari = (s: Siparis) => s.gonderen_telefon.replace(/\D/g, "").slice(-10);
export function musteriler(liste: Siparis[], iade: Map<string, number>) {
  const m = new Map<string, { telefon: string; ad: string; siparisler: Siparis[]; adet: number; tutar: number }>();
  for (const s of [...liste].sort((a, b) => b.olusturma.localeCompare(a.olusturma))) {
    const t = musteriAnahtari(s);
    const x = m.get(t) ?? { telefon: s.gonderen_telefon, ad: s.gonderen_adi, siparisler: [], adet: 0, tutar: 0 };
    x.siparisler.push(s);
    if (gecerli(s)) { x.adet += 1; x.tutar += netTutar(s, iade); }
    m.set(t, x);
  }
  return [...m.values()].sort((a, b) => b.tutar - a.tutar);
}
export function tekrarOrani(liste: { adet: number }[]) {
  const alan = liste.filter((x) => x.adet > 0);
  const tekrar = alan.filter((x) => x.adet > 1).length;
  return { alan: alan.length, tekrar, yuzde: alan.length ? Math.round((tekrar / alan.length) * 100) : 0 };
}

// Ayın n. pazarı (Anneler ve Babalar Günü)
const pazar = (yil: number, ay: number, n: number) => {
  const ilk = new Date(Date.UTC(yil, ay - 1, 1)).getUTCDay();
  return `${yil}-${String(ay).padStart(2, "0")}-${String(1 + ((7 - ilk) % 7) + (n - 1) * 7).padStart(2, "0")}`;
};
export const ozelGunler = (yil: number): [string, string][] => [
  ["Sevgililer Günü", `${yil}-02-14`], ["Kadınlar Günü", `${yil}-03-08`], ["Anneler Günü", pazar(yil, 5, 2)],
  ["Babalar Günü", pazar(yil, 6, 3)], ["Öğretmenler Günü", `${yil}-11-24`], ["Yılbaşı", `${yil}-12-31`],
];
// Özel gün ve bir önceki gün teslimatlı siparişler
export function ozelGunSatisi(liste: Siparis[], iade: Map<string, number>) {
  const teslim = (s: Siparis) => s.kalemler[0]?.tarih ?? siparisGunu(s);
  const yillar = [...new Set(liste.map((s) => Number(teslim(s).slice(0, 4))))].sort((a, b) => b - a);
  return yillar.flatMap((y) => ozelGunler(y).map(([ad, gun]) => {
    const ilgili = liste.filter((s) => gecerli(s) && (teslim(s) === gun || teslim(s) === gunEkle(gun, -1)));
    const urun = new Map<string, number>();
    ilgili.forEach((s) => s.kalemler.forEach((k) => urun.set(k.ad, (urun.get(k.ad) ?? 0) + k.adet)));
    return { ad: `${ad} ${y}`, gun, adet: ilgili.length, tutar: ilgili.reduce((t, s) => t + netTutar(s, iade), 0),
      urunler: [...urun].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([u, n]) => `${u} (${n})`).join(", ") };
  })).filter((x) => x.adet > 0);
}
