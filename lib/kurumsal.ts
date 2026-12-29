export type Firma = { kullanici_id: string; firma: string; tur: string; yetkili: string; telefon: string; vergi_no: string; eposta: string; durum: string; vergi_dairesi: string; adres: string; levha_yolu: string };
export type Alici = { ad: string; telefon: string; mahalle: string; ilce?: string; adres: string; not: string };
export type Talep = {
  id: string; kullanici_id: string; mod: "tek" | "liste"; tarih: string; saat: string; kalemler: { urun: string; ad: string; adet: number }[];
  alicilar: Alici[]; aciklama: string; durum: string; teklif: number | null; teklif_notu: string; siparis_nolar: string[]; olusturma: string;
};
export const talepDurumu: Record<string, string> = {
  bekliyor: "Teklif bekliyor", teklif: "Teklif verildi", onaylandi: "Onaylandı", reddedildi: "Reddedildi", siparis: "Siparişe alındı", iptal: "İptal edildi",
};
// Her satır bir kişi: Ad Soyad; Telefon; Mahalle; Açık adres; Karta not
export const aliciListesi = (yazi: string): Alici[] =>
  yazi.split("\n").map((s) => s.trim()).filter(Boolean).map((s) => {
    const [ad = "", telefon = "", mahalle = "", adres = "", ...not] = s.split(/[;\t]/).map((x) => x.trim());
    return { ad, telefon, mahalle, adres, not: not.join(", ") };
  });
