"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import type { Kap } from "../lib/veri";

const zeminler = ["pembe", "yesil", "seftali", "lila"];
const simgeler = [["🎂", "Doğum günü", "dogum"], ["💞", "Sevgiliye", "gul"], ["🌿", "Ev ve ofis", "orkide"], ["🎊", "Açılış, kutlama", "celenk"], ["💐", "İçimden geldi", "coksatan"]] as const;

// Anasayfanın görsel bölümü: resimli afişler, Hatırlatıcı ve Hediye Bulucu kartları.
// Yazılar ve görseller yönetim panelindeki "Ana sayfa yazıları"ndan gelir.
export default function Vitrin({ ayar, gorsel, listeAc, onHatirlatici }: {
  ayar: Record<string, string>; gorsel: (foto: string, kap: Kap, renk: string) => ReactNode;
  listeAc: (etiket: string) => void; onHatirlatici: () => void;
}) {
  const [bulucu, setBulucu] = useState(false);
  const afis = (anahtar: string, ust: string, baslik: string, alt: string, hedef: string, foto: string, kap: Kap, renk: string, zemin: string) => {
    // Hazır tasarım yüklendiyse olduğu gibi gösterilir: kırpılmaz, üstüne yazı eklenmez.
    const dar = ayar[`${anahtar}_hazir`], genis = ayar[`${anahtar}_hazir_genis`];
    if (dar || genis) return (
      <button key={anahtar} className="vitrin-hazir" onClick={() => listeAc(hedef || "tum")}>
        <picture>
          <source media="(min-width:700px)" srcSet={genis || dar} />
          <img src={dar || genis} alt={baslik || "Kampanya"} />
        </picture>
      </button>
    );
    // Panelden seçilen renkler; boş olanlarda hazır renk kalır.
    const [zr, yr, dr, dy] = ["zemin_renk", "yazi_renk", "dugme_renk", "dugme_yazi"].map((x) => ayar[`${anahtar}_${x}`] || undefined);
    const dugme: CSSProperties = { background: dr, borderColor: dr, color: dy };
    return baslik ? (
    <button key={anahtar} className={`vitrin-afis ${zemin}`} style={{ background: zr, color: yr, ...(dr ? { "--halka": dr } : {}) } as CSSProperties} onClick={() => listeAc(hedef)}>
      <span className="yazi">
        {ust && <small style={dugme}>{ust}</small>}
        <strong>{baslik}</strong>
        <em style={dugme}>{alt}</em>
      </span>
      <span className={foto ? "resim foto" : "resim"}>{gorsel(foto, kap, renk)}</span>
    </button>
    ) : null;
  };
  const kartlar = ([[1, "vazo", "#f0a24a"], [2, "orkide", "#9a55a8"], [3, "kutu", "#b81f36"]] as const)
    .map(([n, kap, renk]) => afis(`kart${n}`, ayar[`kart${n}_ust`], ayar[`kart${n}_baslik`], "AYNI GÜN TESLİMAT", ayar[`kart${n}_kategori`], ayar[`kart${n}_gorsel`], kap, renk, zeminler[n % zeminler.length]));

  return (
    <div className="kap vitrin">
      {afis("afis", "", ayar.afis_baslik, "AYNI GÜN TESLİMAT", ayar.afis_kategori, ayar.afis_gorsel, "buket", "#d6486a", "pembe")}
      <div className="vitrin-kisayol">
        <button className="yesil" onClick={onHatirlatici}><i>📅</i><span><b>Hatırlatıcı</b><small>Özel gün ekle ›</small></span></button>
        <button className="seftali" aria-expanded={bulucu} onClick={() => setBulucu(!bulucu)}><i>🎁</i><span><b>Hediye Bulucu</b><small>Hediyeni bul ›</small></span></button>
      </div>
      {bulucu && (
        <div className="bulucu" role="group" aria-label="Hediye bulucu">
          <p><b>Ne için gönderiyorsunuz?</b></p>
          {simgeler.map(([i, ad, etiket]) => <button key={ad} onClick={() => listeAc(etiket === "dogum" ? ayar.dogum_kategori : etiket)}><i>{i}</i>{ad}</button>)}
        </div>
      )}
      {kartlar}
      {afis("dogum", "Kutlama", ayar.dogum_baslik, (ayar.dogum_dugme || "").toLocaleUpperCase("tr"), ayar.dogum_kategori, ayar.dogum_gorsel, "buket", "#f6c9d3", "lila")}
    </div>
  );
}
