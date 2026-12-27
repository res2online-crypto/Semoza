"use client";
import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { sb, hataMesaji, onizlemeMi } from "../lib/supabase";
import { ilceler } from "../lib/veri";
import { Puanlar, OzelGunler } from "./Sadakat";
import { Siparislerim } from "./Takip";

type Mod = "giris" | "uye" | "unuttum";
const oku = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};

export default function Hesap({ uye, yenileme, yenilemeBitti, onFavoriler, onTakip }: {
  onTakip: () => void; uye: User | null; yenileme: boolean; yenilemeBitti: () => void; onFavoriler: () => void;
}) {
  const [mod, setMod] = useState<Mod>("giris");
  const [bilgi, setBilgi] = useState("");
  const [bekliyor, setBekliyor] = useState(false);

  // Her işlemde: düğmeyi kilitle, hatayı Türkçe göster.
  async function calistir(is: () => PromiseLike<{ error: { message: string } | null }>, basarili: string) {
    if (onizlemeMi()) return setBilgi("Bu önizlemede üyelik sunucusuna bağlanılamıyor. Site yayına alınınca çalışacak.");
    setBekliyor(true); setBilgi("");
    try {
      const { error } = await is();
      setBilgi(error ? hataMesaji(error) : basarili);
      return !error;
    } catch (e) {
      setBilgi(hataMesaji(e as Error));
    } finally { setBekliyor(false); }
  }

  const mesaj = bilgi && <p className="form-bilgi" role="status">{bilgi}</p>;

  if (yenileme) return (
    <section className="kap hesap">
      <h1>Yeni şifre belirleyin</h1>
      <form onSubmit={async (e) => { const v = oku(e); if (await calistir(() => sb().auth.updateUser({ password: v.sifre }), "Şifreniz değişti.")) yenilemeBitti(); }}>
        <label>Yeni şifre<input name="sifre" type="password" autoComplete="new-password" minLength={8} required /></label>
        <button className="buton" disabled={bekliyor}>Şifreyi kaydet</button>
      </form>
      {mesaj}
    </section>
  );

  if (uye) return <Panel uye={uye} onFavoriler={onFavoriler} calistir={calistir} mesaj={mesaj} bekliyor={bekliyor} />;

  const baslik = { giris: "Giriş yap", uye: "Üye ol", unuttum: "Şifremi unuttum" }[mod];
  return (
    <section className="kap hesap">
      <h1>{baslik}</h1>
      <form key={mod} onSubmit={(e) => {
        const v = oku(e);
        if (mod === "giris") calistir(() => sb().auth.signInWithPassword({ email: v.eposta, password: v.sifre }), "");
        if (mod === "uye") calistir(() => sb().auth.signUp({ email: v.eposta, password: v.sifre, options: { data: { ad_soyad: v.ad, telefon: v.telefon, davet: v.davet ?? "" }, emailRedirectTo: window.location.origin } }), "Onay e-postası gönderildi. Bağlantıya dokunduktan sonra giriş yapın.");
        if (mod === "unuttum") calistir(() => sb().auth.resetPasswordForEmail(v.eposta, { redirectTo: window.location.origin }), "Bu adresle üyelik varsa şifre yenileme bağlantısı gönderildi.");
      }}>
        {mod === "uye" && (<>
          <label>Ad soyad<input name="ad" autoComplete="name" minLength={2} maxLength={80} required /></label>
          <label>Telefon<input name="telefon" type="tel" autoComplete="tel" minLength={10} maxLength={20} required /></label>
        </>)}
        {mod === "uye" && <label>Davet kodu (varsa)<input name="davet" maxLength={8} autoCapitalize="characters" defaultValue={typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("davet") ?? "" : ""} /></label>}
        <label>E-posta<input name="eposta" type="email" autoComplete="email" required /></label>
        {mod !== "unuttum" && <label>Şifre<input name="sifre" type="password" autoComplete={mod === "uye" ? "new-password" : "current-password"} minLength={mod === "uye" ? 8 : 1} required /></label>}
        <button className="buton" disabled={bekliyor}>{bekliyor ? "Bekleyin…" : baslik}</button>
      </form>
      {mesaj}
      <div className="baglantilar">
        {(["giris", "uye", "unuttum"] as Mod[]).filter((m) => m !== mod).map((m) => (
          <button key={m} onClick={() => { setMod(m); setBilgi(""); }}>{{ giris: "Giriş yap", uye: "Üye ol", unuttum: "Şifremi unuttum" }[m]}</button>
        ))}
      </div>
      <button type="button" className="ince sepete" onClick={onTakip}>Üye olmadan verdiğim siparişi takip et</button>
      <p className="kucuk">Deneme sürümü: gerçek müşteri bilgisi girmeyin.</p>
    </section>
  );
}

