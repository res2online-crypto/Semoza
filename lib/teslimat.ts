// Teslimat günü ve saati. Saatler ve son sipariş saati ÖRNEKTİR; 7. aşamada panelden yönetilecek.
// Aynı kurallar veritabanında da kontrol edilir (supabase/migrations/003_siparis.sql).
export const saatDilimleri = [
  { kod: "S1", bas: 10, bit: 13 },
  { kod: "S2", bas: 13, bit: 17 },
  { kod: "S3", bas: 17, bit: 20 },
];
export const SON_SIPARIS_SAATI = 16; // bu saatten sonra aynı gün teslimat yok
export const HAZIRLIK_SAATI = 2; // dilimin bitişine en az bu kadar süre olmalı
export const GUN_SAYISI = 14; // bugün dahil kaç gün ileriye sipariş alınır

// Gaziantep saati (yıl boyu UTC+3). Sonuç getUTC* ile okunur.
const tr = (an: Date) => new Date(an.getTime() + 3 * 3600_000);
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function uygunDilimler(tarih: string, an = new Date()) {
  const simdi = tr(an);
  const bugun = iso(simdi);
  const son = iso(new Date(simdi.getTime() + (GUN_SAYISI - 1) * 86400_000));
  if (tarih < bugun || tarih > son) return [];
  if (tarih > bugun) return saatDilimleri;
  const saat = simdi.getUTCHours() + simdi.getUTCMinutes() / 60;
  return saat >= SON_SIPARIS_SAATI ? [] : saatDilimleri.filter((d) => saat <= d.bit - HAZIRLIK_SAATI);
}

export const dilimYazisi = (kod: string) => {
  const d = saatDilimleri.find((x) => x.kod === kod);
  return d ? `${d.bas}:00–${d.bit}:00` : "";
};

export const tarihYazisi = (tarih: string) =>
  new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" }).format(new Date(tarih + "T00:00:00Z"));

export function gunler(an = new Date()) {
  const simdi = tr(an).getTime();
  return Array.from({ length: GUN_SAYISI }, (_, i) => {
    const tarih = iso(new Date(simdi + i * 86400_000));
    const on = i === 0 ? "Bugün, " : i === 1 ? "Yarın, " : "";
    return { tarih, yazi: on + tarihYazisi(tarih), uygun: uygunDilimler(tarih, an).length > 0 };
  });
}
