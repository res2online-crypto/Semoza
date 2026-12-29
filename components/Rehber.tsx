"use client";
import { useYazilar, type Yazi } from "../lib/rehber";
import { sayfaBolumleri } from "../lib/site";
import type { Kap } from "../lib/veri";
import Cizim from "./Cicek";

function Kapak({ y }: { y: Yazi }) {
  const c = y as Yazi & { kap?: Kap; renk?: string };
  return <span className="rehber-kapak">{y.gorsel ? <img src={y.gorsel} alt="" loading="lazy" /> : <Cizim kap={c.kap ?? "buket"} renk={c.renk ?? "#b81f36"} />}</span>;
}

export default function Rehber({ yazi, onYazi, onKategori }: { yazi?: string; onYazi: (slug?: string) => void; onKategori: (etiket: string) => void }) {
  const [tum, hazir] = useYazilar();
  const acik = tum.filter((y) => y.aktif);
  const s = yazi ? acik.find((y) => y.slug === yazi) : undefined;
  const kart = (y: Yazi) => (
    <button key={y.slug} className="rehber-kart" onClick={() => onYazi(y.slug)}>
      <Kapak y={y} />
      <span><b>{y.baslik}</b><small>{y.ozet}</small><em>Devamını oku ›</em></span>
    </button>
  );
  if (yazi) return (
    <article className="kap hesap rehber-yazi">
      <button className="geri" onClick={() => onYazi()}>‹ Tüm yazılar</button>
      {s ? (<>
        <Kapak y={s} />
        <h1>{s.baslik}</h1>
        {sayfaBolumleri(s.icerik).map(([b, m], i) => <div key={i}>{b && <h2>{b}</h2>}<p className="satirli">{m}</p></div>)}
        {s.kategori && <button className="buton" onClick={() => onKategori(s.kategori)}>Uygun çiçekleri gör</button>}
        <h2>Diğer yazılar</h2>
        <div className="rehber-izgara">{acik.filter((y) => y.slug !== s.slug).slice(0, 3).map(kart)}</div>
      </>) : <p>{hazir ? "Bu yazı bulunamadı." : "Yükleniyor…"}</p>}
    </article>
  );
  return (
    <section className="kap hesap">
      <h1>İçerik ve Rehberler</h1>
      <p className="kucuk">Çiçek bakımı, anlamları ve kartınıza yazabileceğiniz güzel sözler.</p>
      <div className="rehber-izgara">{acik.map(kart)}</div>
    </section>
  );
}

// Sayfanın en altındaki açılır bölüm
export function RehberBaglantilari({ onYazi }: { onYazi: (slug?: string) => void }) {
  const [tum] = useYazilar();
  return (
    <details>
      <summary>İçerik ve Rehberler</summary>
      <button onClick={() => onYazi()}>Blog</button>
      {tum.filter((y) => y.aktif).map((y) => <button key={y.slug} onClick={() => onYazi(y.slug)}>{y.baslik}</button>)}
    </details>
  );
}