type Adres = { id: string; baslik: string; alici_adi: string; alici_telefon: string; ilce: string; mahalle: string; acik_adres: string };

function Panel({ uye, onFavoriler, calistir, mesaj, bekliyor }: {
  uye: User; onFavoriler: () => void; mesaj: React.ReactNode; bekliyor: boolean;
  calistir: (is: () => PromiseLike<{ error: { message: string } | null }>, basarili: string) => Promise<boolean | void>;
}) {
  const [profil, setProfil] = useState<{ ad_soyad: string; telefon: string } | null>(null);
  const [adresler, setAdresler] = useState<Adres[]>([]);
  const [form, setForm] = useState(false);
  const [yonetici, setYonetici] = useState(false);
  useEffect(() => { sb().rpc("yonetici_mi").then(({ data }) => setYonetici(Boolean(data))); }, [uye.id]);

  const yukle = async () => {
    const [p, a] = await Promise.all([
      sb().from("profiller").select("ad_soyad,telefon").eq("id", uye.id).maybeSingle(),
      sb().from("adresler").select("*").eq("kullanici_id", uye.id).order("olusturma"),
    ]);
    setProfil(p.data ?? { ad_soyad: "", telefon: "" });
    setAdresler((a.data as Adres[]) ?? []);
  };
  useEffect(() => { yukle(); }, [uye.id]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="kap hesap">
      <h1>Hesabım</h1>
      <p className="kucuk">{uye.email}</p>
      {mesaj}

      {yonetici && <a className="buton panel-git" href="/#yonetim">Yönetim paneli</a>}

      <h2>Bilgilerim</h2>
      {profil && (
        <form onSubmit={(e) => { const v = oku(e); calistir(() => sb().from("profiller").update({ ad_soyad: v.ad, telefon: v.telefon }).eq("id", uye.id), "Bilgileriniz kaydedildi."); }}>
          <label>Ad soyad<input name="ad" defaultValue={profil.ad_soyad} maxLength={80} required /></label>
          <label>Telefon<input name="telefon" type="tel" defaultValue={profil.telefon} maxLength={20} required /></label>
          <button className="buton" disabled={bekliyor}>Kaydet</button>
        </form>
      )}

      <h2>Adreslerim</h2>
      {adresler.map((a) => (
        <div className="adres" key={a.id}>
          <p><b>{a.baslik}</b> · {a.alici_adi}, {a.alici_telefon}<br />{a.acik_adres}, {a.mahalle}, {a.ilce}/Gaziantep</p>
          <button onClick={async () => { if (await calistir(() => sb().from("adresler").delete().eq("id", a.id), "Adres silindi.")) yukle(); }}>Sil</button>
        </div>
      ))}
      {form ? (
        <form onSubmit={async (e) => {
          const v = oku(e);
          if (await calistir(() => sb().from("adresler").insert(v as unknown as Omit<Adres, "id">), "Adres kaydedildi.")) { setForm(false); yukle(); }
        }}>
          <label>Adres adı<input name="baslik" placeholder="Ev, iş, annem…" maxLength={40} required /></label>
          <label>Alıcı adı<input name="alici_adi" minLength={2} maxLength={80} required /></label>
          <label>Alıcı telefonu<input name="alici_telefon" type="tel" minLength={10} maxLength={20} required /></label>
          <label>İlçe<select name="ilce" required defaultValue=""><option value="" disabled>Seçin</option>{ilceler.map((i) => <option key={i}>{i}</option>)}</select></label>
          <label>Mahalle<input name="mahalle" minLength={2} maxLength={80} required /></label>
          <label>Açık adres<textarea name="acik_adres" rows={2} minLength={5} maxLength={300} required /></label>
          <button className="buton" disabled={bekliyor}>Adresi kaydet</button>
          <button type="button" className="ince" onClick={() => setForm(false)}>Vazgeç</button>
        </form>
      ) : <button className="ince" onClick={() => setForm(true)}>+ Yeni adres ekle</button>}

      <h2>Siparişlerim</h2>
      <Siparislerim uyeId={uye.id} />

      <Puanlar uyeId={uye.id} />
      <OzelGunler uyeId={uye.id} />

      <div className="baglantilar">
        <button onClick={onFavoriler}>Favorilerim</button>
        <button onClick={() => calistir(() => sb().auth.signOut(), "")}>Çıkış yap</button>
      </div>
    </section>
  );
}
