"use client";
import { useEffect, useState } from "react";
import { bildirimAc, bildirimDestegi, bildirimYenile, type Uygulama } from "../lib/bildirim";
import { yerelOku, yerelYaz } from "../lib/yerel";

const metin: Record<Uygulama, [string, string]> = {
  magaza: ["Bildirimleri açın", "Siparişinizin durumunu, çiçeğinizin fotoğraf onayını ve özel gün hatırlatmalarını kaçırmayın."],
  panel: ["Yeni siparişi kaçırmayın", "Sipariş gelince telefonunuz haber versin."],
  kurye: ["Yeni teslimatı kaçırmayın", "Size teslimat atanınca telefonunuz haber versin."],
};

// Uygulama açılır açılmaz sorulur. Telefon izin penceresini ancak bir dokunuşla gösterdiği için önce bu ekran çıkar.
export default function BildirimSor({ uygulama, uyeId }: { uygulama: Uygulama; uyeId?: string }) {
  const [goster, setGoster] = useState(false);
  const [kampanya, setKampanya] = useState(false);
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const anahtar = `semoza-bildirim-sonra-${uygulama}`;
  useEffect(() => {
    if (!bildirimDestegi()) return;
    if (Notification.permission === "granted") { bildirimYenile(uygulama).catch(() => {}); return; }
    // Mağazada yalnızca ana ekrana eklenmiş uygulamada sorulur; siteyi gezen ziyaretçi rahatsız edilmez.
    const kurulu = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    if (Notification.permission !== "default" || (uygulama === "magaza" && !kurulu)) return;
    setGoster(Date.now() > yerelOku(anahtar, 0));
  }, [uygulama, uyeId, anahtar]);
  if (!goster) return null;
  const sonra = () => { yerelYaz(anahtar, Date.now() + (uygulama === "magaza" ? 3 : 0.5) * 86400000); setGoster(false); };
  async function ac() {
    setMesgul(true);
    const sorun = await bildirimAc(uygulama, kampanya);
    setMesgul(false);
    if (!sorun) return setGoster(false);
    setHata(sorun);
  }
  return (
    <div className="bildirim-sor" role="dialog" aria-modal="true" aria-labelledby="bildirim-sor-baslik">
      <div>
        <span aria-hidden="true">🔔</span>
        <h2 id="bildirim-sor-baslik">{metin[uygulama][0]}</h2>
        <p>{uygulama === "magaza" && !uyeId ? "İndirim ve kampanya haberi için aşağıdaki kutuyu işaretleyin. Sipariş durumu bildirimleri için üye girişi yapmanız yeterli." : metin[uygulama][1]}</p>
        {uygulama === "magaza" && <label className="onay"><input type="checkbox" checked={kampanya} onChange={(e) => setKampanya(e.target.checked)} /> İndirim ve kampanyaları da bildirin</label>}
        {hata && <p className="hata">{hata}</p>}
        <button className="buton sepete" disabled={mesgul} onClick={ac}>Bildirimleri aç</button>
        <button className="ince sepete" onClick={sonra}>Şimdi değil</button>
      </div>
    </div>
  );
}
