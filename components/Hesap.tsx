"use client";
import SayfaBasligi from "./SayfaBasligi";
import BildirimAyari from "./BildirimAyari";
import { bildirimKapat, bildirimYenile } from "../lib/bildirim";
import { useEffect, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { sb, hataMesaji, onizlemeMi, acikGirisler } from "../lib/supabase";
import { useKatalog } from "../lib/katalog";
import { Puanlar, OzelGunler } from "./Sadakat";
import { Siparislerim, HediyeGecmisi, Degerlendirmeler } from "./Takip";
import Ikon from "./Ikon";
import DogumGunu from "./DogumGunu";
import { Taleplerim, DestekFormu, Kuponlarim } from "./Talepler";

export type Mod = "giris" | "uye" | "kurumsal" | "unuttum";
const oku = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};

export default function Hesap({ ilkBolum = "", ilkMod = "giris", kurumsal = false, onKurumsal, uye, yenileme, yenilemeBitti, onFavoriler, onTakip, onYardim }: {
  ilkBolum?: string; ilkMod?: Mod; kurumsal?: boolean; onKurumsal: () => void; onYardim: () => void; onTakip: () => void; uye: User | null; yenileme: boolean; yenilemeBitti: () => void; onFavoriler: () => void;
}) {
  const [mod, setMod] = useState<Mod>(ilkMod);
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

  if (uye) return <Panel ilkBolum={ilkBolum} kurumsal={kurumsal} onKurumsal={onKurumsal} uye={uye} onFavoriler={onFavoriler} onYardim={onYardim} calistir={calistir} mesaj={mesaj} bekliyor={bekliyor} />;

  const baslik = { giris: "Giriş yap", uye: "Üye ol", kurumsal: "Kurumsal üye ol", unuttum: "Şifremi unuttum" }[mod];
  return (
    <section className="kap hesap">
      <SayfaBasligi baslik={baslik} alt="Siparişleriniz, adresleriniz ve puanlarınız tek yerde." />
      {mod === "kurumsal" && <p className="kucuk">Firmanız adına hesap açın. E-postanızı onaylayıp giriş yaptıktan sonra firma bilgilerinizi ve vergi levhanızı göndereceksiniz.</p>}
      <form key={mod} onSubmit={(e) => {
        const v = oku(e);
        if (mod === "giris") calistir(() => sb().auth.signInWithPassword({ email: v.eposta, password: v.sifre }), "");
        if (mod === "uye") calistir(() => sb().auth.signUp({ email: v.eposta, password: v.sifre, options: { data: { ad_soyad: v.ad, telefon: v.telefon, davet: v.davet ?? "" }, emailRedirectTo: window.location.origin } }), "Onay e-postası gönderildi. Bağlantıya dokunduktan sonra giriş yapın.");
        if (mod === "kurumsal") calistir(() => sb().auth.signUp({ email: v.eposta, password: v.sifre, options: { data: { ad_soyad: v.ad, telefon: v.telefon, hesap_turu: "kurumsal" }, emailRedirectTo: window.location.origin } }), "Onay e-postası gönderildi. Bağlantıya dokunun, giriş yapın ve firma bilgilerinizi gönderin.");
        if (mod === "unuttum") calistir(() => sb().auth.resetPasswordForEmail(v.eposta, { redirectTo: window.location.origin }), "Bu adresle üyelik varsa şifre yenileme bağlantısı gönderildi.");
      }}>
        {(mod === "uye" || mod === "kurumsal") && (<>
          <label>{mod === "kurumsal" ? "Yetkili adı soyadı" : "Ad soyad"}<input name="ad" autoComplete="name" minLength={2} maxLength={80} required /></label>
          <label>Telefon<input name="telefon" type="tel" autoComplete="tel" minLength={10} maxLength={20} required /></label>
        </>)}
        {mod === "uye" && <label>Davet kodu (varsa)<input name="davet" maxLength={8} autoCapitalize="characters" defaultValue={typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("davet") ?? "" : ""} /></label>}
        <label>E-posta<input name="eposta" type="email" autoComplete="email" required /></label>
        {mod !== "unuttum" && <label>Şifre<input name="sifre" type="password" autoComplete={mod === "giris" ? "current-password" : "new-password"} minLength={mod === "giris" ? 1 : 8} required /></label>}
        <button className="buton" disabled={bekliyor}>{bekliyor ? "Bekleyin…" : baslik}</button>
      </form>
      {mesaj}
      {(mod === "giris" || mod === "uye") && <SosyalGiris calistir={calistir} />}
      <div className="baglantilar">
        {(["giris", "uye", "kurumsal", "unuttum"] as Mod[]).filter((m) => m !== mod).map((m) => (
          <button key={m} onClick={() => { setMod(m); setBilgi(""); }}>{{ giris: "Giriş yap", uye: "Üye ol", kurumsal: "Kurumsal üye ol", unuttum: "Şifremi unuttum" }[m]}</button>
        ))}
      </div>
      <button type="button" className="ince sepete" onClick={onTakip}>Üye olmadan verdiğim siparişi takip et</button>
    </section>
  );
}

