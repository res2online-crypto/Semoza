"use client";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { sb, hataMesaji } from "../lib/supabase";
import { tl } from "../lib/arama";
import { useKatalog } from "../lib/katalog";
import { bugun, tarihYazisi } from "../lib/teslimat";
import { KurumsalUst, KurumsalAlt } from "./KurumsalTanitim";
import { aliciListesi, talepDurumu, type Firma, type Talep } from "../lib/kurumsal";

const mesajı = (e: { code?: string; message: string }) => (e.code === "P0001" ? e.message : hataMesaji(e));

export default function Kurumsal({ uye, kurumsal, hemenSiparis, onGiris, onUyeOl, onYardim }: {
  uye: User | null; kurumsal: boolean; hemenSiparis: ReactNode; onGiris: () => void; onUyeOl: () => void; onYardim: () => void;
}) {
  const [bekliyor, setBekliyor] = useState(false);
  const [firma, setFirma] = useState<Firma | null | undefined>(undefined);
  const { ayar } = useKatalog();
  const [talepler, setTalepler] = useState<Talep[]>([]);
  const [hata, setHata] = useState("");
  const yukle = useCallback(async () => {
    if (!uye) return;
    const [f, t] = await Promise.all([
      sb().from("kurumsal_firmalar").select("*").eq("kullanici_id", uye.id).maybeSingle(),
      sb().from("kurumsal_talepler").select("*").eq("kullanici_id", uye.id).order("olusturma", { ascending: false }),
    ]);
    setFirma(f.data as Firma | null); setTalepler((t.data as Talep[]) ?? []);
  }, [uye]);
  useEffect(() => { yukle(); }, [yukle]);

  async function basvur(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!uye) return;
    const f = new FormData(e.currentTarget);
    const levha = f.get("levha") as File;
    if (!levha?.size) return setHata("Vergi levhasını seçin.");
    if (levha.size > 10 * 1024 * 1024) return setHata("Dosya en fazla 10 MB olabilir.");
    f.delete("levha");
    setBekliyor(true); setHata("");
    const yol = `${uye.id}/${Date.now()}.${(levha.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "")}`;
    const y = await sb().storage.from("vergi-levhalari").upload(yol, levha, { contentType: levha.type || undefined });
    if (y.error) { setBekliyor(false); return setHata("Dosya yüklenemedi. Fotoğraf veya PDF seçip tekrar deneyin."); }
    const { error } = await sb().rpc("kurumsal_basvur", { p: { ...Object.fromEntries(f), levha_yolu: yol } });
    setBekliyor(false);
    if (error) return setHata(mesajı(error));
    yukle();
  }
  async function cevap(id: string, kabul: boolean) {
    if (!confirm(kabul ? "Teklifi onaylıyor musunuz?" : "Teklifi reddediyor musunuz?")) return;
    const { error } = await sb().rpc("kurumsal_cevap", { p_id: id, p_kabul: kabul });
    setHata(error ? mesajı(error) : ""); yukle();
  }
  const bas = <><h1>{ayar.kurumsal_baslik}</h1>{ayar.kurumsal_alt && <p className="kucuk">{ayar.kurumsal_alt}</p>}</>;
  // Onaylı firma dışındaki herkes tanıtım sayfasını görür; hesap işlemleri formun altında.
  const sayfa = (hesap: ReactNode) => (
    <section className="kap hesap kurumsal">{bas}
      <KurumsalUst />
      <div className="kr-hesap">{hesap}</div>
      <KurumsalAlt onYardim={onYardim} />
    </section>
  );

  if (!uye) return sayfa(<>
    <h2>Kurumsal hesap</h2>
    <p>Kurumsal sipariş için firmanız adına ayrı bir hesap açılır.</p>
    <button className="buton sepete" onClick={onUyeOl}>Kurumsal üye ol</button>
    <button className="ince sepete" onClick={onGiris}>Kurumsal hesabımla giriş yap</button>
  </>);
  if (firma === undefined) return <section className="kap hesap">{bas}<p className="yukleniyor">Yükleniyor…</p></section>;
  if (!firma && !kurumsal) return sayfa(<p className="form-bilgi">Şu an bireysel hesabınızla giriş yaptınız. Kurumsal sipariş için <b>Hesabım → Çıkış Yap</b>, ardından <b>Kurumsal üye ol</b> ile firmanıza ayrı hesap açın.</p>);
  if (!firma || firma.durum === "reddedildi") return (
    <section className="kap hesap kurumsal">{bas}
      <h2>Firma bilgileri</h2>
      {firma && <p className="form-bilgi">Başvurunuz onaylanmadı. Bilgileri düzeltip yeniden gönderebilirsiniz.</p>}
      <form onSubmit={basvur}>
        <label>Firma ünvanı<input name="firma" required minLength={2} maxLength={120} defaultValue={firma?.firma} /></label>
        <label>Kurum türü<select name="tur" required defaultValue={firma?.tur}>{["Firma", "Fabrika", "Okul", "Hastane", "Kamu kurumu", "Diğer"].map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Vergi dairesi<input name="vergi_dairesi" required minLength={2} maxLength={60} defaultValue={firma?.vergi_dairesi} /></label>
        <label>Vergi numarası<input name="vergi_no" inputMode="numeric" required minLength={10} maxLength={11} defaultValue={firma?.vergi_no} /></label>
        <label>İş yeri adresi<textarea name="adres" rows={2} required minLength={10} maxLength={300} defaultValue={firma?.adres} /></label>
        <label>Yetkili adı soyadı<input name="yetkili" required minLength={2} maxLength={80} defaultValue={firma?.yetkili ?? uye.user_metadata?.ad_soyad} /></label>
        <label>Telefon<input name="telefon" type="tel" required minLength={10} maxLength={20} defaultValue={firma?.telefon ?? uye.user_metadata?.telefon} /></label>
        <label>Vergi levhası (fotoğraf veya PDF)<input name="levha" type="file" accept="image/*,application/pdf" required /></label>
        <button className="buton" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Onaya gönder"}</button>
      </form>
      {hata && <p className="hata" role="status">{hata}</p>}
    </section>
  );
  if (firma.durum !== "onayli") return sayfa(<>
    <p className="form-bilgi">{firma.firma} başvurunuz inceleniyor. Onaylanınca sipariş bu sayfada açılır.</p>
    <button className="ince sepete" onClick={yukle}>Durumu yenile</button>
  </>);
  return (
    <section className="kap hesap">{bas}
      <p className="form-bilgi">✓ {firma.firma}</p>
      <h2>Çelenk ve ferforje: hemen sipariş</h2>
      <p className="kucuk">Liste fiyatından, teklif beklemeden sipariş verin.</p>
      {hemenSiparis}
      <TalepFormu gonderildi={yukle} />
      <h2>Taleplerim</h2>
      {hata && <p className="hata" role="status">{hata}</p>}
      {!talepler.length && <p className="bos">Henüz talebiniz yok.</p>}
      {talepler.map((t) => (
        <div className="panel-satir" key={t.id}>
          <p><b>{talepDurumu[t.durum]}</b> · {tarihYazisi(t.tarih)}, {t.saat}<br />
            {t.kalemler.map((k) => `${k.ad} x${k.adet}${t.mod === "liste" ? " (kişi başı)" : ""}`).join(", ")}<br />
            {t.mod === "liste" ? `${t.alicilar.length} kişiye ayrı teslimat` : `${t.alicilar[0].mahalle} adresine teslimat`}</p>
          {t.teklif != null && <p>Teklif: <b>{tl(t.teklif)}</b>{t.teklif_notu && <><br />{t.teklif_notu}</>}</p>}
          {t.durum === "teklif" && <p className="dugmeler"><button className="buton" onClick={() => cevap(t.id, true)}>Teklifi onayla</button><button className="ince" onClick={() => cevap(t.id, false)}>Reddet</button></p>}
        </div>
      ))}
    </section>
  );
}

