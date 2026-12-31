"use client";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { Urun } from "../lib/veri";
import { benzerUrunler } from "../lib/urun";
import { tarihYazisi } from "../lib/teslimat";
import { yerelOku, yerelYaz } from "../lib/yerel";
import { yaziTipleri, ozelGunler, type Kategori } from "../lib/site";
import Logo from "./Logo";
import Asistan from "./Asistan";
import Kurumsal from "./Kurumsal";
import type { Mod } from "./Hesap";
import { useKurumsalHesap } from "../lib/kurumsalHesap";
import { celenkMi } from "../lib/urun";
import ReklamSorusu from "./ReklamSorusu";
import { MusteriYorumlari, Duyuru } from "./AnaEkler";
import { KatalogBaglami, useKatalogYukle } from "../lib/katalog";
import Rehber, { RehberBaglantilari } from "./Rehber";
import Izleme from "./Izleme";
import KonumPenceresi from "./KonumPenceresi";
import { teslimEdilebilir } from "../lib/teslimat";
import Yonetim from "./Yonetim";
import Kurye from "./Kurye";
import KuryeEkrani from "./KuryeEkrani";
import Onay from "./Onay";
import Degisiklik from "./Degisiklik";
import HediyeGoster from "./HediyeGoster";
import PuanSayfasi from "./PuanSayfasi";
import Yazdir from "./Yazdir";
import Bilgi, { altSayfalar } from "./Bilgi";
import { kalanGun } from "./Sadakat";
import { sb, onizlemeMi } from "../lib/supabase";
import { eslesir } from "../lib/arama";
import UrunKarti from "./UrunKarti";
import Vitrin from "./Vitrin";
import MegaMenu from "./MegaMenu";
import { cocuklar, menuOku } from "../lib/menu";
import { OneriGorselleri, VideoAlani, Yuvarlaklar } from "./AnaAlanlar";
import TanitimYazilari from "./TanitimYazilari";
import Cizim from "./Cicek";
import SayfaBasligi from "./SayfaBasligi";
import Ikon from "./Ikon";
import Listeleme from "./Listeleme";
import UrunDetay from "./UrunDetay";
import Hesap from "./Hesap";
import Sepet from "./Sepet";
import Siparis from "./Siparis";
import Takip from "./Takip";
import { useSepet } from "../lib/sepet";
import { useUyelik } from "../lib/uyelik";
import FavoriIndirimleri from "./FavoriIndirimleri";
import UygulamaKur from "./UygulamaKur";
import { acilisSakla } from "../lib/acilis";
import BildirimSor from "./BildirimSor";
import { bildirimKapat } from "../lib/bildirim";
import { adresYaz, adresOku, panelAdresiMi, kuryeAdresiMi, type Gorunum } from "../lib/adres";