// Google / Apple düğmeleri yalnızca Supabase'de o giriş yöntemi açıldıysa görünür.
function SosyalGiris({ calistir }: { calistir: (is: () => PromiseLike<{ error: { message: string } | null }>, basarili: string) => Promise<boolean | void> }) {
  const [acik, setAcik] = useState<("google" | "apple")[]>([]);
  useEffect(() => { acikGirisler().then(setAcik); }, []);
  if (!acik.length) return null;
  return (
    <div className="sosyal-giris">
      <span>veya</span>
      {acik.map((p) => (
        <button key={p} type="button" className={p} onClick={() => calistir(() => sb().auth.signInWithOAuth({ provider: p, options: { redirectTo: window.location.origin } }), "")}>
          <b aria-hidden="true">{p === "google" ? "G" : ""}</b>{p === "google" ? "Google" : "Apple"} ile devam et
        </button>
      ))}
      <small>Devam ederek Kullanım şartlarını ve KVKK aydınlatma metnini kabul etmiş olursunuz.</small>
    </div>
  );
}

// Mahalle yalnızca teslimat listesinden seçilir; böylece kayıtlı adres siparişte tanınır.
function AdresKonumu({ ilce, mahalle }: { ilce: string; mahalle: string }) {
  const liste = useKatalog().mahalleler.filter((m) => m.aktif);
  const [secili, setSecili] = useState(ilce);
  const mahalleler = liste.filter((m) => m.ilce === secili);
  return (<>
    <label>İlçe<select name="ilce" required value={secili} onChange={(e) => setSecili(e.target.value)}><option value="" disabled>Seçin</option>{[...new Set(liste.map((m) => m.ilce))].map((i) => <option key={i}>{i}</option>)}</select></label>
    <label>Mahalle<select key={secili} name="mahalle" required defaultValue={mahalleler.some((m) => m.ad === mahalle) ? mahalle : ""}><option value="" disabled>Seçin</option>{mahalleler.map((m) => <option key={m.id}>{m.ad}</option>)}</select></label>
  </>);
}

type Adres = { id: string; baslik: string; alici_adi: string; alici_telefon: string; ilce: string; mahalle: string; acik_adres: string };

const MENU = [
  ["siparis", "Siparişlerim", "kamyon"], ["hediye", "Hediye Geçmişim", "kalp"], ["puan", "Puanlarım", "puan"], ["yorum", "Değerlendirmelerim", "yildiz"],
  ["bilgi", "Üyelik Bilgilerim", "kisi"], ["adres", "Adreslerim", "adres"], ["gun", "Hatırlatmalarım", "takvim"], ["talep", "Destek Taleplerim", "yardim"], ["kupon", "Kuponlarım", "sepet"],
] as const;

