"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";

type Satir = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const mesajı = (e: { code?: string; message: string }) => (e.message.includes("check") ? "Alanları kontrol edin." : hataMesaji(e));

function useSonuc(yukle: () => void) {
  const [mesaj, setMesaj] = useState("");
  async function bitir(is: PromiseLike<{ error: { code?: string; message: string } | null }>, form?: HTMLFormElement) {
    const { error } = await is;
    setMesaj(error ? mesajı(error) : "Kaydedildi.");
    if (!error) form?.reset();
    yukle();
  }
  return [mesaj && <p className="form-bilgi" role="status">{mesaj}</p>, bitir] as const;
}
const oku = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return [new FormData(e.currentTarget), e.currentTarget] as const; };

// Saati geçtiği halde teslim edilmeyen siparişler (her ekranın üstünde)
export function GecikmeUyarisi({ git }: { git: () => void }) {
  const [liste, setListe] = useState<Satir[]>([]);
  useEffect(() => {
    const yukle = () => sb().rpc("geciken_siparisler").then(({ data }) => setListe((data as Satir[]) ?? []));
    yukle();
    const z = setInterval(() => { if (!document.hidden) yukle(); }, 60000);
    return () => clearInterval(z);
  }, []);
  if (!liste.length) return null;
  return (
    <p className="yp-uyari yazdirma-yok" role="alert"><b>⏰ Geciken teslimat ({liste.length}):</b> {liste.slice(0, 5).map((s) => `${s.no} (${s.mahalle})`).join(", ")}{liste.length > 5 && " …"}{" "}
      <button className="ince" onClick={git}>Siparişlere git</button></p>
  );
}

export function Kisitlar() {
  const [v, setV] = useState<{ k: Satir[]; p: Satir[] }>({ k: [], p: [] });
  const yukle = useCallback(async () => {
    const [k, p] = await Promise.all([sb().from("kisitli_musteriler").select("*").order("id", { ascending: false }), sb().from("profiller").select("id,ad_soyad,telefon").order("ad_soyad").limit(1000)]);
    setV({ k: k.data ?? [], p: p.data ?? [] });
  }, []);
  useEffect(() => { yukle(); }, [yukle]);
  const [bilgi, bitir] = useSonuc(yukle);
  return (<>
    <h2>Sipariş vermesi engellenenler</h2>
    <p className="kucuk">Buraya eklenen kişi sipariş veremez; "Şu an sipariş alamıyoruz" uyarısını görür. Eski siparişleri ve hesabı silinmez. Neden yalnızca size görünür.</p>
    {bilgi}
    <form onSubmit={(e) => {
      const [f, form] = oku(e);
      const uye = v.p.find((x) => x.id === f.get("uye"));
      const telefon = String(f.get("telefon") || uye?.telefon || "").trim();
      bitir(sb().from("kisitli_musteriler").insert({ kullanici_id: uye?.id ?? null, ad: uye?.ad_soyad ?? "", telefon, neden: String(f.get("neden")) }), form);
    }}>
      <label>Üye (varsa)<select name="uye" defaultValue=""><option value="">Üye seçmeden, telefonla</option>{v.p.map((x) => <option key={x.id} value={x.id}>{x.ad_soyad} {x.telefon}</option>)}</select></label>
      <label>Telefon numarası<input name="telefon" type="tel" placeholder="05…" /></label>
      <label>Neden (not)<input name="neden" maxLength={300} /></label>
      <button className="ince">Engelle</button>
    </form>
    {v.k.map((k) => <p className="panel-satir" key={k.id}><b>{k.ad || k.telefon}</b> {k.ad && k.telefon} {k.neden && <small>· {k.neden}</small>} <button className="ince" onClick={() => confirm("Engel kaldırılsın mı?") && bitir(sb().from("kisitli_musteriler").delete().eq("id", k.id))}>Engeli kaldır</button></p>)}
  </>);
}

