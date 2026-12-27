"use client";
import type { Urun, Kap } from "../lib/veri";
import { tl } from "../lib/arama";
import { ayar, bilesenBul, varyasyonKodu } from "../lib/secenekler";
import { satirHatasi, satirTutari, sepetToplami, urunuBul, type Satir, type useSepet } from "../lib/sepet";
import { dilimYazisi, tarihYazisi } from "../lib/teslimat";
import Cizim from "./Cicek";

const cizimKabi: Record<string, Kap> = { buket: "buket", cam: "vazo", plastik: "vazo", beton: "beton", kutu: "kutu" };

export function SatirOzeti({ s }: { s: Satir }) {
  const u = urunuBul(s.urunKodu)!;
  const b = bilesenBul(s.secim.bilesen);
  return (
    <>
      <p>{b.ad}{ayar(u).renkler.length > 1 ? ` · ${ayar(u).renkler[s.secim.renk].ad}` : ""} · {varyasyonKodu(u, s.secim)}</p>
      {s.secim.kurdele && <p>Kurdele: {s.secim.kurdeleIsim}</p>}
      {s.secim.notKarti && <p>Not kartı: {s.secim.notMetni}</p>}
      {s.secim.hediyeMesaji && <p>Hediye mesajı: {s.secim.hediyeMesaji}</p>}
      <p><b>Teslimat:</b> {tarihYazisi(s.tarih)}, {dilimYazisi(s.saat)}</p>
    </>
  );
}

export default function Sepet({ sepetim, onOde, onTakip, onAlisveris, onUrun }: {
  sepetim: ReturnType<typeof useSepet>; onOde: () => void; onTakip: () => void; onAlisveris: () => void; onUrun: (u: Urun) => void;
}) {
  const { sepet } = sepetim;
  const sorunlu = sepet.some((s) => satirHatasi(s));

  return (
    <section className="kap hesap">
      <h1>Sepetim</h1>
      {!sepet.length && (<>
        <p>Sepetiniz boş.</p>
        <button className="buton sepete" onClick={onAlisveris}>Çiçeklere göz at</button>
      </>)}

      {sepet.map((s) => {
        const u = urunuBul(s.urunKodu)!;
        const b = bilesenBul(s.secim.bilesen);
        const hata = satirHatasi(s);
        return (
          <div className="sepet-satir" key={s.id}>
            <Cizim kap={u.kap === "orkide" ? "orkide" : cizimKabi[b.tur]} renk={ayar(u).renkler[s.secim.renk].renk} govde={b.renk} />
            <div>
              <h2>{u.ad}</h2>
              <SatirOzeti s={s} />
              {hata && <p className="hata">{hata} <button onClick={() => { sepetim.sil(s.id); onUrun(u); }}>Yeniden seç</button></p>}
              <div className="adet">
                <button aria-label="Azalt" disabled={s.adet <= 1} onClick={() => sepetim.adet(s.id, s.adet - 1)}>−</button>
                <span>{s.adet} adet</span>
                <button aria-label="Artır" disabled={s.adet >= 10} onClick={() => sepetim.adet(s.id, s.adet + 1)}>+</button>
                <button onClick={() => sepetim.sil(s.id)}>Sil</button>
              </div>
              <p><b>{tl(satirTutari(s))}</b></p>
            </div>
          </div>
        );
      })}

      {sepet.length > 0 && (<>
        <p className="toplam"><span>Toplam</span><strong>{tl(sepetToplami(sepet))}</strong></p>
        <button className="buton sepete" disabled={sorunlu} onClick={onOde}>Siparişi tamamla</button>
      </>)}
      <button className="ince sepete" onClick={onTakip}>Sipariş takibi</button>
    </section>
  );
}
