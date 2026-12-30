"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { acilisAyari, varsayilanYazi } from "../lib/acilis";
import { fotografKucult } from "../lib/kucult";

export default function AcilisPaneli() {
  const [ayar, setAyar] = useState<Record<string, string> | null>(null);
  const [bilgi, setBilgi] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const [onizle, setOnizle] = useState(0);
  const yukle = useCallback(async () => {
    const { data } = await sb().from("ayarlar").select("anahtar,deger").like("anahtar", "acilis_%");
    setAyar(Object.fromEntries((data ?? []).map((x) => [x.anahtar, x.deger])));
  }, []);
  useEffect(() => { yukle(); }, [yukle]);
  const a = acilisAyari(ayar ?? {});
  useEffect(() => {
    if (!onizle) return;
    const z = setTimeout(() => setOnizle(0), a.sure * 1000);
    return () => clearTimeout(z);
  }, [onizle, a.sure]);

  async function kaydet(deger: Record<string, string>, tamam = "Kaydedildi. Uygulamada ikinci açılışta görünür.") {
    const { error } = await sb().from("ayarlar").upsert(Object.entries(deger).map(([anahtar, d]) => ({ anahtar, deger: d })));
    setBilgi(error ? hataMesaji(error) : tamam);
    await yukle();
  }
  function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    kaydet({ acilis_acik: f.has("acik") ? "acik" : "kapali", acilis_sure: String(f.get("sure")), acilis_renk: f.has("kendiRenk") ? String(f.get("renk")) : "", acilis_yazi: String(f.get("yazi")).trim() });
  }
  async function dosyaYukle(dosya?: File) {
    if (!dosya) return;
    setMesgul(true); setBilgi("Yükleniyor…");
    try {
      // Hareketli WEBP küçültülürse hareketi kaybolur; yalnızca durağan fotoğraflar küçültülür.
      if (/^image\/(jpeg|png)$/.test(dosya.type)) dosya = await fotografKucult(dosya);
      if (dosya.size > 8 * 1024 * 1024) return setBilgi("Dosya 8 MB’tan büyük. Daha kısa veya küçük bir dosya seçin.");
      const uz = ({ "video/mp4": "mp4", "video/quicktime": "mov", "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" } as Record<string, string>)[dosya.type];
      if (!uz) return setBilgi("Yalnızca MP4, MOV, WEBP, PNG veya JPG yükleyebilirsiniz.");
      const yol = `acilis/${Date.now()}.${uz}`;
      const { error } = await sb().storage.from("urun-gorselleri").upload(yol, dosya, { contentType: dosya.type, cacheControl: "31536000" });
      if (error) return setBilgi("Yüklenemedi. Tekrar deneyin.");
      await kaydet({ acilis_dosya: sb().storage.from("urun-gorselleri").getPublicUrl(yol).data.publicUrl });
    } finally { setMesgul(false); }
  }

  if (!ayar) return <p className="yukleniyor">Yükleniyor…</p>;
  return (
    <>
      <p className="kucuk">Müşteri uygulaması ana ekrandan açılınca görünen animasyon. Dikey video (1080×1920), 2–4 saniye, sessiz ve en fazla 8 MB önerilir. GIF yerine MP4 kullanın.</p>
      <form onSubmit={gonder} key={JSON.stringify(ayar)}>
        <label className="onay"><input type="checkbox" name="acik" defaultChecked={a.acik} /> Açılış animasyonu açık</label>
        <label>Ekranda kalma süresi<select name="sure" defaultValue={String(a.sure)}>{["1.5", "2", "2.5", "3", "4", "5", "6", "8"].map((s) => <option key={s} value={s}>{s.replace(".", ",")} saniye</option>)}</select></label>
        <label className="onay"><input type="checkbox" name="kendiRenk" defaultChecked={Boolean(a.renk)} /> Arka plan rengini ben seçeyim</label>
        <label>Arka plan rengi<input type="color" name="renk" defaultValue={a.renk || "#13854b"} /></label>
        <label>Hazır animasyondaki yazı<input name="yazi" defaultValue={a.yazi} maxLength={60} placeholder={varsayilanYazi} /></label>
        <button className="buton">Kaydet</button>
      </form>
      <h3>Kendi animasyonunuz</h3>
      <p>{a.dosya ? <>Şu an sizin yüklediğiniz {a.video ? "video" : "görsel"} gösteriliyor.</> : "Şu an hazır Dizayn Çiçek animasyonu gösteriliyor."}</p>
      <small className="olcu">Ölçü: 1080 × 1920 piksel (telefon ekranı gibi dik). Yazı ve logo ortada olsun.</small>
      <label>Video veya görsel yükle<input type="file" accept="video/mp4,video/quicktime,image/webp,image/png,image/jpeg" disabled={mesgul} onChange={(e) => { dosyaYukle(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <p className="dugmeler">
        {a.dosya && <button className="ince" onClick={() => confirm("Hazır animasyona dönülsün mü?") && kaydet({ acilis_dosya: "" })}>Hazır animasyona dön</button>}
        {a.dosya && <button className="ince" onClick={() => setOnizle(Date.now())}>Önizle</button>}
      </p>
      {bilgi && <p className="form-bilgi" role="status">{bilgi}</p>}
      {onizle > 0 && a.dosya && (
        <div className="ac-onizleme" style={{ background: a.renk || "#13854b" }} onClick={() => setOnizle(0)}>
          {a.video ? <video key={onizle} src={a.dosya} autoPlay muted playsInline /> : <img key={onizle} src={a.dosya} alt="Açılış önizlemesi" />}
        </div>
      )}
    </>
  );
}
