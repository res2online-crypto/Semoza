// Vazo, saksı, kutu ve kâğıtlar ile ek seçenekler.
// DİKKAT: Adlar, renkler, fiyat farkları ve stoklar ÖRNEKTİR. 8. aşamada panelden yönetilecek.
import { urunler, type Urun, type Kap } from "./veri";
import { sadelestir } from "./arama";

export type KapTuru = "buket" | "cam" | "plastik" | "beton" | "kutu";
export type Bilesen = { kod: string; tur: KapTuru; ad: string; renk: string; fark: number; stok: number };

const seri = (tur: KapTuru, onEk: string, satirlar: [string, string, number, number][]): Bilesen[] =>
  satirlar.map(([ad, renk, fark, stok], i) => ({ kod: `${onEk}${String(i + 1).padStart(2, "0")}`, tur, ad, renk, fark, stok }));

export const bilesenler: Bilesen[] = [
  ...seri("buket", "KG", [["Kraft kâğıt", "#d9c3a0", 0, 40], ["Beyaz kâğıt", "#eceae4", 0, 35], ["Yeşil kâğıt", "#2f5d43", 40, 25], ["Pudra kâğıt", "#ecc4bf", 40, 0]]),
  ...seri("cam", "CV", [["Klasik cam vazo", "#a0cdd2", 200, 12], ["Silindir cam vazo", "#b8d8d0", 220, 8], ["Fanus cam vazo", "#c5d5ea", 280, 5], ["Füme cam vazo", "#8d939a", 320, 3]]),
  ...seri("plastik", "PV", [["Beyaz plastik vazo", "#f0efea", 80, 20], ["Yeşil plastik vazo", "#6f9a7c", 80, 15], ["Siyah plastik vazo", "#46484a", 90, 10]]),
  ...seri("beton", "BS", [["Gri silindir", "#b9b6ae", 250, 10], ["Gri kare", "#a9a7a1", 260, 9], ["Beyaz yuvarlak", "#dedcd5", 260, 7], ["Antrasit konik", "#6d6e6c", 280, 6], ["Kum rengi", "#cdbb9f", 280, 6], ["Toprak rengi", "#b98468", 290, 4], ["Yivli gri", "#b0b0aa", 320, 4], ["Mermer desenli", "#e4e2df", 350, 2], ["Büyük oval", "#999690", 420, 0]]),
  ...seri("kutu", "KT", [["Yuvarlak kutu", "#2f5d43", 180, 14], ["Kare kutu", "#e9e3da", 180, 11], ["Kalp kutu", "#b4435a", 260, 6]]),
];

export const turAdlari: Record<KapTuru, string> = { buket: "Buket", cam: "Cam vazo", plastik: "Plastik vazo", beton: "Beton saksı", kutu: "Kutu" };

// Her ürün için hangi seçeneklerin açık olduğu
export type Ayar = { kaplar: KapTuru[]; varsayilan: string; renkler: { ad: string; renk: string }[]; kurdele: boolean; notKarti: boolean; hediyeMesaji: boolean };

export const EK_UCRET = { kurdele: 100, notKarti: 50, hediyeMesaji: 0 };

const varsayilanKap: Record<Kap, string> = { buket: "KG01", vazo: "CV01", kutu: "KT01", beton: "BS01", orkide: "BS01" };

export function ayar(u: Urun): Ayar {
  const gul = u.tur === "Gül";
  return {
    kaplar: u.kap === "orkide" ? ["beton"] : ["buket", "cam", "plastik", "beton", "kutu"],
    varsayilan: varsayilanKap[u.kap],
    renkler: gul
      ? [{ ad: "Ürün rengi", renk: u.renk }, ...[{ ad: "Kırmızı", renk: "#c2233b" }, { ad: "Pembe", renk: "#e8799a" }, { ad: "Beyaz", renk: "#efe9da" }].filter((r) => r.renk !== u.renk)]
      : [{ ad: "Ürün rengi", renk: u.renk }],
    kurdele: u.kap !== "orkide",
    notKarti: true,
    hediyeMesaji: true,
  };
}

export type Secim = { bilesen: string; renk: number; kurdele: boolean; kurdeleIsim: string; notKarti: boolean; notMetni: string; hediyeMesaji: string };

export const ilkSecim = (u: Urun): Secim => ({ bilesen: ayar(u).varsayilan, renk: 0, kurdele: false, kurdeleIsim: "", notKarti: false, notMetni: "", hediyeMesaji: "" });

export const bilesenBul = (kod: string) => bilesenler.find((b) => b.kod === kod)!;

// Ürün + kap + renk birleşimine ait benzersiz kod. Aynı kod = aynı tasarım.
export const varyasyonKodu = (u: Urun, s: Secim) => `${u.kod}-${s.bilesen}-R${s.renk + 1}`;

// Liste fiyatı ürünün varsayılan kabı içindir; başka kap seçilirse aradaki fark eklenir.
export function fiyatHesapla(u: Urun, s: Secim) {
  const a = ayar(u);
  const fark = bilesenBul(s.bilesen).fark - bilesenBul(a.varsayilan).fark;
  const ek = (a.kurdele && s.kurdele ? EK_UCRET.kurdele : 0) + (a.notKarti && s.notKarti ? EK_UCRET.notKarti : 0);
  return { liste: u.fiyat + fark + ek, satis: (u.indirimli ?? u.fiyat) + fark + ek };
}

// Sepete eklemeden önce eksik veya geçersiz bir şey var mı?
export function secimHatasi(u: Urun, s: Secim): string {
  const b = bilesenBul(s.bilesen);
  if (!ayar(u).kaplar.includes(b.tur)) return "Bu ürün için bu sunum seçilemez.";
  if (b.stok <= 0) return "Seçtiğiniz sunum tükendi.";
  if (s.kurdele && !s.kurdeleIsim.trim()) return "Kurdeleye yazılacak ismi girin.";
  if (s.notKarti && !s.notMetni.trim()) return "Not kartına yazılacak metni girin.";
  return "";
}

export const slug = (u: Urun) => sadelestir(u.ad).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const urunBul = (s: string) => urunler.find((u) => slug(u) === s);

export const benzerUrunler = (u: Urun, adet = 4) =>
  urunler.filter((x) => x.kod !== u.kod)
    .map((x) => ({ x, puan: Number(x.tur === u.tur) * 2 + Number(x.kap === u.kap) }))
    .sort((a, b) => b.puan - a.puan).slice(0, adet).map((p) => p.x);
