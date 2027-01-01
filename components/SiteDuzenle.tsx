"use client";
import { useCallback, useEffect, useState, useRef, type FormEvent, type ReactNode } from "react";
import { sb } from "../lib/supabase";
import { slugla } from "../lib/urun";
import { fotografKucult } from "../lib/kucult";
import { bilgiSayfalari } from "../lib/bilgi";
import { MenuGorselleri, menuDegistir } from "./MenuPanel";
import { agacSirasi, altinaKonur, menuOku, type MenuAyar } from "../lib/menu";
import { OneriPanel, VideoPanel, YuvarlakPanel } from "./AnaEklerPanel";
import { YAZI_SAYISI } from "./TanitimYazilari";
import { metinSayfasi, renkler, siteVarsayilan, ozelGunler, type OzelGun, yaziTipleri, type Kategori, type Sayfa } from "../lib/site";

type Yap = (is: PromiseLike<{ error: { message: string } | null }>, sonra?: () => void) => Promise<void>;

function useListe<T>(tablo: string, sira: string) {
  const [veri, setVeri] = useState<T[] | null>(null);
  const yukle = useCallback(async () => {
    const { data } = await sb().from(tablo).select("*").order(sira);
    setVeri((data as T[]) ?? []);
  }, [tablo, sira]);
  useEffect(() => { yukle(); }, [yukle]);
  return [veri, yukle] as const;
}

// Logo olduğu gibi yüklenir: küçültme JPEG ürettiği için saydam arka planı beyaza çevirirdi.
export async function gorselYukle(dosya: File, oldugu_gibi = false) {
  const kucuk = oldugu_gibi ? dosya : await fotografKucult(dosya);
  const uz = kucuk.type === "image/png" ? "png" : kucuk.type === "image/webp" ? "webp" : "jpg";
  const yol = `site/${crypto.randomUUID()}.${uz}`;
  const { error } = await sb().storage.from("urun-gorselleri").upload(yol, kucuk, { contentType: kucuk.type });
  if (error) { alert("Görsel yüklenemedi. JPG, PNG veya WEBP seçip tekrar deneyin."); return ""; }
  return sb().storage.from("urun-gorselleri").getPublicUrl(yol).data.publicUrl;
}

// Görsel seçme kutusu; adres gizli alanla formla birlikte kaydedilir.
// Her görselin yanında tasarım ölçüsü yazar. (Hazır tasarım kutularında ölçü başlığın içindedir.)
function olcu(ad: string, baslik: string) {
  if (/^uclu\d_gorsel$/.test(ad)) return "Ölçü: 600 × 600 piksel (kare). Afişin solunda görünür. En güzeli arka planı boş (şeffaf) PNG.";
  if (ad === "logo_gorsel") return "Ölçü: 600 × 160 piksel (yatay). Arka planı boş (şeffaf) PNG olsun.";
  if (/^baslik_.*_(sol|sag)$/.test(ad)) return "Ölçü: 300 × 340 piksel (dikey). Arka planı boş (şeffaf) PNG olsun.";
  if (/^baslik_.*_gorsel$/.test(ad)) return "Ölçü: 1600 × 500 piksel (yatay). Telefonda yanları kırpılır, önemli kısım ortada olsun.";
  if (ad === "afis_gorsel") return "Ölçü: 1200 × 1000 piksel. Bilgisayarda afişin sağ yarısında görünür; kenarlar kırpılabilir, çiçek ortada olsun.";
  if (ad === "dogum_gorsel" || /^kart\d_gorsel$/.test(ad)) return "Ölçü: 800 × 800 piksel (kare). Yarım daire içinde görünür, çiçek ortada olsun.";
  if (ad === "gorsel" && baslik.startsWith("Kapak")) return "Ölçü: 1200 × 600 piksel (yatay). Üstten ve alttan biraz kırpılabilir.";
  if (ad === "gorsel") return "Ölçü: 600 × 600 piksel (kare). Telefonda yuvarlak, bilgisayarda üstte kemer içinde görünür; çiçek ortada, kenarlarda biraz boşluk olsun.";
  return "";
}

