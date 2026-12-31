"use client";
import { useState } from "react";
import type { Kategori } from "../lib/site";
import { cocuklar, gorselBoylari, menuOku } from "../lib/menu";

// Bilgisayardaki üst menü. Alt kategorisi olanın üstüne gelince pencere açılır, olmayanda açılmaz.
export default function MegaMenu({ kategoriler, deger, listeAc }: { kategoriler: Kategori[]; deger?: string; listeAc: (etiket: string) => void }) {
  const menu = menuOku(deger);
  const [acik, setAcik] = useState("");
  const [grup, setGrup] = useState("");
  const gorunen = kategoriler.filter((k) => k.menude);
  const altlari = (e: string) => cocuklar(gorunen, menu.baba, e);
  const ana = gorunen.filter((k) => !menu.baba[k.etiket]);

  const gruplar = acik ? altlari(acik) : [];
  const gruplu = gruplar.some((g) => altlari(g.etiket).length > 0);
  const secili = gruplar.find((g) => g.etiket === grup) ?? gruplar.find((g) => altlari(g.etiket).length > 0);
  const baglantilar = gruplu ? (secili ? altlari(secili.etiket) : []) : gruplar;
  const hedef = gruplu ? secili?.etiket ?? acik : acik;
  const gorseller = (menu.gorsel[acik] ?? []).filter((g) => g.gorsel);
  const boy = gorselBoylari[menu.boy[acik]] ?? gorselBoylari.dikey;

  const goster = (e: string) => { setAcik(altlari(e).length ? e : ""); setGrup(""); };
  const git = (e: string) => { setAcik(""); listeAc(e); };

  return (
    <div className="pc-menu" onMouseLeave={() => setAcik("")} onKeyDown={(e) => { if (e.key === "Escape") setAcik(""); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAcik(""); }}>
      <nav className="pc-kategoriler" aria-label="Kategoriler">
        {ana.map((k) => (
          <button key={k.etiket} className={acik === k.etiket ? "secili" : undefined} aria-expanded={altlari(k.etiket).length ? acik === k.etiket : undefined}
            onMouseEnter={() => goster(k.etiket)} onFocus={() => goster(k.etiket)} onClick={() => git(k.etiket)}>{k.ad}</button>
        ))}
      </nav>
      {acik && gruplar.length > 0 && (
        <div className="mega">
          {gruplu && (
            <ul className="mega-grup">
              <li><button onClick={() => git(acik)} onMouseEnter={() => setGrup("")}>Tüm Ürünleri Gör <i>›</i></button></li>
              {gruplar.map((g) => (
                <li key={g.etiket}>
                  <button className={secili?.etiket === g.etiket ? "secili" : undefined} onMouseEnter={() => setGrup(g.etiket)} onFocus={() => setGrup(g.etiket)} onClick={() => git(g.etiket)}>
                    {g.ad} {altlari(g.etiket).length > 0 && <i>›</i>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ul className="mega-bag">
            <li><button className="hepsi" onClick={() => git(hedef)}>Tüm Ürünleri Gör →</button></li>
            {baglantilar.map((b) => <li key={b.etiket}><button onClick={() => git(b.etiket)}>{b.ad}</button></li>)}
          </ul>
          <div className="mega-gorseller">
            {gorseller.map((g, i) => (
              <button key={i} style={{ aspectRatio: `${boy.en} / ${boy.boy}` }} onClick={() => git(g.kategori || acik)}>
                <img src={g.gorsel} alt="" loading="lazy" />
                <span>{g.baslik && <b>{g.baslik}</b>}<em>{g.dugme || "Hemen İncele"}</em></span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
