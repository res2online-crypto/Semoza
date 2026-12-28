"use client";
import { useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";

type Durum = { bas: string | null; musait: boolean };

export function Vardiya() {
  const [d, setD] = useState<Durum | null>(null);
  const [hata, setHata] = useState("");
  async function yap(islem: string) {
    const { data, error } = await sb().rpc("kurye_vardiya", { p_islem: islem });
    if (error) return setHata(islem === "oku" ? "" : "Kaydedilemedi. İnterneti kontrol edin.");
    setHata(""); setD(data as Durum);
  }
  useEffect(() => { yap("oku"); }, []);
  if (!d) return null;
  return (
    <div className="ku-kutu">
      <p>{d.bas ? <>Vardiyadasınız · {new Date(d.bas).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })} · <b>{d.musait ? "Müsait" : "Meşgul"}</b></> : "Vardiyanız kapalı."}</p>
      <div className="ku-dugmeler">
        {d.bas ? <>
          <button className="ku-btn acik" onClick={() => yap(d.musait ? "mesgul" : "musait")}>{d.musait ? "Meşgulüm" : "Müsaitim"}</button>
          <button className="ku-btn acik" onClick={() => confirm("Vardiya bitsin mi?") && yap("bitir")}>Vardiyayı bitir</button>
        </> : <button className="ku-btn" onClick={() => yap("basla")}>Vardiyayı başlat</button>}
      </div>
      {hata && <p className="hata" role="status">{hata}</p>}
    </div>
  );
}

export function SifreDegistir() {
  const [bilgi, setBilgi] = useState("");
  async function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    if (f.get("yeni") !== f.get("tekrar")) return setBilgi("İki şifre aynı değil.");
    const { error } = await sb().auth.updateUser({ password: String(f.get("yeni")) });
    if (error) return setBilgi(hataMesaji(error));
    form.reset(); setBilgi("Şifreniz değiştirildi.");
  }
  return (
    <details className="ku-kutu">
      <summary>Şifremi değiştir</summary>
      <form onSubmit={kaydet}>
        <label>Yeni şifre (en az 8 karakter)<input name="yeni" type="password" autoComplete="new-password" minLength={8} required /></label>
        <label>Yeni şifre tekrar<input name="tekrar" type="password" autoComplete="new-password" minLength={8} required /></label>
        <button className="ince">Değiştir</button>
      </form>
      {bilgi && <p className="form-bilgi" role="status">{bilgi}</p>}
    </details>
  );
}
