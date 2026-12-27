import type { Urun } from "./veri";
import { sadelestir } from "./arama";

export const fiyati = (u: Urun) => u.indirimli ?? u.fiyat;
export const slugla = (ad: string) => sadelestir(ad).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const celenkMi = (u: Urun) => u.tip === "celenk" || u.tip === "ferforje";
export const benzerUrunler = (hepsi: Urun[], u: Urun, adet = 4) =>
  hepsi.filter((x) => x.kod !== u.kod)
    .map((x) => ({ x, puan: Number(x.tur === u.tur) * 2 + Number(x.kap === u.kap) + Number(x.tip === u.tip) * 2 }))
    .sort((a, b) => b.puan - a.puan).slice(0, adet).map((p) => p.x);
