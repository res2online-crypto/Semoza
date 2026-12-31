// Kategori ağacı ve bilgisayardaki açılır menünün ayarları. Ayarlar tablosunda "menu_agaci" anahtarında JSON olarak durur.
export type MenuGorsel = { gorsel: string; baslik: string; dugme: string; kategori: string };
export type MenuAyar = {
  baba: Record<string, string>; // alt kategori -> üst kategori
  gorsel: Record<string, MenuGorsel[]>; // ana kategori -> menüde sağda duran görseller
  boy: Record<string, string>; // ana kategori -> görsel şekli
};

export const EN_DERIN = 3; // ana kategori, grup, bağlantı

export const gorselBoylari: Record<string, { ad: string; olcu: string; en: number; boy: number }> = {
  dikey: { ad: "Dikey (uzun)", olcu: "600 × 840 piksel", en: 600, boy: 840 },
  kare: { ad: "Kare", olcu: "600 × 600 piksel", en: 600, boy: 600 },
  yatay: { ad: "Yatay (basık)", olcu: "800 × 600 piksel", en: 800, boy: 600 },
};

const nesne = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});

export function menuOku(deger: string | undefined): MenuAyar {
  let v: Partial<MenuAyar> = {};
  try { v = JSON.parse(deger || "{}") ?? {}; } catch { /* bozuk kayıt: boş menü */ }
  return { baba: nesne(v.baba) as MenuAyar["baba"], gorsel: nesne(v.gorsel) as MenuAyar["gorsel"], boy: nesne(v.boy) as MenuAyar["boy"] };
}

// En yakından en uzağa üst kategoriler. Döngü olsa da biter.
export function atalar(baba: Record<string, string>, etiket: string): string[] {
  const l: string[] = [];
  for (let e = baba[etiket]; e && e !== etiket && !l.includes(e); e = baba[e]) l.push(e);
  return l;
}

// Alt kategorideki ürün, üst kategorilerinde de görünür.
export function ustleriyle(etiketler: string[], baba: Record<string, string>): string[] {
  return [...new Set([...etiketler, ...etiketler.flatMap((e) => atalar(baba, e))])];
}

// Kategorinin altında kaç kat var (kendisi dahil).
export function yukseklik(baba: Record<string, string>, etiket: string): number {
  const altlar = Object.keys(baba).filter((e) => atalar(baba, e).includes(etiket));
  return 1 + Math.max(0, ...altlar.map((e) => atalar(baba, e).indexOf(etiket) + 1));
}

// Bu kategori (yeni ise boş) şu adayın altına konabilir mi?
export function altinaKonur(baba: Record<string, string>, etiket: string, aday: string): boolean {
  if (etiket && (aday === etiket || atalar(baba, aday).includes(etiket))) return false;
  return atalar(baba, aday).length + 1 + (etiket ? yukseklik(baba, etiket) : 1) <= EN_DERIN;
}

export function cocuklar<T extends { etiket: string }>(liste: T[], baba: Record<string, string>, etiket: string): T[] {
  return liste.filter((k) => baba[k.etiket] === etiket);
}

// Listeyi ağaç sırasına dizer; üstü silinmiş olanlar ana kategori sayılır.
export function agacSirasi<T extends { etiket: string }>(liste: T[], baba: Record<string, string>): { k: T; derinlik: number }[] {
  const var_ = new Set(liste.map((k) => k.etiket));
  const gorulen = new Set<string>();
  const sonuc: { k: T; derinlik: number }[] = [];
  const ekle = (k: T, derinlik: number) => {
    if (gorulen.has(k.etiket)) return;
    gorulen.add(k.etiket);
    sonuc.push({ k, derinlik });
    cocuklar(liste, baba, k.etiket).forEach((c) => ekle(c, derinlik + 1));
  };
  liste.filter((k) => !var_.has(baba[k.etiket])).forEach((k) => ekle(k, 0));
  liste.forEach((k) => ekle(k, 0));
  return sonuc;
}
