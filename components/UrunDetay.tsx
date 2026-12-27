"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { Urun } from "../lib/veri";
import { tl } from "../lib/arama";
import { benzerUrunler, celenkMi, fiyati } from "../lib/urun";
import { useKatalog } from "../lib/katalog";
import { uygunDilimler, gunler, dilimYazisi, bugun } from "../lib/teslimat";
import type { Sepetim } from "../lib/sepet";
import { sb, onizlemeMi, hataMesaji } from "../lib/supabase";
import { yerelOku, yerelYaz, yeniKimlik } from "../lib/yerel";
import Galeri from "./Galeri";
import KonumSecimi from "./KonumSecimi";

type Yorum = { id: number; ad: string; puan: number; metin: string };
const UZANTI: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };
export const yildiz = (n: number) => "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n);

export default function UrunDetay({ urun, sepetim, kart, onAna, onMesaj, onSepet }: {
  urun: Urun; sepetim: Sepetim; kart: (u: Urun) => ReactNode; onAna: () => void; onMesaj: (m: string) => void; onSepet: () => void;
}) {
  const k = useKatalog();
  const mahalle = k.mahalleler.find((m) => m.id === sepetim.mahalleId);
  const [zaman, setZaman] = useState({ tarih: "", saat: "" });
  const [hediyeMesaji, setHediye] = useState("");
  const [celenkYazisi, setCelenk] = useState("");
  const [gorsel, setGorsel] = useState({ yol: "", ad: "" });
  const [yukleniyor, setYukleniyor] = useState(false);
  const [eklendi, setEklendi] = useState(false);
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
    sb().from("yorumlar").select("id,ad,puan,metin").eq("urun_kodu", urun.kod).eq("onay", true).order("olusturma", { ascending: false }).limit(20)
      .then(({ data }) => setYorumlar((data as Yorum[]) ?? []));
    sb().rpc("birlikte_alinan", { p_kod: urun.kod }).then(({ data }) => setBirlikte((data as string[]) ?? []));
  }, [urun.kod]);

  const dilimler = hazir ? uygunDilimler(zaman.tarih, urun, mahalle, k) : [];
  const gunListesi = hazir && mahalle ? gunler(urun, mahalle, k) : [];
  const bugunSaatler = hazir && mahalle ? uygunDilimler(bugun(), urun, mahalle, k) : [];
  const doksan = bugunSaatler.some((d) => d.grup === "doksan");
  const degisti = () => setEklendi(false);

  async function yukle(dosya?: File) {
    if (!dosya) return;
    const uz = UZANTI[dosya.type];
    if (!uz) return onMesaj("Yalnızca fotoğraf yükleyebilirsiniz.");
    if (dosya.size > 8 * 1024 * 1024) return onMesaj("Fotoğraf en fazla 8 MB olabilir.");
    if (onizlemeMi()) return onMesaj("Önizlemede görsel yüklenemez.");
    setYukleniyor(true); degisti();
    const yol = `${yeniKimlik()}.${uz}`;
    const { error } = await sb().storage.from("musteri-gorselleri").upload(yol, dosya, { contentType: dosya.type });
    setYukleniyor(false);
    if (error) return onMesaj("Görsel yüklenemedi. Tekrar deneyin.");
    setGorsel({ yol, ad: dosya.name });
  }

  function ekle() {
    const hata = !mahalle ? "Teslimat ilçesi ve mahallesini seçin."
      : !dilimler.some((d) => d.kod === zaman.saat) ? "Teslimat günü ve saatini seçin."
      : celenkMi(urun) && celenkYazisi.trim().length < 2 ? "Çelenk yazısını girin."
      : urun.tip === "kisisel" && !gorsel.yol ? "Saksıya basılacak görseli yükleyin." : "";
    if (hata) return onMesaj(hata);
    sepetim.ekle({ urunKodu: urun.kod, ...zaman, hediyeMesaji, celenkYazisi: celenkMi(urun) ? celenkYazisi : "", gorsel: gorsel.yol, gorselAd: gorsel.ad });
    setEklendi(true);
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

  const serit = (baslik: string, liste: Urun[]) => liste.length > 0 && (
    <section><h2>{baslik}</h2><div className="serit">{liste.map(kart)}</div></section>
  );
  const bul = (kodlar: string[]) => kodlar.map((kod) => k.urunler.find((u) => u.kod === kod)).filter(Boolean) as Urun[];
  const puan = yorumlar.length ? yorumlar.reduce((t, y) => t + y.puan, 0) / yorumlar.length : 0;

  return (
    <article className="kap detay">
      <p className="yol"><button onClick={onAna}>Anasayfa</button> › {urun.ad}</p>
      <div className="detay-izgara">
        <Galeri urun={urun} />
        <div>
          <h1>{urun.ad}</h1>
          <p className="kod">Ürün kodu: {urun.kod}{puan > 0 && ` · ${yildiz(Math.round(puan))} (${yorumlar.length})`}</p>
          <p className="detay-fiyat">{urun.indirimli ? <s>{tl(urun.fiyat)}</s> : null} <strong>{tl(fiyati(urun))}</strong></p>
          <button className="paylas" onClick={paylas}>Paylaş ↗</button>

          {urun.stok <= 0 ? (
            <fieldset>
              <legend>Bu ürün şu an tükendi</legend>
              <input type="tel" value={telefon} onChange={(e) => setTelefon(e.target.value)} placeholder="Telefonunuz" aria-label="Telefonunuz" />
              <button className="buton sepete" onClick={haberVer}>Gelince haber ver</button>
            </fieldset>
          ) : (<>
            {urun.stok <= 3 && <p className="stok">Son {urun.stok} adet</p>}

            {urun.tip === "kisisel" && (
              <fieldset>
                <legend>Saksıya basılacak görsel</legend>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" onChange={(e) => yukle(e.target.files?.[0])} aria-label="Görsel yükle" />
                <p className="kucuk">{yukleniyor ? "Yükleniyor…" : gorsel.yol ? `Yüklendi: ${gorsel.ad}` : "Fotoğraf, en fazla 8 MB."}</p>
              </fieldset>
            )}

            <fieldset>
              <legend>Teslimat adresi</legend>
              <KonumSecimi mahalleId={sepetim.mahalleId} onSec={(id) => { sepetim.mahalleSec(id); setZaman({ tarih: "", saat: "" }); degisti(); }} />
            </fieldset>

            <fieldset disabled={!mahalle}>
              <legend>Teslimat günü ve saati</legend>
              <select value={zaman.tarih} onChange={(e) => { setZaman({ tarih: e.target.value, saat: "" }); degisti(); }} aria-label="Teslimat günü">
                <option value="">{mahalle ? "Gün seçin" : "Önce mahalle seçin"}</option>
                {gunListesi.map((g) => <option key={g.tarih} value={g.tarih} disabled={!g.uygun}>{g.yazi}{g.uygun ? "" : " (kapalı)"}</option>)}
              </select>
              {zaman.tarih && (
                <div className="secenekler saatler">
                  {dilimler.map((d) => (
                    <button key={d.kod} type="button" aria-pressed={zaman.saat === d.kod} onClick={() => { setZaman({ ...zaman, saat: d.kod }); degisti(); }}>
                      {d.grup === "doksan" ? "⚡ " : ""}{dilimYazisi(d)}
                    </button>
                  ))}
                </div>
              )}
              {mahalle && hazir && (
                <ul className="teslimat-bilgi">
                  <li>{bugunSaatler.length ? `Aynı gün teslimat mümkün (son sipariş saati ${k.ayar.son_siparis || "16:00"}).` : "Bugün için teslimat kapandı; ileri bir gün seçin."}</li>
                  {!celenkMi(urun) && <li>{doksan ? "⚡ 90 dakikada teslimat şu an uygun." : "90 dakika teslimat şu an uygun değil."}</li>}
                  <li>Tahmini teslimat: {zaman.saat && dilimler.find((d) => d.kod === zaman.saat) ? dilimYazisi(dilimler.find((d) => d.kod === zaman.saat)!) : doksan ? "en erken 90 dakika içinde" : bugunSaatler.length ? `bugün ${dilimYazisi(bugunSaatler[0])}` : "seçtiğiniz gün ve saatte"}</li>
                </ul>
              )}
            </fieldset>

            <fieldset>
              <legend>{celenkMi(urun) ? "Çelenk yazısı" : "Hediye mesajı"}</legend>
              {celenkMi(urun)
                ? <textarea rows={2} maxLength={120} value={celenkYazisi} onChange={(e) => { setCelenk(e.target.value); degisti(); }} placeholder="Örn. Hayırlı olsun – Yılmaz Ailesi" aria-label="Çelenk yazısı" />
                : <textarea rows={3} maxLength={250} value={hediyeMesaji} onChange={(e) => { setHediye(e.target.value); degisti(); }} placeholder="Karta basılacak mesaj (ücretsiz, isteğe bağlı)" aria-label="Hediye mesajı" />}
            </fieldset>

            <button className="buton sepete" disabled={yukleniyor} onClick={ekle}>Sepete ekle · {tl(fiyati(urun))}</button>
            {eklendi && (
              <div className="form-bilgi" role="status">Sepete eklendi.<button type="button" className="ince sepete" onClick={onSepet}>Sepete git</button></div>
            )}
          </>)}

          <h2>Ürün açıklaması</h2>
          <p>{urun.aciklama || `${urun.ad}, siparişinize özel olarak atölyemizde hazırlanır. Çiçekler doğal olduğu için renk ve boyda küçük farklar olabilir.`}</p>
          <h2>Teslimat bilgisi</h2>
          <p>Yalnızca Gaziantep içine, kendi kuryemizle teslim edilir.</p>
          <h2>Müşteri yorumları</h2>
          {yorumlar.length ? yorumlar.map((y) => <p key={y.id}><b>{yildiz(y.puan)} {y.ad}</b><br />{y.metin}</p>)
            : <p>Henüz yorum yok. Yorumlar yalnızca bu ürün kendisine teslim edilen üyelerden alınır.</p>}
        </div>
      </div>
      {serit("Bu ürünü alanlar bunları da aldı", bul(birlikte))}
      {serit("Benzer ürünler", benzerUrunler(k.urunler, urun))}
      {serit("Son görüntülediğiniz ürünler", bul(gorulen).slice(0, 6))}
    </article>
  );
}
