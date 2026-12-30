"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji, onizlemeMi } from "../lib/supabase";

type Satir = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export const talepTurleri: Record<string, string> = { soru: "Soru", sikayet: "Şikâyet", oneri: "Öneri", iptal: "İptal talebi", degisiklik: "Sipariş değişikliği", hesap: "Hesap / kişisel veri silme" };
const durumlar: Record<string, string> = { yeni: "Yeni", inceleniyor: "İnceleniyor", cozuldu: "Çözüldü" };
const mesajı = (e: { code?: string; message: string }) => (e.code === "P0001" ? e.message : hataMesaji(e));

// Müşterinin soru, şikâyet, iptal veya değişiklik talebi
export function DestekFormu({ siparisNo = "", tur = "soru", telefon = "", turler = ["soru", "sikayet", "oneri"], gonderildi }: {
  siparisNo?: string; tur?: string; telefon?: string; turler?: string[]; gonderildi?: () => void;
}) {
  const [bilgi, setBilgi] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (onizlemeMi()) return setBilgi("Bu önizlemeden gönderilemez.");
    const form = e.currentTarget;
    setBekliyor(true); setBilgi("");
    const { error } = await sb().rpc("destek_ac", { p: Object.fromEntries(new FormData(form)) });
    setBekliyor(false);
    if (error) return setBilgi(mesajı(error));
    form.reset(); setBilgi("Talebiniz alındı. Sizinle iletişime geçeceğiz."); gonderildi?.();
  }
  return (
    <form onSubmit={gonder}>
      {turler.length > 1
        ? <label>Konu<select name="tur" defaultValue={tur}>{turler.map((t) => <option key={t} value={t}>{talepTurleri[t]}</option>)}</select></label>
        : <input type="hidden" name="tur" value={turler[0]} />}
      {siparisNo ? <input type="hidden" name="siparis_no" value={siparisNo} /> : <label>Sipariş numarası (varsa)<input name="siparis_no" maxLength={30} autoCapitalize="characters" /></label>}
      <label>Adınız soyadınız<input name="ad" autoComplete="name" minLength={2} maxLength={80} required /></label>
      <label>Telefonunuz<input name="telefon" type="tel" autoComplete="tel" minLength={10} maxLength={20} defaultValue={telefon} required /></label>
      <label>Mesajınız<textarea name="mesaj" rows={3} minLength={2} maxLength={1000} required /></label>
      <button className="buton" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Gönder"}</button>
      {bilgi && <p className="form-bilgi" role="status">{bilgi}</p>}
    </form>
  );
}

// Üyenin geçmiş talepleri ve gelen cevaplar
export function Taleplerim({ uyeId }: { uyeId: string }) {
  const [liste, setListe] = useState<Satir[]>([]);
  const yukle = useCallback(() => { sb().from("destek_talepleri").select("*").eq("kullanici_id", uyeId).order("id", { ascending: false }).then(({ data }) => setListe(data ?? [])); }, [uyeId]);
  useEffect(yukle, [yukle]);
  return (<>
    <h2>Yeni talep</h2>
    <DestekFormu gonderildi={yukle} />
    <h2>Taleplerim</h2>
    {!liste.length && <p className="bos">Henüz talebiniz yok.</p>}
    {liste.map((t) => (
      <div className="panel-satir" key={t.id}>
        <p><b>{talepTurleri[t.tur]}</b> · {durumlar[t.durum]}<br /><small>{new Date(t.olusturma).toLocaleDateString("tr-TR")}{t.siparis_no && ` · ${t.siparis_no}`}</small></p>
        <p className="satirli">{t.mesaj}</p>
        {t.cevap && <p className="form-bilgi satirli"><b>Dizayn Çiçek:</b> {t.cevap}</p>}
      </div>
    ))}
  </>);
}

