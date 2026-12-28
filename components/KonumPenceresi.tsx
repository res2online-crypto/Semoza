"use client";
import { useState } from "react";
import { useKatalog } from "../lib/katalog";
import KonumSecimi from "./KonumSecimi";

// İlçe ve mahalle yalnızca bu pencereden seçilir: ilk girişte kendiliğinden, sonra "Değiştir" ile açılır.
export default function KonumPenceresi({ mahalleId, onSec, onKapat }: { mahalleId: number; onSec: (id: number) => void; onKapat: () => void }) {
  const { mahalleler } = useKatalog();
  const [secim, setSecim] = useState(mahalleId);
  return (
    <div className="pencere-arka konum-arka">
      <div className="pencere" role="dialog" aria-modal="true" aria-label="Teslimat adresi seçimi">
        <h2>📍 Çiçeğiniz nereye gidecek?</h2>
        <p className="kucuk">Gaziantep’te teslimat yapılacak ilçe ve mahalleyi seçin, size uygun ürünleri ve saatleri gösterelim.</p>
        {mahalleler.length ? <KonumSecimi mahalleId={secim} onSec={setSecim} /> : <p>Yükleniyor…</p>}
        <button className="buton sepete" disabled={!secim} onClick={() => { onSec(secim); onKapat(); }}>Çiçekleri göster</button>
        <button className="gec" onClick={onKapat}>Şimdi değil</button>
      </div>
    </div>
  );
}