export default function AnaSayfa({ baslangic = { tur: "ana" } }: { baslangic?: Gorunum }) {
  const [ara, setAra] = useState("");
  const [hatirlatma, setHatirlatma] = useState("");
  const [sepetNotuKapali, setSepetNotuKapali] = useState(false);
  const [dogum, setDogum] = useState<{ yuzde: number; bitis: string } | null>(null);
  const [gorulen, setGorulen] = useState<string[]>([]);
  const [katArama, setKatArama] = useState(false);
  const [panel, setPanel] = useState(false);
  // Anasayfadaki "Hatırlatıcı" kartı Hesabım'ı doğrudan özel günlerde açar.
  const [hesapBolum, setHesapBolum] = useState("");
  const [hesapMod, setHesapMod] = useState<Mod>("giris");
  const [kuryeSitesi, setKuryeSitesi] = useState(false);
  useEffect(() => { if (panel || kuryeSitesi) document.documentElement.classList.remove("ozel-adres"); }, [panel, kuryeSitesi]);
  useEffect(() => { if (kuryeAdresiMi()) { setKuryeSitesi(true); setTimeout(() => (document.title = "Dizayn Çiçek Kurye"), 400); } }, []);
  useEffect(() => {
    if (!panelAdresiMi()) return;
    setPanel(true);
    // Panel telefonda da bilgisayar görünümünde açılır (iki parmakla yakınlaştırılır).
    setTimeout(() => {
      document.title = "Dizayn Çiçek Yönetim";
      // Telefona kurulan panel uygulamasında telefon düzeni kullanılır; tarayıcıda bilgisayar görünümü sürer.
      const kurulu = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
      if (!kurulu) document.querySelector('meta[name="viewport"]')?.setAttribute("content", "width=1180, viewport-fit=cover");
    }, 400);
  }, []);
  const [gorunum, setGorunum] = useState<Gorunum>(baslangic);
  const katalog = useKatalogYukle(gorunum.tur === "yonetim" && !panel);
  const { urunler, kategoriler, ayar } = katalog;
  useEffect(() => { if (katalog.hazir && !panel && !kuryeSitesi) acilisSakla(ayar); }, [katalog.hazir, ayar, panel, kuryeSitesi]);
  // Panelde seçilen renk ve yazı tipi
  useEffect(() => {
    const k = document.documentElement.style;
    const tip = yaziTipleri[ayar.yazi_tipi] ?? yaziTipleri.klasik;
    if (/^#[0-9a-f]{6}$/i.test(ayar.renk)) { k.setProperty("--yesil", ayar.renk); k.setProperty("--yesil-acik", `color-mix(in srgb, ${ayar.renk} 11%, #fff)`); }
    k.setProperty("--yazi-baslik", tip.baslik);
    k.setProperty("--yazi-metin", tip.metin);
  }, [ayar.renk, ayar.yazi_tipi]);
  const [mesaj, setMesaj] = useState("");

  const { uye, oturumHazir, yenileme, yenilemeBitti, favoriler, favoriDegistir } = useUyelik(() => setGorunum({ tur: "hesap" }), setMesaj);

  const sepetim = useSepet();
  const { kurumsal, firma } = useKurumsalHesap(uye);

  useEffect(() => {
    if (!mesaj) return;
    const z = setTimeout(() => setMesaj(""), 3200);
    return () => clearTimeout(z);
  }, [mesaj]);

  // Telefonun "geri" hareketi doğru sayfaya dönsün diye adres takip edilir.
  useEffect(() => {
    const oku = () => { setAra(""); setGorunum(adresOku()); };
    oku();
    window.addEventListener("popstate", oku);
    return () => window.removeEventListener("popstate", oku);
  }, []);

  // Telefonda saklanan son gezilen ürünler
  useEffect(() => { setGorulen(yerelOku<string[]>("semoza-gorulen", [])); }, [gorunum]);

  // Yaklaşan özel gün hatırlatması (14 gün içinde)
  const uyeId = uye?.id;
  useEffect(() => {
    if (!uyeId || onizlemeMi()) return setHatirlatma("");
    sb().from("ozel_gunler").select("ad,ay,gun").eq("kullanici_id", uyeId).then(({ data }) => {
      const g = (data ?? []).map((x) => ({ ad: x.ad as string, kalan: kalanGun(x) })).filter((x) => x.kalan <= 14).sort((a, b) => a.kalan - b.kalan)[0];
      setHatirlatma(g ? `${g.ad}: ${g.kalan ? `${g.kalan} gün kaldı` : "bugün"}` : "");
    });
  }, [uyeId, gorunum.tur]);

  // Doğum günüyse kupon sunucuda tanımlanır; sipariş adımında kendiliğinden uygulanır.
  useEffect(() => {
    setDogum(null);
    if (!uyeId || onizlemeMi()) return;
    sb().rpc("dogum_kuponu").then(({ data }) => setDogum(data as { yuzde: number; bitis: string } | null));
  }, [uyeId, gorunum.tur]);

  async function abone(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (onizlemeMi()) return setMesaj("Önizlemede kayıt alınmaz.");
    const { error } = await sb().rpc("abone_ol", { p_eposta: String(new FormData(form).get("eposta")) });
    setMesaj(error ? "Kayıt yapılamadı. E-postayı kontrol edin." : "Kampanya duyurularına abone oldunuz.");
    if (!error) form.reset();
  }

  // İlk girişte, gezinmeye başlamadan teslimat mahallesi sorulur.
  const [konumAcik, setKonumAcik] = useState(false);
  const [genis, setGenis] = useState(false);
  useEffect(() => {
    const m = matchMedia("(min-width:900px)"), oku = () => setGenis(m.matches);
    oku();
    m.addEventListener("change", oku);
    return () => m.removeEventListener("change", oku);
  }, []);
  useEffect(() => {
    if (!katalog.hazir || gorunum.tur !== "ana" || panel || kuryeSitesi || panelAdresiMi() || kuryeAdresiMi()) return;
    if (!yerelOku("semoza-mahalle", 0) && !yerelOku("semoza-konum-soruldu", false)) setKonumAcik(true);
  }, [katalog.hazir, gorunum.tur, panel, kuryeSitesi]);
  const konumKapat = () => { yerelYaz("semoza-konum-soruldu", true); setKonumAcik(false); };
  const ac = (g: Gorunum) => { setKatArama(false); setAra(""); setGorunum(g); adresYaz(g); window.scrollTo(0, 0); };
  const listeAc = (etiket: string) => ac({ tur: "liste", etiket });

  // Telefonda alt kategoriler, ana kategorinin altında küçük düğmeler olarak durur.
  const altKategoriler = (etiket: string) => {
    const baba = menuOku(ayar.menu_agaci).baba;
    const gorunen = kategoriler.filter((k) => k.menude);
    const liste = cocuklar(gorunen, baba, etiket).flatMap((k) => [k, ...cocuklar(gorunen, baba, k.etiket)]);
    return liste.length > 0 && <div className="alt-kategoriler">{liste.map((k) => <button key={k.etiket} onClick={() => listeAc(k.etiket)}>{k.ad}</button>)}</div>;
  };
  const kart = (u: Urun) => (
    <UrunKarti
      key={u.kod}
      urun={u}
      favori={favoriler.includes(u.kod)}
      onFavori={() => favoriDegistir(u.kod)}
      onSec={() => ac({ tur: "urun", slug: u.slug })}
    />
  );

  const mahalle = katalog.mahalleler.find((m) => m.id === sepetim.mahalleId);
  const uygunlar = urunler.filter((u) => (!kurumsal || celenkMi(u)) && teslimEdilebilir(u, mahalle, katalog));
  const urun = gorunum.tur === "urun" ? urunler.find((u) => u.slug === gorunum.slug) : undefined;

  const sonuc = ara.trim()
    ? uygunlar.filter((u) =>
        eslesir(`${u.ad} ${u.kod} ${u.tur} ${kategoriler.filter((k) => u.etiketler.includes(k.etiket)).map((k) => k.ad).join(" ")}`, ara))
    : null;

  const izgara = (baslik: string, liste: Urun[], bos: string) => (
    <section className="kap">
      <h2>{baslik}</h2>
      {liste.length ? <div className="izgara">{liste.map(kart)}</div> : <p className="bos">{bos}</p>}
    </section>
  );

  const bolum = (b: Kategori) => {
    const liste = uygunlar.filter((u) => u.etiketler.includes(b.etiket));
    if (!liste.length) return null;
    // Çok satanlarda gerçek satış sırası öne alınır.
    const sira = (u: Urun) => { const i = katalog.satis?.indexOf(u.kod) ?? -1; return i < 0 ? 99 : i; };
    if (b.etiket === "coksatan") liste.sort((x, y) => sira(x) - sira(y));
    return (
      <section className="urun-bolumu kap" key={b.etiket}>
        <div className="baslik-satir">
          <h2>{b.baslik || b.ad}</h2>
          <button onClick={() => listeAc(b.etiket)}>Tümünü Gör</button>
        </div>
        <div className="serit">{liste.map(kart)}</div>
      </section>
    );
  };
  // Video alanı, panelde seçilen ürün sırasından sonra araya girer.
  const anaBolumler = () => {
    const sirali: ReactNode[] = kategoriler.filter((k) => k.anasayfa_sira != null).sort((a, b) => a.anasayfa_sira! - b.anasayfa_sira!).map(bolum).filter(Boolean);
    sirali.splice(Math.min(Number(ayar.video_sira) || 2, sirali.length), 0, <VideoAlani key="video" ayar={ayar} listeAc={listeAc} />);
    return sirali;
  };
  const serit = (baslik: string, liste: Urun[]) => liste.length > 0 && (
    <section className="urun-bolumu kap"><div className="baslik-satir"><h2>{baslik}</h2></div><div className="serit">{liste.map(kart)}</div></section>
  );
  const gezilen = gorulen.map((kod) => uygunlar.find((u) => u.kod === kod)).filter(Boolean) as Urun[];
  const onerilen = gezilen.length ? benzerUrunler(uygunlar.filter((u) => !gorulen.includes(u.kod)), gezilen[0], 6) : [];
  const sepetAdedi = sepetim.sepet.reduce((t, s) => t + s.adet, 0);
  // Panelden fotoğraf yüklenmişse o, yoksa çizim gösterilir.
  const gorsel = (foto: string, kap: Urun["kap"], renk: string) => (foto ? <img className="site-gorsel" src={foto} alt="" /> : <Cizim kap={kap} renk={renk} />);

  const sekme = (ad: string, ikon: "ev" | "liste" | "sepet" | "kalp" | "kisi", secili: boolean, tikla: () => void) => (
    <button onClick={tikla} aria-current={secili ? "page" : undefined}><Ikon ad={ikon} /><span>{ad}</span></button>
  );

  // Ürün ve Hesabım ekranları kendi üst çubuklarıyla açılır.
  const urunEkrani = Boolean(urun) && !sonuc;
  const hesapEkrani = gorunum.tur === "hesap" && Boolean(uye) && !yenileme && !sonuc;
  const kategoriEkrani = gorunum.tur === "kategoriler" && !katArama && !sonuc;
  const odemeEkrani = gorunum.tur === "siparis" && !sonuc;
  const sade = urunEkrani || hesapEkrani || kategoriEkrani || odemeEkrani || (gorunum.tur === "sepet" && !sonuc);

  // Kurumsal hesapta bireysel alışveriş ekranları yerine kurumsal sayfa açılır.
  const bireyselEkran = ["ana", "kategoriler", "liste", "favoriler"].includes(gorunum.tur) || Boolean(urun && !celenkMi(urun));
  useEffect(() => {
    if (!kurumsal || !bireyselEkran) return;
    const g: Gorunum = { tur: "kurumsal" };
    setAra(""); setGorunum(g); adresYaz(g);
  }, [kurumsal, bireyselEkran]);
  useEffect(() => {
    if (!kurumsal || !katalog.hazir) return;
    const bireysel = sepetim.sepet.filter((s) => { const u = urunler.find((x) => x.kod === s.urunKodu); return u && !celenkMi(u); });
    if (!bireysel.length) return;
    bireysel.forEach((s) => sepetim.sil(s.id));
    setMesaj("Sepetteki bireysel ürünler çıkarıldı.");
  }, [kurumsal, katalog.hazir, sepetim.sepet]); // eslint-disable-line react-hooks/exhaustive-deps

  // Panel, kurye ve yazdırma sayfaları mağaza çerçevesi olmadan açılır.
  const tekSayfa = (kuryeSitesi || (panel && gorunum.tur !== "yazdir")) && !oturumHazir ? <p className="kap oturum-bekle" role="status">Oturum açılıyor…</p>
    : kuryeSitesi ? <KuryeEkrani uyeId={uye?.id} onCikis={() => { sb().auth.signOut({ scope: "local" }); }} />
    : panel && gorunum.tur !== "yazdir" ? <Yonetim panel uyeId={uye?.id} onCikis={() => { bildirimKapat().finally(() => sb().auth.signOut({ scope: "local" })); }} />
    : gorunum.tur === "yonetim" ? <Yonetim uyeId={uye?.id} onCikis={() => ac({ tur: uye ? "ana" : "hesap" })} />
    : gorunum.tur === "kurye" ? <Kurye token={gorunum.token} />
    : gorunum.tur === "onay" ? <Onay token={gorunum.token} />
    : gorunum.tur === "degisiklik" ? <Degisiklik token={gorunum.token} />
    : gorunum.tur === "hediye" ? <HediyeGoster token={gorunum.token} />
    : gorunum.tur === "puan" ? <PuanSayfasi token={gorunum.token} />
    : gorunum.tur === "yazdir" ? <Yazdir no={gorunum.no} /> : null;
  if (tekSayfa) return <KatalogBaglami.Provider value={katalog}>{tekSayfa}</KatalogBaglami.Provider>;

  return (
    <KatalogBaglami.Provider value={katalog}>
      {!odemeEkrani && katalog.ayar.duyuru && <div className={sade ? "duyuru yalniz-pc" : "duyuru"}>{katalog.ayar.duyuru}</div>}

      {/* Sade ekranlarda üst bölüm yalnızca bilgisayarda görünür. */}
      {!odemeEkrani && <header className={sade ? "magaza-ust yalniz-pc" : "magaza-ust"}>
        <button className="logo" onClick={() => ac({ tur: "ana" })}><Logo magaza /></button>
        <form className="arama kap" onSubmit={(e) => e.preventDefault()} role="search">
          <input type="search" value={ara} onChange={(e) => setAra(e.target.value)} autoFocus={katArama} placeholder="Ürün veya kategori ara" aria-label="Ürün ara" />
          <button type="submit" aria-label="Ara"><Ikon ad="ara" /></button>
        </form>
        {gorunum.tur === "ana" && <button type="button" className="konum-satiri" onClick={() => setKonumAcik(true)}>📍 {mahalle ? <>{mahalle.ad}, {mahalle.ilce} <u>Değiştir</u></> : <u>Teslimat mahallenizi seçin</u>}</button>}
        <nav className="pc-islem" aria-label="Hesap ve sepet">
          {([
            ...(kurumsal ? [["Kurumsal", "ev", () => ac({ tur: "kurumsal" })] as const] : []),
            [uye ? "Hesabım" : "Giriş Yap", "kisi", () => { setHesapBolum(""); setHesapMod("giris"); ac({ tur: "hesap" }); }],
            ["Sipariş Takibi", "kamyon", () => ac({ tur: "takip" })],
            ...(kurumsal ? [] : [["Favorilerim", "kalp", () => ac({ tur: "favoriler" })] as const]),
            ["Sepetim", "sepet", () => ac({ tur: "sepet" })],
          ] as const).map(([ad, ikon, git]) => (
            <button key={ad} onClick={git}><Ikon ad={ikon} /><span>{ad}</span>{ad === "Sepetim" && sepetAdedi > 0 && <b>{sepetAdedi}</b>}</button>
          ))}
        </nav>
        {!kurumsal && <MegaMenu kategoriler={kategoriler} deger={ayar.menu_agaci} listeAc={listeAc} />}
      </header>}

      <main className="gecis" key={sonuc ? "arama" : `${gorunum.tur}-${urun?.kod ?? ""}-${"etiket" in gorunum ? gorunum.etiket : ""}-${"sayfa" in gorunum ? gorunum.sayfa : ""}`}>
        {sepetAdedi > 0 && !sepetNotuKapali && !sade && gorunum.tur !== "sepet" && gorunum.tur !== "siparis" && (
          <div className="kap"><div className="sepet-hatirlatma" role="status">
            <button onClick={() => ac({ tur: "sepet" })}>🛒 Sepetinizde {sepetAdedi} ürün sizi bekliyor. <b>Siparişi tamamla ›</b></button>
            <button aria-label="Hatırlatmayı kapat" onClick={() => setSepetNotuKapali(true)}>✕</button>
          </div></div>
        )}
        {gorunum.tur === "ana" && !sonuc && <UygulamaKur />}
        {dogum && gorunum.tur === "ana" && <p className="kap form-bilgi">🎂 Doğum gününüz kutlu olsun! %{dogum.yuzde} indirim hesabınıza tanımlandı; {tarihYazisi(dogum.bitis)} gününe kadar siparişte kendiliğinden uygulanır.</p>}
        {hatirlatma && gorunum.tur === "ana" && <p className="kap form-bilgi">🎁 {hatirlatma}. Teslimatı şimdiden planlayabilirsiniz.</p>}
        {sonuc ? (
          izgara(`Arama sonuçları (${sonuc.length})`, sonuc, "Sonuç bulunamadı. Başka bir çiçek adı deneyin.")
        ) : gorunum.tur === "hesap" ? (
          <Hesap key={hesapMod} uye={uye} ilkBolum={hesapBolum} ilkMod={hesapMod} kurumsal={kurumsal} onKurumsal={() => ac({ tur: "kurumsal" })} yenileme={yenileme} yenilemeBitti={yenilemeBitti} onFavoriler={() => ac({ tur: "favoriler" })} onTakip={() => ac({ tur: "takip" })} onYardim={() => ac({ tur: "bilgi", sayfa: "iletisim" })} />
        ) : gorunum.tur === "sepet" ? (
          <Sepet kurumsal={kurumsal} sepetim={sepetim} onOde={() => ac({ tur: "siparis" })} onTakip={() => ac({ tur: "takip" })} onAlisveris={() => listeAc("tum")}
            onKonum={() => setKonumAcik(true)} onUrun={(u) => ac({ tur: "urun", slug: u.slug })} onSonra={(kod) => { if (!favoriler.includes(kod)) favoriDegistir(kod); setMesaj("Favorilerinize kaydedildi."); }} />
        ) : gorunum.tur === "siparis" ? (
          <Siparis firma={firma} kurumsal={kurumsal} sepetim={sepetim} uye={uye} onSepet={() => ac({ tur: "sepet" })} onAlisveris={() => listeAc("tum")} onTakip={() => ac({ tur: "takip" })} />
        ) : gorunum.tur === "kurumsal" ? (
          <Kurumsal uye={uye} kurumsal={kurumsal} hemenSiparis={<div className="izgara">{uygunlar.filter(celenkMi).map(kart)}</div>} onGiris={() => { setHesapMod("giris"); ac({ tur: "hesap" }); }} onUyeOl={() => { setHesapMod("kurumsal"); ac({ tur: "hesap" }); }} onYardim={() => ac({ tur: "bilgi", sayfa: "iletisim" })} />
        ) : gorunum.tur === "takip" ? (
          <Takip />
        ) : gorunum.tur === "rehber" || gorunum.tur === "blog" ? (
          <Rehber key={gorunum.tur === "rehber" ? gorunum.yazi ?? "" : "blog"} bolum={gorunum.tur} yazi={gorunum.tur === "rehber" ? gorunum.yazi : undefined} onYazi={(yazi) => ac({ tur: "rehber", yazi })} onBolum={(tur) => ac({ tur })} onKategori={listeAc} ayar={ayar} onAna={() => ac({ tur: "ana" })} />
        ) : gorunum.tur === "bilgi" ? (
          <Bilgi key={gorunum.sayfa} sayfa={gorunum.sayfa} />
        ) : urun ? (
          <UrunDetay key={urun.kod} urun={urun} onKonum={() => setKonumAcik(true)} sepetim={sepetim} kart={kart} favori={favoriler.includes(urun.kod)} onFavori={() => favoriDegistir(urun.kod)} onKategori={listeAc} onAna={() => ac({ tur: "ana" })} onMesaj={setMesaj} onSepet={() => ac({ tur: "sepet" })} />
        ) : gorunum.tur === "urun" ? (
          <p className="kap">{katalog.hazir ? "Bu ürün bulunamadı." : "Yükleniyor…"}</p>
        ) : gorunum.tur === "liste" ? (
          <Listeleme key={gorunum.etiket} etiket={gorunum.etiket} mahalleId={sepetim.mahalleId} onKategori={listeAc} onAna={() => ac({ tur: "ana" })} kart={kart} />
        ) : gorunum.tur === "favoriler" ? (
          <>
            <FavoriIndirimleri uyeId={uye?.id} urunler={urunler} onUrun={(u) => ac({ tur: "urun", slug: u.slug })} />
            <div className="kap"><SayfaBasligi sayfa="favori" /></div>
            <section className="kap">
              {favoriler.length ? <div className="izgara">{urunler.filter((u) => favoriler.includes(u.kod)).map(kart)}</div> : (
                <div className="bos-vitrin">
                  <i aria-hidden="true"><Cizim kap="buket" renk="#c2233b" /></i>
                  <p>Henüz favori eklemediniz. Ürünlerdeki kalbe dokunun.</p>
                  <button className="buton" onClick={() => listeAc("tum")}>Çiçeklere göz at</button>
                </div>
              )}
            </section>
          </>
        ) : gorunum.tur === "kategoriler" ? (
          <section className="kap kategori-ekrani">
            <div className="hesap-ust">
              <button onClick={() => ac({ tur: "ana" })} aria-label="Anasayfaya dön"><Ikon ad="geri" /></button>
              <h1>Kategoriler</h1>
              <button className="sag" onClick={() => setKatArama(true)} aria-label="Ara"><Ikon ad="ara" /></button>
            </div>
            <ul className="hesap-menu yuvarlak-menu">
              {[{ ad: "Tüm ürünler", etiket: "tum", kap: "buket" as const, renk: "#e8799a", gorsel: "" }, ...kategoriler.filter((k) => k.menude && !menuOku(ayar.menu_agaci).baba[k.etiket])].map((x) => {
                const foto = x.gorsel || urunler.find((u) => (x.etiket === "tum" || u.etiketler.includes(x.etiket)) && u.fotograflar[0])?.fotograflar[0];
                return (
                  <li key={x.etiket}><button onClick={() => listeAc(x.etiket)}>
                    <i>{gorsel(foto ?? "", x.kap, x.renk)}</i><span>{x.ad}</span><Ikon ad="ileri" />
                  </button>{altKategoriler(x.etiket)}</li>
                );
              })}
            </ul>
          </section>
        ) : (
          <>
            <Yuvarlaklar kemer deger={ayar.yuvarlak_ust} varsayilan={kategoriler.filter((k) => k.ust)} gorsel={gorsel} listeAc={listeAc} />

            <Vitrin ayar={ayar} gorsel={gorsel} listeAc={listeAc} onHatirlatici={() => { setHesapBolum("gun"); ac({ tur: "hesap" }); }}
              altDaireler={<Yuvarlaklar deger={ayar.yuvarlak_alt} varsayilan={kategoriler.filter((k) => k.menude && !k.ust)} gorsel={gorsel} listeAc={listeAc} />} />

            {anaBolumler()}
            {serit("Size özel öneriler", onerilen)}
            {serit("Son görüntüledikleriniz", gezilen)}
            <MusteriYorumlari urunAdi={(kod) => urunler.find((u) => u.kod === kod)?.ad} onUrun={(kod) => { const u = urunler.find((x) => x.kod === kod); if (u) ac({ tur: "urun", slug: u.slug }); }} />

            <div className="kap">
              <OneriGorselleri deger={ayar.oneri_liste} baslik={ayar.oneri_baslik} urun={(kod) => {
                const u = uygunlar.find((x) => x.kod === kod);
                return u && { kod, ad: u.ad, fiyat: `${(u.indirimli ?? u.fiyat).toLocaleString("tr-TR")} TL`, gorsel: gorsel(u.fotograflar[0] ?? "", u.kap, u.renk), ac: () => ac({ tur: "urun", slug: u.slug }) };
              }} />
              {ayar.hakkinda_metin && <section>
                <h2>{ayar.hakkinda_baslik}</h2>
                <p className="satirli">{ayar.hakkinda_metin}</p>
              </section>}
            </div>
            <TanitimYazilari ayar={ayar} />
            <div className="kap">
              <section className="kutu-bilgi">
                <h2>Kampanyalardan haberdar olun</h2>
                <form className="satir-form" onSubmit={abone}>
                  <input name="eposta" type="email" placeholder="E-posta adresiniz" aria-label="E-posta adresiniz" required />
                  <button className="buton">Abone ol</button>
                </form>
                <p className="kucuk">Abone olarak kampanya e-postası almayı kabul edersiniz. Deneme döneminde gerçek adres yazmayın.</p>
              </section>
            </div>
          </>
        )}
      </main>

      {/* Bilgisayarda yan yana sütunlar, telefonda açılır başlıklar; içerik aynıdır. */}
      <footer className="alt-bilgi">
        <div className="kap">
          <div className="alt-sutunlar">
            <details open={genis || undefined}>
              <summary>Kurumsal ve İletişim</summary>
              {altSayfalar(katalog.sayfalar, ayar.iletisim_baslik).map(([sayfa, ad]) => (
                <button key={sayfa} onClick={() => ac({ tur: "bilgi", sayfa })}>{ad}</button>
              ))}
              <button onClick={() => ac({ tur: "takip" })}>Sipariş takibi</button>
              <button onClick={() => { setHesapBolum(""); setHesapMod("giris"); ac({ tur: "hesap" }); }}>Hesabım</button>
              <button onClick={() => ac({ tur: "kurumsal" })}>Kurumsal sipariş</button>
              {(ayar.ga4_id || ayar.meta_pixel_id || ayar.tiktok_pixel_id) && <button onClick={() => { localStorage.removeItem("semoza-cerez"); location.reload(); }}>Çerez tercihini değiştir</button>}
            </details>
            {!kurumsal && <details open={genis || undefined}>
              <summary>Popüler Kategoriler</summary>
              {kategoriler.filter((k) => k.menude && !menuOku(ayar.menu_agaci).baba[k.etiket]).map((k) => <button key={k.etiket} onClick={() => listeAc(k.etiket)}>{k.ad}</button>)}
            </details>}
            {!kurumsal && urunler.length > 0 && <details open={genis || undefined}>
              <summary>Çiçekler</summary>
              {[...new Set(urunler.map((u) => u.tur).filter(Boolean))].sort((x, y) => x.localeCompare(y, "tr")).slice(0, 14).map((t) => <button key={t} onClick={() => { ac({ tur: "ana" }); setAra(t); }}>{t}</button>)}
            </details>}
            {ozelGunler(ayar).length > 0 && <details open={genis || undefined}>
              <summary>{ayar.ozelgun_baslik || "Özel Günler"}</summary>
              {ozelGunler(ayar).map((g, i) => <button key={i} onClick={() => listeAc(g.kategori || "tum")}>{g.ad}</button>)}
            </details>}
            <div className="alt-icerik">
              <RehberBaglantilari acik={genis} onYazi={(yazi) => ac({ tur: "rehber", yazi })} onBolum={(tur) => ac({ tur })} />
            </div>
          </div>
          <div className="alt-marka">
            <div className="alt-logo"><Logo magaza /></div>
            <p className="satirli alt-yazi">{ayar.alt_yazi}</p>
            <div className="alt-sosyal">
              {([["Instagram", ayar.instagram], ["Facebook", ayar.facebook], ["X", ayar.x_adresi]] as const).filter(([, adres]) => adres?.startsWith("https://")).map(([ad, adres]) => <a key={ad} href={adres} target="_blank" rel="noreferrer">{ad}</a>)}
              {ayar.sirket_telefon && <a href={`tel:${ayar.sirket_telefon}`}>📞 Bizi arayın</a>}
              {ayar.sirket_whatsapp && <a href={`https://wa.me/${ayar.sirket_whatsapp.replace(/\D/g, "").replace(/^0/, "90")}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>}
            </div>
            <p className="alt-kvkk">Dizayn Çiçek olarak kişisel verilerinizin gizliliğini önemsiyoruz. 6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamındaki aydınlatma metnine <button onClick={() => ac({ tur: "bilgi", sayfa: "gizlilik" })}>buradan</button> ulaşabilirsiniz.</p>
          </div>
          <p className="alt-imza">© Dizayn Çiçek · Gaziantep</p>
        </div>
      </footer>

      {!odemeEkrani && !kurumsal && <Asistan yuksek={urunEkrani} onUrun={(u) => ac({ tur: "urun", slug: u.slug })} onTakip={() => ac({ tur: "takip" })} onListe={listeAc} onSayfa={(sayfa) => ac({ tur: "bilgi", sayfa })} />}

      {!urunEkrani && !odemeEkrani && <nav className="alt-menu" aria-label="Alt menü">
        {kurumsal ? sekme("Kurumsal", "ev", gorunum.tur === "kurumsal", () => ac({ tur: "kurumsal" })) : (<>
          {sekme("Anasayfa", "ev", gorunum.tur === "ana", () => ac({ tur: "ana" }))}
          {sekme("Kategoriler", "liste", gorunum.tur === "kategoriler" || gorunum.tur === "liste", () => ac({ tur: "kategoriler" }))}
          {sekme("Favorilerim", "kalp", gorunum.tur === "favoriler", () => ac({ tur: "favoriler" }))}
        </>)}
        {sekme(sepetim.sepet.length ? `Sepetim (${sepetim.sepet.reduce((t, s) => t + s.adet, 0)})` : "Sepetim", "sepet", gorunum.tur === "sepet" || gorunum.tur === "siparis", () => ac({ tur: "sepet" }))}
        {sekme("Hesabım", "kisi", gorunum.tur === "hesap", () => { setHesapBolum(""); setHesapMod("giris"); ac({ tur: "hesap" }); })}
      </nav>}

      {gorunum.tur !== "sepet" && gorunum.tur !== "siparis" && gorunum.tur !== "hesap" && gorunum.tur !== "kurumsal" && !konumAcik && !kurumsal && <ReklamSorusu />}
      {gorunum.tur === "ana" && !konumAcik && <Duyuru baslik={ayar.duyuru_baslik} metin={ayar.duyuru_metin} />}
      <Izleme ayar={ayar} sayfa={gorunum.tur} urun={urun ? { kod: urun.kod, fiyat: urun.indirimli ?? urun.fiyat } : undefined} gizle={konumAcik || odemeEkrani} />
      {konumAcik && <KonumPenceresi sayfa={gorunum.tur} mahalleId={sepetim.mahalleId} onSec={sepetim.mahalleSec} onKapat={konumKapat} />}
      {mesaj && <div className="bildirim" role="status">{mesaj}</div>}
      <BildirimSor uygulama="magaza" uyeId={uye?.id} />
    </KatalogBaglami.Provider>
  );
}
