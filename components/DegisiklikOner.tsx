"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { magazaKoku } from "../lib/adres";
import { fotografKucult } from "../lib/kucult";

type Oneri = { id: string; token: string; foto: string; aciklama: string; durum: string; cevap_notu: string; telefonla: boolean };

// Panel: çiçek veya renk değişecekse müşteriden görsel onay alma.
export default function DegisiklikOner({ id, no, telefon, acik }: { id: string; no: string; telefon: string; acik: boolean }) {
  const [o, setO] = useState<Oneri | null>(null);
  const [form, setForm] = useState(false);
  const [mesgul, setMesgul] = useState(false);
  const oku = useCallback(async () => {
    const { data } = await sb().from("degisiklik_onerileri").select("*").eq("siparis_id", id).order("olusturma", { ascending: false }).limit(1).maybeSingle();
    setO(data as Oneri | null);
  }, [id]);
  useEffect(() => {
    oku();
    const z = setInterval(() => { if (!document.hidden) oku(); }, 15000);
    return () => clearInterval(z);
  }, [oku]);

  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const dosya = f.get("foto") as File;
    if (!dosya?.size) return alert("Yeni tasarımın fotoğrafını seçin.");
    setMesgul(true);
    try {
      const kucuk = await fotografKucult(dosya);
      const yol = `hazirlik/${crypto.randomUUID()}.${kucuk.type === "image/png" ? "png" : kucuk.type === "image/webp" ? "webp" : "jpg"}`;
      const yukleme = await sb().storage.from("urun-gorselleri").upload(yol, kucuk, { contentType: kucuk.type });
      if (yukleme.error) return alert("Fotoğraf yüklenemedi. Tekrar deneyin.");
      const foto = sb().storage.from("urun-gorselleri").getPublicUrl(yol).data.publicUrl;
      const { error } = await sb().from("degisiklik_onerileri").insert({ siparis_id: id, foto, aciklama: String(f.get("aciklama")).trim() });
      if (error) return alert(error.code === "P0001" ? error.message : hataMesaji(error));
      setForm(false);
      await oku();
    } finally { setMesgul(false); }
  }
  async function durumYap(durum: "onaylandi" | "iptal", soru: string) {
    if (!o || !confirm(soru)) return;
    const { error } = await sb().from("degisiklik_onerileri").update({ durum, telefonla: durum === "onaylandi" }).eq("id", o.id);
    if (error) alert(hataMesaji(error));
    oku();
  }

  const goster = o && o.durum !== "iptal";
  if (!goster && !acik) return null;
  const mesaj = o && `Dizayn Çiçek: ${no} numaralı siparişinizde bir değişiklik gerekiyor. Yeni tasarıma bakıp onaylar mısınız? ${magazaKoku()}/#degisiklik-${o.token}`;
  return (
    <div className="degisiklik-panel">
      {goster && (<>
        <p><b>Ürün değişikliği: {o.durum === "bekliyor" ? "müşteri onayı bekleniyor" : o.durum === "onaylandi" ? `✓ onaylandı${o.telefonla ? " (telefonda)" : ""}` : "müşteri onaylamadı"}</b></p>
        <a href={o.foto} target="_blank" rel="noreferrer"><img src={o.foto} alt="Önerilen tasarım" /></a>
        <p>{o.aciklama}{o.cevap_notu && <><br />Müşteri notu: {o.cevap_notu}</>}</p>
        {acik && o.durum === "bekliyor" && (<>
          <a className="buton sepete" href={`https://wa.me/${telefon.replace(/\D/g, "").replace(/^0/, "90")}?text=${encodeURIComponent(mesaj!)}`} target="_blank" rel="noreferrer">Müşteriye WhatsApp&apos;tan gönder</a>
          <button onClick={() => durumYap("onaylandi", "Müşteri yeni tasarımı telefonda onayladı mı?")}>Müşteri telefonda onayladı</button>
        </>)}
        {acik && o.durum !== "onaylandi" && <button onClick={() => durumYap("iptal", "Değişiklik yapılmadan, sipariş edilen ürünle devam edilsin mi?")}>Değişiklikten vazgeç (aynı ürünle devam)</button>}
      </>)}
      {acik && (form ? (
        <form onSubmit={gonder}>
          <label>Yeni tasarımın fotoğrafı<input type="file" name="foto" accept="image/*" required /></label>
          <label>Müşteriye açıklama<textarea name="aciklama" rows={2} minLength={3} maxLength={300} required placeholder="Örn. Beyaz gül kalmadı, yerine krem gül kullanmak istiyoruz." /></label>
          <button className="buton sepete" disabled={mesgul}>{mesgul ? "Gönderiliyor…" : "Onaya gönder"}</button>
          <button type="button" onClick={() => setForm(false)}>Kapat</button>
        </form>
      ) : <button onClick={() => setForm(true)}>🔁 {goster ? "Yeni tasarım öner" : "Çiçek veya renk değişecek (müşteri onayı al)"}</button>)}
    </div>
  );
}