export function Gorsel({ ad, baslik, ilk }: { ad: string; baslik: string; ilk: string }) {
  const [adres, setAdres] = useState(ilk);
  const [bekliyor, setBekliyor] = useState(false);
  return (
    <div className="sd-gorsel">
      <input type="hidden" name={ad} value={adres} />
      {adres && <img src={adres} alt="" />}
      {olcu(ad, baslik) && <small className="olcu">{olcu(ad, baslik)}</small>}
      <label>{bekliyor ? "Yükleniyor…" : baslik}
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={bekliyor} onChange={async (e) => {
          const d = e.target.files?.[0]; e.target.value = "";
          if (!d) return;
          setBekliyor(true);
          const yeni = await gorselYukle(d, ad === "logo_gorsel" || /^uclu\d_gorsel$/.test(ad) || /^baslik_.*_(sol|sag)$/.test(ad));
          setBekliyor(false);
          if (yeni) setAdres(yeni);
        }} />
      </label>
      {adres && <button type="button" className="hata" onClick={() => setAdres("")}>Görseli kaldır</button>}
    </div>
  );
}

// Ayar anahtarları: [anahtar, başlık, tür]
type Alan = [string, string, ("metin" | "uzun" | "sayfa" | "gorsel" | "kategori" | "renk" | "yazi" | "renksec" | "cicek")?];

// Boş bırakılırsa hazır renk kullanılır.
function RenkSec({ ad, baslik, ilk }: { ad: string; baslik: string; ilk: string }) {
  const [renk, setRenk] = useState(ilk);
  return (
    <div className="sd-renk">
      <label>{baslik}<input type="color" value={renk || "#ffffff"} onChange={(e) => setRenk(e.target.value)} /></label>
      {renk ? <button type="button" className="ince" onClick={() => setRenk("")}>Hazır renge dön</button> : <small>Hazır renk kullanılıyor. Değiştirmek için kutuya dokunun.</small>}
      <input type="hidden" name={ad} value={renk} />
    </div>
  );
}

export function AyarFormu({ alanlar, yap }: { alanlar: Alan[]; yap: Yap }) {
  const [veri, yukle] = useListe<{ anahtar: string; deger: string }>("ayarlar", "anahtar");
  const [kategoriler] = useListe<Kategori>("kategoriler", "sira");
  if (!veri || !kategoriler) return <p className="yukleniyor">Yükleniyor…</p>;
  const deger = (a: string) => veri.find((x) => x.anahtar === a)?.deger ?? siteVarsayilan[a] ?? "";
  function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    yap(sb().from("ayarlar").upsert(alanlar.map(([a]) => ({ anahtar: a, deger: String(f.get(a) ?? "").trim() }))), yukle);
  }
  return (
    <form onSubmit={kaydet}>
      {alanlar.map(([a, baslik, tur = "metin"]) => tur === "renksec" ? <RenkSec key={a} ad={a} baslik={baslik} ilk={deger(a)} /> : tur === "gorsel" ? <Gorsel key={a} ad={a} baslik={baslik} ilk={deger(a)} /> : (
        <label key={a}>{baslik}
          {tur === "sayfa" ? <textarea name={a} rows={10} maxLength={4000} defaultValue={deger(a)} />
            : tur === "uzun" ? <textarea name={a} rows={4} maxLength={2000} defaultValue={deger(a)} />
            : tur === "kategori" ? <select name={a} defaultValue={deger(a)}><option value="tum">Tüm ürünler</option>{deger(a) && deger(a) !== "tum" && !kategoriler.some((k) => k.etiket === deger(a)) && <option value={deger(a)}>{deger(a)}</option>}{kategoriler.map((k) => <option key={k.etiket} value={k.etiket}>{k.ad}</option>)}</select>
            : tur === "cicek" ? <select name={a} defaultValue={deger(a)}><option value="">Göster</option><option value="gizle">Gizle</option></select>
            : tur === "renk" ? <select name={a} defaultValue={deger(a)}>{renkler.map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}</select>
            : tur === "yazi" ? <select name={a} defaultValue={deger(a)}>{Object.entries(yaziTipleri).map(([k, v]) => <option key={k} value={k}>{v.ad}</option>)}</select>
            : <input name={a} maxLength={200} defaultValue={deger(a)} />}
        </label>
      ))}
      <button className="buton">Kaydet</button>
    </form>
  );
}

