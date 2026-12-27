// Türkçe karakterlere duyarsız arama: "gul", "Gül" ve "GÜL" aynı sonucu verir.
const harita: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };

export function sadelestir(metin: string): string {
  return metin
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşü]/g, (h) => harita[h])
    .trim();
}

export function eslesir(metin: string, aranan: string): boolean {
  const hedef = sadelestir(metin);
  return sadelestir(aranan).split(/\s+/).every((k) => hedef.includes(k));
}

export const tl = (n: number) => n.toLocaleString("tr-TR") + " TL";