export function TeslimatPuani({ no, telefon }: { no: string; telefon: string }) {
  const [puan, setPuan] = useState(0);
  const [bilgi, setBilgi] = useState("");
  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!puan) return setBilgi("Önce yıldız seçin.");
    const { error } = await sb().rpc("teslimat_puanla", { p_no: no, p_telefon: telefon, p_puan: puan, p_yorum: String(new FormData(e.currentTarget).get("yorum")) });
    setBilgi(error ? mesajı(error) : "Teşekkürler, teslimat puanınız kaydedildi.");
  }
  return (
    <form onSubmit={gonder}>
      <h3>Teslimatımızı puanlayın</h3>
      <p className="yildiz-sec">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n} yıldız`} aria-pressed={n <= puan} onClick={() => setPuan(n)}>{n <= puan ? "★" : "☆"}</button>)}</p>
      <label>Eklemek istedikleriniz<input name="yorum" maxLength={300} /></label>
      <button className="ince">Puanı gönder</button>
      {bilgi && <p className="form-bilgi" role="status">{bilgi}</p>}
    </form>
  );
}

// Yönetim paneli: gelen talepler
export function TalepPaneli() {
  const [liste, setListe] = useState<Satir[] | null>(null);
  const [suzgec, setSuzgec] = useState("acik");
  const [mesaj, setMesaj] = useState("");
  const yukle = useCallback(() => { sb().from("destek_talepleri").select("*").order("id", { ascending: false }).limit(300).then(({ data }) => setListe(data ?? [])); }, []);
  useEffect(yukle, [yukle]);
  if (!liste) return <p className="yukleniyor">Yükleniyor…</p>;
  const gorunen = liste.filter((t) => (suzgec === "acik" ? t.durum !== "cozuldu" : suzgec ? t.tur === suzgec : true));
  async function kaydet(e: FormEvent<HTMLFormElement>, id: number) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await sb().from("destek_talepleri").update({ cevap: String(f.get("cevap")), durum: String(f.get("durum")) }).eq("id", id);
    setMesaj(error ? "Kaydedilemedi. Tekrar deneyin." : "Kaydedildi."); yukle();
  }
  const wa = (tel: string, m: string) => `https://wa.me/${tel.replace(/\D/g, "").replace(/^0/, "90")}?text=${encodeURIComponent(m)}`;
  return (<>
    <p className="kucuk">İptal ve değişiklik talepleri siparişi kendiliğinden değiştirmez; siparişi açıp siz işlem yaparsınız. Cevap, üye müşterinin hesabında görünür; üye olmayana WhatsApp'tan gönderin.</p>
    <label>Göster<select value={suzgec} onChange={(e) => setSuzgec(e.target.value)}><option value="acik">Açık talepler</option><option value="">Tümü</option>{Object.entries(talepTurleri).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
    {!gorunen.length && <p className="bos">Talep yok.</p>}
    {gorunen.map((t) => (
      <div className="panel-satir" key={t.id}>
        <p><b>{talepTurleri[t.tur]}</b> · {durumlar[t.durum]}<br />{t.ad} · <a href={`tel:${t.telefon}`}>{t.telefon}</a><br /><small>{new Date(t.olusturma).toLocaleString("tr-TR")}{t.siparis_no && ` · ${t.siparis_no}`}</small></p>
        <p className="satirli">{t.mesaj}</p>
        <form key={t.durum + t.cevap} onSubmit={(e) => kaydet(e, t.id)}>
          <label>Cevabınız<textarea name="cevap" rows={2} maxLength={1000} defaultValue={t.cevap} /></label>
          <label>Durum<select name="durum" defaultValue={t.durum}>{Object.entries(durumlar).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <p className="dugmeler"><button className="ince">Kaydet</button>{t.cevap && <a className="ince" href={wa(t.telefon, `Dizayn Çiçek: ${t.cevap}`)} target="_blank" rel="noreferrer">Cevabı WhatsApp'tan gönder</a>}</p>
        </form>
      </div>
    ))}
  </>);
}

// Üyeye özel kuponlar
export function Kuponlarim() {
  const [liste, setListe] = useState<Satir[] | null>(null);
  useEffect(() => { sb().rpc("kuponlarim").then(({ data }) => setListe((data as Satir[]) ?? [])); }, []);
  if (!liste) return <p className="yukleniyor">Yükleniyor…</p>;
  return (<>
    {!liste.length && <p className="bos">Şu an size özel bir kupon yok. Kampanya kodlarını anasayfada görebilirsiniz.</p>}
    {liste.map((k) => <div className="panel-satir" key={k.kod}><p><b>{k.kod}</b> · {k.tip === "yuzde" ? `%${k.deger}` : `${k.deger} TL`} indirim<br /><small>{k.ad}{k.min_tutar > 0 && ` · en az ${k.min_tutar} TL alışverişte`}{k.bitis && ` · son gün ${new Date(k.bitis).toLocaleDateString("tr-TR")}`}</small></p></div>)}
  </>);
}