// Çiçekli sayfa başlıkları. Telefon ve bilgisayar aynı ayarı kullanır.
function SayfaBasliklari({ yap }: { yap: Yap }) {
  const sayfalar: [string, string][] = [["takip", "Sipariş takibi"], ["giris", "Giriş"], ["iletisim", "İletişim ve destek"], ["sss", "Sıkça sorulan sorular"], ["favori", "Favorilerim"], ["hediye", "QR hediye sayfası"], ];
  const sade = ["iletisim", "sss"];
  const alanlar = (s: string): Alan[] => [
    [s === "iletisim" ? "iletisim_baslik" : `baslik_${s}`, "Başlık"],
    [`baslik_${s}_alt`, "Alt yazı (boşsa görünmez)"],
    ...(sade.includes(s) ? [] : [
    [`baslik_${s}_cicek`, "Kenarlardaki çiçek çizimleri", "cicek"],
    [`baslik_${s}_sol`, "Sol görsel yükle (boşsa çizim görünür)", "gorsel"],
    [`baslik_${s}_sag`, "Sağ görsel yükle (boşsa çizim görünür)", "gorsel"],
    [`baslik_${s}_gorsel`, "Arka plan görseli yükle (boşsa renk görünür)", "gorsel"],
    [`baslik_${s}_zemin`, "Arka plan rengi", "renksec"],
    [`baslik_${s}_yazi_renk`, "Yazı rengi", "renksec"],
    ] as Alan[]),
  ];
  return <>
    <h3>Sayfa başlıkları</h3>
    <p className="kucuk">Sayfaların üstündeki başlıklar. Telefonda ve bilgisayarda birlikte değişir.</p>
    {sayfalar.map(([s, ad]) => <Ek key={s} baslik={ad}><AyarFormu yap={yap} alanlar={alanlar(s)} /></Ek>)}
  </>;
}

export function Gorunum({ yap }: { yap: Yap }) {
  return (
    <>
      <p className="kucuk">Logo görseli yüklerseniz logo yazısının yerine o görünür. Kaydet'e basmayı unutmayın.</p>
      <AyarFormu yap={yap} alanlar={[["logo_yazi", "Logo yazısı"], ["logo_gorsel", "Logo görseli yükle", "gorsel"], ["renk", "Site ana rengi", "renk"], ["yazi_tipi", "Yazı şekli", "yazi"], ["duyuru", "En üstteki duyuru yazısı"]]} />
      <SayfaBasliklari yap={yap} />
    </>
  );
}

export function KurumsalSayfasi({ yap }: { yap: Yap }) {
  const kart = (n: number): Alan[] => [[`kurumsal_kart${n}_baslik`, "Kart başlığı (boşsa kart görünmez)"], [`kurumsal_kart${n}_metin`, "Kart yazısı", "uzun"]];
  const gruplar: [string, Alan[]][] = [
    ["Sayfa başlığı ve üst bölüm", [["kurumsal_baslik", "Sayfa başlığı"], ["kurumsal_alt", "Başlık altı yazı (boşsa görünmez)"], ["kurumsal_afis_baslik", "Tanıtım bölümü başlığı"], ["kurumsal_afis_metin", "Tanıtım bölümü yazısı", "uzun"]]],
    ["Hizmet kartı 1", kart(1)], ["Hizmet kartı 2", kart(2)], ["Hizmet kartı 3", kart(3)],
  ];
  return <>{gruplar.map(([baslik, alanlar]) => <details className="panel-satir" key={baslik}><summary>{baslik}</summary><AyarFormu yap={yap} alanlar={alanlar} /></details>)}</>;
}

