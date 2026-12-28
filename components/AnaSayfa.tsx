"use client";
import { useEffect, useState, type FormEvent } from "react";
import { kategoriler, bolumler, type Urun } from "../lib/veri";
import { KatalogBaglami, useKatalogYukle } from "../lib/katalog";
import KonumSecimi from "./KonumSecimi";
import Yonetim from "./Yonetim";
import Kurye from "./Kurye";
import Onay from "./Onay";
import Yazdir from "./Yazdir";
import Bilgi from "./Bilgi";
import { kalanGun } from "./Sadakat";
import { sb, onizlemeMi } from "../lib/supabase";
import { eslesir } from "../lib/arama";
import UrunKarti from "./UrunKarti";
import Cizim from "./Cicek";
import Ikon from "./Ikon";
import Listeleme from "./Listeleme";
import UrunDetay from "./UrunDetay";
import Hesap from "./Hesap";
import Sepet from "./Sepet";
import Siparis from "./Siparis";
import Takip from "./Takip";
import { useSepet } from "../lib/sepet";
import { useUyelik } from "../lib/uyelik";
import { adresYaz, adresOku, panelAdresiMi, type Gorunum } from "../lib/adres";

export default function AnaSayfa({ baslangic = { tur: "ana" } }: { baslangic?: Gorunum }) {
  const [ara, setAra] = useState("");
  const [hatirlatma, setHatirlatma] = useState("");
  const [katArama, setKatArama] = useState(false);
  const [panel, setPanel] = useState(false);
  useEffect(() => { if (panelAdresiMi()) { setPanel(true); setTimeout(() => (document.title = "Semoza Yönetim"), 400); } }, []);
  const [gorunum, setGorunum] = useState<Gorunum>(baslangic);
  const katalog = useKatalogYukle(gorunum.tur === "yonetim" && !panel);
  const { urunler } = katalog;
  const [mesaj, setMesaj] = useState("");

  const { uye, yenileme, yenilemeBitti, favoriler, favoriDegistir } = useUyelik(() => setGorunum({ tur: "hesap" }), setMesaj);

  const sepetim = useSepet();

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

  // Yaklaşan özel gün hatırlatması (14 gün içinde)
  const uyeId = uye?.id;
  useEffect(() => {
    if (!uyeId || onizlemeMi()) return setHatirlatma("");
    sb().from("ozel_gunler").select("ad,ay,gun").eq("kullanici_id", uyeId).then(({ data }) => {
      const g = (data ?? []).map((x) => ({ ad: x.ad as string, kalan: kalanGun(x) })).filter((x) => x.kalan <= 14).sort((a, b) => a.kalan - b.kalan)[0];
      setHatirlatma(g ? `${g.ad}: ${g.kalan ? `${g.kalan} gün kaldı` : "bugün"}` : "");
    });
  }, [uyeId, gorunum.tur]);

  async function abone(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (onizlemeMi()) return setMesaj("Önizlemede kayıt alınmaz.");
    const { error } = await sb().rpc("abone_ol", { p_eposta: String(new FormData(form).get("eposta")) });
    setMesaj(error ? "Kayıt yapılamadı. E-postayı kontrol edin." : "Kampanya duyurularına abone oldunuz.");
    if (!error) form.reset();
  }

  const ac = (g: Gorunum) => { setKatArama(false); setAra(""); setGorunum(g); adresYaz(g); window.scrollTo(0, 0); };
  const listeAc = (etiket: string) => ac({ tur: "liste", etiket });

  const kart = (u: Urun) => (
    <UrunKarti
      key={u.kod}
      urun={u}
      favori={favoriler.includes(u.kod)}
      onFavori={() => favoriDegistir(u.kod)}
      onSec={() => ac({ tur: "urun", slug: u.slug })}
    />
  );

  const urun = gorunum.tur === "urun" ? urunler.find((u) => u.slug === gorunum.slug) : undefined;

  const sonuc = ara.trim()
    ? urunler.filter((u) =>
        eslesir(`${u.ad} ${u.kod} ${u.tur} ${kategoriler.filter((k) => u.etiketler.includes(k.etiket)).map((k) => k.ad).join(" ")}`, ara))
    : null;

  const izgara = (baslik: string, liste: Urun[], bos: string) => (
    <section className="kap">
      <h2>{baslik}</h2>
      {liste.length ? <div className="izgara">{liste.map(kart)}</div> : <p>{bos}</p>}
    </section>
  );

  const bolum = (id: string) => {
    const b = bolumler.find((x) => x.id === id)!;
    return (
      <section className="urun-bolumu kap" key={id}>
        <div className="baslik-satir">
          <h2>{b.baslik}</h2>
          <button onClick={() => listeAc(b.etiket)}>Tümünü Gör</button>
        </div>
        <div className="serit">{urunler.filter((u) => u.etiketler.includes(b.etiket)).map(kart)}</div>
      </section>
    );
  };

  const sekme = (ad: string, ikon: "ev" | "liste" | "sepet" | "kalp" | "kisi", secili: boolean, tikla: () => void) => (
    <button onClick={tikla} aria-current={secili ? "page" : undefined}><Ikon ad={ikon} /><span>{ad}</span></button>
  );

  // Ürün ve Hesabım ekranları kendi üst çubuklarıyla açılır.
  const urunEkrani = Boolean(urun) && !sonuc;
  const hesapEkrani = gorunum.tur === "hesap" && Boolean(uye) && !yenileme && !sonuc;
  const kategoriEkrani = gorunum.tur === "kategoriler" && !katArama && !sonuc;
  const sade = urunEkrani || hesapEkrani || kategoriEkrani;

  // Panel, kurye ve yazdırma sayfaları mağaza çerçevesi olmadan açılır.
  const tekSayfa = panel && gorunum.tur !== "yazdir" ? <Yonetim panel uyeId={uye?.id} onCikis={() => { sb().auth.signOut(); }} />
    : gorunum.tur === "yonetim" ? <Yonetim uyeId={uye?.id} onCikis={() => ac({ tur: uye ? "ana" : "hesap" })} />
    : gorunum.tur === "kurye" ? <Kurye token={gorunum.token} />
    : gorunum.tur === "onay" ? <Onay token={gorunum.token} />
    : gorunum.tur === "yazdir" ? <Yazdir no={gorunum.no} /> : null;
  if (tekSayfa) return <KatalogBaglami.Provider value={katalog}>{tekSayfa}</KatalogBaglami.Provider>;

  return (
    <KatalogBaglami.Provider value={katalog}>
      {!sade && <div className="duyuru">{katalog.ayar.duyuru || "Deneme yayını: satış yapılmıyor, ürün ve fiyatlar örnektir."}</div>}

      {!sade && <header>
        <button className="logo" onClick={() => ac({ tur: "ana" })}>
          <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
            <path d="M17 31C5 26 3 14 6 4c10 2 15 12 11 27z" fill="#163d2b" />
            <path d="M19 29c-1-9 3-16 11-17 1 9-3 16-11 17z" fill="#4f8a66" />
          </svg>
          semoza
        </button>
        <form className="arama kap" onSubmit={(e) => e.preventDefault()} role="search">
          <input type="search" value={ara} onChange={(e) => setAra(e.target.value)} autoFocus={katArama} placeholder="Ürün veya kategori ara" aria-label="Ürün ara" />
          <button type="submit" aria-label="Ara"><Ikon ad="ara" /></button>
        </form>
        {gorunum.tur !== "liste" && <div className="kap teslimat"><KonumSecimi mahalleId={sepetim.mahalleId} onSec={sepetim.mahalleSec} /></div>}
      </header>}

      <main>
        {hatirlatma && gorunum.tur === "ana" && <p className="kap form-bilgi">🎁 {hatirlatma}. Teslimatı şimdiden planlayabilirsiniz.</p>}
        {sonuc ? (
          izgara(`Arama sonuçları (${sonuc.length})`, sonuc, "Sonuç bulunamadı. Başka bir çiçek adı deneyin.")
        ) : gorunum.tur === "hesap" ? (
          <Hesap uye={uye} yenileme={yenileme} yenilemeBitti={yenilemeBitti} onFavoriler={() => ac({ tur: "favoriler" })} onTakip={() => ac({ tur: "takip" })} onYardim={() => ac({ tur: "bilgi", sayfa: "iletisim" })} />
        ) : gorunum.tur === "sepet" ? (
          <Sepet sepetim={sepetim} onOde={() => ac({ tur: "siparis" })} onTakip={() => ac({ tur: "takip" })} onAlisveris={() => listeAc("tum")}
            onUrun={(u) => ac({ tur: "urun", slug: u.slug })} onSonra={(kod) => { if (!favoriler.includes(kod)) favoriDegistir(kod); setMesaj("Favorilerinize kaydedildi."); }} />
        ) : gorunum.tur === "siparis" ? (
          <Siparis sepetim={sepetim} uye={uye} onSepet={() => ac({ tur: "sepet" })} onAlisveris={() => listeAc("tum")} onTakip={() => ac({ tur: "takip" })} />
        ) : gorunum.tur === "takip" ? (
          <Takip />
        ) : gorunum.tur === "bilgi" ? (
          <Bilgi key={gorunum.sayfa} sayfa={gorunum.sayfa} />
        ) : urun ? (
          <UrunDetay key={urun.kod} urun={urun} sepetim={sepetim} kart={kart} favori={favoriler.includes(urun.kod)} onFavori={() => favoriDegistir(urun.kod)} onKategori={listeAc} onAna={() => ac({ tur: "ana" })} onMesaj={setMesaj} onSepet={() => ac({ tur: "sepet" })} />
        ) : gorunum.tur === "urun" ? (
          <p className="kap">{katalog.hazir ? "Bu ürün bulunamadı." : "Yükleniyor…"}</p>
        ) : gorunum.tur === "liste" ? (
          <Listeleme key={gorunum.etiket} etiket={gorunum.etiket} mahalleId={sepetim.mahalleId} onMahalle={sepetim.mahalleSec} onKategori={listeAc} onAna={() => ac({ tur: "ana" })} kart={kart} />
        ) : gorunum.tur === "favoriler" ? (
          izgara("Favorilerim", urunler.filter((u) => favoriler.includes(u.kod)), "Henüz favori eklemediniz. Ürünlerdeki kalbe dokunun.")
        ) : gorunum.tur === "kategoriler" ? (
          <section className="kap kategori-ekrani">
            <div className="hesap-ust">
              <button onClick={() => ac({ tur: "ana" })} aria-label="Anasayfaya dön"><Ikon ad="geri" /></button>
              <h1>Kategoriler</h1>
              <button className="sag" onClick={() => setKatArama(true)} aria-label="Ara"><Ikon ad="ara" /></button>
            </div>
            <ul className="hesap-menu yuvarlak-menu">
              {[{ ad: "Tüm ürünler", etiket: "tum", kap: "buket" as const, renk: "#e8799a" }, ...kategoriler,
                { ad: "Çok satanlar", etiket: "coksatan", kap: "buket" as const, renk: "#c2233b" }, { ad: "Yeni ürünler", etiket: "yeni", kap: "kutu" as const, renk: "#f0a24a" }, { ad: "Kampanyalar", etiket: "kampanya", kap: "vazo" as const, renk: "#9a55a8" }].map((x) => {
                const foto = urunler.find((u) => (x.etiket === "tum" || u.etiketler.includes(x.etiket)) && u.fotograflar[0])?.fotograflar[0];
                return (
                  <li key={x.etiket}><button onClick={() => listeAc(x.etiket)}>
                    <i>{foto ? <img src={foto} alt="" /> : <Cizim kap={x.kap} renk={x.renk} />}</i><span>{x.ad}</span><Ikon ad="ileri" />
                  </button></li>
                );
              })}
            </ul>
          </section>
        ) : (
          <>
            <div className="kemerler">
              {kategoriler.map((k) => (
                <button key={k.ad} onClick={() => listeAc(k.etiket)}>
                  <span><Cizim kap={k.kap} renk={k.renk} /></span>{k.ad}
                </button>
              ))}
            </div>

            <div className="kap">
              <section className="afis">
                <h1>Sevdiklerinize bugün çiçek gönderin</h1>
                <p>Gaziantep içi aynı gün teslimat, kendi kuryemizle.</p>
                <button className="buton acik" onClick={() => listeAc("coksatan")}>Hemen İncele</button>
                <Cizim kap="buket" renk="#d6486a" />
              </section>
            </div>

            <div className="kayan">
              {([["Yeni", "Vazoda Çiçekler", "vazo", "vazo", "#f0a24a"], ["Çok satan", "Zarif Orkideler", "orkide", "orkide", "#9a55a8"], ["Kampanya", "İndirimli Seçimler", "kampanya", "kutu", "#b81f36"]] as const).map(([ust, ad, etiket, kap, renk]) => (
                <div className="tanitim" key={ad}>
                  <div><small>{ust}</small><h3>{ad}</h3><button className="buton" onClick={() => listeAc(etiket)}>Hemen İncele</button></div>
                  <Cizim kap={kap} renk={renk} />
                </div>
              ))}
            </div>

            <div className="yuvarlaklar">
              {([["Buketler", "gul", "buket", "#e8799a"], ["Papatya", "mevsim", "vazo", "#fbfaf3"], ["Kırmızı Gül", "gul", "buket", "#c2233b"], ["Saksıda", "tasarim", "beton", "#e8643c"], ["Kutuda", "kutu", "kutu", "#f2a9b8"]] as const).map(([ad, etiket, kap, renk]) => (
                <button key={ad} onClick={() => listeAc(etiket)}><span><Cizim kap={kap} renk={renk} /></span>{ad}</button>
              ))}
            </div>

            <div className="kap">
              <div className="dogum">
                <Cizim kap="buket" renk="#fbfaf3" />
                <div><h3>Doğum Günü Çiçekleri</h3><button className="buton" onClick={() => listeAc("coksatan")}>Bugün Gönder</button></div>
              </div>
            </div>

            {["mevsim", "cok-satanlar", "yeni", "tasarim", "gul", "orkide", "vazo", "kutu", "celenk", "kampanya"].map(bolum)}

            <div className="kap">
              <section className="kutu-bilgi">
                <h2>Kampanyalardan haberdar olun</h2>
                <form className="satir-form" onSubmit={abone}>
                  <input name="eposta" type="email" placeholder="E-posta adresiniz" aria-label="E-posta adresiniz" required />
                  <button className="buton">Abone ol</button>
                </form>
                <p className="kucuk">Abone olarak kampanya e-postası almayı kabul edersiniz. Deneme döneminde gerçek adres yazmayın.</p>
              </section>
              <section>
                <h2>Semoza hakkında</h2>
                <p>Semoza, Gaziantep merkezli bir çiçek işletmesidir. Aranjmanlarımızı kendimiz hazırlar, Şahinbey’den yola çıkarak kendi teslimat ekibimizle ulaştırırız.</p>
              </section>
            </div>
          </>
        )}
      </main>

      <footer>
        <div className="kap">
          <p>Semoza · Yalnızca Gaziantep içine teslimat.</p>
          <p className="alt-baglantilar">
            {([["iletisim", "İletişim ve destek"], ["sss", "Sıkça sorulan sorular"], ["teslimat", "Teslimat koşulları"], ["iade", "İptal ve iade"], ["gizlilik", "Gizlilik ve KVKK"], ["cerez", "Çerez politikası"], ["satis", "Mesafeli satış sözleşmesi"], ["onbilgi", "Ön bilgilendirme"], ["kosullar", "Kullanım şartları"]] as const).map(([sayfa, ad]) => (
              <button key={sayfa} onClick={() => ac({ tur: "bilgi", sayfa })}>{ad}</button>
            ))}
          </p>
        </div>
      </footer>

      {!urunEkrani && <nav className="alt-menu" aria-label="Alt menü">
        {sekme("Anasayfa", "ev", gorunum.tur === "ana", () => ac({ tur: "ana" }))}
        {sekme("Kategoriler", "liste", gorunum.tur === "kategoriler" || gorunum.tur === "liste", () => ac({ tur: "kategoriler" }))}
        {sekme("Favorilerim", "kalp", gorunum.tur === "favoriler", () => ac({ tur: "favoriler" }))}
        {sekme(sepetim.sepet.length ? `Sepetim (${sepetim.sepet.reduce((t, s) => t + s.adet, 0)})` : "Sepetim", "sepet", gorunum.tur === "sepet" || gorunum.tur === "siparis", () => ac({ tur: "sepet" }))}
        {sekme("Hesabım", "kisi", gorunum.tur === "hesap", () => ac({ tur: "hesap" }))}
      </nav>}

      {mesaj && <div className="bildirim" role="status">{mesaj}</div>}
    </KatalogBaglami.Provider>
  );
}
