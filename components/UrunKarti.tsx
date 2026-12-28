import type { Urun } from "../lib/veri";
import Cizim from "./Cicek";

const para = (n: number) => n.toLocaleString("tr-TR");

export default function UrunKarti({ urun, favori, onFavori, onSec }: {
  urun: Urun; favori: boolean; onFavori: () => void; onSec: () => void;
}) {
  const oran = urun.indirimli ? Math.round((1 - urun.indirimli / urun.fiyat) * 100) : 0;
  return (
    <article className="kart">
      <div className="kart-gorsel">
        <button className="gorsel-dugme" onClick={onSec} aria-label={`${urun.ad} ürününü incele`}>
          {urun.fotograflar[0] ? <img src={urun.fotograflar[0]} alt="" loading="lazy" /> : <Cizim kap={urun.kap} renk={urun.renk} />}
        </button>
        <button className="favori" onClick={onFavori} aria-pressed={favori} aria-label={`${urun.ad}: favori`}>
          {favori ? "♥" : "♡"}
        </button>
      </div>
      {urun.stok <= 0 ? <p className="stok yok">Tükendi</p> : <p className="kart-etiket">{urun.doksan_dk ? "90 dakikada teslimat" : "Aynı gün teslimat"}</p>}
      <h3><button onClick={onSec}>{urun.ad}</button></h3>
      <p className="fiyat">
        {oran > 0 && <span className="oran">%{oran}</span>}
        {oran > 0 && <s>{para(urun.fiyat)} TL</s>}
        <strong>{para(urun.indirimli ?? urun.fiyat)} <small>TL</small></strong>
      </p>
    </article>
  );
}
