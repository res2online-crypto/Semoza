"use client";
import { useState } from "react";
import { hazirNotlar, notKime, notSebep, notTarz } from "../lib/notlar";

// Hediye mesajı kutusunun altındaki "Hazır notlar" ve "Yapay zekâ ile yaz" bölümleri.
export default function HediyeNotu({ onSec }: { onSec: (metin: string) => void }) {
  const [panel, setPanel] = useState<"" | "hazir" | "yz">("");
  const [grup, setGrup] = useState(0);
  const [secim, setSecim] = useState({ kime: notKime[0], sebep: notSebep[0], tarz: notTarz[0], ek: "" });
  const [sonuc, setSonuc] = useState("");
  const [hata, setHata] = useState("");
  const [bekle, setBekle] = useState(false);
  const sec = (metin: string) => { onSec(metin); setPanel(""); };

  async function yaz() {
    setBekle(true); setHata(""); setSonuc("");
    try {
      const r = await fetch("/api/not", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(secim) });
      const v = await r.json();
      if (v.not) setSonuc(v.not); else setHata(v.hata ?? "Not yazılamadı.");
    } catch { setHata("Yapay zekâya ulaşılamadı. Hazır notlardan seçebilirsiniz."); }
    setBekle(false);
  }

  const liste = (ad: "kime" | "sebep" | "tarz", baslik: string, secenekler: string[]) => (
    <label>{baslik}<select value={secim[ad]} onChange={(e) => setSecim({ ...secim, [ad]: e.target.value })}>{secenekler.map((s) => <option key={s}>{s}</option>)}</select></label>
  );

  return (
    <div className="hediye-notu">
      <div className="not-dugmeler">
        <button type="button" aria-expanded={panel === "hazir"} onClick={() => setPanel(panel === "hazir" ? "" : "hazir")}>📝 Hazır notlar</button>
        <button type="button" aria-expanded={panel === "yz"} onClick={() => setPanel(panel === "yz" ? "" : "yz")}>✨ Yapay zekâ ile yaz</button>
      </div>
      {panel === "hazir" && (
        <div className="not-panel">
          <div className="not-gruplar">{hazirNotlar.map(([simge, ad], i) => <button type="button" key={ad} aria-pressed={grup === i} onClick={() => setGrup(i)}>{simge} {ad}</button>)}</div>
          {hazirNotlar[grup][2].map((n) => <button type="button" className="not-kart" key={n} onClick={() => sec(n)}>{n}</button>)}
        </div>
      )}
      {panel === "yz" && (
        <div className="not-panel">
          {liste("kime", "Kime?", notKime)}
          {liste("sebep", "Ne için?", notSebep)}
          {liste("tarz", "Nasıl olsun?", notTarz)}
          <label>Eklemek istediğiniz ayrıntı (isteğe bağlı)<input value={secim.ek} maxLength={150} onChange={(e) => setSecim({ ...secim, ek: e.target.value })} placeholder="Örn. tanışmamızın 3. yılı" /></label>
          <button type="button" className="buton" disabled={bekle} onClick={yaz}>{bekle ? "Yazılıyor…" : sonuc ? "Başka bir not yaz" : "Notu yaz"}</button>
          {hata && <p className="form-bilgi" role="status">{hata}</p>}
          {sonuc && <div className="not-sonuc" role="status"><p>{sonuc}</p><button type="button" className="buton" onClick={() => sec(sonuc)}>Bu notu kullan</button></div>}
        </div>
      )}
    </div>
  );
}
