"use client";
import { useEffect, useState } from "react";
import { urunler, kategoriler, bolumler, ilceler, aktifIlceler, type Urun } from "../lib/veri";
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
import { slug, urunBul } from "../lib/secenekler";
import { adresYaz, adresOku, type Gorunum } from "../lib/adres";

export default function AnaSayfa({ baslangic = { tur: "ana" } }: { baslangic?: Gorunum }) {
  const [ara, setAra] = useState("");
  const [ilce, setIlce] = useState("");
  const [gorunum, setGorunum] = useState<Gorunum>(baslangic);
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

  const ac = (g: Gorunum) => { setAra(""); setGorunum(g); adresYaz(g); window.scrollTo(0, 0); };
  const listeAc = (etiket: string) => ac({ tur: "liste", etiket });

  const kart = (u: Urun) => (
    <UrunKarti
      key={u.kod}
      urun={u}
      favori={favoriler.includes(u.kod)}
      onFavori={() => favoriDegistir(u.kod)}
      onSec={() => ac({ tur: "urun", slug: slug(u) })}
    />
  );

  const urun = gorunum.tur === "urun" ? urunBul(gorunum.slug) : undefined;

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

  return (
    <>
      <div className="duyuru">Önizleme: satış yapılmıyor, ürün, fiyat ve kampanyalar örnektir.</div>

      <header>
        <button className="logo" onClick={() => ac({ tur: "ana" })}>
          <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
            <path d="M17 31C5 26 3 14 6 4c10 2 15 12 11 27z" fill="#163d2b" />
            <path d="M19 29c-1-9 3-16 11-17 1 9-3 16-11 17z" fill="#4f8a66" />
          </svg>
          semoza
        </button>
        <form className="arama kap" onSubmit={(e) => e.preventDefault()} role="search">
          <input type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ürün veya kategori ara" aria-label="Ürün ara" />
          <button type="submit" aria-label="Ara"><Ikon ad="ara" /></button>
        </form>
        <div className="kap teslimat">
          <select value={ilce} onChange={(e) => setIlce(e.target.value)} aria-label="Teslimat ilçesi">
            <option value="">📍 Gaziantep teslimat ilçesi seçin</option>
            {ilceler.map((i) => <option key={i}>{i}</option>)}
          </select>
          {ilce && (
            <p className="bolge-not" role="status">
              {aktifIlceler.includes(ilce) ? `${ilce}: teslimat planlanan bölge.` : `${ilce} ilçesine teslimat henüz planlanmadı.`}
            </p>
          )}
        </div>
      </header>

      <main>
        {sonuc ? (
          izgara(`Arama sonuçları (${sonuc.length})`, sonuc, "Sonuç bulunamadı. Başka bir çiçek adı deneyin.")
        ) : gorunum.tur === "hesap" ? (
          <Hesap uye={uye} yenileme={yenileme} yenilemeBitti={yenilemeBitti} onFavoriler={() => ac({ tur: "favoriler" })} onTakip={() => ac({ tur: "takip" })} />
        ) : gorunum.tur === "sepet" ? (
          <Sepet sepetim={sepetim} onOde={() => ac({ tur: "siparis" })} onTakip={() => ac({ tur: "takip" })} onAlisveris={() => listeAc("tum")}
            onUrun={(u) => ac({ tur: "urun", slug: slug(u) })} />
        ) : gorunum.tur === "siparis" ? (
          <Siparis sepetim={sepetim} uye={uye} ilkIlce={ilce} onSepet={() => ac({ tur: "sepet" })} onAlisveris={() => listeAc("tum")} />
        ) : gorunum.tur === "takip" ? (
          <Takip />
        ) : urun ? (
          <UrunDetay key={urun.kod} urun={urun} kart={kart} onAna={() => ac({ tur: "ana" })} onMesaj={setMesaj}
            onEkle={(secim, tarih, saat) => sepetim.ekle({ urunKodu: urun.kod, secim, tarih, saat })} onSepet={() => ac({ tur: "sepet" })} />
        ) : gorunum.tur === "liste" ? (
          <Listeleme key={gorunum.etiket} etiket={gorunum.etiket} onKategori={listeAc} onAna={() => ac({ tur: "ana" })} kart={kart} />
        ) : gorunum.tur === "favoriler" ? (
          izgara("Favorilerim", urunler.filter((u) => favoriler.includes(u.kod)), "Henüz favori eklemediniz. Ürünlerdeki kalbe dokunun.")
        ) : gorunum.tur === "kategoriler" ? (
          <section className="kap">
            <h2>Kategoriler</h2>
            <ul className="kategori-liste">
              <li><button onClick={() => listeAc("tum")}>Tüm ürünler<span>›</span></button></li>
              {bolumler.map((b) => <li key={b.id}><button onClick={() => listeAc(b.etiket)}>{b.baslik}<span>›</span></button></li>)}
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

            {["mevsim", "cok-satanlar", "yeni", "tasarim", "gul", "orkide", "vazo", "kutu", "kampanya"].map(bolum)}

            <div className="kap">
              <section className="kutu-bilgi">
                <h2>Müşteri yorumları</h2>
                <p>Satışlar başladığında yalnızca gerçek müşterilerimizin onaylanmış yorumları burada yer alacak.</p>
              </section>
              <section>
                <h2>Semoza hakkında</h2>
                <p>Semoza, Gaziantep merkezli bir çiçek işletmesidir. Aranjmanlarımızı kendimiz hazırlar, Şahinbey’den yola çıkarak kendi teslimat ekibimizle ulaştırırız.</p>
              </section>
              <section>
                <h2>İletişim</h2>
                <ul className="iletisim">
                  <li><b>Adres:</b> Şahinbey, Gaziantep</li>
                  <li><b>Telefon ve WhatsApp:</b> eklenecek</li>
                  <li><b>Instagram ve Facebook:</b> eklenecek</li>
                </ul>
              </section>
            </div>
          </>
        )}
      </main>

      <footer>
        <div className="kap">
          <p>Semoza · Yalnızca Gaziantep içine teslimat.</p>
          <p className="kucuk">KVKK · Gizlilik · Çerez politikası · Mesafeli satış sözleşmesi · Ön bilgilendirme · İade ve iptal · Kullanım şartları<br />(Metinler 10. aşamada eklenecek.)</p>
        </div>
      </footer>

      <nav className="alt-menu" aria-label="Alt menü">
        {sekme("Anasayfa", "ev", gorunum.tur === "ana", () => ac({ tur: "ana" }))}
        {sekme("Kategoriler", "liste", gorunum.tur === "kategoriler" || gorunum.tur === "liste", () => ac({ tur: "kategoriler" }))}
        {sekme(sepetim.sepet.length ? `Sepetim (${sepetim.sepet.reduce((t, s) => t + s.adet, 0)})` : "Sepetim", "sepet", gorunum.tur === "sepet" || gorunum.tur === "siparis", () => ac({ tur: "sepet" }))}
        {sekme("Favorilerim", "kalp", gorunum.tur === "favoriler", () => ac({ tur: "favoriler" }))}
        {sekme("Hesabım", "kisi", gorunum.tur === "hesap", () => ac({ tur: "hesap" }))}
      </nav>

      {mesaj && <div className="bildirim" role="status">{mesaj}</div>}
    </>
  );
}
