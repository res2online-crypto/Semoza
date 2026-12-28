import type { Urun } from "./veri";
import type { Kategori } from "./site";

export type Siralama = "onerilen" | "ucuz" | "pahali" | "coksatan" | "yeni" | "puan";
export type Filtre = { renk: string; tur: string; fiyat: string; indirimli: boolean; sirala: Siralama };

export const bosFiltre: Filtre = { renk: "", tur: "", fiyat: "", indirimli: false, sirala: "onerilen" };

export const fiyatAraliklari = [
  { id: "a", ad: "1.000 TL altı", en: 0, ust: 999 },
  { id: "b", ad: "1.000 – 1.499 TL", en: 1000, ust: 1499 },
  { id: "c", ad: "1.500 TL ve üzeri", en: 1500, ust: Infinity },
];

export const gecerliFiyat = (u: Urun) => u.indirimli ?? u.fiyat;

export function kategoriAdi(etiket: string, liste: Kategori[]) {
  const k = liste.find((b) => b.etiket === etiket);
  return k ? k.baslik || k.ad : "Tüm ürünler";
}

export const kategoridekiler = (liste: Urun[], etiket: string) =>
  etiket === "tum" ? liste : liste.filter((u) => u.etiketler.includes(etiket));

export function filtrele(liste: Urun[], f: Filtre, puan: Record<string, number> = {}): Urun[] {
  const aralik = fiyatAraliklari.find((a) => a.id === f.fiyat);
  const sonuc = liste.filter((u) =>
    (!f.tur || u.tur === f.tur) &&
    (!f.renk || u.renk_adi === f.renk) &&
    (!aralik || (gecerliFiyat(u) >= aralik.en && gecerliFiyat(u) <= aralik.ust)) &&
    (!f.indirimli || Boolean(u.indirimli)));
  const onde = (etiket: string) => (a: Urun, b: Urun) => Number(b.etiketler.includes(etiket)) - Number(a.etiketler.includes(etiket));
  if (f.sirala === "ucuz") sonuc.sort((a, b) => gecerliFiyat(a) - gecerliFiyat(b));
  if (f.sirala === "pahali") sonuc.sort((a, b) => gecerliFiyat(b) - gecerliFiyat(a));
  if (f.sirala === "coksatan") sonuc.sort(onde("coksatan"));
  if (f.sirala === "yeni") sonuc.sort(onde("yeni"));
  if (f.sirala === "puan") sonuc.sort((a, b) => (puan[b.kod] ?? 0) - (puan[a.kod] ?? 0));
  return sonuc;
}
