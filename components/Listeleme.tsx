"use client";
import { useState, type ReactNode } from "react";
import type { Urun } from "../lib/veri";
import { useKatalog } from "../lib/katalog";
import KonumSecimi from "./KonumSecimi";
import Ikon from "./Ikon";
import { useYorumlar } from "./AnaEkler";
import { bosFiltre, fiyatAraliklari, filtrele, kategoriAdi, kategoridekiler, type Filtre, type Siralama } from "../lib/filtre";

const SAYFA = 8; // Bir seferde gösterilen ürün sayısı

export default function Listeleme({ etiket, onKategori, onAna, kart, mahalleId, onMahalle }: {
  mahalleId: number; onMahalle: (id: number) => void; etiket: string; onKategori: (e: string) => void; onAna: () => void; kart: (u: Urun) => ReactNode;
}) {
  const { urunler, mahalleler, ayar, kategoriler } = useKatalog();
  const mahalle = mahalleler.find((m) => m.id === mahalleId);
  const [adresAcik, setAdresAcik] = useState(false);
  const [filtreAcik, setFiltreAcik] = useState(true);
  const [tekli, setTekli] = useState(false);
  const [kopyalandi, setKopyalandi] = useState(false);
  const [f, setF] = useState<Filtre>(bosFiltre);
  const [adet, setAdet] = useState(SAYFA);
  const degistir = (y: Partial<Filtre>) => { setF({ ...f, ...y }); setAdet(SAYFA); };

  const hepsi = kategoridekiler(urunler, etiket);
  const yorumlar = useYorumlar();
  const puan: Record<string, number> = {};
  [...new Set(yorumlar.map((y) => y.urun_kodu))].forEach((kod) => { const l = yorumlar.filter((y) => y.urun_kodu === kod); puan[kod] = l.reduce((t, y) => t + y.puan, 0) / l.length; });
  const sonuc = filtrele(hepsi, f, puan);
  const renkler = [...new Set(hepsi.map((u) => u.renk_adi).filter(Boolean))].sort((a, b) => a!.localeCompare(b!, "tr"));
  const turler = [...new Set(hepsi.map((u) => u.tur))].sort((a, b) => a.localeCompare(b, "tr"));
  const filtreli = Boolean(f.tur || f.renk || f.fiyat || f.indirimli);

  return (
    <section className="kap liste">
      {ayar.kampanya_kodu && (
        <div className="kampanya-serit">
          <span>{ayar.kampanya_yazi}</span>
          <button onClick={() => navigator.clipboard?.writeText(ayar.kampanya_kodu).then(() => setKopyalandi(true)).catch(() => {})}>{ayar.kampanya_kodu} {kopyalandi ? "✓" : "⧉"}</button>
        </div>
      )}
      <p className="yol"><button onClick={onAna}>Anasayfa</button> › {kategoriAdi(etiket, kategoriler)}</p>
      <h1>{kategoriAdi(etiket, kategoriler)}</h1>
      <p className="sayi" role="status"><b>{sonuc.length}</b> ürün listeleniyor</p>

      <button className="adres-kutu" aria-expanded={adresAcik} onClick={() => setAdresAcik(!adresAcik)}>
        <Ikon ad="adres" /><span>{mahalle ? `${mahalle.ad}, ${mahalle.ilce}` : "Teslimat mahallenizi seçin"}</span><Ikon ad="ileri" />
      </button>
      {adresAcik && <KonumSecimi mahalleId={mahalleId} onSec={(id) => { onMahalle(id); if (id) setAdresAcik(false); }} />}

      <div className="arac-cubugu">
        <button aria-pressed={filtreAcik} onClick={() => setFiltreAcik(!filtreAcik)}>Filtreler{filtreli ? " •" : ""}</button>
        <div>
          <button aria-pressed={!tekli} aria-label="İkili görünüm" onClick={() => setTekli(false)}><Ikon ad="panel" /></button>
          <button aria-pressed={tekli} aria-label="Tekli görünüm" onClick={() => setTekli(true)}><i /></button>
        </div>
        <select aria-label="Sıralama" value={f.sirala} onChange={(e) => degistir({ sirala: e.target.value as Siralama })}>
          <option value="onerilen">Sırala</option>
          <option value="ucuz">En düşük fiyat</option>
          <option value="pahali">En yüksek fiyat</option>
          <option value="coksatan">Çok satanlar</option>
          <option value="puan">En yüksek puan</option>
          <option value="yeni">Yeni ürünler</option>
        </select>
      </div>

      {filtreAcik && (
        <div className="cipler">
          <select aria-label="Kategori" value={etiket} onChange={(e) => onKategori(e.target.value)}>
            <option value="tum">Tüm ürünler</option>
            {kategoriler.map((b) => <option key={b.etiket} value={b.etiket}>{b.baslik || b.ad}</option>)}
          </select>
          <select aria-label="Çiçek türü" value={f.tur} onChange={(e) => degistir({ tur: e.target.value })}>
            <option value="">Çiçek türü</option>
            {turler.map((t) => <option key={t}>{t}</option>)}
          </select>
          {renkler.length > 0 && <select aria-label="Renk" value={f.renk} onChange={(e) => degistir({ renk: e.target.value })}>
            <option value="">Renk</option>
            {renkler.map((x) => <option key={x}>{x}</option>)}
          </select>}
          <select aria-label="Fiyat aralığı" value={f.fiyat} onChange={(e) => degistir({ fiyat: e.target.value })}>
            <option value="">Fiyat</option>
            {fiyatAraliklari.map((a) => <option key={a.id} value={a.id}>{a.ad}</option>)}
          </select>
          <button aria-pressed={f.indirimli} onClick={() => degistir({ indirimli: !f.indirimli })}>İndirimli</button>
          {filtreli && <button onClick={() => degistir({ tur: "", renk: "", fiyat: "", indirimli: false })}>Temizle ✕</button>}
        </div>
      )}

      {sonuc.length ? <div className={tekli ? "izgara tekli" : "izgara"}>{sonuc.slice(0, adet).map(kart)}</div> : <p>Bu seçimlere uyan ürün yok.</p>}
      {sonuc.length > adet && <button className="buton daha" onClick={() => setAdet(adet + SAYFA)}>Daha fazla göster</button>}
    </section>
  );
}
