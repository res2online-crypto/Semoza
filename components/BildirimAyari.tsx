"use client";
import { useEffect, useState } from "react";
import { bildirimAc, bildirimDestegi, bildirimDurumu, bildirimElleKapat, type Uygulama } from "../lib/bildirim";

const anlatim: Record<Uygulama, string> = {
  magaza: "Sipariş durumunuz, ürün fotoğrafı onayı ve özel gün hatırlatmaları telefonunuza gelsin.",
  panel: "Yeni sipariş, teslim edilemeyen sipariş, reddedilen fotoğraf ve yeni yorum bildirimi gelsin.",
  kurye: "Size teslimat atanınca telefonunuza bildirim gelsin.",
};

export default function BildirimAyari({ uygulama }: { uygulama: Uygulama }) {
  const [destek, setDestek] = useState(true);
  const [acik, setAcik] = useState(false);
  const [kampanya, setKampanya] = useState(false);
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  useEffect(() => {
    if (!bildirimDestegi()) return setDestek(false);
    bildirimDurumu().then((d) => { setAcik(Boolean(d?.aktif)); setKampanya(Boolean(d?.kampanya)); }).catch(() => {});
  }, []);
  async function ac(k: boolean) {
    setMesgul(true); setHata("");
    const sorun = await bildirimAc(uygulama, k);
    setMesgul(false); setHata(sorun);
    if (!sorun) { setAcik(true); setKampanya(k); }
  }
  async function kapat() { await bildirimElleKapat(uygulama); setAcik(false); setKampanya(false); }
  return (
    <div className="bildirim-ayari">
      <p><b>Telefon bildirimleri: {acik ? "AÇIK" : "KAPALI"}</b></p>
      <p className="kucuk">{anlatim[uygulama]}</p>
      {!destek ? <p className="kucuk">iPhone’da önce Safari’de Paylaş, “Ana Ekrana Ekle” yapın; sonra uygulamayı ana ekrandan açıp buraya gelin.</p> : <>
        {uygulama === "magaza" && <label className="onay"><input type="checkbox" checked={kampanya} disabled={mesgul}
          onChange={(e) => (acik ? ac(e.target.checked) : setKampanya(e.target.checked))} /> Kampanya ve indirim bildirimleri de almak istiyorum</label>}
        <button className={acik ? "ince sepete" : "buton sepete"} disabled={mesgul} onClick={() => (acik ? kapat() : ac(kampanya))}>{acik ? "Bildirimleri kapat" : "Bildirimleri aç"}</button>
      </>}
      {hata && <p className="hata">{hata}</p>}
    </div>
  );
}