function Panel({ ilkBolum, kurumsal, onKurumsal, uye, onFavoriler, onYardim, calistir, mesaj, bekliyor }: {
  ilkBolum: string; kurumsal: boolean; onKurumsal: () => void; uye: User; onFavoriler: () => void; onYardim: () => void; mesaj: React.ReactNode; bekliyor: boolean;
  calistir: (is: () => PromiseLike<{ error: { message: string } | null }>, basarili: string) => Promise<boolean | void>;
}) {
  const [profil, setProfil] = useState<{ ad_soyad: string; telefon: string } | null>(null);
  const [adresler, setAdresler] = useState<Adres[]>([]);
  const [form, setForm] = useState(false);
  const [duzenlenen, setDuzenlenen] = useState<Adres | null>(null);
  const [bolum, setBolum] = useState(ilkBolum);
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

  const satir = (ad: string, ikon: Parameters<typeof Ikon>[0]["ad"], tikla: () => void) => (
    <li key={ad}><button onClick={tikla}><Ikon ad={ikon} /><span>{ad}</span><Ikon ad="ileri" /></button></li>
  );
  const sec = (x: string) => { setBolum(x); window.scrollTo(0, 0); };

  if (bolum) return (
    <section className="kap hesap">
      <div className="hesap-ust">
        <button onClick={() => sec("")} aria-label="Hesabım menüsüne dön"><Ikon ad="geri" /></button>
        <h1>{MENU.find((m) => m[0] === bolum)?.[1]}</h1>
      </div>
      {mesaj}
      {bolum === "siparis" && <Siparislerim uyeId={uye.id} />}
      {bolum === "hediye" && <HediyeGecmisi uyeId={uye.id} />}
      {bolum === "puan" && <Puanlar uyeId={uye.id} />}
      {bolum === "yorum" && <Degerlendirmeler uyeId={uye.id} />}
      {bolum === "gun" && <OzelGunler uyeId={uye.id} />}
      {bolum === "kupon" && <Kuponlarim />}
      {bolum === "talep" && <Taleplerim uyeId={uye.id} />}
      {bolum === "bilgi" && (<>
        <p className="kucuk">{uye.email}</p>
      {profil && (
        <form onSubmit={(e) => { const v = oku(e); calistir(() => sb().from("profiller").update({ ad_soyad: v.ad, telefon: v.telefon }).eq("id", uye.id), "Bilgileriniz kaydedildi."); }}>
          <label>Ad soyad<input name="ad" defaultValue={profil.ad_soyad} maxLength={80} required /></label>
          <label>Telefon<input name="telefon" type="tel" defaultValue={profil.telefon} maxLength={20} required /></label>
          <button className="buton" disabled={bekliyor}>Kaydet</button>
        </form>
      )}
      {!kurumsal && <DogumGunu uyeId={uye.id} />}
      <details className="panel-satir"><summary>Hesabımı ve kişisel verilerimi silmek istiyorum</summary>
        <DestekFormu turler={["hesap"]} telefon={profil?.telefon ?? ""} />
      </details>
      </>)}
      {bolum === "adres" && (<>
      {!adresler.length && !form && <p className="bos">Henüz kayıtlı adresiniz yok. Sık gönderdiğiniz adresleri ekleyin, siparişte tek dokunuşla seçin.</p>}
      {adresler.map((a) => (
        <div className="adres" key={a.id}>
          <p><b>{a.baslik}</b> · {a.alici_adi}, {a.alici_telefon}<br />{a.acik_adres}, {a.mahalle}, {a.ilce}/Gaziantep</p>
          <button onClick={() => { setDuzenlenen(a); setForm(true); }}>Düzenle</button>
          <button onClick={async () => { if (await calistir(() => sb().from("adresler").delete().eq("id", a.id), "Adres silindi.")) yukle(); }}>Sil</button>
        </div>
      ))}
      {form ? (
        <form key={duzenlenen?.id ?? "yeni"} onSubmit={async (e) => {
          const v = oku(e) as unknown as Omit<Adres, "id">;
          if (await calistir(() => (duzenlenen ? sb().from("adresler").update(v).eq("id", duzenlenen.id) : sb().from("adresler").insert(v)), "Adres kaydedildi.")) { setForm(false); setDuzenlenen(null); yukle(); }
        }}>
          <label>Adres adı<input name="baslik" defaultValue={duzenlenen?.baslik} placeholder="Ev, iş, annem…" maxLength={40} required /></label>
          <label>Alıcı adı<input name="alici_adi" defaultValue={duzenlenen?.alici_adi} minLength={2} maxLength={80} required /></label>
          <label>Alıcı telefonu<input name="alici_telefon" defaultValue={duzenlenen?.alici_telefon} type="tel" minLength={10} maxLength={20} required /></label>
          <AdresKonumu ilce={duzenlenen?.ilce ?? ""} mahalle={duzenlenen?.mahalle ?? ""} />
          <label>Açık adres<textarea name="acik_adres" defaultValue={duzenlenen?.acik_adres} rows={2} minLength={5} maxLength={300} required /></label>
          <button className="buton" disabled={bekliyor}>Adresi kaydet</button>
          <button type="button" className="ince" onClick={() => { setForm(false); setDuzenlenen(null); }}>Vazgeç</button>
        </form>
      ) : <button className="ince" onClick={() => setForm(true)}>+ Yeni adres ekle</button>}

      </>)}
    </section>
  );

  return (
    <section className="kap hesap">
      <div className="hesap-ust"><h1>Hesabım</h1></div>
      <div className="hesap-kimlik"><b>{(profil?.ad_soyad || uye.email || "S").slice(0, 1).toLocaleUpperCase("tr")}</b><p><strong>{profil?.ad_soyad || "Hoş geldiniz"}</strong><small>{uye.email}</small></p></div>
      {mesaj}
      <ul className="hesap-menu kartli">
        {kurumsal && satir("Kurumsal Siparişler", "kamyon", onKurumsal)}
        {MENU.filter((m) => !kurumsal || ["siparis", "bilgi", "talep"].includes(m[0])).map(([x, ad, ikon]) => satir(ad, ikon, () => sec(x)))}
        {!kurumsal && satir("Favori Ürünlerim", "kalp", onFavoriler)}
        {satir("Yardım ve Destek", "yardim", onYardim)}
        {yonetici && satir("Yönetim Paneli", "panel", () => { window.location.href = "/#yonetim"; })}
        {satir("Çıkış Yap", "cikis", () => { calistir(async () => { await bildirimKapat(); const s = await sb().auth.signOut({ scope: "local" }); bildirimYenile("magaza").catch(() => {}); return s; }, ""); })}
      </ul>
      <BildirimAyari uygulama="magaza" />
    </section>
  );
}