// İçerik ancak kutu açılınca yüklenir.
function Ek({ baslik, children }: { baslik: string; children: ReactNode }) {
  const [acildi, setAcildi] = useState(false);
  return <details className="panel-satir" onToggle={(e) => { if (e.currentTarget.open) setAcildi(true); }}><summary>{baslik}</summary>{acildi && children}</details>;
}

export function AnaSayfaYazilari({ yap }: { yap: Yap }) {
  const renkler4 = (k: string): Alan[] => [[`${k}_zemin_renk`, "Arka plan rengi", "renksec"], [`${k}_yazi_renk`, "Yazı rengi", "renksec"], [`${k}_dugme_renk`, "Düğme ve çerçeve rengi", "renksec"], [`${k}_dugme_yazi`, "Düğme yazı rengi", "renksec"]];
  const hazir = (k: string, telefon = "1200 × 600", genis = "1200 × 600"): Alan[] => [[`${k}_hazir`, `Hazır tasarım, telefon için (${telefon}). Yüklenirse olduğu gibi gösterilir`, "gorsel"], [`${k}_hazir_genis`, `Hazır tasarım, bilgisayar için (${genis}). Boş kalırsa telefon görseli görünür`, "gorsel"]];
  const kart = (n: number): Alan[] => [[`kart${n}_ust`, "Küçük yazı"], [`kart${n}_baslik`, "Başlık (boşsa kart görünmez)"], [`kart${n}_kategori`, "Dokununca açılacak kategori", "kategori"], [`kart${n}_gorsel`, "Kart görseli yükle", "gorsel"], ...renkler4(`kart${n}`), ...hazir(`kart${n}`)];
  const gruplar: [string, Alan[]][] = [
    ["Büyük afiş", [["afis_baslik", "Başlık (boşsa afiş görünmez)"], ["afis_metin", "Açıklama"], ["afis_kod", "İndirim kodu (boşsa görünmez; aynı kodu Kampanyalar bölümünde de oluşturun)"], ["afis_dugme", "Düğme yazısı"], ["afis_kategori", "Düğmenin açacağı kategori", "kategori"], ["afis_gorsel", "Afiş görseli yükle", "gorsel"], ...renkler4("afis"), ...hazir("afis", "1200 × 900 piksel", "1600 × 800 piksel")]],
    ["Tanıtım kartı 1", kart(1)], ["Tanıtım kartı 2", kart(2)], ["Tanıtım kartı 3", kart(3)],
    ...[1, 2, 3].map((n): [string, Alan[]] => [`Üçlü afiş ${n}${["", " (solda)", " (ortada)", " (sağda)"][n]}`, [[`uclu${n}_baslik`, "Başlık (boşsa ve hazır tasarım yoksa afiş görünmez)"], [`uclu${n}_dugme`, "Düğme yazısı"], [`uclu${n}_kategori`, "Dokununca açılacak kategori", "kategori"], [`uclu${n}_gorsel`, "Afiş görseli yükle", "gorsel"], ...renkler4(`uclu${n}`), ...hazir(`uclu${n}`, "1200 × 440", "1200 × 440")]]),
    ["Hazır tasarımlı afişlerin düğmesi", [["hazir_dugme", "Görselin sağ altındaki düğme yazısı (boşsa düğme görünmez)"]]],
    ["Doğum günü kutusu", [["dogum_baslik", "Başlık (boşsa görünmez)"], ["dogum_dugme", "Düğme yazısı"], ["dogum_kategori", "Açılacak kategori", "kategori"], ["dogum_gorsel", "Kutu görseli yükle", "gorsel"], ...renkler4("dogum"), ...hazir("dogum")]],
    ...Array.from({ length: YAZI_SAYISI }, (_, i): [string, Alan[]] => [`Tanıtım yazısı ${i + 1}`, [[`yazi${i + 1}_baslik`, "Başlık (ikisi de boşsa görünmez)"], [`yazi${i + 1}_metin`, "Yazı. Madde için satırın başına tire ve boşluk koyun: - Gül: açıklama", "sayfa"]]]),
    ["Kişili görsellerin üstündeki başlık", [["oneri_baslik", "Başlık (boşsa görünmez)"]]],
    ["Hakkında ve en alt yazı", [["hakkinda_baslik", "Hakkında başlığı"], ["hakkinda_metin", "Hakkında yazısı", "uzun"], ["alt_yazi", "Sayfanın en altındaki yazı"]]],
    ["Açılır duyuru penceresi", [["duyuru_baslik", "Duyuru başlığı (boşsa pencere açılmaz)"], ["duyuru_metin", "Duyuru yazısı", "uzun"]]],
    ["İletişim ve destek sayfası", [["iletisim_baslik", "Sayfa başlığı"], ["iletisim_adres", "Adres"], ["iletisim_metin", "Ek yazı, örneğin çalışma saatleri (boşsa görünmez)", "uzun"], ["sirket_telefon", "Telefon numarası (boşsa Ara düğmesi görünmez)"], ["sirket_whatsapp", "WhatsApp numarası (boşsa görünmez)"], ["iletisim_form_baslik", "Mesaj formunun başlığı"]]],
    ["Sosyal medya bağlantıları", [["instagram", "Instagram adresi (https://… boşsa görünmez)"], ["facebook", "Facebook adresi"], ["x_adresi", "X (Twitter) adresi"]]],
  ];
  const ekler: [string, ReactNode][] = [
    ["Üst yuvarlaklar (büyük afişin üstü)", <YuvarlakPanel key="u" anahtar="yuvarlak_ust" ustMu yap={yap} />],
    ["Hareketli video alanı", <VideoPanel key="v" yap={yap} />],
    ["Çiçek öneren görseller (hakkında yazısının üstü)", <OneriPanel key="o" yap={yap} />],
  ];
  return <>
    {ekler.map(([baslik, icerik]) => <Ek key={baslik} baslik={baslik}>{icerik}</Ek>)}
    {gruplar.map(([baslik, alanlar]) => <details className="panel-satir" key={baslik}><summary>{baslik}</summary><AyarFormu yap={yap} alanlar={alanlar} /></details>)}
    <details className="panel-satir"><summary>En alttaki Özel Günler</summary><OzelGunFormu yap={yap} /></details>
  </>;
}

