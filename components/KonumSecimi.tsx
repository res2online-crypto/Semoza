"use client";
import { useEffect, useState } from "react";
import { useKatalog } from "../lib/katalog";
import { ilceler } from "../lib/veri";

// İlçe ve ona bağlı mahalle seçimi. Listede yalnızca teslimat yapılan mahalleler vardır.
export default function KonumSecimi({ mahalleId, onSec }: { mahalleId: number; onSec: (id: number) => void }) {
  const { mahalleler } = useKatalog();
  const secili = mahalleler.find((m) => m.id === mahalleId);
  const [ilce, setIlce] = useState("");
  useEffect(() => { if (secili) setIlce(secili.ilce); }, [secili]);

  return (
    <div className="konum">
      <select value={ilce} aria-label="Teslimat ilçesi" onChange={(e) => { setIlce(e.target.value); onSec(0); }}>
        <option value="">📍 İlçe seçin</option>
        {ilceler.map((i) => {
          const var_ = mahalleler.some((m) => m.ilce === i);
          return <option key={i} value={i} disabled={!var_}>{i}{var_ ? "" : " (teslimat yok)"}</option>;
        })}
      </select>
      <select value={secili?.id ?? ""} aria-label="Teslimat mahallesi" disabled={!ilce} onChange={(e) => onSec(Number(e.target.value))}>
        <option value="">Mahalle seçin</option>
        {mahalleler.filter((m) => m.ilce === ilce).map((m) => <option key={m.id} value={m.id}>{m.ad}</option>)}
      </select>
    </div>
  );
}
