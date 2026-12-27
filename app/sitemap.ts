import type { MetadataRoute } from "next";
import { urunler, bolumler } from "../lib/veri";
import { bilgiSayfalari } from "../lib/bilgi";

export const dynamic = "force-static";
// Alan adı alınınca değiştirilecek.
const KOK = "https://semoza.res2online.workers.dev";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", ...bolumler.map((b) => `/kategori/${b.etiket}`), ...urunler.map((u) => `/urun/${u.slug}`), ...Object.keys(bilgiSayfalari).map((s) => `/bilgi/${s}`), "/bilgi/iletisim"]
    .map((yol) => ({ url: KOK + yol }));
}
