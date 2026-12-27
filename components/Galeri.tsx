"use client";
import { useState } from "react";
import type { Urun } from "../lib/veri";
import Cizim from "./Cicek";

// Fotoğraf yoksa çizim gösterilir. Dokununca tam ekran, tekrar dokununca yakınlaştırır.
export default function Galeri({ urun }: { urun: Urun }) {
  const [sira, setSira] = useState(0);
  const [tam, setTam] = useState(false);
  const [yakin, setYakin] = useState(false);
  const gorseller = urun.fotograflar.length
    ? urun.fotograflar.map((adres, i) => <img key={i} src={adres} alt={`${urun.ad} ${i + 1}`} loading={i ? "lazy" : "eager"} />)
    : [{}, { yakin: true }, { sunum: true }].map((ek, i) => <Cizim key={i} kap={urun.kap} renk={urun.renk} {...ek} />);
  const secili = Math.min(sira, gorseller.length - 1);

  return (
    <div>
      <button className="buyuk-foto" onClick={() => setTam(true)} aria-label="Tam ekran görüntüle">{gorseller[secili]}</button>
      <div className="kucuk-fotolar">
        {gorseller.map((g, i) => <button key={i} aria-pressed={i === secili} aria-label={`Görsel ${i + 1}`} onClick={() => setSira(i)}>{g}</button>)}
      </div>
      {urun.video && <video className="urun-video" src={urun.video} controls playsInline preload="metadata" />}

      {tam && (
        <div className="tam-ekran" role="dialog" aria-label="Tam ekran görsel">
          <div className={yakin ? "tam-gorsel yakin" : "tam-gorsel"} onClick={() => setYakin(!yakin)}>{gorseller[secili]}</div>
          <p>{yakin ? "Kaydırarak gezin, uzaklaştırmak için dokunun" : "Yakınlaştırmak için dokunun"}</p>
          <div>
            <button onClick={() => { setSira((secili - 1 + gorseller.length) % gorseller.length); setYakin(false); }} aria-label="Önceki">‹</button>
            <button onClick={() => { setTam(false); setYakin(false); }}>Kapat</button>
            <button onClick={() => { setSira((secili + 1) % gorseller.length); setYakin(false); }} aria-label="Sonraki">›</button>
          </div>
        </div>
      )}
    </div>
  );
}
