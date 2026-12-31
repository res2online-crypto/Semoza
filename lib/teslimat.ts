// Teslimat kuralları. Aynı kurallar veritabanında da kontrol edilir
// (supabase/migrations/004_tum_ozellikler.sql). Değerler yönetim panelinden değiştirilir.
import type { Urun } from "./veri";

export type Mahalle = { id: number; ilce: string; ad: string; bolge: "yakin" | "uzak"; doksan_dk: boolean; aktif: boolean };
export type Dilim = { kod: string; grup: "yakin" | "uzak" | "celenk" | "doksan"; bas: string; bit: string; aktif: boolean };
export type Kurallar = { dilimler: Dilim[]; kapali: string[]; ayar: Record<string, string> };

// Gaziantep saati (yıl boyu UTC+3). Sonuç getUTC* ile okunur.
const tr = (an: Date) => new Date(an.getTime() + 3 * 3600_000);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const saat = (s: string) => Number(s.slice(0, 2)) + Number(s.slice(3, 5)) / 60;
const gunSayisi = (k: Kurallar) => Number(k.ayar.gun_sayisi) || 60;
export const bugun = (an = new Date()) => iso(tr(an));

export function uygunDilimler(tarih: string, urun: Urun, mahalle: Mahalle | undefined, k: Kurallar, an = new Date()): Dilim[] {
  if (!mahalle || !tarih) return [];
  const simdi = tr(an);
  const gun = iso(simdi);
  const son = iso(new Date(simdi.getTime() + (gunSayisi(k) - 1) * 86400_000));
  if (tarih < gun || tarih > son || k.kapali.includes(tarih)) return [];
  // Önceden hazırlık isteyen ürünlerde yakın günler seçilemez.
  if (urun.hazirlik_gun && tarih < iso(new Date(simdi.getTime() + urun.hazirlik_gun * 86400_000))) return [];
  const t = simdi.getUTCHours() + simdi.getUTCMinutes() / 60;
  const sonSiparis = saat(k.ayar.son_siparis || "16:00");
  const hazirlik = Number(k.ayar.hazirlik_dk || 60) / 60;
  const celenk = urun.tip === "celenk" || urun.tip === "ferforje";
  return k.dilimler.filter((d) => {
    if (celenk ? d.grup !== "celenk" : d.grup !== mahalle.bolge && d.grup !== "doksan") return false;
    if (d.grup === "doksan") return mahalle.doksan_dk && urun.doksan_dk && tarih === gun && t >= saat(d.bas) && t <= saat(d.bit) - 1.5;
    return tarih > gun || (t < sonSiparis && t <= saat(d.bit) - hazirlik);
  }).sort((a, b) => Number(b.grup === "doksan") - Number(a.grup === "doksan") || a.bas.localeCompare(b.bas));
}

// Bugüne teslimat için verilebilecek en geç sipariş anı: kalan saniye ve saat yazısı. Kapandıysa null.
export function sonSiparisKalan(urun: Urun, mahalle: Mahalle, k: Kurallar, an = new Date()): { kalan: number; saat: string } | null {
  const bugunku = uygunDilimler(bugun(an), urun, mahalle, k, an);
  if (!bugunku.length) return null;
  const hazirlik = Number(k.ayar.hazirlik_dk || 60) / 60;
  const sonSiparis = saat(k.ayar.son_siparis || "16:00");
  const bitis = Math.max(...bugunku.map((d) => (d.grup === "doksan" ? saat(d.bit) - 1.5 : Math.min(sonSiparis, saat(d.bit) - hazirlik))));
  const s = tr(an);
  const simdi = s.getUTCHours() * 3600 + s.getUTCMinutes() * 60 + s.getUTCSeconds();
  const dk = Math.round(bitis * 60);
  if (dk * 60 <= simdi) return null;
  return { kalan: dk * 60 - simdi, saat: `${String(Math.floor(dk / 60)).padStart(2, "0")}:${String(dk % 60).padStart(2, "0")}` };
}

// Başlangıç ve bitiş aynıysa (çelenk) tek saat yazılır.
export const dilimYazisi = (d: Dilim) => (d.grup === "doksan" ? "90 dakika içinde" : d.bas === d.bit ? d.bas.slice(0, 5) : `${d.bas.slice(0, 5)}–${d.bit.slice(0, 5)}`);

// 90 dakika seçeneğinin şu anki durumu ve nedeni
export function doksanDurumu(urun: Urun, mahalle: Mahalle, k: Kurallar, an = new Date()): string {
  const d = k.dilimler.find((x) => x.grup === "doksan");
  if (!d) return "90 dakika teslimat şu an kapalı.";
  if (!urun.doksan_dk) return "Bu ürün 90 dakika teslimata uygun değil.";
  if (!mahalle.doksan_dk) return "Bu mahallede 90 dakika teslimat yok.";
  if (uygunDilimler(bugun(an), urun, mahalle, k, an).some((x) => x.grup === "doksan")) return "⚡ 90 dakikada teslimat şu an uygun.";
  const son = Math.round(saat(d.bit) * 60) - 90;
  return `90 dakika teslimat yalnızca ${d.bas.slice(0, 5)}–${String(Math.floor(son / 60)).padStart(2, "0")}:${String(son % 60).padStart(2, "0")} arasında verilen siparişlerde açılır.`;
}

export const tarihYazisi = (tarih: string) =>
  new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", weekday: "long", timeZone: "UTC" }).format(new Date(tarih + "T00:00:00Z"));

export function gunler(urun: Urun, mahalle: Mahalle | undefined, k: Kurallar, an = new Date()) {
  const simdi = tr(an).getTime();
  return Array.from({ length: gunSayisi(k) }, (_, i) => {
    const tarih = iso(new Date(simdi + i * 86400_000));
    const on = i === 0 ? "Bugün, " : i === 1 ? "Yarın, " : "";
    return { tarih, yazi: on + tarihYazisi(tarih), uygun: uygunDilimler(tarih, urun, mahalle, k, an).length > 0 };
  });
}

// Seçilen mahalleye önümüzdeki günlerde en az bir saatte gönderilebilen ürün. Mahalle seçilmediyse hepsi görünür.
export const teslimEdilebilir = (urun: Urun, mahalle: Mahalle | undefined, k: Kurallar) =>
  !mahalle || !k.dilimler.length || gunler(urun, mahalle, k).some((g) => g.uygun);
