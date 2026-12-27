// Telefonda (tarayıcıda) saklanan küçük bilgiler. Saklanamazsa site yine çalışır.
export function yerelOku<T>(ad: string, bos: T): T {
  try { const v = localStorage.getItem(ad); return v ? (JSON.parse(v) as T) : bos; } catch { return bos; }
}
export function yerelYaz(ad: string, deger: unknown) {
  try { localStorage.setItem(ad, JSON.stringify(deger)); } catch { /* yok sayılır */ }
}
export const yeniKimlik = () => "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));
