"use client";
import { useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji, onizlemeMi } from "../lib/supabase";
import { tl } from "../lib/arama";
import { dilimYazisi, tarihYazisi } from "../lib/teslimat";

export const durumAdlari: Record<string, string> = {
  yeni: "Yeni sipariş", odeme_onaylandi: "Ödeme onaylandı", hazirlaniyor: "Hazırlanıyor",
  hazir: "Hazır", kuryede: "Kuryeye verildi", teslim_edildi: "Teslim edildi", iptal: "İptal edildi",
};

type Siparis = { no: string; durum: string; toplam: number; kalemler: { ad: string; adet: number; tarih: string; saat: string }[] };

const Kart = ({ s }: { s: Siparis }) => (
  <div className="sepet-satir">
    <div>
      <h2>{s.no}</h2>
      <p><b>{durumAdlari[s.durum] ?? s.durum}</b> · {tl(s.toplam)}</p>
      {s.kalemler.map((k, i) => <p key={i}>{k.ad} × {k.adet} · {tarihYazisi(k.tarih)}, {dilimYazisi(k.saat)}</p>)}
    </div>
  </div>
);

// Üyenin kendi siparişleri (veritabanı kuralı yalnızca kendisininkileri döndürür).
export function Siparislerim() {
  const [liste, setListe] = useState<Siparis[] | null>(null);
  const [hata, setHata] = useState("");
  useEffect(() => {
    sb().from("siparisler").select("no,durum,toplam,kalemler:siparis_kalemleri(ad,adet,tarih,saat)").order("olusturma", { ascending: false })
      .then(({ data, error }) => (error ? setHata("Siparişler yüklenemedi.") : setListe((data as Siparis[]) ?? [])));
  }, []);
  if (hata) return <p className="hata">{hata}</p>;
  if (!liste) return <p>Yükleniyor…</p>;
  return liste.length ? <>{liste.map((s) => <Kart key={s.no} s={s} />)}</> : <p>Henüz siparişiniz yok.</p>;
}

export default function Takip() {
  const [siparis, setSiparis] = useState<Siparis | null>(null);
  const [hata, setHata] = useState("");
  const [bekliyor, setBekliyor] = useState(false);

  async function ara(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (onizlemeMi()) return setHata("Bu önizlemede sipariş takibi çalışmaz.");
    setBekliyor(true); setHata(""); setSiparis(null);
    try {
      const { data, error } = await sb().rpc("siparis_sorgula", { p_no: v.no, p_telefon: v.telefon });
      if (error) setHata(hataMesaji(error));
      else if (!data) setHata("Bu numara ve telefonla sipariş bulunamadı.");
      else setSiparis(data as Siparis);
    } catch (x) {
      setHata(hataMesaji(x as Error));
    } finally { setBekliyor(false); }
  }

  return (
    <section className="kap hesap">
      <h1>Sipariş takibi</h1>
      <form onSubmit={ara}>
        <label>Sipariş numarası<input name="no" autoCapitalize="characters" autoCorrect="off" maxLength={20} required /></label>
        <label>Gönderen telefonu<input name="telefon" type="tel" maxLength={20} required /></label>
        <button className="buton" disabled={bekliyor}>Sorgula</button>
      </form>
      {hata && <p className="form-bilgi" role="status">{hata}</p>}
      {siparis && <Kart s={siparis} />}
    </section>
  );
}
