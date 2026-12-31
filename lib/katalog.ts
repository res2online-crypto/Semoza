"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { urunler, type Urun } from "./veri";
import { bugun, type Mahalle, type Dilim, type Kurallar } from "./teslimat";
import { menuOku, ustleriyle } from "./menu";
import { sb, onizlemeMi } from "./supabase";
import { yedekKategoriler, siteVarsayilan, type Kategori, type Sayfa } from "./site";

export type Katalog = Kurallar & { urunler: Urun[]; mahalleler: Mahalle[]; kategoriler: Kategori[]; sayfalar: Sayfa[]; satis?: string[]; hazir: boolean };

export const bosKatalog: Katalog = { urunler, mahalleler: [], dilimler: [] as Dilim[], kapali: [], ayar: siteVarsayilan, kategoriler: yedekKategoriler, sayfalar: [], hazir: false };
export const KatalogBaglami = createContext<Katalog>(bosKatalog);
export const useKatalog = () => useContext(KatalogBaglami);

export async function katalogOku(): Promise<Katalog | null> {
  const [u, m, d, k, a, kt, s, c] = await Promise.all([
    sb().from("urunler").select("*").eq("aktif", true).order("sira").order("kod"),
    sb().from("mahalleler").select("*").eq("aktif", true).order("ad"),
    sb().from("dilimler").select("*").eq("aktif", true),
    sb().from("kapali_gunler").select("tarih"),
    sb().from("ayarlar").select("*"),
    sb().from("kategoriler").select("*").eq("aktif", true).order("sira"),
    sb().from("sayfalar").select("*"),
    sb().rpc("cok_satanlar"),
  ]);
  if (u.error || m.error || d.error || k.error || a.error) return null;
  // Gerçek satışlarda öne çıkanlar "Çok satanlar"a kendiliğinden girer.
  const satis = Array.isArray(c.data) ? (c.data as string[]) : [];
  const { baba } = menuOku(a.data.find((x) => x.anahtar === "menu_agaci")?.deger);
  return {
    satis, urunler: (u.data as Urun[]).filter((x) => !x.yayin_tarihi || x.yayin_tarihi <= bugun()).map((x) => (satis.includes(x.kod) && !x.etiketler.includes("coksatan") ? { ...x, etiketler: [...x.etiketler, "coksatan"] } : x)).map((x) => ({ ...x, etiketler: ustleriyle(x.etiketler, baba) })), mahalleler: m.data as Mahalle[], dilimler: d.data as Dilim[],
    kapali: k.data.map((x) => x.tarih as string), ayar: { ...siteVarsayilan, ...Object.fromEntries(a.data.map((x) => [x.anahtar, x.deger])) },
    kategoriler: kt.data?.length ? (kt.data as Kategori[]) : yedekKategoriler, sayfalar: (s.data as Sayfa[] | null) ?? [], hazir: true,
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
