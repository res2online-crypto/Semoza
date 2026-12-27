"use client";
import { useState, type ReactNode } from "react";
import type { Urun, Kap } from "../lib/veri";
import { tl } from "../lib/arama";
import {
  ayar, bilesenler, bilesenBul, turAdlari, ilkSecim, fiyatHesapla, varyasyonKodu, secimHatasi, benzerUrunler, EK_UCRET,
  type KapTuru, type Secim,
} from "../lib/secenekler";
import Cizim from "./Cicek";
import TeslimatSecimi from "./TeslimatSecimi";
import { uygunDilimler } from "../lib/teslimat";

const cizimKabi: Record<KapTuru, Kap> = { buket: "buket", cam: "vazo", plastik: "vazo", beton: "beton", kutu: "kutu" };
const farkYazisi = (n: number) => (n === 0 ? "" : `${n > 0 ? "+" : "−"}${tl(Math.abs(n))}`);

export default function UrunDetay({ urun, kart, onAna, onMesaj, onEkle, onSepet }: {
  urun: Urun; kart: (u: Urun) => ReactNode; onAna: () => void; onMesaj: (m: string) => void;
  onEkle: (s: Secim, tarih: string, saat: string) => void; onSepet: () => void;
}) {
  const a = ayar(urun);
  const [s, setS] = useState<Secim>(() => ilkSecim(urun));
  const [foto, setFoto] = useState(0);
  const [zaman, setZaman] = useState({ tarih: "", saat: "" });
  const [eklendi, setEklendi] = useState(false);
  const degistir = (y: Partial<Secim>) => { setS({ ...s, ...y }); setEklendi(false); };

  const b = bilesenBul(s.bilesen);
  const fiyat = fiyatHesapla(urun, s);
  const cizim = {
    kap: urun.kap === "orkide" ? ("orkide" as Kap) : cizimKabi[b.tur],
    renk: a.renkler[s.renk].renk,
    govde: b.renk,
  };
  const fotolar = [
    { ad: "Ana görünüm", ek: {} },
    { ad: "Yakın plan", ek: { yakin: true } },
    { ad: "Sunum", ek: { sunum: true } },
  ];

  const turSec = (t: KapTuru) => {
    const liste = bilesenler.filter((x) => x.tur === t);
    degistir({ bilesen: (liste.find((x) => x.stok > 0) ?? liste[0]).kod });
  };

  const sepeteEkle = () => {
    const hata = secimHatasi(urun, s) || (uygunDilimler(zaman.tarih).some((d) => d.kod === zaman.saat) ? "" : "Teslimat günü ve saatini seçin.");
    if (hata) return onMesaj(hata);
    onEkle(s, zaman.tarih, zaman.saat);
    setEklendi(true);
  };

  return (
    <article className="kap detay">
      <p className="yol"><button onClick={onAna}>Anasayfa</button> › {urun.ad}</p>

      <div className="detay-izgara">
        <div>
          <div className="buyuk-foto"><Cizim {...cizim} {...fotolar[foto].ek} /></div>
          <div className="kucuk-fotolar">
            {fotolar.map((f, i) => (
              <button key={f.ad} aria-pressed={i === foto} aria-label={f.ad} onClick={() => setFoto(i)}>
                <Cizim {...cizim} {...f.ek} />
              </button>
            ))}
          </div>
        </div>

        <div>
          <h1>{urun.ad}</h1>
          <p className="kod">Ürün kodu: {varyasyonKodu(urun, s)}</p>
          <p className="detay-fiyat">
            {fiyat.satis < fiyat.liste && <s>{tl(fiyat.liste)}</s>} <strong>{tl(fiyat.satis)}</strong>
          </p>
          <p className={b.stok > 0 ? "stok" : "stok yok"}>
            {b.stok <= 0 ? "Bu sunum tükendi" : b.stok <= 3 ? `Son ${b.stok} adet` : "Hazırlanabilir"}
          </p>

          {a.kaplar.length > 1 && (
            <fieldset>
              <legend>Sunum şekli</legend>
              <div className="secenekler">
                {a.kaplar.map((t) => (
                  <button key={t} type="button" aria-pressed={b.tur === t} onClick={() => turSec(t)}>{turAdlari[t]}</button>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset>
            <legend>{turAdlari[b.tur]} seçimi: {b.ad}</legend>
            <div className="ornekler">
              {bilesenler.filter((x) => x.tur === b.tur).map((x) => (
                <button key={x.kod} type="button" aria-pressed={x.kod === b.kod} disabled={x.stok <= 0} onClick={() => degistir({ bilesen: x.kod })}>
                  <i style={{ background: x.renk }} />
                  <span>{x.ad}</span>
                  <small>{x.stok <= 0 ? "Tükendi" : farkYazisi(x.fark - bilesenBul(a.varsayilan).fark) || "Fiyata dahil"}</small>
                </button>
              ))}
            </div>
          </fieldset>

          {a.renkler.length > 1 && (
            <fieldset>
              <legend>Çiçek rengi</legend>
              <div className="secenekler">
                {a.renkler.map((r, i) => (
                  <button key={r.ad} type="button" aria-pressed={s.renk === i} onClick={() => degistir({ renk: i })}>
                    <i style={{ background: r.renk }} />{r.ad}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset>
            <legend>Kişiselleştirme</legend>
            {a.kurdele && (
              <>
                <label className="onay"><input type="checkbox" checked={s.kurdele} onChange={(e) => degistir({ kurdele: e.target.checked })} /> İsim yazılı kurdele (+{tl(EK_UCRET.kurdele)})</label>
                {s.kurdele && <input type="text" maxLength={30} value={s.kurdeleIsim} onChange={(e) => degistir({ kurdeleIsim: e.target.value })} placeholder="Kurdeledeki isim" aria-label="Kurdeledeki isim" />}
              </>
            )}
            {a.notKarti && (
              <>
                <label className="onay"><input type="checkbox" checked={s.notKarti} onChange={(e) => degistir({ notKarti: e.target.checked })} /> Özel not kartı (+{tl(EK_UCRET.notKarti)})</label>
                {s.notKarti && <textarea maxLength={200} rows={2} value={s.notMetni} onChange={(e) => degistir({ notMetni: e.target.value })} placeholder="Kartta yazacak metin" aria-label="Not kartı metni" />}
              </>
            )}
            {a.hediyeMesaji && (
              <textarea maxLength={250} rows={2} value={s.hediyeMesaji} onChange={(e) => degistir({ hediyeMesaji: e.target.value })} placeholder="Hediye mesajı (ücretsiz, isteğe bağlı)" aria-label="Hediye mesajı" />
            )}
          </fieldset>

          <TeslimatSecimi tarih={zaman.tarih} saat={zaman.saat} onSec={(tarih, saat) => { setZaman({ tarih, saat }); setEklendi(false); }} />

          <button className="buton sepete" disabled={b.stok <= 0} onClick={sepeteEkle}>
            Sepete ekle · {tl(fiyat.satis)}
          </button>
          {eklendi && (
            <div className="form-bilgi" role="status">
              Sepete eklendi.
              <button type="button" className="ince sepete" onClick={onSepet}>Sepete git</button>
            </div>
          )}

          <h2>Ürün açıklaması</h2>
          <p>{urun.ad}, siparişinize özel olarak atölyemizde hazırlanır. Çiçekler doğal olduğu için renk ve boyda küçük farklar olabilir.</p>
          <h2>Teslimat bilgisi</h2>
          <p>Yalnızca Gaziantep içine, kendi kuryemizle teslim edilir. Teslimat gününü ve saat aralığını yukarıdan seçersiniz.</p>
        </div>
      </div>

      <section>
        <h2>Benzer ürünler</h2>
        <div className="serit">{benzerUrunler(urun).map(kart)}</div>
      </section>
    </article>
  );
}
