"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { sb } from "../lib/supabase";
import { bugun, tarihYazisi } from "../lib/teslimat";
import { durumAdlari } from "./Takip";
import { PanelGiris } from "./Yonetim";
import Kurye from "./Kurye";
import Okutucu from "./Okutucu";
import { siraOner, siraUygula } from "../lib/sira";
import { kuyruguBosalt } from "../lib/kuyruk";
import { yerelOku, yerelYaz } from "../lib/yerel";

type Bulunan = { token: string; no: string; durum: string; alici: string; mahalle: string; ilce: string };

// Kare kod okutma ekranı. Normal günde siparişi açar; özel günde tek dokunuşla teslim eder ve sıradakine geçer.
function Okutma({ onAc, onKapat }: { onAc: (token: string) => void; onKapat: () => void }) {
  const [bulunan, setBulunan] = useState<Bulunan | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [sayi, setSayi] = useState(0);
  const [mesgul, setMesgul] = useState(false);
  const son = useRef("");

  async function ara(kod: string) {
    const no = kod.trim().toUpperCase();
    if (!no || no === son.current) return;
    son.current = no;
    setMesgul(true); setMesaj("");
    const [{ data, error }, ayar] = await Promise.all([sb().rpc("kurye_bul", { p_no: no }), sb().from("ayarlar").select("deger").eq("anahtar", "ozel_gun").maybeSingle()]);
    setMesgul(false);
    if (error) {
      setTimeout(() => (son.current = ""), 4000); // aynı kod yeniden denenebilsin
      return setMesaj(error.code === "P0001" ? error.message : "Sorgulanamadı. İnterneti kontrol edip tekrar okutun.");
    }
    const b = data as Bulunan;
    if ((ayar.data as { deger?: string } | null)?.deger !== "acik") return onAc(b.token);
    setBulunan(b);
  }
  async function teslim() {
    setMesgul(true);
    const { error } = await sb().rpc("kurye_hizli_teslim", { p_no: bulunan!.no });
    setMesgul(false);
    if (error) return setMesaj(error.code === "P0001" ? error.message : "Kaydedilemedi. Tekrar deneyin.");
    setSayi((n) => n + 1);
    setMesaj(`✓ ${bulunan!.no} teslim edildi. Sıradakini okutun.`);
    setBulunan(null);
  }

  return (
    <main className="kap hesap">
      <button className="ince" onClick={onKapat}>‹ Listeye dön</button>
      <h1>Kare kod okut</h1>
      <Okutucu onKod={ara} dur={Boolean(bulunan) || mesgul} />
      {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
      {bulunan && (
        <div className="kurye-kart">
          <strong>{bulunan.mahalle}, {bulunan.ilce}</strong>
          <span>{bulunan.alici} · {bulunan.no}</span>
          <button className="buton sepete" disabled={mesgul} onClick={teslim}>Teslim ettim</button>
          <button className="ince sepete" onClick={() => { setBulunan(null); son.current = ""; }}>Vazgeç</button>
        </div>
      )}
      {sayi > 0 && <p><b>{sayi}</b> sipariş teslim ettiniz.</p>}
      <form onSubmit={(e) => { e.preventDefault(); son.current = ""; ara(String(new FormData(e.currentTarget).get("no"))); e.currentTarget.reset(); }}>
        <label>Kod okunmazsa sipariş numarasını yazın<input name="no" placeholder="SMZ-…" autoCapitalize="characters" /></label>
        <button className="ince">Bul</button>
      </form>
    </main>
  );
}

type Is = { token: string; no: string; durum: string; alici: string; mahalle: string; ilce: string; tarih: string; saat: string; bana: boolean; lat?: number | null; lng?: number | null };

// Ayrı kurye adresi: giriş ve günün teslimat listesi.
export default function KuryeEkrani({ uyeId, onCikis }: { uyeId?: string; onCikis: () => void }) {
  const [liste, setListe] = useState<Is[] | null>(null);
  const [hata, setHata] = useState("");
  const [acik, setAcik] = useState("");
  const [okut, setOkut] = useState(false);

  const [sira, setSira] = useState<string[]>([]);
  const [bekleyenFoto, setBekleyenFoto] = useState(0);
  useEffect(() => { setSira(yerelOku<string[]>("semoza-kurye-sira", [])); }, []);
  const siraKaydet = (s: string[]) => { setSira(s); yerelYaz("semoza-kurye-sira", s); };

  // İnternet yoksa en son alınan liste telefondan gösterilir.
  const yukle = useCallback(async () => {
    setBekleyenFoto(await kuyruguBosalt());
    const { data, error } = await sb().rpc("kurye_listem");
    if (error?.code === "P0001") return setHata(error.message);
    if (error) {
      const kayitli = yerelOku<{ uye?: string; liste?: Is[] }>("semoza-kurye-liste", {});
      if (kayitli.uye === uyeId && kayitli.liste) setListe(kayitli.liste);
      return setHata("İnternet yok. Son alınan liste gösteriliyor.");
    }
    setHata(""); setListe(data as Is[]); yerelYaz("semoza-kurye-liste", { uye: uyeId, liste: data });
  }, [uyeId]);
  useEffect(() => { window.addEventListener("online", yukle); return () => window.removeEventListener("online", yukle); }, [yukle]);
  // Çıkışta müşteri bilgileri telefondan silinir.
  const cikis = () => {
    try { Object.keys(localStorage).filter((a) => a === "semoza-kurye-liste" || a.startsWith("semoza-gorev-")).forEach((a) => localStorage.removeItem(a)); } catch { /* yok sayılır */ }
    onCikis();
  };
  useEffect(() => {
    setListe(null); setAcik(""); setOkut(false); setHata("");
    if (!uyeId) return;
    yukle();
    const z = setInterval(() => { if (!document.hidden) yukle(); }, 30000);
    return () => clearInterval(z);
  }, [uyeId, yukle]);

  if (!uyeId) return <main className="kap hesap"><h1>Semoza Kurye</h1><p>Kurye hesabınızla giriş yapın.</p><PanelGiris kurye /></main>;
  if (acik) return <Kurye token={acik} sahiplen onGeri={() => { setAcik(""); yukle(); }} />;

  if (okut) return <Okutma onAc={(token) => { setOkut(false); setAcik(token); }} onKapat={() => { setOkut(false); yukle(); }} />;

  const bekleyen = siraUygula(liste?.filter((x) => x.durum !== "teslim_edildi") ?? [], sira);
  const tasi = (i: number, yon: number) => {
    const s = bekleyen.map((x) => x.token);
    [s[i], s[i + yon]] = [s[i + yon], s[i]];
    siraKaydet(s);
  };
  const biten = liste?.filter((x) => x.durum === "teslim_edildi") ?? [];
  const kart = (x: Is) => (
    <button className="kurye-kart" key={x.token} onClick={() => setAcik(x.token)} disabled={x.durum === "teslim_edildi"}>
      <span><b>{x.saat}</b>{x.tarih < bugun() && <em> · {tarihYazisi(x.tarih)} (gecikmiş)</em>}</span>
      <strong>{x.mahalle}, {x.ilce}</strong>
      <span>{x.alici} · {x.no}</span>
      <span className={`yp-rozet ${x.durum}`}>{durumAdlari[x.durum]}{x.bana && x.durum !== "teslim_edildi" ? " · sizde" : ""}</span>
    </button>
  );
  return (
    <main className="kap hesap">
      <h1>Bugünkü teslimatlar</h1>
      {hata && <p className="hata">{hata}</p>}
      {liste && <button className="buton sepete" onClick={() => setOkut(true)}>📷 Kare kod okut</button>}
      {!liste && !hata && <p>Yükleniyor…</p>}
      {liste && !bekleyen.length && <p>Şu an bekleyen teslimat yok.</p>}
      {bekleyenFoto > 0 && <p className="yp-uyari">{bekleyenFoto} teslim fotoğrafı internet bekliyor. Silinmez; bağlantı gelince gönderilir.</p>}
      {bekleyen.length > 1 && <button className="ince sepete" onClick={() => siraKaydet(siraOner(bekleyen).map((x) => x.token))}>Sırayı öner (saat ve yakınlığa göre)</button>}
      {bekleyen.map((x, i) => (
        <div key={x.token}>
          {kart(x)}
          {bekleyen.length > 1 && <p className="sira">
            <button className="ince" disabled={!i} onClick={() => tasi(i, -1)} aria-label="Yukarı al">▲</button>
            <button className="ince" disabled={i === bekleyen.length - 1} onClick={() => tasi(i, 1)} aria-label="Aşağı al">▼</button>
          </p>}
        </div>
      ))}
      {biten.length > 0 && <><h2>Bugün teslim ettikleriniz ({biten.length})</h2>{biten.map(kart)}</>}
      <p className="dugmeler">
        <button className="ince" onClick={yukle}>Yenile</button>
        <button className="ince" onClick={cikis}>Çıkış yap</button>
      </p>
    </main>
  );
}
