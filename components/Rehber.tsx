"use client";
import { useState } from "react";
import { blogKonulari, useYazilar, type Yazi } from "../lib/rehber";
import { sayfaBolumleri } from "../lib/site";
import type { Kap } from "../lib/veri";
import Cizim from "./Cicek";

function Kapak({ y }: { y: Yazi }) {
  const c = y as Yazi & { kap?: Kap; renk?: string };
  return <span className="rehber-kapak">{y.gorsel ? <img src={y.gorsel} alt="" loading="lazy" /> : <Cizim kap={c.kap ?? "buket"} renk={c.renk ?? "#b81f36"} />}</span>;
}

const bolumler = {
  rehber: { baslik: "İçerik ve Rehberler", alt: "Çiçek bakımı, anlamları ve kartınıza yazabileceğiniz güzel sözler.", hepsi: "Tüm rehberler", diger: "Diğer rehberler" },
  blog: { baslik: "Blog", alt: "Semoza’dan haberler ve çiçek göndermeye dair öneriler.", hepsi: "Tüm blog yazıları", diger: "Diğer blog yazıları" },
};

export default function Rehber({ yazi, bolum = "rehber", onYazi, onBolum, onKategori, ayar, onAna }: { ayar: Record<string, string>; onAna: () => void; yazi?: string; bolum?: "rehber" | "blog"; onYazi: (slug: string) => void; onBolum: (b: "rehber" | "blog") => void; onKategori: (etiket: string) => void }) {
  const [tum, hazir] = useYazilar();
  const [konu, setKonu] = useState("");
  const acik = tum.filter((y) => y.aktif);
  const s = yazi ? acik.find((y) => y.slug === yazi) : undefined;
  const tur = s?.tur ?? bolum;
  const liste = acik.filter((y) => y.tur === tur);
  const kart = (y: Yazi) => (
    <button key={y.slug} className="rehber-kart" onClick={() => onYazi(y.slug)}>
      <Kapak y={y} />
      <span><b>{y.baslik}</b><small>{y.ozet}</small><em>Devamını oku ›</em></span>
    </button>
  );
  if (yazi) return (
    <article className="kap hesap rehber-yazi">
      <button className="geri" onClick={() => onBolum(tur)}>‹ {bolumler[tur].hepsi}</button>
      {s ? (<>
        <Kapak y={s} />
        <h1>{s.baslik}</h1>
        {sayfaBolumleri(s.icerik).map(([b, m], i) => <div key={i}>{b && <h2>{b}</h2>}<p className="satirli">{m}</p></div>)}
        {s.kategori && <button className="buton" onClick={() => onKategori(s.kategori)}>Uygun çiçekleri gör</button>}
        <h2>{bolumler[tur].diger}</h2>
        <div className="rehber-izgara">{liste.filter((y) => y.slug !== s.slug).slice(0, 3).map(kart)}</div>
      </>) : <p>{hazir ? "Bu yazı bulunamadı." : "Yükleniyor…"}</p>}
    </article>
  );
  if (bolum === "blog") {
    // Yalnızca yazısı olan konular gösterilir; bilinen konular önde.
    const konular = [...new Set(liste.map((y) => y.konu ?? "").filter(Boolean))].sort((a, b) => (blogKonulari.indexOf(a) + 1 || 99) - (blogKonulari.indexOf(b) + 1 || 99) || a.localeCompare(b, "tr"));
    return (
      <section className="blog-sayfasi">
        <nav className="blog-konular" aria-label="Blog konuları">
          {["", ...konular].map((k) => <button key={k} className={konu === k ? "secili" : ""} aria-pressed={konu === k} onClick={() => setKonu(k)}>{k || "Tüm Yazılar"}</button>)}
        </nav>
        <div className="kap blog-giris">
          <p className="blog-yol"><button onClick={onAna}>Ana Sayfa</button> › <span>Blog</span></p>
          <h1>{ayar.blog_baslik || "Semoza Blog"}</h1>
          <p>{ayar.blog_metin || "Çiçek siparişi ve bakımıyla ilgili hazırladığımız yazıları Semoza Blog’da okuyabilirsiniz."}</p>
        </div>
        <div className="blog-kapak">{ayar.blog_kapak ? <img src={ayar.blog_kapak} alt="" /> : <Cizim kap="vazo" renk="#e8799a" />}</div>
        <div className="kap">
          <div className="rehber-izgara">{liste.filter((y) => !konu || y.konu === konu).map(kart)}</div>
          {hazir && !liste.length && <p className="bos">Henüz yazı yok.</p>}
        </div>
      </section>
    );
  }
  return (
    <section className="kap hesap">
      <h1>{bolumler[tur].baslik}</h1>
      <p className="kucuk">{bolumler[tur].alt}</p>
      <div className="rehber-izgara">{liste.map(kart)}</div>
      {hazir && !liste.length && <p className="bos">Henüz yazı yok.</p>}
    </section>
  );
}

// Sayfanın en altındaki iki ayrı açılır bölüm
export function RehberBaglantilari({ onYazi, onBolum }: { onYazi: (slug: string) => void; onBolum: (b: "rehber" | "blog") => void }) {
  const [tum] = useYazilar();
  return (
    <>
      {(["blog", "rehber"] as const).map((t) => (
        <details key={t}>
          <summary>{bolumler[t].baslik}</summary>
          <button onClick={() => onBolum(t)}>{bolumler[t].hepsi}</button>
          {tum.filter((y) => y.aktif && y.tur === t).map((y) => <button key={y.slug} onClick={() => onYazi(y.slug)}>{y.baslik}</button>)}
        </details>
      ))}
    </>
  );
}
