"use client";
import { useState, type ReactNode } from "react";
import { bolumler, type Urun } from "../lib/veri";
import { useKatalog } from "../lib/katalog";
import { bosFiltre, fiyatAraliklari, filtrele, kategoriAdi, kategoridekiler, type Filtre, type Siralama } from "../lib/filtre";

const SAYFA = 8; // Bir seferde gösterilen ürün sayısı

export default function Listeleme({ etiket, onKategori, onAna, kart }: {
  etiket: string; onKategori: (e: string) => void; onAna: () => void; kart: (u: Urun) => ReactNode;
}) {
  const { urunler } = useKatalog();
  const [f, setF] = useState<Filtre>(bosFiltre);
  const [adet, setAdet] = useState(SAYFA);
  const degistir = (y: Partial<Filtre>) => { setF({ ...f, ...y }); setAdet(SAYFA); };

  const hepsi = kategoridekiler(urunler, etiket);
  const sonuc = filtrele(hepsi, f);
  const turler = [...new Set(hepsi.map((u) => u.tur))].sort((a, b) => a.localeCompare(b, "tr"));
  const filtreli = Boolean(f.tur || f.fiyat || f.indirimli);

  return (
    <section className="kap liste">
      <p className="yol"><button onClick={onAna}>Anasayfa</button> › {kategoriAdi(etiket)}</p>
      <h1>{kategoriAdi(etiket)}</h1>

      <div className="cipler">
        {[{ etiket: "tum", baslik: "Tümü" }, ...bolumler].map((b) => (
          <button key={b.etiket} aria-pressed={b.etiket === etiket} onClick={() => onKategori(b.etiket)}>{b.baslik}</button>
        ))}
      </div>

      <div className="filtreler">
        <select aria-label="Sıralama" value={f.sirala} onChange={(e) => degistir({ sirala: e.target.value as Siralama })}>
          <option value="onerilen">Sırala: Önerilen</option>
          <option value="ucuz">En düşük fiyat</option>
          <option value="pahali">En yüksek fiyat</option>
          <option value="coksatan">Çok satanlar</option>
          <option value="yeni">Yeni ürünler</option>
        </select>
        <select aria-label="Çiçek türü" value={f.tur} onChange={(e) => degistir({ tur: e.target.value })}>
          <option value="">Tüm çiçekler</option>
          {turler.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select aria-label="Fiyat aralığı" value={f.fiyat} onChange={(e) => degistir({ fiyat: e.target.value })}>
          <option value="">Tüm fiyatlar</option>
          {fiyatAraliklari.map((a) => <option key={a.id} value={a.id}>{a.ad}</option>)}
        </select>
        <label><input type="checkbox" checked={f.indirimli} onChange={(e) => degistir({ indirimli: e.target.checked })} /> İndirimli</label>
      </div>

      <p className="sayi" role="status">
        {sonuc.length} ürün
        {filtreli && <button onClick={() => degistir({ tur: "", fiyat: "", indirimli: false })}>Filtreleri temizle</button>}
      </p>

      {sonuc.length ? <div className="izgara">{sonuc.slice(0, adet).map(kart)}</div> : <p>Bu seçimlere uyan ürün yok.</p>}
      {sonuc.length > adet && <button className="buton daha" onClick={() => setAdet(adet + SAYFA)}>Daha fazla göster</button>}
    </section>
  );
}
