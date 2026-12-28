"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "../lib/supabase";
import { bugun, tarihYazisi } from "../lib/teslimat";
import { durumAdlari } from "./Takip";
import { PanelGiris } from "./Yonetim";
import Kurye from "./Kurye";

type Is = { token: string; no: string; durum: string; alici: string; mahalle: string; ilce: string; tarih: string; saat: string; bana: boolean };

// Ayrı kurye adresi: giriş ve günün teslimat listesi.
export default function KuryeEkrani({ uyeId, onCikis }: { uyeId?: string; onCikis: () => void }) {
  const [liste, setListe] = useState<Is[] | null>(null);
  const [hata, setHata] = useState("");
  const [acik, setAcik] = useState("");

  const yukle = useCallback(async () => {
    const { data, error } = await sb().rpc("kurye_listem");
    if (error) setHata(error.code === "P0001" ? error.message : "Liste alınamadı. İnterneti kontrol edin.");
    else { setHata(""); setListe(data as Is[]); }
  }, []);
  useEffect(() => {
    setListe(null); setAcik(""); setHata("");
    if (!uyeId) return;
    yukle();
    const z = setInterval(() => { if (!document.hidden) yukle(); }, 30000);
    return () => clearInterval(z);
  }, [uyeId, yukle]);

  if (!uyeId) return <main className="kap hesap"><h1>Semoza Kurye</h1><p>Kurye hesabınızla giriş yapın.</p><PanelGiris /></main>;
  if (acik) return <Kurye token={acik} sahiplen onGeri={() => { setAcik(""); yukle(); }} />;

  const bekleyen = liste?.filter((x) => x.durum !== "teslim_edildi") ?? [];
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
      {!liste && !hata && <p>Yükleniyor…</p>}
      {liste && !bekleyen.length && <p>Şu an bekleyen teslimat yok.</p>}
      {bekleyen.map(kart)}
      {biten.length > 0 && <><h2>Bugün teslim ettikleriniz ({biten.length})</h2>{biten.map(kart)}</>}
      <p className="dugmeler">
        <button className="ince" onClick={yukle}>Yenile</button>
        <button className="ince" onClick={onCikis}>Çıkış yap</button>
      </p>
    </main>
  );
}