// Sınırsız liste: ekle, sırala, sil. Kaydet'e basınca hepsi birden yazılır.
function OzelGunFormu({ yap }: { yap: Yap }) {
  const [veri] = useListe<{ anahtar: string; deger: string }>("ayarlar", "anahtar");
  const [kategoriler] = useListe<Kategori>("kategoriler", "sira");
  const [duzen, setDuzen] = useState<{ baslik: string; liste: (OzelGun & { no: number })[] } | null>(null);
  const sayac = useRef(0);
  useEffect(() => {
    if (!veri) return;
    const ayar = { ...siteVarsayilan, ...Object.fromEntries(veri.map((x) => [x.anahtar, x.deger])) };
    setDuzen((d) => d ?? { baslik: ayar.ozelgun_baslik, liste: ozelGunler(ayar).map((g) => ({ ...g, no: ++sayac.current })) });
  }, [veri]);
  if (!duzen || !kategoriler) return <p className="yukleniyor">Yükleniyor…</p>;
  const { baslik, liste } = duzen;
  const koy = (l: typeof liste) => setDuzen({ baslik, liste: l });
  const degis = (no: number, v: Partial<OzelGun>) => koy(liste.map((g) => (g.no === no ? { ...g, ...v } : g)));
  const yukari = (i: number) => { const l = [...liste]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; koy(l); };
  function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const temiz = liste.map((g) => ({ ad: g.ad.trim(), kategori: g.kategori })).filter((g) => g.ad);
    yap(sb().from("ayarlar").upsert([{ anahtar: "ozelgun_baslik", deger: baslik.trim() }, { anahtar: "ozelgun_liste", deger: JSON.stringify(temiz) }]));
  }
  return (
    <form onSubmit={kaydet}>
      <label>Bölüm başlığı<input value={baslik} maxLength={60} onChange={(e) => setDuzen({ baslik: e.target.value, liste })} /></label>
      {liste.map((g, i) => (
        <fieldset key={g.no}>
          <legend>{i + 1}. özel gün</legend>
          <label>Yazısı<input value={g.ad} maxLength={80} onChange={(e) => degis(g.no, { ad: e.target.value })} /></label>
          <label>Açacağı kategori
            <select value={g.kategori} onChange={(e) => degis(g.no, { kategori: e.target.value })}>
              <option value="tum">Tüm ürünler</option>
              {g.kategori !== "tum" && !kategoriler.some((k) => k.etiket === g.kategori) && <option value={g.kategori}>{g.kategori}</option>}
              {kategoriler.map((k) => <option key={k.etiket} value={k.etiket}>{k.ad}</option>)}
            </select>
          </label>
          {i > 0 && <button type="button" className="ince" onClick={() => yukari(i)}>↑ Yukarı al</button>}
          <button type="button" className="hata" onClick={() => koy(liste.filter((x) => x.no !== g.no))}>Sil</button>
        </fieldset>
      ))}
      <button type="button" className="ince" onClick={() => koy([...liste, { ad: "", kategori: "tum", no: ++sayac.current }])}>+ Yeni özel gün ekle</button>
      <button className="buton">Kaydet</button>
    </form>
  );
}

