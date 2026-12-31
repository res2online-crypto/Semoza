"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { kategoriler, type Urun } from "../lib/veri";
import Ikon from "./Ikon";
import Cizim from "./Cicek";
import { tl } from "../lib/arama";
import { benzerButce, benzerUrunler, celenkMi, fiyati } from "../lib/urun";
import { useKatalog } from "../lib/katalog";
import { uygunDilimler, gunler, dilimYazisi, doksanDurumu, bugun } from "../lib/teslimat";
import type { Sepetim } from "../lib/sepet";
import { sb, onizlemeMi, hataMesaji } from "../lib/supabase";
import { yerelOku, yerelYaz, yeniKimlik } from "../lib/yerel";
import Galeri from "./Galeri";
import YorumFotografi from "./YorumFotografi";
import HediyeNotu from "./HediyeNotu";
import Karsilastir from "./Karsilastir";
import MesajAlani from "./MesajAlani";
import SonSiparisSayaci from "./SonSiparisSayaci";

type Yorum = { id: number; ad: string; puan: number; metin: string; foto?: string };
const UZANTI: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };
export const yildiz = (n: number) => "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);

export default function UrunDetay({ urun, sepetim, kart, favori, onFavori, onKategori, onAna, onMesaj, onSepet, onKonum }: {
  onKonum: () => void;
  urun: Urun; sepetim: Sepetim; kart: (u: Urun) => ReactNode; favori: boolean; onFavori: () => void; onKategori: (etiket: string) => void;
  onAna: () => void; onMesaj: (m: string) => void; onSepet: () => void;
}) {
  const k = useKatalog();
  const mahalle = k.mahalleler.find((m) => m.id === sepetim.mahalleId);
  const [zaman, setZaman] = useState({ tarih: "", saat: "" });
  // Mahalle değişince seçilen gün ve saat sıfırlanır.
  const oncekiMahalle = useRef(sepetim.mahalleId);
  useEffect(() => { if (oncekiMahalle.current !== sepetim.mahalleId) { oncekiMahalle.current = sepetim.mahalleId; setZaman({ tarih: "", saat: "" }); document.getElementById("teslimat")?.scrollIntoView({ behavior: "smooth" }); } }, [sepetim.mahalleId]);
  const [hediyeMesaji, setHediye] = useState("");
  const [celenkYazisi, setCelenk] = useState("");
  const [gorsel, setGorsel] = useState({ yol: "", ad: "" });
  const [yukleniyor, setYukleniyor] = useState(false);
  const [takvimAcik, setTakvim] = useState(false);
  const [tumAciklama, setTum] = useState(false);
  const [kaydi, setKaydi] = useState(false);
  useEffect(() => {
    const bak = () => setKaydi(window.scrollY > 280);
    window.addEventListener("scroll", bak, { passive: true });
    return () => window.removeEventListener("scroll", bak);
  }, []);
  const [telefon, setTelefon] = useState("");
  const [yorumlar, setYorumlar] = useState<Yorum[]>([]);
  const [birlikte, setBirlikte] = useState<string[]>([]);
  const [gorulen, setGorulen] = useState<string[]>([]);
  // Günler telefonda hesaplanır; önceden hazırlanan sayfada tarih eskimesin.
  const [hazir, setHazir] = useState(false);

  useEffect(() => {
    setHazir(true);
    const eski = yerelOku<string[]>("semoza-gorulen", []).filter((x) => x !== urun.kod);
    setGorulen(eski);
    yerelYaz("semoza-gorulen", [urun.kod, ...eski].slice(0, 8));
    if (onizlemeMi()) return;
    sb().from("yorumlar").select("id,ad,puan,metin,foto").eq("urun_kodu", urun.kod).eq("onay", true).order("olusturma", { ascending: false }).limit(20)
      .then(({ data }) => setYorumlar((data as Yorum[]) ?? []));
    sb().rpc("birlikte_alinan", { p_kod: urun.kod }).then(({ data }) => setBirlikte((data as string[]) ?? []));
  }, [urun.kod]);

  // Sekme başlığı ve arama motoru açıklaması (yönetim panelinden değiştirilebilir)
  useEffect(() => {
    const eski = document.title, meta = document.querySelector('meta[name="description"]'), eskiAciklama = meta?.getAttribute("content");
    document.title = urun.seo_baslik || `${urun.ad} | Dizayn Çiçek Gaziantep`;
    meta?.setAttribute("content", urun.seo_aciklama || `${urun.ad}. Gaziantep içi aynı gün teslimat.`);
    return () => { document.title = eski; if (eskiAciklama) meta?.setAttribute("content", eskiAciklama); };
  }, [urun.ad, urun.seo_baslik, urun.seo_aciklama]);

  const dilimler = hazir ? uygunDilimler(zaman.tarih, urun, mahalle, k) : [];
  const gunListesi = hazir && mahalle ? gunler(urun, mahalle, k) : [];
  const bugunSaatler = hazir && mahalle ? uygunDilimler(bugun(), urun, mahalle, k) : [];
  const doksan = bugunSaatler.some((d) => d.grup === "doksan");

  async function yukle(dosya?: File) {
    if (!dosya) return;
    const uz = UZANTI[dosya.type];
    if (!uz) return onMesaj("Yalnızca fotoğraf yükleyebilirsiniz.");
    if (dosya.size > 8 * 1024 * 1024) return onMesaj("Fotoğraf en fazla 8 MB olabilir.");
    if (onizlemeMi()) return onMesaj("Önizlemede görsel yüklenemez.");
    setYukleniyor(true);
    const yol = `${yeniKimlik()}.${uz}`;
    const { error } = await sb().storage.from("musteri-gorselleri").upload(yol, dosya, { contentType: dosya.type });
    setYukleniyor(false);
    if (error) return onMesaj("Görsel yüklenemedi. Tekrar deneyin.");
    setGorsel({ yol, ad: dosya.name });
  }

  function ekle() {
    if (!mahalle) return onKonum();
    const hata = !dilimler.some((d) => d.kod === zaman.saat) ? "Teslimat günü ve saatini seçin."
      : celenkMi(urun) && celenkYazisi.trim().length < 2 ? "Çelenk yazısını girin."
      : urun.tip === "kisisel" && !gorsel.yol ? "Saksıya basılacak görseli yükleyin." : "";
    if (hata) {
      if (hata.startsWith("Teslimat")) { document.getElementById("teslimat")?.scrollIntoView({ behavior: "smooth" }); }
      return onMesaj(hata);
    }
    sepetim.ekle({ urunKodu: urun.kod, ...zaman, hediyeMesaji, celenkYazisi: celenkMi(urun) ? celenkYazisi : "", gorsel: gorsel.yol, gorselAd: gorsel.ad });
    onSepet();
  }

  async function haberVer() {
    if (telefon.replace(/\D/g, "").length < 10) return onMesaj("Telefon numaranızı yazın.");
    if (onizlemeMi()) return onMesaj("Önizlemede kayıt alınmaz.");
    const { error } = await sb().rpc("stok_haber", { p_kod: urun.kod, p_telefon: telefon });
    onMesaj(error ? (error.code === "P0001" ? error.message : hataMesaji(error)) : "Kaydedildi. Ürün gelince size haber vereceğiz.");
  }

  async function paylas() {
    const veri = { title: urun.ad, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(veri);
      else window.open(`https://wa.me/?text=${encodeURIComponent(`${veri.title} ${veri.url}`)}`, "_blank");
    } catch { /* müşteri vazgeçti */ }
  }

  const serit = (baslik: string, liste: Urun[], id?: string) => liste.length > 0 && (
    <section className="blok" id={id}><h2>{baslik}</h2><div className="serit">{liste.map(kart)}</div></section>
  );
  const bul = (kodlar: string[]) => kodlar.map((kod) => k.urunler.find((u) => u.kod === kod)).filter(Boolean) as Urun[];
  const puan = yorumlar.length ? yorumlar.reduce((t, y) => t + y.puan, 0) / yorumlar.length : 0;
  const rozet = urun.etiketler.includes("tasarim") ? "ÖZEL TASARIM" : urun.etiketler.includes("yeni") ? "YENİ" : "";
  const kazanc = Math.floor((fiyati(urun) * Number(k.ayar.puan_yuzde || 0)) / 100);
  const ilkGun = gunListesi.find((g) => g.uygun);
  const secilenSaat = dilimler.find((d) => d.kod === zaman.saat);
  const aciklama = urun.aciklama || `${urun.ad}, siparişinize özel olarak atölyemizde hazırlanır. Çiçekler doğal olduğu için renk ve boyda küçük farklar olabilir.`;
  // "Başlık: değer" biçimindeki satırlar özellik tablosunda, diğerleri yazı olarak gösterilir.
  const satirlar = aciklama.split("\n").map((x) => x.trim()).filter(Boolean);
  const ozellik = (x: string) => x.match(/^([^:.!?]{2,40}?)\s*:\s*(\S.*)$/);
  const ozellikler: [string, string][] = [["Ürün adı", urun.ad], ...satirlar.flatMap((x) => { const m = ozellik(x); return m ? [[m[1], m[2]] as [string, string]] : []; })];
  const yazilar = satirlar.filter((x) => !ozellik(x));
  const uzun = aciklama.length > 220 || satirlar.length > 6;
  const git = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <article className="detay">
      <div className={kaydi ? "detay-ust dolu" : "detay-ust"}>
        <div>
          <button className="yuvarlak" onClick={() => (window.history.length > 1 ? window.history.back() : onAna())} aria-label="Geri"><Ikon ad="geri" /></button>
          <span className="bosluk" />
          <button className="yuvarlak" onClick={paylas} aria-label="Paylaş"><Ikon ad="paylas" /></button>
          <button className={favori ? "yuvarlak secili" : "yuvarlak"} onClick={onFavori} aria-pressed={favori} aria-label="Favorilere ekle"><Ikon ad="kalp" /></button>
          <button className="yuvarlak" onClick={onSepet} aria-label="Sepetim"><Ikon ad="sepet" />{sepetim.sepet.length > 0 && <small>{sepetim.sepet.reduce((t, x) => t + x.adet, 0)}</small>}</button>
        </div>
        {kaydi && <nav><button onClick={() => git("aciklama")}>Açıklama</button><button onClick={() => git("benzer")}>Benzer Ürünler</button><button onClick={() => git("yorumlar")}>Yorumlar</button></nav>}
      </div>

      <div className="detay-izgara">
        <div className="detay-gorsel">
          {rozet && <span className="rozet">{rozet}</span>}
          <Galeri urun={urun} />
          {puan > 0 && <button className="puan-rozet" onClick={() => git("yorumlar")}><span>{yildiz(Math.round(puan))}</span> {yorumlar.length} ›</button>}
        </div>

        <div>
          <section className="blok">
            <h1 className="orta">{urun.ad}</h1>
            <p className="teslim-satiri"><Ikon ad="kamyon" /> {ilkGun ? (ilkGun.tarih === bugun() ? "Bugün / Ücretsiz teslimat" : `${ilkGun.yazi} / Ücretsiz teslimat`) : "Aynı gün / Ücretsiz teslimat"}</p>
            {urun.stok > 0 && urun.stok <= 3 && <p className="stok">Son {urun.stok} adet</p>}
            {kazanc > 0 && <p className="puan-kutu"><Ikon ad="puan" /><span>Üye olarak bu ürünle <b>{kazanc} puan</b> ({tl(kazanc)} değerinde) kazanabilirsiniz.</span></p>}
          </section>

          {urun.stok <= 0 ? (
            <section className="blok">
              <fieldset>
                <legend>Bu ürün şu an tükendi</legend>
                <input type="tel" value={telefon} onChange={(e) => setTelefon(e.target.value)} placeholder="Telefonunuz" aria-label="Telefonunuz" />
                <button className="buton sepete" onClick={haberVer}>Gelince haber ver</button>
              </fieldset>
            </section>
          ) : (<>
            <section className="blok" id="teslimat">
              {mahalle ? (
                <div className="adres-serit">
                  <Ikon ad="adres" /><span>{mahalle.ad}, {mahalle.ilce}</span>
                  <button type="button" onClick={onKonum}>Değiştir</button>
                </div>
              ) : <button type="button" className="ince sepete" onClick={onKonum}>📍 Teslimat mahallenizi seçin</button>}
              {mahalle && hazir && (<>
                <div className="gun-kutulari">
                  {gunListesi.slice(0, 3).map((g, i) => {
                    const t = new Date(`${g.tarih}T12:00:00Z`);
                    return (
                      <button key={g.tarih} type="button" disabled={!g.uygun} aria-pressed={zaman.tarih === g.tarih} onClick={() => { setZaman({ tarih: g.tarih, saat: "" }); setTakvim(false); }}>
                        <b>{i === 0 ? "Bugün" : i === 1 ? "Yarın" : t.toLocaleDateString("tr-TR", { weekday: "long", timeZone: "UTC" })}</b>
                        <small>{g.uygun ? t.toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" }) : "Kapalı"}</small>
                      </button>
                    );
                  })}
                  <button type="button" aria-pressed={takvimAcik || gunListesi.findIndex((g) => g.tarih === zaman.tarih) > 2} onClick={() => setTakvim(!takvimAcik)}>
                    <Ikon ad="takvim" /><b>Takvim</b>
                  </button>
                </div>
                {(takvimAcik || gunListesi.findIndex((g) => g.tarih === zaman.tarih) > 2) && (
                  <select value={zaman.tarih} onChange={(e) => setZaman({ tarih: e.target.value, saat: "" })} aria-label="Teslimat günü">
                    <option value="">Gün seçin</option>
                    {gunListesi.map((g) => <option key={g.tarih} value={g.tarih} disabled={!g.uygun}>{g.yazi}{g.uygun ? "" : " (kapalı)"}</option>)}
                  </select>
                )}
                {zaman.tarih && (
                  <div className="saat-seridi saatler">
                    {dilimler.map((d) => (
                      <button key={d.kod} type="button" aria-pressed={zaman.saat === d.kod} onClick={() => setZaman({ ...zaman, saat: d.kod })}>
                        {d.grup === "doksan" ? "⚡ " : ""}{dilimYazisi(d)}
                      </button>
                    ))}
                  </div>
                )}
                <SonSiparisSayaci urun={urun} mahalle={mahalle} k={k} />
                <ul className="teslimat-bilgi">
                  {urun.hazirlik_gun ? <li>Bu ürün en az {urun.hazirlik_gun} gün önceden sipariş edilir.</li> : null}
                  {!celenkMi(urun) && <li>{doksanDurumu(urun, mahalle, k)}</li>}
                </ul>
              </>)}
              <div className="kisa-kartlar">
                {k.ayar.foto_onay !== "kapali" && (
                  <div><Ikon ad="kamera" /><p><b>Görsel onay</b><small>Onayınızla yola çıkar</small></p></div>
                )}
                <button type="button" onClick={() => git("benzer")}><Ikon ad="panel" /><p><b>Benzer ürünler</b><small>{urun.tur}</small></p><Ikon ad="ileri" /></button>
              </div>
            </section>

            <section className="blok">
              {urun.tip === "kisisel" && (
                <fieldset>
                  <legend>Saksıya basılacak görsel</legend>
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" onChange={(e) => yukle(e.target.files?.[0])} aria-label="Görsel yükle" />
                  <p className="kucuk">{yukleniyor ? "Yükleniyor…" : gorsel.yol ? `Yüklendi: ${gorsel.ad}` : "Fotoğraf, en fazla 8 MB."}</p>
                </fieldset>
              )}
              <fieldset>
                <legend>{celenkMi(urun) ? "Çelenk yazısı" : "Hediye mesajı"}</legend>
                {celenkMi(urun)
                  ? <MesajAlani satir={2} enCok={120} deger={celenkYazisi} onDegis={setCelenk} ornek="Örn. Hayırlı olsun – Yılmaz Ailesi" etiket="Çelenk yazısı" />
                  : <MesajAlani enCok={250} deger={hediyeMesaji} onDegis={setHediye} ornek="Karta basılacak mesaj (ücretsiz, isteğe bağlı)" etiket="Hediye mesajı" />}
                {!celenkMi(urun) && <HediyeNotu onSec={setHediye} />}
                {!celenkMi(urun) && hediyeMesaji.trim() && (
                  <div className="not-onizleme" aria-label="Kart önizlemesi"><small>Kartınız böyle görünecek</small><p>{hediyeMesaji}</p><b>Dizayn Çiçek</b></div>
                )}
              </fieldset>
            </section>
          </>)}

          <section className="blok" id="aciklama">
            <h2>Ürün açıklaması</h2>
            <div className={uzun && !tumAciklama ? "aciklama-kutu kapali" : "aciklama-kutu"}>
              <dl className="ozellikler">{ozellikler.map(([b, d], i) => <div key={i}><dt>{b}</dt><dd>{d}</dd></div>)}</dl>
              {yazilar.map((x, i) => <p key={i}>{x}</p>)}
            </div>
            {uzun && <button className="ince sepete" onClick={() => setTum(!tumAciklama)}>{tumAciklama ? "Daha az göster" : "Tüm açıklamayı gör"}</button>}
            <p className="kod">Ürün kodu: {urun.kod}</p>
            <Karsilastir urun={urun} onMesaj={onMesaj} />
          </section>

          <section className="blok">
            <h2>Teslimat bilgisi</h2>
            <ul className="bilgi-satirlari">
              <li><i aria-hidden="true">📍</i><span><b>Yalnızca Gaziantep</b><small>Şehir içine teslimat yapılır</small></span></li>
              <li><i aria-hidden="true">🛵</i><span><b>Kendi kuryemiz</b><small>Ücretsiz teslim edilir</small></span></li>
              <li><i aria-hidden="true">🌸</i><span><b>Size özel hazırlanır</b><small>Doğal çiçeklerde renk ve boy küçük farklar gösterebilir</small></span></li>
            </ul>
          </section>
        </div>
      </div>

      {serit("İlginizi çekebilecek benzer seçenekler", benzerUrunler(k.urunler, urun, 6), "benzer")}
      {serit("Benzer bütçeli alternatifler", benzerButce(k.urunler, urun, benzerUrunler(k.urunler, urun, 6)))}
      {serit("Bu ürünü alanlar bunları da aldı", bul(birlikte))}
      {serit("Son gezdikleriniz", bul(gorulen).slice(0, 6))}
      <section className="blok daha-kategori">
        <h2>Daha fazla kategori</h2>
        <div>{kategoriler.map((x) => <button key={x.ad} onClick={() => onKategori(x.etiket)}><span><Cizim kap={x.kap} renk={x.renk} /></span>{x.ad}</button>)}</div>
      </section>

      <section className="blok yorum-bolumu" id="yorumlar">
        <h2>Müşteri yorumları</h2>
        {yorumlar.length ? (<>
          <div className="puan-ozet"><strong>{puan.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}</strong><span><span className="yildizlar">{yildiz(Math.round(puan))}</span><small>{yorumlar.length} değerlendirme</small></span></div>
          {yorumlar.map((y) => (
            <div className="yorum-kart" key={y.id}>
              <span className="yorum-harf" aria-hidden="true">{(y.ad || "?").charAt(0).toLocaleUpperCase("tr")}</span>
              <div><b>{y.ad}</b><span className="yildizlar" role="img" aria-label={`${y.puan} yıldız`}>{yildiz(y.puan)}</span>{y.metin && <p>{y.metin}</p>}{y.foto && <YorumFotografi yol={y.foto} />}</div>
            </div>
          ))}
        </>) : (
          <div className="yorum-bos"><span aria-hidden="true">⭐</span><b>Henüz yorum yok</b><small>Yorumlar yalnızca bu ürün kendisine teslim edilen üyelerden alınır.</small></div>
        )}
      </section>

      <div className="satin-al">
        {urun.indirimli ? <span className="indirim-rozet">%{Math.round((1 - urun.indirimli / urun.fiyat) * 100)}</span> : null}
        <p>{urun.indirimli ? <s>{tl(urun.fiyat)}</s> : null}<strong>{tl(fiyati(urun))}</strong><small>{ilkGun?.tarih === bugun() ? "Bugün / " : ""}Ücretsiz teslimat</small></p>
        <button className="buton" disabled={urun.stok <= 0 || yukleniyor} onClick={ekle}>{urun.stok <= 0 ? "Tükendi" : "Sipariş ver"}</button>
      </div>
    </article>
  );
}