function TalepFormu({ gonderildi }: { gonderildi: () => void }) {
  const k = useKatalog();
  const [mod, setMod] = useState<"tek" | "liste">("tek");
  const [kalemler, setKalemler] = useState([{ urun: "", adet: 1 }]);
  const [bilgi, setBilgi] = useState("");
  const [bekliyor, setBekliyor] = useState(false);

  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const m = k.mahalleler.find((x) => String(x.id) === f.mahalle_id);
    const alicilar = mod === "liste" ? aliciListesi(f.liste)
      : [{ ad: f.ad, telefon: f.telefon, mahalle: m?.ad ?? "", ilce: m?.ilce, adres: f.adres, not: f.not }];
    setBekliyor(true); setBilgi("");
    const { error } = await sb().rpc("kurumsal_talep", { p: { mod, tarih: f.tarih, saat: f.saat, aciklama: f.aciklama, kalemler, alicilar } });
    setBekliyor(false);
    if (error) return setBilgi(mesajı(error));
    form.reset(); setKalemler([{ urun: "", adet: 1 }]);
    setBilgi("Talebiniz gönderildi. Teklifimiz bu sayfada görünecek."); gonderildi();
  }
  return (
    <form onSubmit={gonder}>
      <h2>Yeni toplu sipariş</h2>
      <div className="secenekler">
        <button type="button" aria-pressed={mod === "tek"} onClick={() => setMod("tek")}>Tek adrese</button>
        <button type="button" aria-pressed={mod === "liste"} onClick={() => setMod("liste")}>Kişilere ayrı</button>
      </div>
      {kalemler.map((x, i) => (
        <div key={i}>
          <label>Ürün<select required value={x.urun} onChange={(e) => setKalemler(kalemler.map((y, j) => (j === i ? { ...y, urun: e.target.value } : y)))}>
            <option value="" disabled>Seçin</option>
            {k.urunler.filter((u) => u.tip !== "kisisel").map((u) => <option key={u.kod} value={u.kod}>{u.ad}</option>)}
          </select></label>
          <label>{mod === "liste" ? "Kişi başı adet" : "Toplam adet"}<input type="number" min={1} max={mod === "liste" ? 10 : 1000} required value={x.adet || ""} onChange={(e) => setKalemler(kalemler.map((y, j) => (j === i ? { ...y, adet: Number(e.target.value) } : y)))} /></label>
          {kalemler.length > 1 && <button type="button" className="ince" onClick={() => setKalemler(kalemler.filter((_, j) => j !== i))}>Ürünü çıkar</button>}
        </div>
      ))}
      {kalemler.length < 10 && <button type="button" className="ince" onClick={() => setKalemler([...kalemler, { urun: "", adet: 1 }])}>+ Ürün ekle</button>}
      <label>Teslimat günü<input name="tarih" type="date" required min={bugun()} /></label>
      <label>Teslimat saati<input name="saat" type="time" required /></label>
      {mod === "tek" ? (<>
        <label>Teslim alacak kişi<input name="ad" required minLength={2} maxLength={80} /></label>
        <label>Telefonu<input name="telefon" type="tel" required minLength={10} maxLength={20} /></label>
        <label>Mahalle<select name="mahalle_id" required defaultValue=""><option value="" disabled>Seçin</option>{k.mahalleler.map((m) => <option key={m.id} value={m.id}>{m.ad}, {m.ilce}</option>)}</select></label>
        <label>Açık adres<textarea name="adres" rows={2} required minLength={5} maxLength={300} /></label>
        <label>Karta yazılacak not<textarea name="not" rows={2} maxLength={250} /></label>
      </>) : (
        <label>Alıcı listesi (her satıra bir kişi)
          <textarea name="liste" rows={6} required placeholder={"Ad Soyad; Telefon; Mahalle; Açık adres; Karta not\nAyşe Örnek; 05000000000; Karataş; Deneme Sk. No:1; İyi ki varsınız"} />
          <small>Bilgileri noktalı virgül (;) ile ayırın. Excel’den kopyalayıp yapıştırabilirsiniz.</small>
        </label>
      )}
      <label>Bize notunuz<textarea name="aciklama" rows={2} maxLength={300} /></label>
      <button className="buton" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Teklif iste"}</button>
      {bilgi && <p className="form-bilgi" role="status">{bilgi}</p>}
    </form>
  );
}
