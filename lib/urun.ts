import type { Urun } from "./veri";
import { sadelestir } from "./arama";

export const fiyati = (u: Urun) => u.indirimli ?? u.fiyat;
export const slugla = (ad: string) => sadelestir(ad).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const celenkMi = (u: Urun) => u.tip === "celenk" || u.tip === "ferforje";
// Benzerlik: aynı çiçek türü, biçim, ortak kategori ve yakın fiyat. Tükenen ve ek ürünler önerilmez.
export const ekUrunMu = (u: Urun) => u.etiketler.includes("ek");
// Fiyatı en yakın ürünler (en fazla %25 fark).
export const benzerButce = (hepsi: Urun[], u: Urun, haric: Urun[] = [], adet = 4) =>
  hepsi.filter((x) => x.kod !== u.kod && x.stok > 0 && !ekUrunMu(x) && !haric.some((h) => h.kod === x.kod) && Math.abs(fiyati(x) - fiyati(u)) <= fiyati(u) * 0.25)
    .sort((a, b) => Math.abs(fiyati(a) - fiyati(u)) - Math.abs(fiyati(b) - fiyati(u))).slice(0, adet);
export const benzerUrunler = (hepsi: Urun[], u: Urun, adet = 4) =>
  hepsi.filter((x) => x.kod !== u.kod && x.stok > 0 && !ekUrunMu(x))
    .map((x) => ({ x, puan: Number(x.tur === u.tur) * 2 + Number(x.kap === u.kap) + Number(x.tip === u.tip) * 2
      + x.etiketler.filter((e) => e !== "yeni" && e !== "coksatan" && u.etiketler.includes(e)).length
      + Number(Math.abs(fiyati(x) - fiyati(u)) <= fiyati(u) * 0.25) * 2 }))
    .sort((a, b) => b.puan - a.puan).slice(0, adet).map((p) => p.x);
