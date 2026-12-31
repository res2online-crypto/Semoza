// Sayfa adresleri. Sitede /kategori/gul, telefondaki önizlemede #kategori-gul kullanılır.
export type Gorunum =
  | { tur: "ana" } | { tur: "liste"; etiket: string } | { tur: "urun"; slug: string } | { tur: "bilgi"; sayfa: string }
  | { tur: "kategoriler" } | { tur: "favoriler" } | { tur: "hesap" } | { tur: "sepet" } | { tur: "siparis" } | { tur: "takip" } | { tur: "yonetim" } | { tur: "kurumsal" } | { tur: "rehber"; yazi?: string } | { tur: "blog" }
  | { tur: "kurye"; token: string } | { tur: "onay"; token: string } | { tur: "hediye"; token: string } | { tur: "puan"; token: string } | { tur: "degisiklik"; token: string } | { tur: "yazdir"; no: string };

const onizleme = () => Boolean((window as { __onizleme?: boolean }).__onizleme);
const basit = ["kategoriler", "favoriler", "hesap", "sepet", "siparis", "takip", "yonetim", "kurumsal", "rehber", "blog"] as const;
const parcali = { kategori: ["liste", "etiket"], urun: ["urun", "slug"], bilgi: ["bilgi", "sayfa"], kurye: ["kurye", "token"], onay: ["onay", "token"], hediye: ["hediye", "token"], puan: ["puan", "token"], degisiklik: ["degisiklik", "token"], yazdir: ["yazdir", "no"], rehber: ["rehber", "yazi"] } as const;

export function adresYaz(g: Gorunum) {
  const [ad, yol] =
    g.tur === "liste" ? [`kategori-${g.etiket}`, `/kategori/${g.etiket}`]
    : g.tur === "urun" ? [`urun-${g.slug}`, `/urun/${g.slug}`]
    : g.tur === "bilgi" ? [`bilgi-${g.sayfa}`, `/bilgi/${g.sayfa}`]
    : g.tur === "rehber" && g.yazi ? [`rehber-${g.yazi}`, `/#rehber-${g.yazi}`]
    : g.tur === "ana" ? ["ana", "/"] : [g.tur, `/#${g.tur}`];
  try { window.history.pushState(null, "", onizleme() ? "#" + ad : yol); } catch { /* adres değiştirilemezse sayfa yine çalışır */ }
}

const coz = (ad: string, deger: string): Gorunum | null => {
  const p = parcali[ad as keyof typeof parcali];
  return p ? ({ tur: p[0], [p[1]]: deger } as unknown as Gorunum) : null;
};

export function adresOku(): Gorunum {
  const h = window.location.hash.slice(1);
  if ((basit as readonly string[]).includes(h)) return { tur: h } as Gorunum;
  const i = h.indexOf("-");
  if (i > 0) { const g = coz(h.slice(0, i), h.slice(i + 1)); if (g) return g; }
  if (!onizleme() && !h) {
    const y = window.location.pathname.match(/^\/(kategori|urun|bilgi)\/([\w-]+)/);
    if (y) return coz(y[1], y[2])!;
  }
  return { tur: "ana" };
}

// Yönetim paneli ayrı adresten açılır (semoza-yonetim.… veya yonetim.…).
export const panelAdresiMi = () => /^(semoza-)?yonetim\./.test(window.location.hostname);
// Müşteri ve kurye bağlantıları her zaman mağaza adresine gider.
export const kuryeAdresiMi = () => /^(semoza-)?kurye\./.test(window.location.hostname);
export const magazaKoku = () => window.location.origin.replace("//semoza-yonetim.", "//semoza.").replace("//yonetim.", "//");
