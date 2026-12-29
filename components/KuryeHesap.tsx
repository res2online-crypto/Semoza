"use client";
import { useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";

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
