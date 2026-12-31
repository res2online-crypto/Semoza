"use client";
import { useEffect, useState } from "react";
import type { Urun } from "../lib/veri";
import { useKatalog } from "../lib/katalog";
import { fiyati } from "../lib/urun";
import { tl } from "../lib/arama";
import { yerelOku, yerelYaz } from "../lib/yerel";
import Cizim from "./Cicek";

const ANAHTAR = "semoza-karsilastir";

// En çok 3 ürün yan yana karşılaştırılır; seçim yalnızca müşterinin telefonunda durur.
export default function Karsilastir({ urun, onMesaj }: { urun: Urun; onMesaj: (m: string) => void }) {
  const k = useKatalog();
  const [kodlar, setKodlar] = useState<string[]>([]);
  const [acik, setAcik] = useState(false);
  useEffect(() => { setKodlar(yerelOku<string[]>(ANAHTAR, [])); }, []);
  const yaz = (l: string[]) => { setKodlar(l); yerelYaz(ANAHTAR, l); };
  const liste = kodlar.map((kod) => k.urunler.find((u) => u.kod === kod)).filter(Boolean) as Urun[];
  const ekli = liste.some((u) => u.kod === urun.kod);

  return (
    <div className="karsilastir">
      <button type="button" className="ince sepete" onClick={() => {
        if (ekli) return yaz(kodlar.filter((x) => x !== urun.kod));
        if (liste.length >= 3) return onMesaj("En fazla 3 ürün karşılaştırılabilir.");
        yaz([...liste.map((u) => u.kod), urun.kod]);
        if (!liste.length) onMesaj("Eklendi. Başka bir ürünü de ekleyip karşılaştırın.");
      }}>{ekli ? "✓ Karşılaştırmada (çıkar)" : "⚖️ Karşılaştırmaya ekle"}</button>
      {liste.length > 1 && <button type="button" className="buton sepete" onClick={() => setAcik(true)}>Karşılaştır ({liste.length})</button>}
      {acik && liste.length > 1 && (
        <div className="karsilastir-pencere" role="dialog" aria-label="Ürün karşılaştırma">
          <div>
            <button type="button" className="ince" onClick={() => setAcik(false)}>Kapat</button>
            <table>
              <tbody>
                <tr><th />{liste.map((u) => <td key={u.kod}><a href={`/urun/${u.slug}`}>{u.fotograflar[0] ? <img src={u.fotograflar[0]} alt="" /> : <Cizim kap={u.kap} renk={u.renk} />}<b>{u.ad}</b></a></td>)}</tr>
                <tr><th>Fiyat</th>{liste.map((u) => <td key={u.kod}><b>{tl(fiyati(u))}</b></td>)}</tr>
                <tr><th>Çiçek</th>{liste.map((u) => <td key={u.kod}>{u.tur || "-"}</td>)}</tr>
                <tr><th>Stok</th>{liste.map((u) => <td key={u.kod}>{u.stok > 0 ? "Var" : "Tükendi"}</td>)}</tr>
                <tr><th>Hazırlık</th>{liste.map((u) => <td key={u.kod}>{u.hazirlik_gun ? `${u.hazirlik_gun} gün önceden` : "Aynı gün"}</td>)}</tr>
                <tr><th>Açıklama</th>{liste.map((u) => <td key={u.kod}><small>{(u.aciklama || "-").slice(0, 160)}</small></td>)}</tr>
                <tr><th />{liste.map((u) => <td key={u.kod}><button type="button" className="ince" onClick={() => yaz(kodlar.filter((x) => x !== u.kod))}>Çıkar</button></td>)}</tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