function KategoriFormu({ k, yap, bitti, menu, hepsi, baba }: { k?: Kategori; yap: Yap; bitti: () => void; menu: MenuAyar; hepsi: Kategori[]; baba?: string }) {
  const mevcutBaba = k ? menu.baba[k.etiket] ?? "" : baba ?? "";
  function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const yazi = (a: string) => String(f.get(a) ?? "").trim();
    const v = {
      ad: yazi("ad"), baslik: yazi("baslik"), sira: Number(yazi("sira")) || 100, anasayfa_sira: yazi("anasayfa_sira") ? Number(yazi("anasayfa_sira")) : null,
      ust: f.has("ust"), menude: f.has("menude"), aktif: f.has("aktif"), gorsel: yazi("gorsel"),
    };
    const ustKategori = yazi("baba");
    const baglan = (e: string) => menuDegistir((m) => { if (ustKategori) m.baba[e] = ustKategori; else delete m.baba[e]; });
    if (k) return yap(sb().from("kategoriler").update(v).eq("etiket", k.etiket).then((s) => (s.error ? s : baglan(k.etiket))), bitti);
    const etiket = slugla(v.ad).slice(0, 40);
    if (!etiket || etiket === "tum") return alert("Farklı bir kategori adı yazın.");
    yap(sb().from("kategoriler").insert({ ...v, etiket }).then((s) => (s.error ? s : baglan(etiket))), bitti);
  }
  const kutu = (ad: "ust" | "menude" | "aktif", baslik: string, ilk: boolean) => <label className="onay"><input type="checkbox" name={ad} defaultChecked={ilk} /> {baslik}</label>;
  // Silinen kategorinin altındakiler ana kategori olur.
  const sil = () => k && confirm(`"${k.ad}" kategorisi silinsin mi? Ürünler silinmez.`) && yap(sb().from("kategoriler").delete().eq("etiket", k.etiket).then((s) => (s.error ? s : menuDegistir((m) => {
    delete m.baba[k.etiket]; delete m.gorsel[k.etiket]; delete m.boy[k.etiket];
    Object.keys(m.baba).forEach((e) => { if (m.baba[e] === k.etiket) delete m.baba[e]; });
  }))), bitti);
  return (
    <form onSubmit={kaydet}>
      <label>Üst kategorisi
        <select name="baba" defaultValue={mevcutBaba}>
          <option value="">Yok (ana menüde görünür)</option>
          {agacSirasi(hepsi, menu.baba).filter(({ k: a }) => altinaKonur(menu.baba, k?.etiket ?? "", a.etiket)).map(({ k: a, derinlik }) => <option key={a.etiket} value={a.etiket}>{"— ".repeat(derinlik)}{a.ad}</option>)}
        </select>
      </label>
      <label>Kısa ad (menüde görünür)<input name="ad" required maxLength={40} defaultValue={k?.ad} /></label>
      <label>Uzun başlık (boş kalabilir)<input name="baslik" maxLength={80} defaultValue={k?.baslik} /></label>
      <label>Sıra (küçük sayı önde)<input name="sira" type="number" defaultValue={k?.sira ?? 100} /></label>
      <label>Ana sayfadaki ürün sırası (boşsa gösterilmez)<input name="anasayfa_sira" type="number" defaultValue={k?.anasayfa_sira ?? ""} /></label>
      {kutu("ust", "Ana sayfanın üstündeki yuvarlaklarda göster", k?.ust ?? false)}
      {kutu("menude", "Kategoriler menüsünde göster", k?.menude ?? true)}
      {kutu("aktif", "Açık", k?.aktif ?? true)}
      <Gorsel ad="gorsel" baslik="Kategori görseli yükle" ilk={k?.gorsel ?? ""} />
      <button className="buton">Kaydet</button>
      {k && <button type="button" className="hata" onClick={sil}>Sil</button>}
    </form>
  );
}

