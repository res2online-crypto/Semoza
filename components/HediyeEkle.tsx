"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { useKatalog } from "../lib/katalog";
import { fotografKucult } from "../lib/kucult";
import { yeniKimlik } from "../lib/yerel";

type Medya = { foto: string; ses: string; video: string };
const bos: Medya = { foto: "", ses: "", video: "" };
const UZANTI: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/webm": "webm",
  "audio/mpeg": "mp3", "audio/aac": "aac", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
};
export const hediyeAdresi = (yol: string) => sb().storage.from("hediye-medya").getPublicUrl(yol).data.publicUrl;

// Gönderen, karttaki QR ile açılacak fotoğraf, ses kaydı veya kısa video ekler.
export default function HediyeEkle({ no, telefon }: { no: string; telefon: string }) {
  const k = useKatalog();
  const [acik, setAcik] = useState(false);
  const [medya, setMedya] = useState<Medya>(bos);
  const [kayit, setKayit] = useState<MediaRecorder | null>(null);
  const [onay, setOnay] = useState(false);
  const [bilgi, setBilgi] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  const sure = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (acik) sb().rpc("hediye_durum", { p_no: no, p_telefon: telefon }).then(({ data }) => data && setMedya(data as Medya));
  }, [acik, no, telefon]);
  if (k.ayar.qr_hediye === "kapali") return null;

  async function yukle(alan: keyof Medya, dosya?: Blob) {
    if (!dosya) return;
    setBilgi("");
    const d = alan === "foto" ? await fotografKucult(dosya as File) : dosya;
    const tur = d.type.split(";")[0];
    if (!UZANTI[tur]) return setBilgi("Bu dosya türü desteklenmiyor.");
    if (d.size > 15 * 1024 * 1024) return setBilgi("Dosya en fazla 15 MB olabilir. Videoyu 10-15 saniye tutun.");
    setBekliyor(true);
    const yol = `${yeniKimlik()}.${UZANTI[tur]}`;
    const { error } = await sb().storage.from("hediye-medya").upload(yol, d, { contentType: tur });
    setBekliyor(false);
    if (error) return setBilgi("Yüklenemedi. Tekrar deneyin.");
    setMedya((m) => ({ ...m, [alan]: yol }));
    setBilgi("Yüklendi. Son olarak “Hediyeyi kaydet”e dokunun.");
  }

  async function sesKaydi() {
    if (kayit) { clearTimeout(sure.current); kayit.stop(); return; }
    try {
      const akis = await navigator.mediaDevices.getUserMedia({ audio: true });
      const tur = MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "audio/webm";
      const r = new MediaRecorder(akis, { mimeType: tur });
      const parcalar: Blob[] = [];
      r.ondataavailable = (e) => parcalar.push(e.data);
      r.onstop = () => { akis.getTracks().forEach((t) => t.stop()); setKayit(null); yukle("ses", new Blob(parcalar, { type: tur })); };
      r.start(); setKayit(r); setBilgi("Kayıt yapılıyor (en fazla 60 saniye)…");
      sure.current = setTimeout(() => r.state === "recording" && r.stop(), 60000);
    } catch { setBilgi("Mikrofon açılamadı. Telefonunuzun mikrofon iznini kontrol edin."); }
  }

  async function kaydet(e: FormEvent) {
    e.preventDefault();
    setBekliyor(true);
    const { error } = await sb().rpc("hediye_kaydet", { p_no: no, p_telefon: telefon, p_foto: medya.foto, p_ses: medya.ses, p_video: medya.video });
    setBekliyor(false);
    setBilgi(error ? (error.code === "P0001" ? error.message : hataMesaji(error)) : "Hediyeniz kaydedildi. Karttaki QR kod ile açılacak.");
  }

  const kaldir = (alan: keyof Medya) => medya[alan] && <button type="button" className="ince" onClick={() => { setMedya({ ...medya, [alan]: "" }); setBilgi("Kaldırmayı tamamlamak için “Hediyeyi kaydet”e dokunun."); }}>Kaldır</button>;

  if (!acik) return <button type="button" className="ince sepete" onClick={() => setAcik(true)}>🎁 QR kodlu hediye ekle (fotoğraf, ses, video)</button>;
  return (
    <form className="panel-satir hediye-ekle" onSubmit={kaydet}>
      <p><b>QR kodlu hediye</b><br /><small>Alıcı, karttaki kodu okutunca bunları görür. Teslimattan 90 gün sonra silinir.</small></p>
      <label>📷 Fotoğraf<input type="file" accept="image/*" onChange={(e) => yukle("foto", e.target.files?.[0])} /></label>
      {medya.foto && <img src={hediyeAdresi(medya.foto)} alt="Eklenen fotoğraf" />}{kaldir("foto")}
      <div><span>🎤 Sesli mesaj</span><button type="button" className="ince" onClick={sesKaydi}>{kayit ? "■ Kaydı bitir" : "● Ses kaydet"}</button></div>
      {medya.ses && <audio controls src={hediyeAdresi(medya.ses)} />}{kaldir("ses")}
      <label>🎬 Kısa video (10-15 saniye)<input type="file" accept="video/*" onChange={(e) => yukle("video", e.target.files?.[0])} /></label>
      {medya.video && <video controls playsInline src={hediyeAdresi(medya.video)} />}{kaldir("video")}
      <label className="onay"><input type="checkbox" required checked={onay} onChange={(e) => setOnay(e.target.checked)} /> Bu içerikleri paylaşma hakkım var; karttaki kodu okutan herkes görebilir.</label>
      <button className="buton" disabled={bekliyor || Boolean(kayit)}>{bekliyor ? "Bekleyin…" : "Hediyeyi kaydet"}</button>
      {bilgi && <p className="form-bilgi" role="status">{bilgi}</p>}
    </form>
  );
}
