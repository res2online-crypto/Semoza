"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { bugun, tarihYazisi } from "../lib/teslimat";

// Belirli bir güne (ör. 14 Şubat) ayrı sipariş sınırı. Satır yoksa genel günlük kapasite geçerlidir.
export default function GunKapasitesi() {
  const [liste, setListe] = useState<{ anahtar: string; deger: string }[]>([]);
  const [hata, setHata] = useState("");
  const yukle = useCallback(async () => {
    const { data } = await sb().from("ayarlar").select("anahtar,deger").like("anahtar", "kapasite_%").order("anahtar");
    setListe(data ?? []);
  }, []);
  useEffect(() => { yukle(); }, [yukle]);
  async function ekle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    const { error } = await sb().from("ayarlar").upsert({ anahtar: `kapasite_${f.get("tarih")}`, deger: String(Math.max(0, Math.floor(Number(f.get("sayi"))))) });
    setHata(error ? hataMesaji(error) : "");
    if (!error) { form.reset(); yukle(); }
  }
  async function sil(anahtar: string) {
    const { error } = await sb().from("ayarlar").delete().eq("anahtar", anahtar);
    setHata(error ? hataMesaji(error) : "");
    yukle();
  }
  return (
    <>
      <h2>Güne özel sipariş sınırı</h2>
      <p className="kucuk">Yoğun veya sakin bir gün için ayrı sınır verin. Vermediğiniz günlerde Ayarlar’daki günlük kapasite geçerlidir. Kurumsal siparişler sayılmaz.</p>
      <form className="panel-satir" onSubmit={ekle}>
        <label>Tarih<input type="date" name="tarih" min={bugun()} required /></label>
        <label>En fazla sipariş (0 = o gün kapalı)<input type="number" name="sayi" min="0" required /></label>
        <button className="ince">Kaydet</button>
      </form>
      {hata && <p className="hata">{hata}</p>}
      {liste.map((x) => <div className="panel-satir" key={x.anahtar}><p>{tarihYazisi(x.anahtar.slice(9))}: <b>{x.deger}</b> sipariş</p><button className="hata" onClick={() => sil(x.anahtar)}>Kaldır</button></div>)}
    </>
  );
}
