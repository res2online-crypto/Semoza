"use client";
import { useState, type ReactNode } from "react";
import type { Kap } from "../lib/veri";
import { listeOku, type Oneri, type Yuvarlak } from "../lib/vitrin";

type Varsayilan = { ad: string; etiket: string; gorsel: string; kap: Kap; renk: string };
type Gorsel = (foto: string, kap: Kap, renk: string) => ReactNode;

// Yuvarlak semboller. Panelde liste boşsa verilen kategoriler gösterilir.
export function Yuvarlaklar({ deger, varsayilan, gorsel, listeAc }: { deger?: string; varsayilan: Varsayilan[]; gorsel: Gorsel; listeAc: (etiket: string) => void }) {
  const eklenen = listeOku<Yuvarlak>(deger).filter((y) => y.ad || y.gorsel);
  const liste = eklenen.length
    ? eklenen.map((y) => {
      const k = varsayilan.find((v) => v.etiket === y.kategori);
      return { ad: y.ad, etiket: y.kategori || "tum", gorsel: y.gorsel, kap: k?.kap ?? ("buket" as Kap), renk: k?.renk ?? "#e8799a" };
    })
    : varsayilan;
  if (!liste.length) return null;
  return (
    <div className="daireler">
      {liste.map((y, i) => (
        <button key={i} onClick={() => listeAc(y.etiket)}>
          <span>{gorsel(y.gorsel, y.kap, y.renk)}</span>{y.ad}
        </button>
      ))}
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
  const liste = listeOku<Oneri>(deger).filter((o) => o.gorsel);
  if (!liste.length) return null;
  return (
    <section className="oneri-alani">
      {baslik && <h2>{baslik}</h2>}
      <div className={liste.length === 1 ? "oneri-serit tek" : "oneri-serit"}>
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
    </section>
  );
}
