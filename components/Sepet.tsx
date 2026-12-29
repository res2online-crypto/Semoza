"use client";
import type { Urun } from "../lib/veri";
import { tl } from "../lib/arama";
import { ekUrunMu, fiyati } from "../lib/urun";
import { useKatalog } from "../lib/katalog";
import { satirHatasi, satirTutari, sepetToplami, urunu, type Satir, type Sepetim } from "../lib/sepet";
import { dilimYazisi, tarihYazisi, uygunDilimler } from "../lib/teslimat";
import Cizim from "./Cicek";

export function SatirOzeti({ s }: { s: Satir }) {
  const k = useKatalog();
  const d = k.dilimler.find((x) => x.kod === s.saat);
  return (
    <>
      <p><b>Teslimat:</b> {tarihYazisi(s.tarih)}{d && `, ${dilimYazisi(d)}`}</p>
      {s.celenkYazisi && <p>Çelenk yazısı: {s.celenkYazisi}</p>}
      {s.hediyeMesaji && <p>Hediye mesajı: {s.hediyeMesaji}</p>}
      {s.gorselAd && <p>Görsel: {s.gorselAd}</p>}
    </>
  );
}

export function EkKartlari({ ekler, ekle }: { ekler: Urun[]; ekle: (u: Urun) => void }) {
  return <>{ekler.map((u) => (
    <div className="ek-kart" key={u.kod}>
      {u.fotograflar[0] ? <img src={u.fotograflar[0]} alt="" /> : <span><Cizim kap={u.kap} renk={u.renk} /></span>}
      <p>{u.ad}<b>{tl(fiyati(u))}</b></p>
      <button type="button" onClick={() => ekle(u)}>Ekle</button>
    </div>
  ))}</>;
}

export default function Sepet({ kurumsal = false, sepetim, onOde, onTakip, onAlisveris, onUrun, onSonra, onKonum }: {
  kurumsal?: boolean;
  onKonum: () => void;
  sepetim: Sepetim; onOde: () => void; onTakip: () => void; onAlisveris: () => void; onUrun: (u: Urun) => void; onSonra: (kod: string) => void;
}) {
  const k = useKatalog();
  const { sepet } = sepetim;
  const mahalle = k.mahalleler.find((m) => m.id === sepetim.mahalleId);
  const sorunlu = sepet.some((s) => satirHatasi(s, mahalle, k));

  // Ek ürünler, sepetteki ilk ürünün teslimat zamanıyla tek dokunuşla eklenir.
  const ilk = sepet.find((s) => !satirHatasi(s, mahalle, k));
  const ekler = ilk && !kurumsal ? k.urunler.filter((u) => ekUrunMu(u) && u.stok > 0 && !sepet.some((s) => s.urunKodu === u.kod)
    && uygunDilimler(ilk.tarih, u, mahalle, k).some((d) => d.kod === ilk.saat)).slice(0, 6) : [];

  return (
    <section className="kap hesap sepet-ekrani">
      <h1 className="sayfa-baslik">Sepetim</h1>
      {!sepet.length && (<div className="bos-kutu">
        <Cizim kap="buket" renk="#e8799a" />
        <p className="bos">Sepetiniz boş.</p>
        <button className="buton sepete" onClick={onAlisveris}>Çiçeklere göz at</button>
      </div>)}
      {sepet.length > 0 && <button type="button" className="konum-satiri" onClick={onKonum}>📍 {mahalle ? <>{mahalle.ad}, {mahalle.ilce} <u>Değiştir</u></> : <u>Teslimat mahallenizi seçin</u>}</button>}

      {sepet.map((s) => {
        const u = urunu(k, s.urunKodu);
        const hata = satirHatasi(s, mahalle, k);
        return (
          <div className="sepet-satir buyuk" key={s.id}>
            {u && (u.fotograflar[0] ? <img src={u.fotograflar[0]} alt="" /> : <Cizim kap={u.kap} renk={u.renk} />)}
            <div>
              <h2>{u?.ad ?? s.urunKodu}</h2>
              <SatirOzeti s={s} />
              <p className="ucretsiz">Ücretsiz teslimat</p>
              {hata && <p className="hata">{hata} {u && mahalle && <button onClick={() => { sepetim.sil(s.id); onUrun(u); }}>Yeniden seç</button>}</p>}
              <div className="adet">
                <button aria-label="Azalt" disabled={s.adet <= 1} onClick={() => sepetim.adet(s.id, s.adet - 1)}>−</button>
                <span>{s.adet} adet</span>
                <button aria-label="Artır" disabled={s.adet >= 10} onClick={() => sepetim.adet(s.id, s.adet + 1)}>+</button>
              </div>
              <p><button onClick={() => sepetim.sil(s.id)}>Sil</button> · <button onClick={() => { onSonra(s.urunKodu); sepetim.sil(s.id); }}>Sonraya kaydet</button></p>
              <p><b>{tl(satirTutari(s, k))}</b></p>
            </div>
          </div>
        );
      })}

      {ekler.length > 0 && (<>
        <h2>Yanına ekleyin</h2>
        <EkKartlari ekler={ekler} ekle={(u) => sepetim.ekle({ urunKodu: u.kod, tarih: ilk!.tarih, saat: ilk!.saat, hediyeMesaji: "", celenkYazisi: "", gorsel: "", gorselAd: "" })} />
      </>)}

      {sepet.length > 0 && (<>
        <p className="kucuk">Teslimat ücretsiz. Kupon ve puan bir sonraki adımda uygulanır.</p>
        <div className="sabit-alt">
          <p><small>Toplam</small><strong>{tl(sepetToplami(sepet, k))}</strong></p>
          <button className="buton" disabled={sorunlu} onClick={onOde}>Sepeti onayla</button>
        </div>
      </>)}
      <button className="ince sepete" onClick={onTakip}>Sipariş takibi</button>
    </section>
  );
}
