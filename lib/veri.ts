// Ürünler veritabanından okunur (lib/katalog.ts). Buradaki liste, bağlantı kurulana kadar
// ve sayfalar önceden hazırlanırken kullanılan ÖRNEK yedektir.

export type Kap = "buket" | "vazo" | "kutu" | "beton" | "orkide" | "seramik" | "celenk" | "ferforje";
export type Tip = "cicek" | "celenk" | "ferforje" | "kisisel";

export type Urun = {
  kod: string; slug: string; ad: string; tur: string; tip: Tip;
  fiyat: number; indirimli?: number | null; kap: Kap; renk: string; etiketler: string[];
  aciklama: string; stok: number; aktif: boolean; doksan_dk: boolean; fotograflar: string[]; video: string;
  seo_baslik?: string; seo_aciklama?: string; renk_adi?: string; sira?: number; hazirlik_gun?: number; yayin_tarihi?: string | null;
};

const u = (kod: string, slug: string, ad: string, tur: string, fiyat: number, kap: Kap, renk: string, etiketler: string, ek: Partial<Urun> = {}): Urun => ({
  kod, slug, ad, tur, tip: "cicek", fiyat, indirimli: null, kap, renk, etiketler: etiketler.split(" "),
  aciklama: "", stok: 20, aktif: true, doksan_dk: false, fotograflar: [], video: "", ...ek,
});
const h = { doksan_dk: true };

export const urunler: Urun[] = [
  u("SMZ-0001", "kirmizi-gul-buketi", "Kırmızı Gül Buketi", "Gül", 1250, "buket", "#c2233b", "coksatan gul", { ...h, indirimli: 1090 }),
  u("SMZ-0002", "pembe-gul-buketi", "Pembe Gül Buketi", "Gül", 1150, "buket", "#e8799a", "coksatan gul", h),
  u("SMZ-0003", "beyaz-gul-buketi", "Beyaz Gül Buketi", "Gül", 1150, "buket", "#efe9da", "gul yeni", h),
  u("SMZ-0004", "cift-dalli-beyaz-orkide", "Çift Dallı Beyaz Orkide", "Orkide", 1850, "orkide", "#f1ecf4", "coksatan orkide", h),
  u("SMZ-0005", "mor-orkide", "Mor Orkide", "Orkide", 1650, "orkide", "#9a55a8", "orkide yeni", { ...h, indirimli: 1490 }),
  u("SMZ-0006", "cam-vazoda-lilyum", "Cam Vazoda Lilyum", "Lilyum", 1350, "vazo", "#f0a24a", "vazo yeni"),
  u("SMZ-0007", "cam-vazoda-papatya", "Cam Vazoda Papatya", "Papatya", 890, "vazo", "#fbfaf3", "vazo coksatan mevsim", h),
  u("SMZ-0008", "kutuda-kirmizi-guller", "Kutuda Kırmızı Güller", "Gül", 1590, "kutu", "#b81f36", "kutu kampanya", { indirimli: 1390 }),
  u("SMZ-0009", "kutuda-pastel-cicekler", "Kutuda Pastel Çiçekler", "Karışık", 1290, "kutu", "#f2a9b8", "kutu yeni"),
  u("SMZ-0010", "beton-saksida-aranjman", "Beton Saksıda Aranjman", "Karışık", 1450, "beton", "#e8643c", "tasarim coksatan"),
  u("SMZ-0011", "dizayn-cicek-imza-aranjmani", "Dizayn Çiçek İmza Aranjmanı", "Karışık", 1950, "beton", "#d98cb3", "tasarim yeni"),
  u("SMZ-0012", "kis-mevsimi-buketi", "Kış Mevsimi Buketi", "Karışık", 990, "buket", "#a8283f", "mevsim kampanya", { ...h, indirimli: 890 }),
  u("SMZ-0013", "kisiye-ozel-seramik-saksi", "Kişiye Özel Beyaz Seramik Saksı", "Karışık", 1350, "seramik", "#e8799a", "tasarim yeni", { tip: "kisisel" }),
  u("SMZ-0014", "acilis-celengi", "Açılış Çelengi", "Karışık", 2500, "celenk", "#c2233b", "celenk", { tip: "celenk" }),
  u("SMZ-0015", "ferforje-aranjman", "Ferforje Aranjman", "Karışık", 3200, "ferforje", "#efe9da", "celenk", { tip: "ferforje" }),
];

export const kategoriler = [
  { ad: "Güller", etiket: "gul", kap: "buket" as Kap, renk: "#c2233b" },
  { ad: "Orkideler", etiket: "orkide", kap: "orkide" as Kap, renk: "#9a55a8" },
  { ad: "Vazoda", etiket: "vazo", kap: "vazo" as Kap, renk: "#f0a24a" },
  { ad: "Kutuda", etiket: "kutu", kap: "kutu" as Kap, renk: "#f2a9b8" },
  { ad: "Aranjman", etiket: "tasarim", kap: "beton" as Kap, renk: "#e8643c" },
  { ad: "Çelenk", etiket: "celenk", kap: "celenk" as Kap, renk: "#c2233b" },
  { ad: "Mevsim", etiket: "mevsim", kap: "vazo" as Kap, renk: "#fbfaf3" },
];

export const bolumler = [
  { id: "cok-satanlar", baslik: "Çok satanlar", etiket: "coksatan" },
  { id: "yeni", baslik: "Yeni ürünler", etiket: "yeni" },
  { id: "tasarim", baslik: "Özel tasarım aranjmanlar", etiket: "tasarim" },
  { id: "gul", baslik: "Gül buketleri", etiket: "gul" },
  { id: "orkide", baslik: "Orkideler", etiket: "orkide" },
  { id: "vazo", baslik: "Vazoda çiçekler", etiket: "vazo" },
  { id: "kutu", baslik: "Kutuda çiçekler", etiket: "kutu" },
  { id: "celenk", baslik: "Çelenk ve ferforje", etiket: "celenk" },
  { id: "mevsim", baslik: "Sezonluk ürünler", etiket: "mevsim" },
  { id: "kampanya", baslik: "Kampanyalar", etiket: "kampanya" },
];

export const ilceler = ["Şahinbey", "Şehitkamil", "Oğuzeli", "Nizip", "İslahiye", "Nurdağı", "Araban", "Yavuzeli", "Karkamış"];
