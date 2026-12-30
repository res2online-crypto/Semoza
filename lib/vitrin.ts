// Ana sayfadaki, panelden sınırsız eklenebilen listeler. Ayarlar tablosunda JSON metni olarak durur.
export type Yuvarlak = { ad: string; gorsel: string; kategori: string };
export type Oneri = { gorsel: string; x: number; y: number; urun: string };

export function listeOku<T>(deger: string | undefined): T[] {
  try { const v = JSON.parse(deger || "[]"); return Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []; } catch { return []; }
}
