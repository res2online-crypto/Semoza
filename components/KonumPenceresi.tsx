"use client";
import { useState } from "react";
import { useKatalog } from "../lib/katalog";
import KonumSecimi from "./KonumSecimi";

// İlçe ve mahalle yalnızca bu pencereden seçilir: ilk girişte kendiliğinden, sonra "Değiştir" ile açılır.
export default function KonumPenceresi({ mahalleId, sayfa, onSec, onKapat }: { mahalleId: number; sayfa: string; onSec: (id: number) => void; onKapat: () => void }) {
  const { mahalleler } = useKatalog();
  const [secim, setSecim] = useState(mahalleId);
  // Ana sayfada çiçeklere yönlendirir; ürünü seçmiş müşteri için yalnızca siparişe devam eder.
  const ana = sayfa === "ana";
  return (
    <div className="pencere-arka konum-arka">
      <div className="pencere" role="dialog" aria-modal="true" aria-label="Teslimat adresi seçimi">
        <h2>📍 Çiçeğiniz nereye gidecek?</h2>
        <p className="kucuk">Gaziantep’te teslimat yapılacak ilçe ve mahalleyi seçin{ana ? ", size uygun ürünleri ve saatleri gösterelim" : sayfa === "urun" ? ", ardından teslimat gününü ve saatini belirleyin" : ""}.</p>
        {mahalleler.length ? <KonumSecimi mahalleId={secim} onSec={setSecim} /> : <p className="yukleniyor">Yükleniyor…</p>}
        <button className="buton sepete" disabled={!secim} onClick={() => { onSec(secim); onKapat(); }}>{ana ? "Çiçekleri göster" : "Devam et"}</button>
        <button className="gec" onClick={onKapat}>{ana ? "Şimdi değil" : "Vazgeç"}</button>
      </div>
    </div>
  );
}
