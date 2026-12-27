// Ana sayfadaki tüm içerik bu dosyadadır.
// 8. aşamada bu bilgiler veritabanından gelecek ve yönetim panelinden değiştirilecek.
// DİKKAT: Ürünler ve fiyatlar ÖRNEKTİR.

export type Kap = "buket" | "vazo" | "kutu" | "beton" | "orkide";

export type Urun = {
  kod: string;
  tur: string; // çiçek türü
  ad: string;
  fiyat: number;
  indirimli?: number;
  kap: Kap;
  renk: string; // çiçek rengi
  etiketler: string[];
};

export const urunler: Urun[] = [
  { kod: "SMZ-0001", tur: "Gül", ad: "Kırmızı Gül Buketi", fiyat: 1250, indirimli: 1090, kap: "buket", renk: "#c2233b", etiketler: ["coksatan", "gul"] },
  { kod: "SMZ-0002", tur: "Gül", ad: "Pembe Gül Buketi", fiyat: 1150, kap: "buket", renk: "#e8799a", etiketler: ["coksatan", "gul"] },
  { kod: "SMZ-0003", tur: "Gül", ad: "Beyaz Gül Buketi", fiyat: 1150, kap: "buket", renk: "#efe9da", etiketler: ["gul", "yeni"] },
  { kod: "SMZ-0004", tur: "Orkide", ad: "Çift Dallı Beyaz Orkide", fiyat: 1850, kap: "orkide", renk: "#f1ecf4", etiketler: ["coksatan", "orkide"] },
  { kod: "SMZ-0005", tur: "Orkide", ad: "Mor Orkide", fiyat: 1650, indirimli: 1490, kap: "orkide", renk: "#9a55a8", etiketler: ["orkide", "yeni"] },
  { kod: "SMZ-0006", tur: "Lilyum", ad: "Cam Vazoda Lilyum", fiyat: 1350, kap: "vazo", renk: "#f0a24a", etiketler: ["vazo", "yeni"] },
  { kod: "SMZ-0007", tur: "Papatya", ad: "Cam Vazoda Papatya", fiyat: 890, kap: "vazo", renk: "#fbfaf3", etiketler: ["vazo", "coksatan", "mevsim"] },
  { kod: "SMZ-0008", tur: "Gül", ad: "Kutuda Kırmızı Güller", fiyat: 1590, kap: "kutu", renk: "#b81f36", etiketler: ["kutu", "kampanya"], indirimli: 1390 },
  { kod: "SMZ-0009", tur: "Karışık", ad: "Kutuda Pastel Çiçekler", fiyat: 1290, kap: "kutu", renk: "#f2a9b8", etiketler: ["kutu", "yeni"] },
  { kod: "SMZ-0010", tur: "Karışık", ad: "Beton Saksıda Aranjman", fiyat: 1450, kap: "beton", renk: "#e8643c", etiketler: ["tasarim", "coksatan"] },
  { kod: "SMZ-0011", tur: "Karışık", ad: "Semoza İmza Aranjmanı", fiyat: 1950, kap: "beton", renk: "#d98cb3", etiketler: ["tasarim", "yeni"] },
  { kod: "SMZ-0012", tur: "Karışık", ad: "Kış Mevsimi Buketi", fiyat: 990, indirimli: 890, kap: "buket", renk: "#a8283f", etiketler: ["mevsim", "kampanya"] },
];

export const kategoriler = [
  { ad: "Güller", etiket: "gul", kap: "buket" as Kap, renk: "#c2233b" },
  { ad: "Orkideler", etiket: "orkide", kap: "orkide" as Kap, renk: "#9a55a8" },
  { ad: "Vazoda", etiket: "vazo", kap: "vazo" as Kap, renk: "#f0a24a" },
  { ad: "Kutuda", etiket: "kutu", kap: "kutu" as Kap, renk: "#f2a9b8" },
  { ad: "Aranjman", etiket: "tasarim", kap: "beton" as Kap, renk: "#e8643c" },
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
  { id: "mevsim", baslik: "Sezonluk ürünler", etiket: "mevsim" },
  { id: "kampanya", baslik: "Kampanyalar", etiket: "kampanya" },
];

export const ilceler = ["Şahinbey", "Şehitkamil", "Oğuzeli", "Nizip", "İslahiye", "Nurdağı", "Araban", "Yavuzeli", "Karkamış"];
// Teslimat bölgeleri 7. aşamada yönetim panelinden belirlenecek.
export const aktifIlceler = ["Şahinbey", "Şehitkamil"];
