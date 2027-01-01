"use client";
import { useRef, useState, type ReactNode } from "react";
import type { Kap } from "../lib/veri";
import { listeOku, type Oneri, type Yuvarlak } from "../lib/vitrin";

type Varsayilan = { ad: string; etiket: string; gorsel: string; kap: Kap; renk: string };
type Gorsel = (foto: string, kap: Kap, renk: string) => ReactNode;

// Yuvarlak semboller. "kemer" verilirse bilgisayarda kemerli, oklu vitrin olur; içerik aynıdır.
// Panelde liste boşsa verilen kategoriler gösterilir.
export function Yuvarlaklar({ deger, varsayilan, gorsel, listeAc, kemer }: { kemer?: boolean; deger?: string; varsayilan: Varsayilan[]; gorsel: Gorsel; listeAc: (etiket: string) => void }) {
  const serit = useRef<HTMLDivElement>(null);
  const kaydir = (yon: number) => serit.current?.scrollBy({ left: yon * serit.current.clientWidth * 0.8, behavior: "smooth" });
  const eklenen = listeOku<Yuvarlak>(deger).filter((y) => y.ad || y.gorsel);
  const liste = eklenen.length
    ? eklenen.map((y) => {
      const k = varsayilan.find((v) => v.etiket === y.kategori);
      return { ad: y.ad, etiket: y.kategori || "tum", gorsel: y.gorsel, kap: k?.kap ?? ("buket" as Kap), renk: k?.renk ?? "#e8799a" };
    })
    : varsayilan;
  if (!liste.length) return null;
  const daireler = (
    <div className="daireler" ref={serit}>
      {liste.map((y, i) => (
        <button key={i} onClick={() => listeAc(y.etiket)}>
          <span>{gorsel(y.gorsel, y.kap, y.renk)}</span>{y.ad}
        </button>
      ))}
    </div>
  );
  if (!kemer) return daireler;
  return (
    <div className="kemer-vitrin">
      {daireler}
      {liste.length > 6 && <>
        <button className="ok sol" aria-label="Geri kaydır" onClick={() => kaydir(-1)}>‹</button>
        <button className="ok sag" aria-label="İleri kaydır" onClick={() => kaydir(1)}>›</button>
      </>}
    </div>
  );
}

// Hareketli video (veya GIF) alanı: sessiz ve sürekli oynar.
export function VideoAlani({ ayar, listeAc }: { ayar: Record<string, string>; listeAc: (etiket: string) => void }) {
  const dosya = ayar.video_dosya;
  if (!dosya) return null;
  return (
    <section className="kap video-alani">
      {/\.gif($|\?)/i.test(dosya)
        ? <img src={dosya} alt={ayar.video_baslik || ""} loading="lazy" />
        : <video src={dosya} autoPlay muted loop playsInline preload="metadata" />}
      {(ayar.video_baslik || ayar.video_metin || ayar.video_dugme) && <div>
        {ayar.video_baslik && <h2>{ayar.video_baslik}</h2>}
        {ayar.video_metin && <p>{ayar.video_metin}</p>}
        {ayar.video_dugme && <button className="buton" onClick={() => listeAc(ayar.video_kategori || "tum")}>{ayar.video_dugme}</button>}
      </div>}
    </section>
  );
}

type OneriUrunu = { kod: string; ad: string; fiyat: string; gorsel: ReactNode; ac: () => void };

// Görsellerin üzerindeki yuvarlak noktaya dokununca önerilen çiçek görünür.
export function OneriGorselleri({ deger, baslik, urun }: { deger?: string; baslik?: string; urun: (kod: string) => OneriUrunu | undefined }) {
  const [acik, setAcik] = useState<number | null>(null);
  const serit = useRef<HTMLDivElement>(null);
  // Bir görsel kadar kaydırır; sona gelince başa döner.
  const kaydir = (yon: number) => {
    const e = serit.current;
    if (!e?.firstElementChild) return;
    const son = e.scrollWidth - e.clientWidth;
    if (yon > 0 && e.scrollLeft >= son - 5) return e.scrollTo({ left: 0, behavior: "smooth" });
    if (yon < 0 && e.scrollLeft <= 5) return e.scrollTo({ left: son, behavior: "smooth" });
    e.scrollBy({ left: yon * (e.firstElementChild.clientWidth + 12), behavior: "smooth" });
  };
  const liste = listeOku<Oneri>(deger).filter((o) => o.gorsel);
  if (!liste.length) return null;
  return (
    <section className="oneri-alani">
      {baslik && <h2>{baslik}</h2>}
      <div className="oneri-kutu">
      <div className={liste.length === 1 ? "oneri-serit tek" : "oneri-serit"} ref={serit}>
        {liste.map((o, i) => {
          const u = urun(o.urun);
          return (
            <figure key={i}>
              <img src={o.gorsel} alt="" loading="lazy" />
              {u && <button className="oneri-nokta" style={{ left: `${o.x}%`, top: `${o.y}%` }} aria-expanded={acik === i} aria-label={`Önerilen çiçek: ${u.ad}`} onClick={() => setAcik(acik === i ? null : i)} />}
              {u && acik === i && (
                <button className="oneri-kart" onClick={u.ac}>
                  <i>{u.gorsel}</i><span><b>{u.ad}</b><small>{u.fiyat}</small></span><em>İncele ›</em>
                </button>
              )}
            </figure>
          );
        })}
      </div>
      {liste.length > 3 && <>
        <button className="oneri-ok sol" aria-label="Geri kaydır" onClick={() => kaydir(-1)}>‹</button>
        <button className="oneri-ok sag" aria-label="İleri kaydır" onClick={() => kaydir(1)}>›</button>
      </>}
      </div>
    </section>
  );
}
