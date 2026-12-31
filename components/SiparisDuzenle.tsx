"use client";
import { useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { useKatalog } from "../lib/katalog";
import { dilimYazisi } from "../lib/teslimat";
import { magazaKoku } from "../lib/adres";

type Satir = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// Yönetim: müşteri adına alıcı, adres, not, yazı, gün ve saat güncellenir.
export default function SiparisDuzenle({ siparis: s, yukle }: { siparis: Satir; yukle: () => void }) {
  const k = useKatalog();
  const [kalemler, setKalemler] = useState<Satir[]>([]);
  const [mesaj, setMesaj] = useState("");
  const [sayac, setSayac] = useState(0);
  const [acik, setAcik] = useState(false);
  useEffect(() => {
    if (!acik) return;
    sb().from("siparis_kalemleri").select("*").eq("siparis_id", s.id).order("id").then(({ data }) => setKalemler(data ?? []));
  }, [s.id, acik, sayac]);
  const mahalleler = k.mahalleler.filter((m) => m.aktif);
  const [hediye, setHediye] = useState<Satir | null>(null);
  useEffect(() => { sb().from("hediye_medya").select("*").eq("siparis_id", s.id).maybeSingle().then(({ data }) => setHediye(data)); }, [s.id, sayac]);
  async function hediyeSil() {
    if (!hediye || !confirm("Müşterinin eklediği fotoğraf, ses ve video silinsin mi? Geri alınamaz.")) return;
    await sb().storage.from("hediye-medya").remove([hediye.foto, hediye.ses, hediye.video].filter(Boolean));
    const { error } = await sb().from("hediye_medya").delete().eq("siparis_id", s.id);
    setMesaj(error ? "Silinemedi." : "QR hediye silindi.");
    if (!error) setHediye(null);
  }
  const mevcut = mahalleler.find((m) => m.ilce === s.ilce && m.ad === s.mahalle);
  const celenkMi = (kod: string) => ["celenk", "ferforje"].includes(k.urunler.find((u) => u.kod === kod)?.tip ?? "");

  async function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget);
    const al = (ad: string) => String(v.get(ad) ?? "");
    const { error } = await sb().rpc("siparis_guncelle", { p_id: s.id, p: {
      alici_adi: al("alici_adi"), alici_telefon: al("alici_telefon"), acik_adres: al("acik_adres"), siparis_notu: al("siparis_notu"),
      mahalle_id: al("mahalle_id") || null,
      kalemler: kalemler.map((x) => ({ id: x.id, tarih: al(`tarih-${x.id}`) || null, saat: al(`saat-${x.id}`), yazi: al(`yazi-${x.id}`) })),
    } });
    if (error) return setMesaj(error.code === "P0001" ? error.message : hataMesaji(error));
    setMesaj("Sipariş güncellendi. Notu daha önce yazdırdıysanız yeniden yazdırın."); setSayac((n) => n + 1); yukle();
  }

  return (
    <>
    {hediye && <p>🎁 QR hediye var: <a href={`${magazaKoku()}/#hediye-${hediye.token}`} target="_blank" rel="noreferrer">Aç</a> <button type="button" className="ince" onClick={hediyeSil}>Sil</button></p>}
    <details className="panel-satir" onToggle={(e) => setAcik((e.target as HTMLDetailsElement).open)}>
      <summary>✏️ Siparişi güncelle</summary>
      {acik && kalemler.length > 0 && (
        <form key={`${s.id}-${sayac}`} onSubmit={kaydet}>
          {kalemler.map((x) => (
            <div key={x.id}>
              <p><b>{x.ad} × {x.adet}</b></p>
              <label>Teslimat günü<input type="date" name={`tarih-${x.id}`} defaultValue={x.tarih} required /></label>
              <label>Saat<select name={`saat-${x.id}`} defaultValue="">
                <option value="">Değiştirme ({x.saat_yazi})</option>
                {k.dilimler.map((d) => <option key={d.kod} value={d.kod}>{dilimYazisi(d)} ({d.grup})</option>)}
              </select></label>
              <label>{celenkMi(x.urun_kodu) ? "Çelenk yazısı" : "Hediye mesajı"}<textarea name={`yazi-${x.id}`} rows={2} maxLength={celenkMi(x.urun_kodu) ? 120 : 250} defaultValue={celenkMi(x.urun_kodu) ? x.celenk_yazisi : x.secim?.hediyeMesaji ?? ""} /></label>
            </div>
          ))}
          <label>Alıcı adı<input name="alici_adi" defaultValue={s.alici_adi} required maxLength={80} /></label>
          <label>Alıcı telefonu<input name="alici_telefon" type="tel" defaultValue={s.alici_telefon} required maxLength={20} /></label>
          <label>Mahalle<select name="mahalle_id" defaultValue={mevcut?.id ?? ""}>
            {!mevcut && <option value="">{s.mahalle} (değiştirme)</option>}
            {mahalleler.map((m) => <option key={m.id} value={m.id}>{m.ilce} / {m.ad}</option>)}
          </select></label>
          <label>Açık adres<textarea name="acik_adres" rows={2} defaultValue={s.acik_adres} required maxLength={300} /></label>
          <label>Sipariş notu<textarea name="siparis_notu" rows={2} defaultValue={s.siparis_notu} maxLength={300} /></label>
          <button className="buton">Değişiklikleri kaydet</button>
        </form>
      )}
      {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
    </details>
    </>
  );
}
