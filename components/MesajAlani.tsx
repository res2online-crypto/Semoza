"use client";
import { useState } from "react";
import { duzelt, kartaSigar } from "../lib/metin";

// Kart yazısı kutusu: karakter sayacı, karta sığma uyarısı ve yazım denetimi.
export default function MesajAlani({ name, deger, ilk = "", onDegis, enCok, satir = 3, ornek, etiket }: {
  name?: string; deger?: string; ilk?: string; onDegis?: (m: string) => void; enCok: number; satir?: number; ornek?: string; etiket?: string;
}) {
  const [ic, setIc] = useState(ilk);
  const metin = deger ?? ic;
  const yaz = (m: string) => { setIc(m); onDegis?.(m); };
  const oneri = duzelt(metin);
  return (
    <div className="mesaj-alani">
      <textarea name={name} rows={satir} maxLength={enCok} value={metin} onChange={(e) => yaz(e.target.value)} placeholder={ornek} aria-label={etiket} lang="tr" spellCheck />
      {metin && (
        <p className="mesaj-sayac">
          <span className={kartaSigar(metin) ? "sigar" : "sigmaz"}>{kartaSigar(metin) ? "✓ Karta sığıyor" : "⚠ Satır sayısı fazla, kartta kesilebilir"}</span>
          <span>{metin.length} / {enCok}</span>
        </p>
      )}
      {metin.trim() && oneri.degisen.length > 0 && (
        <div className="mesaj-oneri" role="status">
          <span>Yazım önerisi: {oneri.degisen.slice(0, 3).join(", ")}</span>
          <button type="button" onClick={() => yaz(oneri.metin.slice(0, enCok))}>Düzelt</button>
        </div>
      )}
    </div>
  );
}
