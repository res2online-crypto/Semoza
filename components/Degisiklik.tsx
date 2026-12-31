"use client";
import { useCallback, useEffect, useState } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import Logo from "./Logo";

type Bilgi = { no: string; foto: string; aciklama: string; durum: "bekliyor" | "onaylandi" | "reddedildi" | "iptal"; kapali: boolean; urunler: { ad: string; gorsel: string }[] };

// Müşterinin, üründeki çiçek/renk değişikliğini görerek onayladığı sayfa. Süre ve otomatik onay yoktur.
export default function Degisiklik({ token }: { token: string }) {
  const [b, setB] = useState<Bilgi | null>(null);
  const [not, setNot] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const oku = useCallback(async () => {
    const { data, error } = await sb().rpc("degisiklik_getir", { p_token: token });
    if (error || !data) return setHata("Onay sayfası bulunamadı. Bağlantıyı kontrol edin.");
    setB(data as Bilgi);
  }, [token]);
  useEffect(() => { oku(); }, [oku]);
  async function cevapla(onay: boolean) {
    setMesgul(true); setHata("");
    const { error } = await sb().rpc("degisiklik_cevapla", { p_token: token, p_onay: onay, p_not: not });
    setMesgul(false);
    if (error) setHata(error.code === "P0001" ? error.message : hataMesaji(error));
    oku();
  }
  return (
    <main className="kap onay-sayfa hediye-sayfa">
      <div className="onay-marka"><Logo magaza /></div>
      <div className="hediye-kart degisiklik">
        {!b ? <p>{hata || "Yükleniyor…"}</p> : (<>
          <h1>Onayınız gerekiyor</h1>
          <p><small>{b.no} · {b.urunler.map((u) => u.ad).join(", ")}</small></p>
          <p>{b.aciklama}</p>
          <figure><img src={b.foto} alt="Önerilen yeni tasarım" /><figcaption>Önerilen yeni tasarım</figcaption></figure>
          {b.urunler.some((u) => u.gorsel) && (
            <div className="degisiklik-ilk">
              {b.urunler.filter((u) => u.gorsel).map((u, i) => <figure key={i}><img src={u.gorsel} alt={u.ad} /><figcaption>Sipariş ettiğiniz</figcaption></figure>)}
            </div>
          )}
          {b.durum === "bekliyor" && !b.kapali ? (<>
            <p><b>Siz onaylamadan değişiklik yapılmaz.</b></p>
            <label>Notunuz (isteğe bağlı)<input value={not} onChange={(e) => setNot(e.target.value)} maxLength={200} placeholder="Örn. beyaz yerine pembe olsun" /></label>
            <button className="buton sepete" disabled={mesgul} onClick={() => cevapla(true)}>Bu tasarımı onaylıyorum</button>
            <button className="ince sepete" disabled={mesgul} onClick={() => cevapla(false)}>Onaylamıyorum</button>
          </>) : (
            <p className="form-bilgi">{b.durum === "onaylandi" ? "✓ Onayladınız. Teşekkür ederiz." : b.durum === "reddedildi" ? "Onaylamadınız. Sizinle iletişime geçeceğiz." : "Bu öneri artık geçerli değil."}</p>
          )}
          {hata && <p className="hata" role="status">{hata}</p>}
        </>)}
        <a className="ince sepete" href="/">Siteye git</a>
      </div>
    </main>
  );
}