export function Kategoriler({ yap }: { yap: Yap }) {
  const [veri, yukle] = useListe<Kategori>("kategoriler", "sira");
  const [ayarlar, ayarYukle] = useListe<{ anahtar: string; deger: string }>("ayarlar", "anahtar");
  const [acik, setAcik] = useState("");
  const bitti = () => { setAcik(""); yukle(); ayarYukle(); };
  if (!veri || !ayarlar) return <p className="yukleniyor">Yükleniyor…</p>;
  const menu = menuOku(ayarlar.find((x) => x.anahtar === "menu_agaci")?.deger);
  const ortak = { yap, bitti, menu, hepsi: veri };
  return (
    <>
      <p className="kucuk">Bir ürünü kategoriye koymak için Ürünler bölümünde ürünü açıp kategoriyi işaretleyin. Alt kategorideki ürün, üst kategorisinde de kendiliğinden görünür.</p>
      <p className="kucuk">Bilgisayarda, alt kategorisi olanın üzerine gelince menü açılır; olmayanda açılmaz.</p>
      <button className="ince" onClick={() => setAcik(acik === "+" ? "" : "+")}>+ Yeni ana kategori</button>
      {acik === "+" && <KategoriFormu {...ortak} />}
      {agacSirasi(veri, menu.baba).map(({ k, derinlik }) => (
        <div className="panel-satir" key={k.etiket} style={{ marginLeft: derinlik * 22 }}>
          <button className="panel-baslik" onClick={() => setAcik(acik === k.etiket ? "" : k.etiket)}>{derinlik ? "↳ " : ""}{k.sira}. {k.ad}{k.aktif ? "" : " · kapalı"}</button>
          {acik.replace(/^\+/, "") === k.etiket && <>
            {altinaKonur(menu.baba, "", k.etiket) && <button className="ince" onClick={() => setAcik(acik[0] === "+" ? k.etiket : `+${k.etiket}`)}>+ Alt kategori ekle</button>}
            {acik[0] === "+" ? <KategoriFormu key="yeni" {...ortak} baba={k.etiket} /> : <KategoriFormu {...ortak} k={k} />}
            {acik[0] !== "+" && derinlik === 0 && <MenuGorselleri etiket={k.etiket} menu={menu} kategoriler={veri} kaydet={(is) => yap(is, ayarYukle)} />}
          </>}
        </div>
      ))}
    </>
  );
}

