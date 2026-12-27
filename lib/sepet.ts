"use client";
import { useEffect, useState } from "react";
import { urunler } from "./veri";
import { bilesenler, fiyatHesapla, secimHatasi, type Secim } from "./secenekler";
import { uygunDilimler } from "./teslimat";

// Sepet yalnızca müşterinin kendi telefonunda (tarayıcıda) tutulur.
export type Satir = { id: string; urunKodu: string; secim: Secim; tarih: string; saat: string; adet: number };

const ANAHTAR = "semoza-sepet-1";
export const urunuBul = (kod: string) => urunler.find((u) => u.kod === kod);
const gecerli = (s: Satir) => Boolean(urunuBul(s?.urunKodu) && s.secim && bilesenler.some((b) => b.kod === s.secim.bilesen));

export const satirTutari = (s: Satir) => fiyatHesapla(urunuBul(s.urunKodu)!, s.secim).satis * s.adet;
export const sepetToplami = (sepet: Satir[]) => sepet.reduce((t, s) => t + satirTutari(s), 0);

export function satirHatasi(s: Satir): string {
  const secim = secimHatasi(urunuBul(s.urunKodu)!, s.secim);
  if (secim) return secim;
  return uygunDilimler(s.tarih).some((d) => d.kod === s.saat) ? "" : "Seçtiğiniz teslimat zamanı geçti.";
}

export function useSepet() {
  const [sepet, setSepet] = useState<Satir[]>([]);

  useEffect(() => {
    try {
      const kayit = JSON.parse(localStorage.getItem(ANAHTAR) ?? "[]");
      if (Array.isArray(kayit)) setSepet(kayit.filter(gecerli));
    } catch { /* kayıt okunamazsa boş sepetle devam edilir */ }
  }, []);

  const degistir = (f: (s: Satir[]) => Satir[]) =>
    setSepet((eski) => {
      const yeni = f(eski);
      try { localStorage.setItem(ANAHTAR, JSON.stringify(yeni)); } catch { /* saklanamazsa sayfa açıkken durur */ }
      return yeni;
    });

  return {
    sepet,
    ekle: (s: Omit<Satir, "id" | "adet">) => degistir((l) => [...l, { ...s, adet: 1, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` }].slice(-10)),
    sil: (id: string) => degistir((l) => l.filter((x) => x.id !== id)),
    adet: (id: string, adet: number) => degistir((l) => l.map((x) => (x.id === id ? { ...x, adet: Math.min(10, Math.max(1, adet)) } : x))),
    bosalt: () => degistir(() => []),
  };
}
