"use client";
import { useCallback, useEffect, useState } from "react";
import { sb, hataMesaji } from "../lib/supabase";

type Bilgi = { no: string; foto: string; durum: "bekliyor" | "onaylandi" | "reddedildi"; otomatik: boolean; kalan: number | null; kapali: boolean; urunler: string[] };

// Müşterinin, hazırlanan ürünün fotoğrafını onayladığı sayfa.
export default function Onay({ token }: { token: string }) {
  const [b, setB] = useState<Bilgi | null>(null);
  const [kalan, setKalan] = useState(0);
  const [sebep, setSebep] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);

  const oku = useCallback(async () => {
    const { data, error } = await sb().rpc("onay_getir", { p_token: token });
    if (error || !data) return setHata("Onay sayfası bulunamadı. Bağlantıyı kontrol edin.");
    setB(data as Bilgi); setKalan((data as Bilgi).kalan ?? 0); setHata("");
  }, [token]);
  useEffect(() => {
    oku();
    const z = setInterval(() => { if (!document.hidden) oku(); }, 15000);
    return () => clearInterval(z);
  }, [oku]);
  useEffect(() => {
    if (b?.durum !== "bekliyor") return;
    const z = setInterval(() => setKalan((x) => Math.max(0, x - 1)), 1000);
    return () => clearInterval(z);
  }, [b?.durum]);

  async function cevapla(onay: boolean) {
    setMesgul(true);
    const { error } = await sb().rpc("onay_cevapla", { p_token: token, p_onay: onay, p_sebep: sebep });
    setMesgul(false);
    if (error) setHata(error.code === "P0001" ? error.message : hataMesaji(error));
    oku();
  }

  if (!b) return <main className="kap hesap"><h1>Semoza</h1><p>{hata || "Yükleniyor…"}</p></main>;
  return (
    <main className="kap hesap onay-sayfa">
      <h1>Siparişiniz hazır</h1>
      <p>{b.no}<br />{b.urunler.join(", ")}</p>
      <img src={b.foto} alt="Hazırlanan ürününüz" />
      {b.durum === "bekliyor" && !b.kapali && (<>
        <p><b>Kalan süre: {Math.floor(kalan / 60)}:{String(kalan % 60).padStart(2, "0")}</b><br />Süre dolarsa ürün onaylanmış sayılır.</p>
        <button className="buton sepete" disabled={mesgul} onClick={() => cevapla(true)}>Onaylıyorum</button>
        <label>Reddediyorsanız neyi değiştirelim?<input value={sebep} onChange={(e) => setSebep(e.target.value)} maxLength={200} /></label>
        <button className="ince sepete" disabled={mesgul} onClick={() => confirm("Ürün reddedilsin mi?") && cevapla(false)}>Reddediyorum</button>
      </>)}
      {b.durum === "onaylandi" && <p className="form-bilgi">{b.otomatik ? "Süre dolduğu için ürün onaylandı." : "Onayladınız. Teşekkürler."}</p>}
      {b.durum === "reddedildi" && <p className="form-bilgi">Reddettiniz. Ürününüzü yeniden hazırlayıp sizinle iletişime geçeceğiz.</p>}
      {hata && <p className="hata" role="status">{hata}</p>}
    </main>
  );
}