function SayfaFormu({ s, yeni, yap, bitti }: { s: Sayfa; yeni?: boolean; yap: Yap; bitti: () => void }) {
  const hazirSayfa = s.slug in bilgiSayfalari;
  function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const baslik = String(f.get("baslik")).trim();
    const slug = yeni ? slugla(baslik).slice(0, 60) : s.slug;
    if (!slug || slug === "iletisim" || (yeni && slug in bilgiSayfalari)) return alert("Farklı bir başlık yazın.");
    const v = { slug, baslik, icerik: String(f.get("icerik")), taslak: f.has("taslak") };
    yap(yeni ? sb().from("sayfalar").insert(v) : sb().from("sayfalar").upsert(v), bitti);
  }
  return (
    <form onSubmit={kaydet}>
      <label>Sayfa başlığı<input name="baslik" required maxLength={120} defaultValue={s.baslik} /></label>
      <label>Yazı<textarea name="icerik" rows={14} maxLength={30000} defaultValue={s.icerik} /></label>
      <p className="kucuk">Her bölümün ilk satırı alt başlık olur. Bölümler arasında bir boş satır bırakın.</p>
      <label className="onay"><input type="checkbox" name="taslak" defaultChecked={s.taslak} /> "TASLAK" uyarısı gösterilsin</label>
      <button className="buton">Kaydet</button>
      {!yeni && <button type="button" className="hata" onClick={() => confirm(hazirSayfa ? "Değişiklikleriniz silinip hazır metne dönülsün mü?" : "Sayfa silinsin mi?") && yap(sb().from("sayfalar").delete().eq("slug", s.slug), bitti)}>{hazirSayfa ? "Hazır metne dön" : "Sayfayı sil"}</button>}
    </form>
  );
}

export function Sayfalar({ yap }: { yap: Yap }) {
  const [veri, yukle] = useListe<Sayfa>("sayfalar", "slug");
  const [acik, setAcik] = useState("");
  if (!veri) return <p className="yukleniyor">Yükleniyor…</p>;
  const bitti = () => { setAcik(""); yukle(); };
  const hepsi: Sayfa[] = [
    ...Object.entries(bilgiSayfalari).map(([slug, b]) => veri.find((s) => s.slug === slug) ?? { slug, baslik: b.baslik, icerik: metinSayfasi(b.bolumler), taslak: Boolean(b.taslak) }),
    ...veri.filter((s) => !(s.slug in bilgiSayfalari)),
  ];
  return (
    <>
      <button className="ince" onClick={() => setAcik(acik === "+" ? "" : "+")}>+ Yeni sayfa (ör. Hakkımızda)</button>
      {acik === "+" && <SayfaFormu yeni s={{ slug: "", baslik: "", icerik: "", taslak: false }} yap={yap} bitti={bitti} />}
      {hepsi.map((s) => (
        <div className="panel-satir" key={s.slug}>
          <button className="panel-baslik" onClick={() => setAcik(acik === s.slug ? "" : s.slug)}>{s.baslik}</button>
          {acik === s.slug && <SayfaFormu key={veri.length} s={s} yap={yap} bitti={bitti} />}
        </div>
      ))}
    </>
  );
}
