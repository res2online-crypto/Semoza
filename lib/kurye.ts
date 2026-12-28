// Kurye kullanıcı adı: büyük harf, Türkçe harf ve boşluk fark etmez.
export const KURYE_UZANTI = "@kurye.semoza.invalid";
const harf: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
export const kuryeAdi = (yazi: string) =>
  yazi.trim().toLocaleLowerCase("tr").replace(/[çğıöşü]/g, (h) => harf[h]).replace(/\s+/g, ".");
export const girisEpostasi = (yazi: string) => (yazi.includes("@") ? yazi.trim() : kuryeAdi(yazi) + KURYE_UZANTI);
