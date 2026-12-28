"use client";
import { useEffect, useRef, useState } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { durumAdlari } from "./Takip";
import { fotografKucult } from "../lib/kucult";
import { bekleyenEkle, teslimGonder, kuyruguBosalt } from "../lib/kuyruk";
import { yerelOku, yerelYaz } from "../lib/yerel";

type Gorev = { no: string; durum: string; alici_adi?: string; alici_telefon?: string; gonderen_telefon?: string; adres?: string; lat?: number | null; lng?: number | null; not?: string; once_ara?: boolean; kalemler?: string[] };

// Kuryenin telefonunda açılan sayfa. Konum yalnızca bu sayfa açıkken gönderilir.
export default function Kurye({ token, onGeri, sahiplen = false }: { token: string; onGeri?: () => void; sahiplen?: boolean }) {
  const [g, setG] = useState<Gorev | null>(null);
  const [bilgi, setBilgi] = useState("");
  const [sorun, setSorun] = useState("");
  const son = useRef(0);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [ozelGun, setOzelGun] = useState(false);

  const oku = async () => {
    const { data, error } = await sb().rpc("kurye_gorev", { p_token: token });
    const ayar = await sb().from("ayarlar").select("deger").eq("anahtar", "ozel_gun").maybeSingle();
    setOzelGun((ayar.data as { deger?: string } | null)?.deger === "acik");
    if (error && error.code !== "P0001") {
      const kayitli = yerelOku<Gorev | null>(`semoza-gorev-${token}`, null);
      if (kayitli) { setG(kayitli); return setBilgi("İnternet yok. Telefonda kayıtlı bilgiler gösteriliyor."); }
    }
    if (error || !data) setBilgi("Görev bulunamadı. Bağlantıyı kontrol edin.");
    else { setG(data as Gorev); if (sahiplen) yerelYaz(`semoza-gorev-${token}`, data); }
  };
  useEffect(() => { oku(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const guncelle = async (islem: string, lat: number | null = null, lng: number | null = null) => {
    if (sahiplen && islem === "yola") {
      const { error } = await sb().rpc("kurye_sahiplen", { p_token: token });
      if (error) return setBilgi(error.code === "P0001" ? error.message : hataMesaji(error));
    }
    const { error } = await sb().rpc("kurye_guncelle", { p_token: token, p_islem: islem, p_lat: lat, p_lng: lng, p_sorun: sorun });
    if (error) setBilgi(error.code === "P0001" ? error.message : hataMesaji(error));
    else if (islem !== "konum") { setBilgi(""); oku(); }
  };

  // Fotoğraf yüklenip kaydedilmeden sipariş teslim edilmiş sayılmaz.
  async function teslimEt(dosya?: File) {
    if (!dosya) return;
    setYukleniyor(true); setBilgi("");
    try {
      const kucuk = await fotografKucult(dosya);
      const kayit = { token, dosya: kucuk, tur: kucuk.type };
      const sonuc = await teslimGonder(kayit);
      if (sonuc === "baglanti") {
        try { await bekleyenEkle(kayit); } catch { return setBilgi("Fotoğraf gönderilemedi. İnterneti kontrol edip tekrar çekin."); }
        return setBilgi("İnternet yok: fotoğraf telefonda saklandı, bağlantı gelince gönderilecek. Listeye dönebilirsiniz.");
      }
      if (sonuc !== "tamam") return setBilgi(sonuc);
      await oku();
    } finally { setYukleniyor(false); }
  }

  async function fotosuzTeslim() {
    if (!confirm("Sipariş teslim edildi mi?")) return;
    const { error } = await sb().rpc("kurye_teslim", { p_token: token, p_foto: "" });
    if (error) setBilgi(error.code === "P0001" ? error.message : hataMesaji(error));
    oku();
  }

  useEffect(() => {
    const gelince = async () => { await kuyruguBosalt(); oku(); };
    window.addEventListener("online", gelince);
    return () => window.removeEventListener("online", gelince);
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const yolda = g?.durum === "kuryede";
  useEffect(() => {
    if (!yolda || !navigator.geolocation) return;
    let kilit: { release: () => Promise<void> } | undefined;
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof kilit> } }).wakeLock?.request("screen").then((k) => (kilit = k)).catch(() => {});
    const izle = navigator.geolocation.watchPosition(
      (p) => { if (Date.now() - son.current > 10000) { son.current = Date.now(); guncelle("konum", p.coords.latitude, p.coords.longitude); } },
      () => setBilgi("Konum izni kapalı. Ayarlar'dan Safari için konuma izin verin."),
      { enableHighAccuracy: true });
    return () => { navigator.geolocation.clearWatch(izle); kilit?.release().catch(() => {}); };
  }, [yolda]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!g) return <main className="kap hesap">{onGeri && <button className="ince" onClick={onGeri}>‹ Listeye dön</button>}<h1>Kurye</h1><p>{bilgi || "Yükleniyor…"}</p></main>;
  return (
    <main className="kap hesap">
      {onGeri && <button className="ince" onClick={onGeri}>‹ Listeye dön</button>}
      <h1>Teslimat {g.no}</h1>
      <p><b>{durumAdlari[g.durum]}</b></p>
      {g.adres && (<>
        <p>{g.alici_adi}<br />{g.adres}</p>
        {g.kalemler?.map((x) => <p key={x}>{x}</p>)}
        {g.not && <p>Satıcıya not: {g.not}</p>}
        {g.once_ara && <p className="hata">Gitmeden önce alıcıyı arayın.</p>}
        <p className="dugmeler">
          <a className="ince" href={`tel:${g.alici_telefon}`}>Alıcıyı ara</a>
          <a className="ince" href={`tel:${g.gonderen_telefon}`}>Göndericiyi ara</a>
          <a className="ince" href={`https://www.google.com/maps/dir/?api=1&destination=${g.lat ? `${g.lat},${g.lng}` : encodeURIComponent(g.adres + " Gaziantep")}`} target="_blank" rel="noreferrer">Yol tarifi</a>
        </p>
        {!yolda && g.durum !== "teslim_edilemedi" && <button className="buton sepete" onClick={() => guncelle("yola")}>Yola çıktım</button>}
        {yolda && <p className="form-bilgi">Konumunuz müşteriye gösteriliyor. Bu sayfa açık ve ekran açık kalmalı.</p>}
        {ozelGun && (yolda || g.durum === "teslim_edilemedi") && <button className="buton sepete" onClick={fotosuzTeslim}>Teslim ettim</button>}
        {!ozelGun && (yolda || g.durum === "teslim_edilemedi") && (
          <label className="buton sepete kamera">{yukleniyor ? "Kaydediliyor…" : "Teslim ettim: fotoğraf çek"}
            <input type="file" accept="image/*" capture="environment" disabled={yukleniyor} onChange={(e) => { teslimEt(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}
        <p className="dugmeler">{["Alıcı evde yok", "Adres yanlış", "Telefon kapalı", "Alıcı kabul etmedi"].map((x) => <button key={x} className="ince" aria-pressed={sorun === x} onClick={() => setSorun(x)}>{sorun === x ? "✓ " : ""}{x}</button>)}</p>
        <label>Teslim edilemediyse sebep<input value={sorun} onChange={(e) => setSorun(e.target.value)} maxLength={200} /></label>
        <button className="ince sepete" onClick={() => (sorun.trim() ? guncelle("basarisiz") : setBilgi("Önce sebebi yazın."))}>Teslim edilemedi</button>
      </>)}
      {bilgi && <p className="form-bilgi hata">{bilgi}</p>}
    </main>
  );
}
