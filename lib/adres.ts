// Sayfa adresleri. Sitede /kategori/gul, telefondaki önizlemede #kategori-gul kullanılır.
export type Gorunum = { tur: "ana" } | { tur: "liste"; etiket: string } | { tur: "kategoriler" } | { tur: "favoriler" } | { tur: "hesap" } | { tur: "sepet" } | { tur: "siparis" } | { tur: "takip" } | { tur: "urun"; slug: string };

const onizleme = () => Boolean((window as { __onizleme?: boolean }).__onizleme);

export function adresYaz(g: Gorunum) {
  const ad = g.tur === "liste" ? `kategori-${g.etiket}` : g.tur === "urun" ? `urun-${g.slug}` : g.tur === "ana" ? "" : g.tur;
  const yol = g.tur === "liste" ? `/kategori/${g.etiket}` : g.tur === "urun" ? `/urun/${g.slug}` : g.tur === "ana" ? "/" : `/#${g.tur}`;
  try {
    window.history.pushState(null, "", onizleme() ? "#" + (ad || "ana") : yol);
  } catch { /* adres değiştirilemezse sayfa yine çalışır */ }
}

export function adresOku(): Gorunum {
  const h = window.location.hash.slice(1);
  const yol = window.location.pathname.match(/^\/kategori\/([\w-]+)/);
  const etiket = h.startsWith("kategori-") ? h.slice(9) : !onizleme() && !h ? yol?.[1] : undefined;
  if (etiket) return { tur: "liste", etiket };
  const urun = h.startsWith("urun-") ? h.slice(5) : !onizleme() && !h ? window.location.pathname.match(/^\/urun\/([\w-]+)/)?.[1] : undefined;
  if (urun) return { tur: "urun", slug: urun };
  if (h === "kategoriler" || h === "favoriler" || h === "hesap" || h === "sepet" || h === "siparis" || h === "takip") return { tur: h };
  return { tur: "ana" };
}