export function MesajAyarlari() {
  const [v, setV] = useState<{ o: Satir[]; s: Satir[] } | null>(null);
  const yukle = useCallback(async () => {
    const [o, s] = await Promise.all([sb().from("otomatik_mesajlar").select("*").order("anahtar"), sb().from("bildirim_sablonlari").select("*").order("ad")]);
    setV({ o: o.data ?? [], s: s.data ?? [] });
  }, []);
  useEffect(() => { yukle(); }, [yukle]);
  const [bilgi, bitir] = useSonuc(yukle);
  if (!v) return null;
  return (<>
    {bilgi}
    <h2>Otomatik hatırlatmalar</h2>
    <p className="kucuk">Her gün saat 11:00'de, yalnızca üye olup kampanya bildirimine izin veren müşterilere gider. Siz açmadan hiçbiri gönderilmez. Doğum günü ve özel gün hatırlatmaları ayrıca zaten çalışıyor.</p>
    {v.o.map((m) => (
      <form className="panel-satir" key={JSON.stringify(m)} onSubmit={(e) => { const [f] = oku(e); bitir(sb().from("otomatik_mesajlar").update({ baslik: String(f.get("baslik")).trim(), govde: String(f.get("govde")).trim(), gun: Number(f.get("gun")), acik: f.has("acik") }).eq("anahtar", m.anahtar)); }}>
        <b>{m.ad}</b>
        <label className="onay"><input type="checkbox" name="acik" defaultChecked={m.acik} /> Açık</label>
        <label>Kaç gün sonra<input name="gun" type="number" min={1} max={365} defaultValue={m.gun} required /></label>
        <label>Başlık<input name="baslik" minLength={3} maxLength={60} defaultValue={m.baslik} required /></label>
        <label>Mesaj<textarea name="govde" rows={2} minLength={3} maxLength={160} defaultValue={m.govde} required /></label>
        <button className="ince">Kaydet</button>
      </form>
    ))}
    <h2>Müşteri bildirim yazıları</h2>
    <p className="kucuk">Boş bıraktığınız alanda eski yazı kullanılır. Mesajda {"{ayrinti}"} yazarsanız yerine sipariş numarası gibi asıl bilgi gelir.</p>
    {v.s.map((s) => (
      <details className="panel-satir" key={s.anahtar}><summary>{s.ad}{s.baslik || s.govde ? " · değiştirildi" : ""}</summary>
        <form key={JSON.stringify(s)} onSubmit={(e) => { const [f] = oku(e); bitir(sb().from("bildirim_sablonlari").update({ baslik: String(f.get("baslik") ?? "").trim(), govde: String(f.get("govde")).trim() }).eq("anahtar", s.anahtar)); }}>
          {s.anahtar !== "ozel_gun" && <label>Başlık<input name="baslik" maxLength={60} defaultValue={s.baslik} placeholder={s.anahtar} /></label>}
          <label>Mesaj<textarea name="govde" rows={2} maxLength={160} defaultValue={s.govde} /></label>
          <button className="ince">Kaydet</button>
        </form>
      </details>
    ))}
  </>);
}

const uygulamalar: Record<string, string> = { magaza: "Müşteri sitesi", panel: "Yönetim paneli", kurye: "Kurye" };
export function HataKayitlari() {
  const [liste, setListe] = useState<Satir[] | null>(null);
  const yukle = useCallback(() => { sb().from("hata_kayitlari").select("*").order("cozuldu").order("son", { ascending: false }).then(({ data }) => setListe(data ?? [])); }, []);
  useEffect(yukle, [yukle]);
  const [bilgi, bitir] = useSonuc(yukle);
  if (!liste) return <p className="yukleniyor">Yükleniyor…</p>;
  return (<>
    <p className="kucuk">Sitelerde oluşan yazılım hataları burada birikir. Teknik yazıları anlamanız gerekmez; ekran görüntüsünü geliştiriciye gönderin.</p>
    {bilgi}
    {!liste.length && <p className="bos">Kayıtlı hata yok.</p>}
    {liste.map((h) => (
      <div className="panel-satir" key={h.id}>
        <p><b>{uygulamalar[h.uygulama]}</b> · {h.sayi} kez{h.cozuldu ? " · çözüldü" : ""}<br /><small>Son: {new Date(h.son).toLocaleString("tr-TR")} · {h.adres}</small></p>
        <p className="kucuk hata-yazi">{h.mesaj}<br />{h.kaynak}</p>
        {!h.cozuldu && <button className="ince" onClick={() => bitir(sb().from("hata_kayitlari").update({ cozuldu: true }).eq("id", h.id))}>Çözüldü</button>}
      </div>
    ))}
    {liste.some((h) => h.cozuldu) && <button className="hata" onClick={() => confirm("Çözülen kayıtlar silinsin mi?") && bitir(sb().from("hata_kayitlari").delete().eq("cozuldu", true))}>Çözülenleri sil</button>}
  </>);
}
