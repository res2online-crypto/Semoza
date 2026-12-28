"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { urunler, type Urun } from "./veri";
import type { Mahalle, Dilim, Kurallar } from "./teslimat";
import { sb, onizlemeMi } from "./supabase";

export type Katalog = Kurallar & { urunler: Urun[]; mahalleler: Mahalle[]; hazir: boolean };

export const bosKatalog: Katalog = { urunler, mahalleler: [], dilimler: [] as Dilim[], kapali: [], ayar: {}, hazir: false };
export const KatalogBaglami = createContext<Katalog>(bosKatalog);
export const useKatalog = () => useContext(KatalogBaglami);

export async function katalogOku(): Promise<Katalog | null> {
  const [u, m, d, k, a] = await Promise.all([
    sb().from("urunler").select("*").eq("aktif", true).order("kod"),
    sb().from("mahalleler").select("*").eq("aktif", true).order("ad"),
    sb().from("dilimler").select("*").eq("aktif", true),
    sb().from("kapali_gunler").select("tarih"),
    sb().from("ayarlar").select("*"),
  ]);
  if (u.error || m.error || d.error || k.error || a.error) return null;
  return {
    urunler: u.data as Urun[], mahalleler: m.data as Mahalle[], dilimler: d.data as Dilim[],
    kapali: k.data.map((x) => x.tarih as string), ayar: Object.fromEntries(a.data.map((x) => [x.anahtar, x.deger])), hazir: true,
  };
}

// "yenile" değişince (ör. panelden çıkınca) veriler tekrar okunur.
export function useKatalogYukle(yenile: unknown = 0) {
  const [katalog, setKatalog] = useState<Katalog>(bosKatalog);
  useEffect(() => {
    if (!onizlemeMi()) katalogOku().then((k) => k && setKatalog(k)).catch(() => { /* yedek liste gösterilmeye devam eder */ });
  }, [yenile]);
  return katalog;
}
