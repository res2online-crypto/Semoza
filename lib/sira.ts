// Kuryenin teslimat sırası: önce teslim saati, aynı saat içinde bir önceki adrese en yakın olan.
export type Durak = { token: string; tarih: string; saat: string; mahalle: string; lat?: number | null; lng?: number | null };
const uzaklik = (a: Durak, b: Durak) =>
  a.lat != null && a.lng != null && b.lat != null && b.lng != null ? Math.hypot(a.lat - b.lat, (a.lng - b.lng) * 0.8) : a.mahalle === b.mahalle ? 0 : 1;

export function siraOner<T extends Durak>(liste: T[]): T[] {
  const gruplar = new Map<string, T[]>();
  for (const x of [...liste].sort((a, b) => (a.tarih + a.saat).localeCompare(b.tarih + b.saat))) {
    const k = x.tarih + x.saat;
    gruplar.set(k, [...(gruplar.get(k) ?? []), x]);
  }
  const sonuc: T[] = [];
  for (const kalan of gruplar.values()) {
    while (kalan.length) {
      const once = sonuc[sonuc.length - 1];
      let en = 0;
      if (once) for (let i = 1; i < kalan.length; i++) if (uzaklik(once, kalan[i]) < uzaklik(once, kalan[en])) en = i;
      sonuc.push(...kalan.splice(en, 1));
    }
  }
  return sonuc;
}
// Kayıtlı sırayı uygular; sıraya girmemiş yeni işler sona eklenir.
export const siraUygula = <T extends { token: string }>(liste: T[], sira: string[]) =>
  [...liste].sort((a, b) => (sira.indexOf(a.token) + 1 || 1e9) - (sira.indexOf(b.token) + 1 || 1e9));
