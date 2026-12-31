"use client";
import { useEffect, useState } from "react";
import { yerelOku, yerelYaz, yeniKimlik } from "./yerel";
import { izle } from "./izle";
import { fiyati, celenkMi } from "./urun";
import { uygunDilimler, type Mahalle } from "./teslimat";
import type { Katalog } from "./katalog";

export type Satir = { id: string; urunKodu: string; tarih: string; saat: string; adet: number; hediyeMesaji: string; celenkYazisi: string; gorsel: string; gorselAd: string };

const ANAHTAR = "semoza-sepet-2";

export const urunu = (k: Katalog, kod: string) => k.urunler.find((u) => u.kod === kod);
export const satirTutari = (s: Satir, k: Katalog) => { const u = urunu(k, s.urunKodu); return u ? fiyati(u) * s.adet : 0; };
export const sepetToplami = (sepet: Satir[], k: Katalog) => sepet.reduce((t, s) => t + satirTutari(s, k), 0);

export function satirHatasi(s: Satir, mahalle: Mahalle | undefined, k: Katalog): string {
  const u = urunu(k, s.urunKodu);
  if (!u) return "Bu ürün artık satışta değil.";
  if (u.stok < s.adet) return u.stok ? `Stokta ${u.stok} adet var.` : "Bu ürün tükendi.";
  if (!mahalle) return "Teslimat mahallesini seçin.";
  if (k.hazir && !uygunDilimler(s.tarih, u, mahalle, k).some((d) => d.kod === s.saat)) return "Seçtiğiniz teslimat zamanı bu adres için uygun değil.";
  if (celenkMi(u) && s.celenkYazisi.trim().length < 2) return "Çelenk yazısı eksik.";
  if (u.tip === "kisisel" && !s.gorsel) return "Görsel yüklenmemiş.";
  return "";
}

// Sepet hatırlatması için yalnızca giriş yapmış üyenin ürün sayısı sunucuya gider.
async function sunucuyaBildir(adet: number) {
  try {
    const { sb } = await import("./supabase");
    if ((await sb().auth.getSession()).data.session) await sb().rpc("sepet_bildir", { p_adet: adet });
  } catch { /* hatırlatma olmadan devam */ }
}

// Sepetin içeriği ve seçilen mahalle yalnızca müşterinin kendi telefonunda tutulur.
export function useSepet() {
  const [sepet, setSepet] = useState<Satir[]>([]);
  const [mahalleId, setMahalle] = useState(0);

  useEffect(() => {
    const kayit = yerelOku<Satir[]>(ANAHTAR, []);
    if (Array.isArray(kayit)) setSepet(kayit.filter((s) => s?.urunKodu && s.tarih));
    setMahalle(Number(yerelOku("semoza-mahalle", 0)) || 0);
  }, []);

  const degistir = (f: (s: Satir[]) => Satir[]) => setSepet((eski) => { const yeni = f(eski); yerelYaz(ANAHTAR, yeni); if (yeni.length !== eski.length) sunucuyaBildir(yeni.length); return yeni; });

  return {
    sepet, mahalleId,
    mahalleSec: (id: number) => { setMahalle(id); yerelYaz("semoza-mahalle", id); },
    ekle: (s: Omit<Satir, "id" | "adet">) => (izle("sepet", { urun: s.urunKodu }), degistir((l) => [...l, { ...s, adet: 1, id: yeniKimlik() }].slice(-10))),
    sil: (id: string) => degistir((l) => l.filter((x) => x.id !== id)),
    adet: (id: string, adet: number) => degistir((l) => l.map((x) => (x.id === id ? { ...x, adet: Math.min(10, Math.max(1, adet)) } : x))),
    bosalt: () => degistir(() => []),
    yukle: (liste: Satir[]) => degistir(() => liste.map((x) => ({ ...x, id: yeniKimlik() }))),
  };
}
export type Sepetim = ReturnType<typeof useSepet>;
