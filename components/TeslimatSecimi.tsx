"use client";
import { useEffect, useState } from "react";
import { gunler, uygunDilimler } from "../lib/teslimat";

export default function TeslimatSecimi({ tarih, saat, onSec }: { tarih: string; saat: string; onSec: (tarih: string, saat: string) => void }) {
  // Günler telefonda hesaplanır; önceden hazırlanan sayfada tarih eskimesin.
  const [liste, setListe] = useState<ReturnType<typeof gunler>>([]);
  useEffect(() => setListe(gunler()), []);
  const dilimler = tarih ? uygunDilimler(tarih) : [];

  return (
    <fieldset>
      <legend>Teslimat günü ve saati</legend>
      <select value={tarih} onChange={(e) => onSec(e.target.value, "")} aria-label="Teslimat günü">
        <option value="">Gün seçin</option>
        {liste.map((g) => <option key={g.tarih} value={g.tarih} disabled={!g.uygun}>{g.yazi}{g.uygun ? "" : " (kapalı)"}</option>)}
      </select>
      {tarih && (
        <div className="secenekler saatler">
          {dilimler.map((d) => (
            <button key={d.kod} type="button" aria-pressed={saat === d.kod} onClick={() => onSec(tarih, d.kod)}>{d.bas}:00–{d.bit}:00</button>
          ))}
        </div>
      )}
    </fieldset>
  );
}
