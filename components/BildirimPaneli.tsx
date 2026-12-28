"use client";
import { useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import BildirimAyari from "./BildirimAyari";

export default function BildirimPaneli({ sahip }: { sahip: boolean }) {
  const [sonuc, setSonuc] = useState("");
  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    if (!confirm("Bu kampanya bildirimi, izin veren bütün müşterilere gönderilsin mi? Geri alınamaz.")) return;
    const { data, error } = await sb().rpc("kampanya_bildirimi", { p_baslik: String(f.get("baslik")), p_govde: String(f.get("govde")) });
    if (error) return setSonuc(error.code === "P0001" ? error.message : hataMesaji(error));
    form.reset();
    setSonuc(`${data} müşteriye gönderime alındı.`);
  }
  return (
    <>
      <h2>Bu telefonun bildirimleri</h2>
      <BildirimAyari uygulama="panel" />
      {sahip && <>
        <h2>Müşterilere kampanya bildirimi</h2>
        <p className="kucuk">Yalnızca uygulamada kampanya bildirimine izin veren üyelere gider.</p>
        <form className="panel-satir" onSubmit={gonder}>
          <label>Başlık<input name="baslik" required minLength={3} maxLength={60} /></label>
          <label>Mesaj<input name="govde" required minLength={3} maxLength={160} /></label>
          <button className="buton">Gönder</button>
        </form>
        {sonuc && <p className="form-bilgi" role="status">{sonuc}</p>}
      </>}
    </>
  );
}
