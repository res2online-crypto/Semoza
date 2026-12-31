"use client";
import Logo from "./Logo";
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
  const [redAcik, setRed] = useState(false);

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

  const marka = <p className="onay-marka"><Logo simge={false} magaza /></p>;
  if (!b) return <main className="kap hesap onay-sayfa">{marka}<p>{hata || "Yükleniyor…"}</p></main>;
  const bekliyor = b.durum === "bekliyor" && !b.kapali;
  const sure = `${Math.floor(kalan / 60)}:${String(kalan % 60).padStart(2, "0")}`;
  return (
    <main className="kap hesap onay-sayfa">
      {marka}
      <h1>Çiçeğiniz hazır</h1>
      <p className="kod">{b.no} · {b.urunler.join(", ")}</p>
      <figure>
        <img src={b.foto} alt="Hazırlanan ürününüz" />
        {bekliyor && (
          <div className="sayac" role="timer" aria-label={`Kalan süre ${sure}`}>
            <svg viewBox="0 0 80 80" aria-hidden="true">
              <circle cx="40" cy="40" r="34" />
              <circle cx="40" cy="40" r="34" pathLength="100" strokeDasharray={`${Math.min(100, (kalan / 900) * 100)} 100`} />
            </svg>
            <b>{sure}</b>
          </div>
        )}
      </figure>
      {bekliyor && (<>
        <p className="sayac-yazi">Yola çıkmadan önce son söz sizin. Süre dolarsa onaylanmış sayılır.</p>
        {redAcik && (
          <div className="red-kutu">
            <label>Neyi değiştirelim?<input value={sebep} onChange={(e) => setSebep(e.target.value)} maxLength={200} placeholder="Örn. renk, kurdele" /></label>
            <button className="ince sepete" disabled={mesgul} onClick={() => cevapla(false)}>Reddi gönder</button>
          </div>
        )}
        <div className="onay-dugmeler">
          <button className="red" aria-expanded={redAcik} onClick={() => setRed(!redAcik)}>{redAcik ? "Vazgeç" : "Reddet"}</button>
          <button className="buton" disabled={mesgul} onClick={() => cevapla(true)}>Onaylıyorum</button>
        </div>
      </>)}
      {b.durum === "onaylandi" && <p className="form-bilgi">{b.otomatik ? "Süre dolduğu için ürün onaylandı." : "✓ Onayladınız. Teşekkürler, birazdan yola çıkacak."}</p>}
      {b.durum === "reddedildi" && <p className="form-bilgi">Reddettiniz. Ürününüzü yeniden hazırlayıp sizinle iletişime geçeceğiz.</p>}
      {hata && <p className="hata" role="status">{hata}</p>}
    </main>
  );
}
