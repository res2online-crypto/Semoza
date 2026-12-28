"use client";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { sb } from "../lib/supabase";
import { kimlikler } from "../lib/izle";

function useAyar(anahtarlar: string[]) {
  const [deger, setDeger] = useState<Record<string, string> | null>(null);
  const liste = anahtarlar.join(",");
  const yukle = useCallback(async () => {
    const { data } = await sb().from("ayarlar").select("anahtar,deger").in("anahtar", liste.split(","));
    setDeger(Object.fromEntries((data ?? []).map((x) => [x.anahtar, x.deger])));
  }, [liste]);
  useEffect(() => { yukle(); }, [yukle]);
  return [deger, yukle] as const;
}

async function yaz(v: Record<string, string>) {
  const { error } = await sb().from("ayarlar").upsert(Object.entries(v).map(([anahtar, deger]) => ({ anahtar, deger })));
  return !error;
}

export function Seviyeler() {
  const [d] = useAyar(["seviye_acik", "gumus_siparis", "gumus_yuzde", "altin_siparis", "altin_yuzde"]);
  const [not, setNot] = useState("");
  if (!d) return null;
  async function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v: Record<string, string> = { seviye_acik: f.has("acik") ? "1" : "0" };
    for (const a of ["gumus_siparis", "gumus_yuzde", "altin_siparis", "altin_yuzde"]) v[a] = String(Math.max(0, Math.round(Number(f.get(a)) || 0)));
    if (+v.altin_siparis <= +v.gumus_siparis) return setNot("Altın için gereken sipariş sayısı Gümüş'ten büyük olmalı.");
    if (+v.gumus_yuzde > 90 || +v.altin_yuzde > 90) return setNot("İndirim en fazla %90 olabilir.");
    setNot(await yaz(v) ? "Kaydedildi." : "Kaydedilemedi.");
  }
  const sayi = (a: string, ad: string) => <label>{ad}<input name={a} type="number" min={0} defaultValue={d[a]} /></label>;
  return (
    <form className="sip-kart" onSubmit={kaydet}>
      <h2>Müşteri seviyeleri</h2>
      <p className="kucuk">Seviye, üyenin teslim edilen sipariş sayısına göre belirlenir. Herkes Bronz başlar. Seviye indirimi ile kampanya indirimi toplanmaz, yüksek olan uygulanır.</p>
      <label className="onay"><input type="checkbox" name="acik" defaultChecked={d.seviye_acik === "1"} /> Seviye sistemi açık</label>
      {sayi("gumus_siparis", "Gümüş için sipariş sayısı")}{sayi("gumus_yuzde", "Gümüş indirimi (%)")}
      {sayi("altin_siparis", "Altın için sipariş sayısı")}{sayi("altin_yuzde", "Altın indirimi (%)")}
      <button className="buton">Kaydet</button>
      {not && <p role="status">{not}</p>}
    </form>
  );
}

export function TakipKimlikleri() {
  const [d] = useAyar(["ga4_id", "meta_pixel_id", "tiktok_pixel_id"]);
  const [not, setNot] = useState("");
  if (!d) return null;
  async function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const al = (a: string) => String(f.get(a) ?? "").trim().toUpperCase();
    const v = { ga4_id: al("ga4_id"), meta_pixel_id: al("meta_pixel_id"), tiktok_pixel_id: al("tiktok_pixel_id") };
    const k = kimlikler(v);
    const hatali = [v.ga4_id && !k.ga4 && "Google", v.meta_pixel_id && !k.meta && "Meta", v.tiktok_pixel_id && !k.tiktok && "TikTok"].filter(Boolean);
    if (hatali.length) return setNot(`${hatali.join(", ")} kimliği hatalı görünüyor. Kontrol edip yeniden yapıştırın.`);
    setNot(await yaz(v) ? "Kaydedildi." : "Kaydedilemedi.");
  }
  const alan = (a: string, ad: string, ornek: string) => <label>{ad}<input name={a} defaultValue={d[a]} placeholder={ornek} autoCapitalize="characters" /></label>;
  return (
    <form className="sip-kart" onSubmit={kaydet}>
      <h2>Google, Meta, TikTok takibi</h2>
      <p className="kucuk">Reklam hesabınızdaki kimliği yapıştırın. Boş bırakılan çalışmaz. Müşteri çerezleri kabul etmeden hiçbir bilgi gönderilmez.</p>
      {alan("ga4_id", "Google Analytics ölçüm kimliği", "G-XXXXXXXXXX")}
      {alan("meta_pixel_id", "Meta (Facebook / Instagram) piksel kimliği", "123456789012345")}
      {alan("tiktok_pixel_id", "TikTok piksel kimliği", "CXXXXXXXXXXXXXXXXXXX")}
      <button className="buton">Kaydet</button>
      {not && <p role="status">{not}</p>}
    </form>
  );
}
