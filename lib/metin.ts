// Kart yazısı: sık yapılan yazım hataları ve karta sığma denetimi.
const YANLISLAR: [string, string][] = [
  ["herşey", "her şey"], ["herşeyin", "her şeyin"], ["birşey", "bir şey"], ["hiçbirşey", "hiçbir şey"], ["bir çok", "birçok"], ["herkez", "herkes"],
  ["yanlız", "yalnız"], ["yalnış", "yanlış"], ["süpriz", "sürpriz"], ["sürpiriz", "sürpriz"], ["şöför", "şoför"], ["orjinal", "orijinal"],
  ["hoşgeldin", "hoş geldin"], ["hoşgeldiniz", "hoş geldiniz"], ["kutluolsun", "kutlu olsun"], ["geçmişolsun", "geçmiş olsun"], ["hayırlıolsun", "hayırlı olsun"],
  ["gecmis", "geçmiş"], ["dogum", "doğum"], ["gunun", "günün"], ["gunu", "günü"], ["bugun", "bugün"], ["iyiki", "iyi ki"], ["seviyorm", "seviyorum"], ["seni seviyrum", "seni seviyorum"],
  ["yillar", "yıllar"], ["yasin", "yaşın"], ["askim", "aşkım"], ["canim", "canım"], ["ögretmen", "öğretmen"], ["yıldönümü", "yıl dönümü"],
];
const buyukHarf = (s: string) => s.charAt(0).toLocaleUpperCase("tr") + s.slice(1);

export function duzelt(metin: string): { metin: string; degisen: string[] } {
  const degisen: string[] = [];
  let yeni = metin;
  for (const [yanlis, dogru] of YANLISLAR) {
    // \b Türkçe harfleri tanımadığı için sözcük sınırı harf olup olmamasına bakılarak bulunur.
    const desen = new RegExp(`(^|[^\\p{L}])(${yanlis}|${buyukHarf(yanlis)})(?![\\p{L}])`, "gu");
    yeni = yeni.replace(desen, (_, once: string, bulunan: string) => {
      const sonuc = bulunan === yanlis ? dogru : buyukHarf(dogru);
      degisen.push(`${bulunan} → ${sonuc}`);
      return once + sonuc;
    });
  }
  const bosluk = yeni.replace(/ {2,}/g, " ").replace(/ +([,.!?])/g, "$1");
  if (bosluk !== yeni) { degisen.push("fazla boşluk"); yeni = bosluk; }
  const ilk = buyukHarf(yeni);
  if (ilk !== yeni) { degisen.push("ilk harf büyük"); yeni = ilk; }
  return { metin: yeni, degisen };
}

// Yazdırılan kartta yazı uzadıkça harfler küçülür (Yazdir.tsx ile aynı basamaklar). QR hediye için yer bırakılır.
export function kartaSigar(metin: string): boolean {
  const n = metin.length;
  const [satirHarf, enCok] = n > 260 ? [44, 9] : n > 160 ? [38, 7] : n > 80 ? [33, 6] : [27, 5];
  return metin.split("\n").reduce((t, s) => t + Math.max(1, Math.ceil(s.length / satirHarf)), 0) <= enCok;
}
