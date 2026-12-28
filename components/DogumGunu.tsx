"use client";
import { useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";

const aylar = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

// Hesabım > Üyelik Bilgilerim: doğum günü bir kez yazılır (yalnızca gün ve ay).
export default function DogumGunu({ uyeId }: { uyeId: string }) {
  const [kayit, setKayit] = useState<{ dogum_gun: number | null; dogum_ay: number | null } | null>(null);
  const [mesaj, setMesaj] = useState("");
  const yukle = () => sb().from("profiller").select("dogum_gun,dogum_ay").eq("id", uyeId).maybeSingle().then(({ data }) => setKayit(data));
  useEffect(() => { yukle(); }, [uyeId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!kayit) return null;
  if (kayit.dogum_gun) return <p className="form-bilgi">🎂 Doğum gününüz: {kayit.dogum_gun} {aylar[kayit.dogum_ay! - 1]}</p>;

  async function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const gun = Number(f.get("gun")), ay = Number(f.get("ay"));
    if (!confirm(`Doğum gününüz ${gun} ${aylar[ay - 1]} olarak kaydedilsin mi? Sonradan değiştiremezsiniz.`)) return;
    const { error } = await sb().rpc("dogum_gunu_kaydet", { p_gun: gun, p_ay: ay });
    if (error) return setMesaj(error.code === "P0001" ? error.message : hataMesaji(error));
    setMesaj(""); yukle();
  }
  return (
    <form onSubmit={kaydet}>
      <h2>Doğum gününüz</h2>
      <p className="kucuk">Doğum gününüzde size özel indirim tanımlayalım. Yıl istemiyoruz.</p>
      <label>Gün<select name="gun" required defaultValue=""><option value="" disabled>Seçin</option>{Array.from({ length: 31 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></label>
      <label>Ay<select name="ay" required defaultValue=""><option value="" disabled>Seçin</option>{aylar.map((a, i) => <option key={a} value={i + 1}>{a}</option>)}</select></label>
      <button className="buton">Doğum günümü kaydet</button>
      {mesaj && <p className="hata" role="status">{mesaj}</p>}
    </form>
  );
}
