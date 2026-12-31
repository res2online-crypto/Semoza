"use client";
import KurumsalPaneli from "./KurumsalPaneli";
import SiparisSesi from "./SiparisSesi";
import GunKapasitesi from "./GunKapasitesi";
import BildirimPaneli from "./BildirimPaneli";
import BildirimSor from "./BildirimSor";
import AcilisPaneli from "./AcilisPaneli";
import SiparisIslemleri from "./SiparisIslemleri";
import YorumFotografi from "./YorumFotografi";
import DegisiklikOner from "./DegisiklikOner";
import { Kayitlar, Personel, Malzemeler, Gruplar, Yogunluk, Yedek, Sifirla } from "./Operasyon";
import Logo from "./Logo";
import ReklamPaneli from "./ReklamPaneli";
import Raporlar, { raporMenusu } from "./Raporlar";
import { girisEpostasi, kuryeAdi } from "../lib/kurye";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { tl, eslesir } from "../lib/arama";
import { slugla } from "../lib/urun";
import { bugun, tarihYazisi } from "../lib/teslimat";
import { ilceler } from "../lib/veri";
import { siteVarsayilan, type Kategori } from "../lib/site";
import RehberPaneli from "./RehberPaneli";
import { Gorunum, AnaSayfaYazilari, KurumsalSayfasi, Kategoriler, Sayfalar, AyarFormu } from "./SiteDuzenle";
import { durumAdlari } from "./Takip";
import { Seviyeler, TakipKimlikleri } from "./SeviyeReklam";
import { SiparisEk, Hazirlama, TopluUrun, MalzemeEk, Giderler, KampanyaRaporu, KuryeDurumu } from "./EkYonetim";
import { GecikmeUyarisi, Kisitlar, MesajAyarlari, HataKayitlari } from "./TakipYonetimi";
import { TalepPaneli } from "./Talepler";
import { magazaKoku } from "../lib/adres";
import { fotografKucult } from "../lib/kucult";

type Satir = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Sonuc = PromiseLike<{ error: { message: string } | null }>;

// Alan tanımı: [sütun, başlık, tür, seçenekler]
type Alan = [string, string, ("metin" | "uzun" | "sayi" | "evet" | "secim" | "tarih" | "saat" | "etiket")?, string[]?];

function Form({ alanlar, ilk, onKaydet, dugme = "Kaydet" }: { alanlar: Alan[]; ilk: Satir; onKaydet: (v: Satir) => void; dugme?: string }) {
  function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v: Satir = {};
    for (const [ad, , tur] of alanlar) {
      const x = String(f.get(ad) ?? "").trim();
      v[ad] = tur === "evet" ? f.has(ad) : tur === "sayi" ? (x === "" ? null : Number(x)) : tur === "tarih" ? x || null : tur === "etiket" ? f.getAll(ad).map(String) : x;
    }
    onKaydet(v);
  }
  return (
    <form onSubmit={gonder}>
      {alanlar.map(([ad, baslik, tur = "metin", secenek]) => tur === "evet" ? (
        <label className="onay" key={ad}><input type="checkbox" name={ad} defaultChecked={Boolean(ilk[ad])} /> {baslik}</label>
      ) : tur === "etiket" ? <EtiketSecimi key={ad} ad={ad} baslik={baslik} ilk={ilk[ad] ?? []} /> : (
        <label key={ad}>{baslik}
          {tur === "secim"
            ? <select key={secenek!.length} name={ad} defaultValue={ilk[ad] ?? secenek![0].split("|")[0]}>{secenek!.map((s) => { const [d, e] = s.split("|"); return <option key={s} value={d}>{e ?? d}</option>; })}</select>
            : tur === "uzun" ? <textarea name={ad} rows={8} defaultValue={String(ilk[ad] ?? "")} />
            : <input name={ad} type={tur === "sayi" ? "number" : tur === "tarih" ? "date" : tur === "saat" ? "time" : "text"} defaultValue={Array.isArray(ilk[ad]) ? ilk[ad].join(" ") : String(ilk[ad] ?? "").slice(0, tur === "saat" ? 5 : 2000)} />}
        </label>
      ))}
      <button className="buton">{dugme}</button>
    </form>
  );
}

function EtiketSecimi({ ad, baslik, ilk }: { ad: string; baslik: string; ilk: string[] }) {
  const [veri] = useTablo("kategoriler", "sira");
  // Silinmiş kategorilerin etiketi üründe kalır; liste gelmeden kayıtta da korunur.
  const bilinen = (veri as Kategori[]).map((k) => k.etiket);
  return (
    <fieldset>
      <legend>{baslik}</legend>
      {ilk.filter((e) => !bilinen.includes(e)).map((e) => <input key={e} type="hidden" name={ad} value={e} />)}
      {(veri as Kategori[]).map((k) => <label className="onay" key={k.etiket}><input type="checkbox" name={ad} value={k.etiket} defaultChecked={ilk.includes(k.etiket)} /> {k.ad}</label>)}
    </fieldset>
  );
}

function useTablo(tablo: string, sira: string, secim = "*") {
  const [veri, setVeri] = useState<Satir[]>([]);
  const yukle = useCallback(async () => {
    const { data } = await sb().from(tablo).select(secim).order(sira).limit(500);
    setVeri((data as Satir[]) ?? []);
  }, [tablo, sira, secim]);
  useEffect(() => { yukle(); }, [yukle]);
  return [veri, yukle] as const;
}

type Yap = (is: Sonuc, sonra?: () => void) => Promise<void>;

// Ekle / düzenle / sil listesi
function Liste({ tablo, anahtar, sira, alanlar, baslik, yap, yeni = {}, silinir = true }: {
  tablo: string; anahtar: string; sira: string; alanlar: Alan[]; baslik: (s: Satir) => string; yap: Yap; yeni?: Satir; silinir?: boolean;
}) {
  const [veri, yukle] = useTablo(tablo, sira);
  const [acik, setAcik] = useState<unknown>(null);
  return (
    <>
      <button className="ince" onClick={() => setAcik(acik === "yeni" ? null : "yeni")}>+ Yeni ekle</button>
      {acik === "yeni" && <Form alanlar={alanlar} ilk={yeni} onKaydet={(v) => yap(sb().from(tablo).insert(v), () => { setAcik(null); yukle(); })} />}
      {veri.map((s) => (
        <div className="panel-satir" key={s[anahtar]}>
          <button className="panel-baslik" onClick={() => setAcik(acik === s[anahtar] ? null : s[anahtar])}>{baslik(s)}</button>
          {acik === s[anahtar] && (<>
            <Form alanlar={alanlar} ilk={s} onKaydet={(v) => yap(sb().from(tablo).update(v).eq(anahtar, s[anahtar]), () => { setAcik(null); yukle(); })} />
            {silinir && <button className="hata" onClick={() => confirm("Silinsin mi?") && yap(sb().from(tablo).delete().eq(anahtar, s[anahtar]), yukle)}>Sil</button>}
          </>)}
        </div>
      ))}
    </>
  );
}

const wa = (tel: string, metin: string) => `https://wa.me/${tel.replace(/\D/g, "").replace(/^0/, "90")}?text=${encodeURIComponent(metin)}`;

async function hazirlikFotoYukle(id: string, uye: boolean, dosya: File, yap: Yap, yukle: () => void) {
  const kucuk = await fotografKucult(dosya);
  const yol = `hazirlik/${crypto.randomUUID()}.${kucuk.type === "image/png" ? "png" : kucuk.type === "image/webp" ? "webp" : "jpg"}`;
  const { error } = await sb().storage.from("urun-gorselleri").upload(yol, kucuk, { contentType: kucuk.type });
  if (error) return alert("Fotoğraf yüklenemedi. Tekrar deneyin.");
  const foto = sb().storage.from("urun-gorselleri").getPublicUrl(yol).data.publicUrl;
  const kayit = sb().from("onaylar").upsert({ siparis_id: id, foto, durum: "hazir", gonderim: null, sebep: "", otomatik: false });
  if (!uye) return void (await yap(kayit, yukle));
  // Üye müşteriye bildirim, WhatsApp düğmesini beklemeden fotoğraf yüklenir yüklenmez gider (15 dakika da o an başlar).
  if ((await kayit).error) return alert("Fotoğraf kaydedilemedi. Tekrar deneyin.");
  await yap(sb().from("onaylar").update({ durum: "bekliyor" }).eq("siparis_id", id), yukle);
}

// Sıradaki aşama düğmesi ve hazırlanan ürünün fotoğraf onayı
function Asama({ siparis: s, onayAcik, ozelGun, yap, yukle }: { siparis: Satir; onayAcik: boolean; ozelGun: boolean; yap: Yap; yukle: () => void }) {
  const [yukleniyor, setYukleniyor] = useState(false);
  const o: Satir | undefined = Array.isArray(s.onay) ? s.onay[0] : s.onay;
  const ilerle = (durum: string) => yap(sb().from("siparisler").update({ durum }).eq("id", s.id), yukle);
  const onayla = (deger: Satir) => yap(sb().from("onaylar").update(deger).eq("siparis_id", s.id), yukle);

  async function fotografEkle(dosya?: File) {
    if (!dosya) return;
    setYukleniyor(true);
    await hazirlikFotoYukle(s.id, Boolean(s.kullanici_id), dosya, yap, yukle);
    setYukleniyor(false);
  }

  // Özel günde her aşamadan doğrudan "Teslim edildi" denebilir.
  const teslimDugmesi = ozelGun && <button className="buton sepete" onClick={() => confirm("Sipariş teslim edildi olarak işaretlensin mi?") && ilerle("teslim_edildi")}>Teslim edildi</button>;
  if (ozelGun && s.durum === "kuryede") return <>{teslimDugmesi}</>;
  if (ozelGun && (s.durum === "hazirlaniyor" || s.durum === "hazir")) return <><button className="buton sepete" onClick={() => ilerle("kuryede")}>Arabaya verildi</button>{teslimDugmesi}</>;
  if (ozelGun && (s.durum === "yeni" || s.durum === "odeme_onaylandi")) return <><button className="buton sepete" onClick={() => ilerle("hazirlaniyor")}>Hazırlanmaya başla</button>{teslimDugmesi}</>;
  if (s.durum === "yeni" || s.durum === "odeme_onaylandi") return <button className="buton sepete" onClick={() => ilerle("hazirlaniyor")}>Hazırlanmaya başla</button>;
  if (s.durum === "kuryede") return <button className="buton sepete" onClick={() => confirm("Teslim fotoğrafını kurye kendi sayfasından çeker. Buradan işaretlerseniz FOTOĞRAF KAYDEDİLMEZ. Devam edilsin mi?") && ilerle("teslim_edildi")}>Fotoğrafsız teslim edildi</button>;
  if (s.durum !== "hazirlaniyor" && s.durum !== "hazir") return null;
  if (!onayAcik) return <button className="buton sepete" onClick={() => ilerle("kuryede")}>Arabaya verildi</button>;
  const mesaj = o && `Dizayn Çiçek: ${s.no} numaralı siparişiniz hazır. 15 dakika içinde fotoğrafı onaylayın veya reddedin: ${magazaKoku()}/#onay-${o.token}`;
  return (
    <div className="onay-kutu">
      {o && <a href={o.foto} target="_blank" rel="noreferrer"><img src={o.foto} alt="Hazırlanan ürün" /></a>}
      {o?.durum === "bekliyor" && <p><b>Müşteri onayı bekleniyor.</b> Otomatik onay: {new Date(new Date(o.gonderim).getTime() + 15 * 60000).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</p>}
      {o?.durum === "onaylandi" && <p><b>✓ {o.otomatik ? "Süre doldu, otomatik onaylandı" : "Müşteri onayladı"}</b></p>}
      {o?.durum === "reddedildi" && <p className="hata"><b>Müşteri reddetti.</b>{o.sebep && ` ${o.sebep}`}</p>}
      {o?.durum !== "onaylandi" && (
        <div className="foto-cek">
          <label className="kamera-kutu">
            <span aria-hidden="true">📷</span>
            <b>{o ? "Yeniden fotoğraf çek" : "Kamerayı aç, fotoğraf çek"}</b>
            <small>Hazırlanan ürünün fotoğrafı</small>
            <input type="file" accept="image/*" capture="environment" disabled={yukleniyor} onChange={(e) => { fotografEkle(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <label className="galeri-sec">🖼️ Galeriden seç<input type="file" accept="image/*" disabled={yukleniyor} onChange={(e) => { fotografEkle(e.target.files?.[0]); e.target.value = ""; }} /></label>
        </div>
      )}
      {yukleniyor && <p className="yukleniyor">Yükleniyor…</p>}
      {o && (o.durum === "hazir" || o.durum === "bekliyor") && (
        <a className="buton sepete" href={wa(s.gonderen_telefon, mesaj!)} target="_blank" rel="noreferrer" onClick={() => { if (o.durum === "hazir") onayla({ durum: "bekliyor" }); }}>
          Müşteriye WhatsApp&apos;tan gönder
        </a>
      )}
      {o && o.durum !== "onaylandi" && <button onClick={() => confirm("Müşteri telefonda onayladı mı?") && onayla({ durum: "onaylandi", otomatik: false })}>Müşteri telefonda onayladı</button>}
      {o?.durum === "onaylandi" && <button className="buton sepete" onClick={() => ilerle("kuryede")}>Arabaya verildi</button>}
    </div>
  );
}

const gruplananDurum = (d: string) => (d === "odeme_onaylandi" ? "yeni" : d === "hazir" ? "hazirlaniyor" : d);
const onayKaydi = (s: Satir): Satir | undefined => (Array.isArray(s.onay) ? s.onay[0] : s.onay);
const sayaclar: [string, string, (s: Satir) => boolean][] = [
  ["", "Tümü", () => true],
  ...["yeni", "hazirlaniyor", "kuryede", "teslim_edildi"].map((d): [string, string, (s: Satir) => boolean] => [d, durumAdlari[d], (s) => gruplananDurum(s.durum) === d]),
  ["onay_bekliyor", "Onay bekliyor", (s) => gruplananDurum(s.durum) === "hazirlaniyor" && onayKaydi(s)?.durum === "bekliyor"],
  ["onay_red", "Müşteri reddetti", (s) => gruplananDurum(s.durum) === "hazirlaniyor" && onayKaydi(s)?.durum === "reddedildi"],
  ["teslim_edilemedi", durumAdlari.teslim_edilemedi, (s) => s.durum === "teslim_edilemedi"],
  ["iptal", "İptal edildi", (s) => s.durum === "iptal"],
];
const SAYFA = 20;

// Teslimata ne kadar kaldığı (Gaziantep saati, UTC+3)
function kalanYazi(s: Satir) {
  const k = s.kalemler[0];
  if (!k || ["teslim_edildi", "iptal"].includes(s.durum)) return "";
  const saat = String(k.saat_yazi).match(/\d{1,2}:\d{2}/g)?.pop() ?? "23:59";
  const dk = Math.round((new Date(`${k.tarih}T${saat.padStart(5, "0")}:00+03:00`).getTime() - Date.now()) / 60000);
  if (Number.isNaN(dk)) return "";
  if (dk < 0) return "Süresi geçti";
  return dk >= 1440 ? `${Math.floor(dk / 1440)} gün ${Math.floor((dk % 1440) / 60)} saat` : `${Math.floor(dk / 60)} saat ${dk % 60} dk`;
}

function excelIndir(liste: Satir[]) {
  const hucre = (x: unknown) => { const t = String(x ?? ""); return `"${(/^[=+\-@\t\r]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; };
  const satirlar = [["Sipariş No", "Durum", "Teslimat günü", "Saat", "Ürünler", "Toplam (TL)", "Alıcı", "Alıcı telefon", "Adres", "Gönderen", "Gönderen telefon", "Satıcıya not"],
    ...liste.map((s) => [s.no, durumAdlari[s.durum], s.kalemler[0]?.tarih, s.kalemler[0]?.saat_yazi, s.kalemler.map((k: Satir) => `${k.ad} x${k.adet}`).join(", "), s.toplam, s.alici_adi, s.alici_telefon, `${s.acik_adres}, ${s.mahalle}, ${s.ilce}`, s.gonderen_adi, s.gonderen_telefon, s.siparis_notu])];
  const url = URL.createObjectURL(new Blob(["\ufeff" + satirlar.map((x) => x.map(hucre).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = `dizayn-cicek-siparisler-${bugun()}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function Siparisler({ yap, ara, filtre, setFiltre, sahip }: { yap: Yap; ara: string; filtre: string; setFiltre: (f: string) => void; sahip: boolean }) {
  const [veri, yukle] = useTablo("siparisler", "olusturma", "*, kalemler:siparis_kalemleri(*), gorev:kurye_gorevleri(token,teslim_foto,teslim_zamani,kurye_id), onay:onaylar(*)");
  const [ayarlar, ayarYukle] = useTablo("ayarlar", "anahtar");
  const [urunler] = useTablo("urunler", "kod", "kod,fotograflar");
  const [kuryeler] = useTablo("kuryeler", "ad");
  const ozelGun = ayarlar.find((a) => a.anahtar === "ozel_gun")?.deger === "acik";
  const onayAcik = !ozelGun && ayarlar.find((a) => a.anahtar === "foto_onay")?.deger !== "kapali";
  const qrAcik = ayarlar.find((a) => a.anahtar === "qr_hediye")?.deger !== "kapali";
  // Süresi dolan onaylar işlenir; liste açıkken 20 saniyede bir yenilenir.
  useEffect(() => {
    const z = setInterval(async () => { if (!document.hidden) { await sb().rpc("onay_suresi_dolanlar"); yukle(); } }, 20000);
    return () => clearInterval(z);
  }, [yukle]);
  const [bas, setBas] = useState("");
  const [bit, setBit] = useState("");
  const [ilce, setIlce] = useState("");
  const [kuryeSuz, setKuryeSuz] = useState("");
  const [sayfa, setSayfa] = useState(0);
  const [secili, setSecili] = useState<string[]>([]);
  const [acik, setAcik] = useState("");
  useEffect(() => { setSayfa(0); setSecili([]); setAcik(""); }, [filtre, ara, bas, bit, ilce, kuryeSuz]);

  const uyar = sayaclar.find(([k]) => k === filtre)?.[2] ?? (() => true);
  const liste = [...veri].reverse().filter((s) =>
    uyar(s) && (!ilce || s.ilce === ilce) && (!kuryeSuz || (Array.isArray(s.gorev) ? s.gorev[0] : s.gorev)?.kurye_id === kuryeSuz) && ((!bas && !bit) || s.kalemler.some((k: Satir) => (!bas || k.tarih >= bas) && (!bit || k.tarih <= bit))) &&
    (!ara || eslesir(`${s.no} ${s.alici_adi} ${s.gonderen_adi} ${s.alici_telefon} ${s.gonderen_telefon} ${s.mahalle} ${s.kalemler.map((k: Satir) => k.ad).join(" ")}`, ara)));
  const sayfaSayisi = Math.max(1, Math.ceil(liste.length / SAYFA));
  const no = Math.min(sayfa, sayfaSayisi - 1);
  const gorunen = liste.slice(no * SAYFA, (no + 1) * SAYFA);
  const secilenler = liste.filter((s) => secili.includes(s.id));
  const foto = (kod: string) => urunler.find((u) => u.kod === kod)?.fotograflar?.[0];

  async function gorselAc(yol: string, kova = "musteri-gorselleri") {
    const pencere = window.open("", "_blank");
    const { data } = await sb().storage.from(kova).createSignedUrl(yol, 300);
    if (data && pencere) pencere.location.href = data.signedUrl; else pencere?.close();
  }

  // Toplu ilerletme: yalnızca Yeni → Hazırlanıyor ve Hazırlanıyor → Arabaya verildi.
  // "Teslim edildi" toplu yapılmaz; teslim fotoğrafı her siparişte ayrı çekilir.
  async function topluIlerlet() {
    const isler = secilenler.map((s) => ({ s, hedef: gruplananDurum(s.durum) === "yeni" ? "hazirlaniyor" : gruplananDurum(s.durum) === "hazirlaniyor" ? "kuryede" : "" })).filter((x) => x.hedef);
    if (!isler.length) return alert("Seçilenlerde ilerletilebilecek sipariş yok. Toplu ilerletme Yeni ve Hazırlanıyor siparişlerinde çalışır.");
    if (!confirm(`${isler.length} sipariş bir sonraki aşamaya geçirilsin mi?`)) return;
    const olmayan: string[] = [];
    for (const { s, hedef } of isler) {
      const { error } = await sb().from("siparisler").update({ durum: hedef }).eq("id", s.id);
      if (error) olmayan.push(s.no);
    }
    setSecili([]); yukle();
    if (olmayan.length) alert(`Şunlar ilerletilemedi (fotoğraf onayı bekliyor olabilir): ${olmayan.join(", ")}`);
  }

  async function topluTeslim() {
    const isler = secilenler.filter((s) => !["teslim_edildi", "iptal"].includes(s.durum));
    if (!isler.length) return alert("Seçilenlerde teslim edildi yapılacak sipariş yok.");
    if (!confirm(`${isler.length} sipariş "Teslim edildi" olarak işaretlensin mi? Teslim fotoğrafı kaydedilmeyecek.`)) return;
    const { error } = await sb().from("siparisler").update({ durum: "teslim_edildi", sorun: "" }).in("id", isler.map((s) => s.id));
    setSecili([]); yukle();
    if (error) alert("İşaretlenemedi. Tekrar deneyin.");
  }

  async function kuryeAta(kurye: string) {
    const isler = secilenler.filter((s) => !["teslim_edildi", "iptal"].includes(s.durum));
    if (!isler.length) return alert("Seçilenlerde kurye atanacak sipariş yok.");
    await yap(sb().from("kurye_gorevleri").update({ kurye_id: kurye || null }).in("siparis_id", isler.map((s) => s.id)), () => { setSecili([]); yukle(); });
  }

  const s = acik ? veri.find((x) => x.id === acik) : undefined;
  if (s) {
    const gorev = Array.isArray(s.gorev) ? s.gorev[0] : s.gorev;
    const kuryeAdresi = gorev && `${magazaKoku()}/#kurye-${gorev.token}`;
    const mesaj = `Dizayn Çiçek: ${s.no} numaralı siparişinizin durumu "${durumAdlari[s.durum]}".${s.sorun ? ` Sebep: ${s.sorun}` : ""}`;
    const asamalar = ["yeni", "hazirlaniyor", "kuryede", "teslim_edildi"];
    const adim = asamalar.indexOf(gruplananDurum(s.durum));
    const kisi = (simge: string, rol: string, ad: string, tel: string, ek?: ReactNode) => (
      <section className="sip-kart">
        <h3><i aria-hidden="true">{simge}</i>{rol}</h3>
        <p className="sip-ad">{ad}</p>
        <p className="sip-soluk">{tel}</p>
        {ek}
      </section>
    );
    return (
      <div className="sip">
        <button className="ince" onClick={() => setAcik("")}>‹ Listeye dön</button>

        <header className={`sip-bas ${s.durum}`}>
          <span className="sip-rozet">{durumAdlari[s.durum]}</span>
          <h2>{s.no}</h2>
          <p>Toplam <b>{tl(s.toplam)}</b></p>
          {adim >= 0 && <ol className="sip-adim">{asamalar.map((a, n) => <li key={a} className={n <= adim ? "tamam" : ""}><i>{n < adim || adim === 3 ? "✓" : n + 1}</i>{durumAdlari[a]}</li>)}</ol>}
        </header>
        {s.once_ara && <p className="sip-uyari">📞 Teslimattan önce alıcı aranacak.</p>}

        {s.kalemler.map((k: Satir) => (
          <section className="sip-kart" key={k.id}>
            <div className="sip-urun">
              {foto(k.urun_kodu) ? <img src={foto(k.urun_kodu)} alt="" /> : <span aria-hidden="true">💐</span>}
              <div><p className="sip-ad">{k.ad} × {k.adet}</p><p className="sip-soluk">{k.urun_kodu}</p></div>
            </div>
            <p className="sip-zaman">🗓️ {tarihYazisi(k.tarih)}, {k.saat_yazi}</p>
            {k.celenk_yazisi && <p className="sip-not"><small>Çelenk yazısı</small>{k.celenk_yazisi}</p>}
            {k.secim?.hediyeMesaji && <p className="sip-not"><small>💌 Kart mesajı</small>{k.secim.hediyeMesaji}</p>}
            {k.gorsel && <button className="ince" onClick={() => gorselAc(k.gorsel)}>Müşteri görselini aç</button>}
          </section>
        ))}
        {s.siparis_notu && <p className="sip-not"><small>📝 Satıcıya not</small>{s.siparis_notu}</p>}

        {kisi("📍", "Alıcı", s.alici_adi, s.alici_telefon, <>
          <p className="sip-adres">{s.acik_adres}, {s.mahalle}, {s.ilce}</p>
          <a className="sip-ara" href={`tel:${s.alici_telefon}`}>📞 Alıcıyı ara</a>
        </>)}
        {kisi("👤", "Gönderen", s.gonderen_adi, s.gonderen_telefon, <>
          {s.gonderen_gizli && <p className="sip-soluk">Alıcıdan gizli</p>}
          <p className="sip-ikili">
            <a className="sip-ara" href={`tel:${s.gonderen_telefon}`}>📞 Göndericiyi ara</a>
            <a className="sip-ara" href={wa(s.gonderen_telefon, mesaj)} target="_blank" rel="noreferrer">💬 WhatsApp'tan bildir</a>
          </p>
        </>)}

        <section className="sip-kart sip-islem">
          <h3><i aria-hidden="true">🚚</i>Teslimat</h3>
          {(s.indirim > 0 || s.puan_kullanilan > 0) && <p className="sip-soluk">{s.indirim > 0 && `İndirim ${tl(s.indirim)} ${s.kupon_kodu} `}{s.puan_kullanilan > 0 && `Puan ${s.puan_kullanilan}`}</p>}
          {gorev?.teslim_foto && <>
            <p><b>Teslim:</b> {new Date(gorev.teslim_zamani).toLocaleString("tr-TR")}</p>
            <button className="ince" onClick={() => gorselAc(gorev.teslim_foto, "teslim-fotograflari")}>📷 Teslim fotoğrafını aç</button>
          </>}
          {gorev && kuryeler.length > 0 && (
            <label>Kurye
              <select value={gorev.kurye_id ?? ""} onChange={(e) => yap(sb().from("kurye_gorevleri").update({ kurye_id: e.target.value || null }).eq("siparis_id", s.id), yukle)}>
                <option value="">Atanmadı (tüm kuryeler görür)</option>
                {kuryeler.filter((k) => k.aktif || k.kullanici_id === gorev.kurye_id).map((k) => <option key={k.kullanici_id} value={k.kullanici_id}>{k.ad}</option>)}
              </select>
            </label>
          )}
          <DegisiklikOner key={"d" + s.id} id={s.id} no={s.no} telefon={s.gonderen_telefon} acik={["yeni", "odeme_onaylandi", "hazirlaniyor", "hazir"].includes(s.durum)} />
          <Asama siparis={s} onayAcik={onayAcik} ozelGun={ozelGun} yap={yap} yukle={yukle} />
          <label>Durumu elle düzelt
            <select value={s.durum} disabled={s.durum === "iptal"} onChange={(e) => yap(sb().from("siparisler").update({ durum: e.target.value }).eq("id", s.id), yukle)}>
              {Object.entries(durumAdlari).filter(([k]) => k === s.durum || (k !== "hazir" && k !== "odeme_onaylandi" && k !== "iptal")).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </section>

        <SiparisEk key={s.id} id={s.id} durum={s.durum} />

        <div className="sip-dugmeler">
          <a href={`/#yazdir-${s.no}`} target="_blank"><i aria-hidden="true">🖨️</i>Notu yazdır</a>
          {kuryeAdresi && <a href={`https://wa.me/?text=${encodeURIComponent(`Teslimat ${s.no}: ${kuryeAdresi}`)}`} target="_blank" rel="noreferrer"><i aria-hidden="true">🛵</i>Kuryeye gönder</a>}
          {kuryeAdresi && <a href={kuryeAdresi} target="_blank" rel="noreferrer"><i aria-hidden="true">🗺️</i>Kurye sayfası</a>}
        </div>
        <section className="sip-kart sip-diger"><SiparisIslemleri siparis={s} sahip={sahip} yukle={yukle} /></section>
      </div>
    );
  }

  return (
    <>
      <div className="yp-sayaclar">
        {sayaclar.map(([k, ad, uygun]) => <button key={k} aria-pressed={k === filtre} onClick={() => setFiltre(k)}>{ad}: <b>{veri.filter(uygun).length}</b></button>)}
      </div>
      {ozelGun && <p className="yp-uyari"><b>Özel gün modu AÇIK.</b> Ürün fotoğrafı ve teslim fotoğrafı istenmiyor. Özel gün bitince kapatmayı unutmayın.</p>}
      <div className="yp-kart">
        <div className="yp-baslik">
          <h2>Sipariş Listesi</h2>
          <button className="yp-dugme" onClick={() => excelIndir(secilenler.length ? secilenler : liste)}>Excel’e aktar</button>
        </div>
        <div className="yp-arac">
          <button className="yp-dugme" disabled={!secilenler.length} onClick={() => window.open(`/#yazdir-${secilenler.map((x) => x.no).join("_")}`, "_blank")}>Yazdır ({secilenler.length})</button>
          <button className="yp-dugme" disabled={secilenler.length !== 1} onClick={topluIlerlet}>İlerlet</button>
          <button className="yp-dugme" disabled={!secilenler.length} onClick={topluIlerlet}>Toplu ilerlet</button>
          {ozelGun && <button className="yp-dugme" disabled={!secilenler.length} onClick={topluTeslim}>Teslim edildi ({secilenler.length})</button>}
          {kuryeler.length > 0 && <select value="-" disabled={!secilenler.length} aria-label="Seçilenlere kurye ata" onChange={(e) => kuryeAta(e.target.value)}>
            <option value="-" disabled>Kurye ata ({secilenler.length})</option><option value="">Atamayı kaldır</option>
            {kuryeler.filter((k) => k.aktif).map((k) => <option key={k.kullanici_id} value={k.kullanici_id}>{k.ad}</option>)}
          </select>}
          <select value={filtre} onChange={(e) => setFiltre(e.target.value)} aria-label="Durum">{sayaclar.map(([k, ad]) => <option key={k} value={k}>{k ? ad : "Tüm durumlar"}</option>)}</select>
          <select value={ilce} onChange={(e) => setIlce(e.target.value)} aria-label="İlçe"><option value="">Tüm ilçeler</option>{ilceler.map((i) => <option key={i}>{i}</option>)}</select>
          {kuryeler.length > 0 && <select value={kuryeSuz} onChange={(e) => setKuryeSuz(e.target.value)} aria-label="Kuryeye göre süz"><option value="">Tüm kuryeler</option>{kuryeler.map((k) => <option key={k.kullanici_id} value={k.kullanici_id}>{k.ad}</option>)}</select>}
          <label>Başlangıç<input type="date" value={bas} onChange={(e) => setBas(e.target.value)} /></label>
          <label>Bitiş<input type="date" value={bit} onChange={(e) => setBit(e.target.value)} /></label>
          <select value={no} onChange={(e) => setSayfa(Number(e.target.value))} aria-label="Sayfa">{Array.from({ length: sayfaSayisi }, (_, i) => <option key={i} value={i}>{i + 1}. Sayfa</option>)}</select>
          <button className="yp-dugme bos" onClick={yukle}>Yenile</button>
          <SiparisSesi />
          {sahip && <button className={ozelGun ? "yp-dugme ozel" : "yp-dugme bos"} aria-pressed={ozelGun}
            onClick={() => confirm(ozelGun ? "Özel gün modu KAPATILSIN mı? Fotoğraflar yeniden istenir." : "Özel gün modu AÇILSIN mı? Ürün fotoğrafı ve teslim fotoğrafı istenmez.") && yap(sb().from("ayarlar").update({ deger: ozelGun ? "kapali" : "acik" }).eq("anahtar", "ozel_gun"), ayarYukle)}>
            Özel gün modu: {ozelGun ? "AÇIK" : "KAPALI"}
          </button>}
          {sahip && !ozelGun && <button className={onayAcik ? "yp-dugme" : "yp-dugme bos"} aria-pressed={onayAcik}
            onClick={() => confirm(onayAcik ? "Fotoğraf onayı KAPATILSIN mı? Siparişler onaysız arabaya verilebilir." : "Fotoğraf onayı AÇILSIN mı?") && yap(sb().from("ayarlar").update({ deger: onayAcik ? "kapali" : "acik" }).eq("anahtar", "foto_onay"), ayarYukle)}>
            Fotoğraf onayı: {onayAcik ? "AÇIK" : "KAPALI"}
          </button>}
          {sahip && <button className={qrAcik ? "yp-dugme" : "yp-dugme bos"} aria-pressed={qrAcik}
            onClick={() => confirm(qrAcik ? "QR kodlu hediye KAPATILSIN mı?" : "QR kodlu hediye AÇILSIN mı?") && yap(sb().from("ayarlar").update({ deger: qrAcik ? "kapali" : "acik" }).eq("anahtar", "qr_hediye"), ayarYukle)}>
            QR hediye: {qrAcik ? "AÇIK" : "KAPALI"}
          </button>}
        </div>
        {!liste.length ? <p className="hata">Sipariş bulunamadı</p> : (
          <div className="yp-tablo">
            <table>
              <thead><tr>
                <th><label><input type="checkbox" checked={gorunen.every((x) => secili.includes(x.id))} onChange={(e) => setSecili(e.target.checked ? gorunen.map((x) => x.id) : [])} />Tümünü seç</label></th>
                <th>Görsel</th><th>Ürünler</th><th>Sipariş No</th><th>Sipariş Durumu</th><th>Teslimat Zamanı</th><th>Fiyat</th><th>Adres</th><th>Açıklama</th><th>İşlem</th>
              </tr></thead>
              <tbody>{gorunen.map((s) => {
                const o = onayKaydi(s);
                const kalan = kalanYazi(s);
                return (
                  <tr key={s.id}>
                    <td><input type="checkbox" aria-label={`${s.no} seç`} checked={secili.includes(s.id)} onChange={(e) => setSecili(e.target.checked ? [...secili, s.id] : secili.filter((x) => x !== s.id))} /></td>
                    <td>{foto(s.kalemler[0]?.urun_kodu) ? <img src={foto(s.kalemler[0].urun_kodu)} alt="" /> : <span className="yp-bos">Fotoğraf yok</span>}</td>
                    <td>{s.kalemler.map((k: Satir) => <p key={k.id}>{k.ad}<br /><small>{k.urun_kodu} ({k.adet} adet)</small></p>)}</td>
                    <td><b>{s.no}</b></td>
                    <td><span className={`yp-rozet ${gruplananDurum(s.durum)}`}>{durumAdlari[s.durum]}</span></td>
                    <td>{s.kalemler[0] && <>{tarihYazisi(s.kalemler[0].tarih)}<br />{s.kalemler[0].saat_yazi}</>}{kalan && <><br /><small className={kalan === "Süresi geçti" ? "hata" : ""}>{kalan}</small></>}</td>
                    <td>{tl(s.toplam)}</td>
                    <td><b>{s.alici_adi}</b><br />{s.alici_telefon}<br />{s.acik_adres}<br />{s.mahalle}, {s.ilce}</td>
                    <td>
                      {s.kalemler.map((k: Satir) => <p key={k.id}>{k.celenk_yazisi && <>Çelenk: {k.celenk_yazisi}</>}{k.secim?.hediyeMesaji && <>Mesaj: {k.secim.hediyeMesaji}</>}{k.gorsel && <span className="yp-rozet uyari">Müşteri görseli var</span>}</p>)}
                      {s.siparis_notu && <p>Satıcıya not: {s.siparis_notu}</p>}
                      {s.once_ara && <span className="yp-rozet uyari">Önce alıcıyı ara</span>}
                      {o?.durum === "bekliyor" && <span className="yp-rozet uyari">Onay bekliyor</span>}
                      {o?.durum === "onaylandi" && <span className="yp-rozet teslim_edildi">Fotoğraf onaylı</span>}
                      {o?.durum === "reddedildi" && <span className="yp-rozet iptal">Fotoğraf reddedildi</span>}
                    </td>
                    <td className="yp-islem">
                      <button className="yp-dugme" onClick={() => { setAcik(s.id); window.scrollTo(0, 0); }}>Sipariş detay</button>
                      {ozelGun && !["teslim_edildi", "iptal"].includes(s.durum) && <button className="yp-dugme" onClick={() => confirm(`${s.no} teslim edildi olarak işaretlensin mi?`) && yap(sb().from("siparisler").update({ durum: "teslim_edildi", sorun: "" }).eq("id", s.id), yukle)}>Teslim edildi</button>}
                      {onayAcik && gruplananDurum(s.durum) === "hazirlaniyor" && o?.durum !== "onaylandi" && (
                        <label className="yp-dugme yp-foto">{o ? "Fotoğrafı değiştir" : "Fotoğraf yükle"}
                          <input type="file" accept="image/*" onChange={(e) => { const d = e.target.files?.[0]; if (d) hazirlikFotoYukle(s.id, Boolean(s.kullanici_id), d, yap, yukle); e.target.value = ""; }} />
                        </label>
                      )}
                      <a className="yp-dugme bos" href={`/#yazdir-${s.no}`} target="_blank">Fiş yazdır</a>
                    </td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
        {liste.length > 0 && <p className="kucuk">{liste.length} sipariş. Tabloyu sağa kaydırarak tüm sütunları görebilirsiniz.</p>}
      </div>
    </>
  );
}

const urunAlanlari: Alan[] = [
  ["ad", "Ürün adı"], ["tur", "Çiçek türü"], ["tip", "Ürün tipi", "secim", ["cicek", "celenk", "ferforje", "kisisel"]],
  ["fiyat", "Fiyat (TL)", "sayi"], ["indirimli", "İndirimli fiyat (boş bırakılabilir)", "sayi"], ["stok", "Stok", "sayi"],
  ["etiketler", "Kategoriler", "etiket"],
  ["seo_baslik", "Arama motoru başlığı (boşsa ürün adı, en fazla 70 harf)"], ["seo_aciklama", "Arama motoru açıklaması (en fazla 170 harf)"],
  ["renk_adi", "Renk (müşteri filtresi için, örn. Kırmızı)"], ["sira", "Sıralama (küçük sayı önde görünür)", "sayi"],
  ["hazirlik_gun", "Kaç gün önceden sipariş edilmeli (0 = aynı gün)", "sayi"], ["yayin_tarihi", "Satışa çıkacağı tarih (boşsa hemen)", "tarih"],
  ["aciklama", "Açıklama (ölçüleri ayrı satıra yazın, örn. Ürün Yüksekliği: 30-40 cm)", "uzun"], ["kap", "Çizim (fotoğraf yoksa)", "secim", ["buket", "vazo", "kutu", "beton", "orkide", "seramik", "celenk", "ferforje"]], ["renk", "Çizim rengi"],
  ["doksan_dk", "90 dakika teslimata uygun", "evet"], ["aktif", "Satışta", "evet"],
];

function Urunler({ yap }: { yap: Yap }) {
  const [veri, yukle] = useTablo("urunler", "kod");
  const [acik, setAcik] = useState("");
  const [ara, setAra] = useState("");
  const yeniKod = `SMZ-${String(Math.max(0, ...veri.map((u) => Number(u.kod.slice(4)))) + 1).padStart(4, "0")}`;
  const temiz = (v: Satir) => ({ ...v, indirimli: v.indirimli || null, sira: v.sira || 0, hazirlik_gun: v.hazirlik_gun || 0 });

  async function dosyaYukle(u: Satir, dosya?: File) {
    if (!dosya) return;
    if (dosya.type.startsWith("image/")) dosya = await fotografKucult(dosya);
    const uz = (dosya.name.split(".").pop() || "jpg").toLowerCase();
    const yol = `${u.kod}/${Date.now()}.${uz}`;
    const { error } = await sb().storage.from("urun-gorselleri").upload(yol, dosya, { contentType: dosya.type });
    if (error) return alert("Yüklenemedi: fotoğraf (JPG/PNG/WEBP) veya MP4/MOV video, en fazla 25 MB.");
    const adres = sb().storage.from("urun-gorselleri").getPublicUrl(yol).data.publicUrl;
    await yap(sb().from("urunler").update(dosya.type.startsWith("video") ? { video: adres } : { fotograflar: [...u.fotograflar, adres] }).eq("kod", u.kod), yukle);
  }

  return (
    <>
      <input type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ürün ara" aria-label="Ürün ara" />
      <button className="ince" onClick={() => setAcik(acik === "yeni" ? "" : "yeni")}>+ Yeni ürün ({yeniKod})</button>
      {acik === "yeni" && <Form alanlar={urunAlanlari} ilk={{ aktif: true, stok: 10, renk: "#c2233b" }}
        onKaydet={(v) => yap(sb().from("urunler").insert({ ...temiz(v), kod: yeniKod, slug: slugla(v.ad) || yeniKod.toLowerCase() }), () => { setAcik(""); yukle(); })} />}
      {veri.filter((u) => !ara || eslesir(`${u.ad} ${u.kod}`, ara)).map((u) => (
        <div className="panel-satir" key={u.kod}>
          <button className="panel-baslik" onClick={() => setAcik(acik === u.kod ? "" : u.kod)}>{u.ad}<br /><small>{u.kod} · {tl(u.indirimli ?? u.fiyat)} · stok {u.stok}{u.aktif ? "" : " · kapalı"}</small></button>
          {acik === u.kod && (<>
            <div className="kucuk-fotolar">
              {u.fotograflar.map((f: string) => (
                <button key={f} aria-label="Fotoğrafı kaldır" onClick={() => confirm("Fotoğraf kaldırılsın mı?") && yap(sb().from("urunler").update({ fotograflar: u.fotograflar.filter((x: string) => x !== f) }).eq("kod", u.kod), yukle)}><img src={f} alt="" /></button>
              ))}
            </div>
            <small className="olcu">Ürün fotoğrafı ölçüsü: 1200 × 1500 piksel (dik). Video da dik olsun. Çiçek ortada dursun.</small>
            <label>Fotoğraf veya kısa video ekle<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" onChange={(e) => { dosyaYukle(u, e.target.files?.[0]); e.target.value = ""; }} /></label>
            {u.video && <button onClick={() => yap(sb().from("urunler").update({ video: "" }).eq("kod", u.kod), yukle)}>Videoyu kaldır</button>}
            <Form alanlar={urunAlanlari} ilk={u} onKaydet={(v) => yap(sb().from("urunler").update(temiz(v)).eq("kod", u.kod), yukle)} />
          </>)}
        </div>
      ))}
    </>
  );
}

function TopluMahalle({ yap }: { yap: Yap }) {
  return (
    <form onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      const adlar = String(f.get("adlar")).split(/[\n,]+/).map((x) => x.trim()).filter((x) => x.length > 1);
      if (adlar.length) yap(sb().from("mahalleler").upsert(adlar.map((ad) => ({ ilce: String(f.get("ilce")), ad, bolge: String(f.get("bolge")) })), { onConflict: "ilce,ad", ignoreDuplicates: true }));
    }}>
      <label>Toplu mahalle ekle: ilçe<select name="ilce">{ilceler.map((i) => <option key={i}>{i}</option>)}</select></label>
      <label>Bölge<select name="bolge"><option value="yakin">yakin</option><option value="uzak">uzak</option></select></label>
      <label>Mahalle adları (virgül veya alt alta)<textarea name="adlar" rows={3} required /></label>
      <button className="ince">Ekle</button>
    </form>
  );
}

const gruplar: [string, string, string][] = [
  ["yakin", "Yakın bölge saatleri", "Yakın işaretli mahallelerde gösterilir."],
  ["uzak", "Uzak bölge saatleri", "Uzak işaretli mahallelerde gösterilir."],
  ["celenk", "Çelenk ve ferforje saatleri", "Her satır müşterinin seçebileceği tek bir saattir."],
  ["doksan", "90 dakika teslimat", "Başlangıç: ilk sipariş saati. Bitiş: en geç teslim saati (son sipariş bundan 90 dakika önce)."],
];

function SaatSatiri({ d, grup, yap, yukle }: { d?: Satir; grup: string; yap: Yap; yukle: () => void }) {
  const tek = grup === "celenk";
  function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const bas = String(f.get("bas"));
    const bit = tek ? bas : String(f.get("bit"));
    if (!tek && bit <= bas) return alert("Bitiş saati başlangıçtan sonra olmalı.");
    if (d) yap(sb().from("dilimler").update({ bas, bit }).eq("kod", d.kod), yukle);
    else yap(sb().from("dilimler").insert({ kod: `${grup}-${Date.now().toString(36)}`, grup, bas, bit }), () => { form.reset(); yukle(); });
  }
  return (
    <form className="saat-satiri" onSubmit={kaydet}>
      <input name="bas" type="time" required defaultValue={d?.bas.slice(0, 5) ?? ""} aria-label={tek ? "Saat" : "Başlangıç"} />
      {!tek && <input name="bit" type="time" required defaultValue={d?.bit.slice(0, 5) ?? ""} aria-label="Bitiş" />}
      <button className="ince">{d ? "Kaydet" : "Ekle"}</button>
      {d && grup !== "doksan" && <button type="button" className="hata" onClick={() => confirm("Bu saat silinsin mi?") && yap(sb().from("dilimler").delete().eq("kod", d.kod), yukle)}>Sil</button>}
    </form>
  );
}

function Saatler({ yap }: { yap: Yap }) {
  const [veri, yukle] = useTablo("dilimler", "bas");
  return <>{gruplar.map(([grup, baslik, aciklama]) => {
    const liste = veri.filter((d) => d.grup === grup);
    return (
      <div className="panel-satir" key={grup}>
        <h2>{baslik}</h2>
        <p className="kucuk">{aciklama}</p>
        {liste.map((d) => <SaatSatiri key={d.kod + d.bas + d.bit} d={d} grup={grup} yap={yap} yukle={yukle} />)}
        {(grup !== "doksan" || !liste.length) && (<><p className="kucuk">Yeni ekle:</p><SaatSatiri grup={grup} yap={yap} yukle={yukle} /></>)}
      </div>
    );
  })}</>;
}

const ayarAdlari: Record<string, string> = {
  son_siparis: "Aynı gün son sipariş saati (SS:DD)", hazirlik_dk: "Hazırlık süresi (dakika)", gun_sayisi: "Kaç gün ileriye sipariş", gunluk_kapasite: "Günlük sipariş kapasitesi",
  dogum_yuzde: "Doğum günü indirimi (%), 0 = kapalı", dogum_gecerlilik_gun: "Doğum günü kuponu kaç gün geçerli", dogum_bekleme_gun: "Doğum günü kaydından kaç gün sonra indirim hak edilir", stok_esik: "Stok uyarısı: kaç adet ve altında", puan_yuzde: "Sadakat puanı (%)", davet_puani: "Davet ödülü (puan)", sirket_telefon: "Şirket telefonu", sirket_whatsapp: "WhatsApp numarası", duyuru: "Üst duyuru yazısı", kampanya_yazi: "Kategori sayfası kampanya yazısı", kampanya_kodu: "Kampanya kupon kodu (boşsa şerit görünmez)",
};

function Kampanyalar({ yap }: { yap: Yap }) {
  const [urunler] = useTablo("urunler", "ad", "kod,ad");
  const [kategoriler] = useTablo("kategoriler", "sira", "etiket,ad");
  const urunSecimi = ["|Tüm ürünler", ...urunler.map((u) => `${u.kod}|${u.ad}`)];
  const kategoriSecimi = ["|Tüm kategoriler", ...kategoriler.map((k) => `${k.etiket}|${k.ad}`)];
  const hedef = (s: Satir) => s.hedef_urun ? ` · yalnız ${urunler.find((u) => u.kod === s.hedef_urun)?.ad ?? s.hedef_urun}`
    : s.hedef_kategori ? ` · yalnız ${kategoriler.find((k) => k.etiket === s.hedef_kategori)?.ad ?? s.hedef_kategori} kategorisi` : "";
  return (<>
    <p className="kucuk">"Otomatik" kampanyalar kod istemez. Müşteriye özel indirim için e-posta yazın. Tek bir ürüne veya kategoriye özel yapmak için aşağıdan seçin; indirim yalnızca o ürünlerin tutarına uygulanır.</p>
    <Liste yap={yap} tablo="kuponlar" anahtar="kod" sira="kod" yeni={{ aktif: true, min_tutar: 0 }} baslik={(s) => `${s.kod} · ${s.tip === "yuzde" ? "%" + s.deger : tl(s.deger)}${hedef(s)}${s.otomatik ? " · otomatik" : ""}${s.aktif ? "" : " · kapalı"} · ${s.kullanim ?? 0} kullanım`}
      alanlar={[["kod", "Kod (BÜYÜK harf ve rakam, İngilizce harf)"], ["ad", "Kampanya adı"], ["tip", "Tip", "secim", ["yuzde", "tutar"]], ["deger", "Değer (% veya TL)", "sayi"], ["hedef_urun", "Yalnızca bu ürün", "secim", urunSecimi], ["hedef_kategori", "Yalnızca bu kategori", "secim", kategoriSecimi], ["min_tutar", "En az sepet tutarı", "sayi"], ["baslangic", "Başlangıç", "tarih"], ["bitis", "Bitiş", "tarih"], ["limit_sayi", "Kullanım sınırı", "sayi"], ["eposta", "Yalnızca bu e-postaya"], ["ilk_siparis", "Yalnızca ilk alışveriş", "evet"], ["otomatik", "Otomatik uygulansın", "evet"], ["aktif", "Açık", "evet"]]} />
    <Seviyeler />
  </>);
}

function Ayarlar({ yap }: { yap: Yap }) {
  const [veri, yukle] = useTablo("ayarlar", "anahtar");
  return <>{veri.filter((a) => !a.anahtar.startsWith("kapasite_") && !a.anahtar.startsWith("acilis_") && a.anahtar !== "foto_onay" && a.anahtar !== "qr_hediye" && a.anahtar !== "ozel_gun" && !(a.anahtar in siteVarsayilan) && a.anahtar !== "duyuru" && a.anahtar !== "satis_basladi" && !/^(seviye_|gumus_|altin_|ga4_|meta_pixel|tiktok_)/.test(a.anahtar)).map((a) => (
    <form className="panel-satir" key={a.anahtar} onSubmit={(e) => { e.preventDefault(); yap(sb().from("ayarlar").update({ deger: String(new FormData(e.currentTarget).get("deger")) }).eq("anahtar", a.anahtar), yukle); }}>
      <label>{ayarAdlari[a.anahtar] ?? a.anahtar}<input name="deger" defaultValue={a.deger} /></label>
      <button className="ince">Kaydet</button>
    </form>
  ))}</>;
}

function Ozet() {
  const [a] = useTablo("ayarlar", "anahtar");
  const esik = Number(a.find((x) => x.anahtar === "stok_esik")?.deger ?? 3);
  const [s] = useTablo("siparisler", "olusturma", "durum,toplam,olusturma,kalemler:siparis_kalemleri(tarih)");
  const [u] = useTablo("urunler", "stok", "kod,ad,stok");
  const [y] = useTablo("yorumlar", "id", "id,onay");
  const [b] = useTablo("stok_bildirimleri", "id");
  const gecerli = s.filter((x) => x.durum !== "iptal");
  const kutu = (ad: string, deger: string | number) => <div className="kutu-bilgi"><small>{ad}</small><h2>{deger}</h2></div>;
  return (
    <>
      <div className="rapor-kutular">
      {kutu("Bugün gelen sipariş", s.filter((x) => bugun(new Date(x.olusturma)) === bugun()).length)}
      {kutu("Bugün teslim edilecek", gecerli.filter((x) => x.durum !== "teslim_edildi" && x.kalemler.some((k: Satir) => k.tarih === bugun())).length)}
      {kutu("Bekleyen (yeni) sipariş", s.filter((x) => x.durum === "yeni").length)}
      {kutu("Toplam sipariş tutarı", tl(gecerli.reduce((t, x) => t + x.toplam, 0)))}
      {kutu("Onay bekleyen yorum", y.filter((x) => !x.onay).length)}
      {kutu("Stok bildirimi bekleyen", b.filter((x) => !x.bildirildi).length)}
      </div>
      <h2>Azalan stok</h2>
      {u.filter((x) => x.stok <= esik).map((x) => <p className="panel-satir" key={x.kod}><b>{x.ad}</b>: {x.stok} adet kaldı</p>)}
    </>
  );
}

function Musteriler({ yap }: { yap: Yap }) {
  const [p] = useTablo("profiller", "olusturma");
  const [b, bYukle] = useTablo("stok_bildirimleri", "id");
  const [a] = useTablo("aboneler", "olusturma");
  const [kuryeler] = useTablo("kuryeler", "ad");
  const uyeler = p.filter((x) => !kuryeler.some((k) => k.kullanici_adi && k.kullanici_id === x.id));
  return (
    <>
      <h2>Üyeler ({uyeler.length})</h2>
      {uyeler.map((x) => (
        <div className="panel-satir kisi" key={x.id}>
          <span className="kisi-harf" aria-hidden="true">{(x.ad_soyad || "?").charAt(0).toLocaleUpperCase("tr")}</span>
          <span><b>{x.ad_soyad || "(isimsiz)"}</b><br />{x.telefon ? <a href={`tel:${x.telefon}`}>{x.telefon}</a> : "Telefon yok"}</span>
        </div>
      ))}
      <h2>Stok bildirimi isteyenler</h2>
      {b.filter((x) => !x.bildirildi).map((x) => (
        <p className="panel-satir dugmeler" key={x.id}><b>{x.urun_kodu}</b> {x.telefon}
          <a className="ince" href={wa(x.telefon, `Dizayn Çiçek: Beklediğiniz ${x.urun_kodu} kodlu ürün tekrar stokta.`)} target="_blank" rel="noreferrer">WhatsApp</a>
          <button className="ince" onClick={() => yap(sb().from("stok_bildirimleri").update({ bildirildi: true }).eq("id", x.id), bYukle)}>Bildirildi</button>
        </p>
      ))}
      <h2>Kampanya aboneleri ({a.length})</h2>
      <textarea readOnly rows={4} value={a.map((x) => x.eposta).join(", ")} aria-label="Abone e-postaları" />
    </>
  );
}

function Yorumlar({ yap }: { yap: Yap }) {
  const [veri, yukle] = useTablo("yorumlar", "olusturma");
  if (!veri.length) return <p className="bos">Henüz yorum yok.</p>;
  return <>{[...veri].reverse().map((y) => (
    <div className="panel-satir" key={y.id}>
      <p><b>{y.ad}</b> <span className={y.onay ? "rozet yayinda" : "rozet"}>{y.onay ? "Yayında" : "Onay bekliyor"}</span></p>
      <p><span className="yildiz" role="img" aria-label={`${y.puan} yıldız`}>{"★".repeat(y.puan)}{"☆".repeat(Math.max(0, 5 - y.puan))}</span> · {y.urun_kodu}</p>
      {y.metin && <p className="alinti">{y.metin}</p>}
      {y.foto && <YorumFotografi yol={y.foto} />}
      <p className="dugmeler">
        <button className="ince" onClick={() => yap(sb().from("yorumlar").update({ onay: !y.onay }).eq("id", y.id), yukle)}>{y.onay ? "Yayından kaldır" : "Onayla"}</button>
        <button className="hata" onClick={() => confirm("Silinsin mi?") && yap(sb().from("yorumlar").delete().eq("id", y.id), yukle)}>Sil</button>
      </p>
    </div>
  ))}</>;
}

// Kurye hesabı işlemleri sunucuda yapılır (yalnızca yönetici).
const kuryeHesap = async (body: Record<string, string>) => {
  const { error } = await sb().functions.invoke("kurye-hesap", { body });
  if (!error) return { error: null };
  const g = await (error as { context?: Response }).context?.json?.().catch(() => null);
  return { error: g?.hata ? { code: "P0001", message: g.hata as string } : { message: "fetch" } };
};

function Kuryeler({ yap }: { yap: Yap }) {
  const [veri, yukle] = useTablo("kuryeler", "ad");
  const [sifreAcik, setSifreAcik] = useState("");
  function ekle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    yap(kuryeHesap({ islem: "ekle", ad: String(f.get("ad")), kullanici: kuryeAdi(String(f.get("kullanici"))), sifre: String(f.get("sifre")), telefon: String(f.get("telefon")) }), () => { form.reset(); yukle(); });
  }
  return (
    <>
      <p className="kucuk">Kullanıcı adını ve şifreyi siz belirleyin, kuryeye söyleyin. Kurye bunlarla kurye ekranına girer. Şifre sonradan görüntülenemez; unutulursa yenisini verirsiniz.</p>
      <form onSubmit={ekle}>
        <label>Kuryenin adı<input name="ad" required maxLength={60} /></label>
        <label>Kullanıcı adı<input name="kullanici" required minLength={3} maxLength={30} autoCapitalize="none" autoComplete="off" /></label>
        <label>Şifre (en az 8 karakter)<input name="sifre" required minLength={8} maxLength={72} autoCapitalize="none" autoComplete="off" /></label>
        <label>Telefonu<input name="telefon" type="tel" /></label>
        <button className="buton">Kurye hesabı aç</button>
      </form>
      {veri.map((k) => (
        <div className="panel-satir" key={k.kullanici_id}>
          <p><b>{k.ad}</b>{k.aktif ? "" : " · kapalı"}<br />{k.kullanici_adi ? `Kullanıcı adı: ${k.kullanici_adi}` : k.eposta} {k.telefon}</p>
          <p className="dugmeler">
            {k.kullanici_adi && <button className="ince" onClick={() => setSifreAcik(sifreAcik === k.kullanici_id ? "" : k.kullanici_id)}>Yeni şifre ver</button>}
            <button className="ince" onClick={() => yap(sb().from("kuryeler").update({ aktif: !k.aktif }).eq("kullanici_id", k.kullanici_id), yukle)}>{k.aktif ? "Girişini kapat" : "Girişini aç"}</button>
            <button className="hata" onClick={() => confirm("Kurye silinsin mi?") && yap(k.kullanici_adi ? kuryeHesap({ islem: "sil", id: k.kullanici_id }) : sb().from("kuryeler").delete().eq("kullanici_id", k.kullanici_id), yukle)}>Sil</button>
          </p>
          {sifreAcik === k.kullanici_id && (
            <form onSubmit={(e) => { e.preventDefault(); yap(kuryeHesap({ islem: "sifre", id: k.kullanici_id, sifre: String(new FormData(e.currentTarget).get("sifre")) }), () => setSifreAcik("")); }}>
              <label>Yeni şifre<input name="sifre" required minLength={8} maxLength={72} autoCapitalize="none" autoComplete="off" /></label>
              <button className="buton">Şifreyi kaydet</button>
            </form>
          )}
        </div>
      ))}
    </>
  );
}

// Sol menü: [grup başlığı, [anahtar, başlık, sipariş süzgeci][]]
const menu: [string, [string, string, string?][]][] = [
  ["Siparişler", [["Siparişler", "Siparişler", ""], ["Siparişler", "Teslim edilenler", "teslim_edildi"], ["Siparişler", "Teslim edilemeyenler", "teslim_edilemedi"], ["Siparişler", "İptal edilenler", "iptal"], ["Hazirlama", "Hazırlama listesi"], ["Talepler", "Müşteri talepleri"], ["KuryeDurum", "Kurye durumu"]]],
  ["Sipariş Ayarları", [["Teslimat", "Teslimat ayarları"], ["Kuryeler", "Kuryeler"]]],
  ["Ürün Ayarları", [["Ürünler", "Ürünler"], ["TopluUrun", "Toplu ürün işlemleri"], ["Kategoriler", "Kategoriler"], ["Malzemeler", "Malzeme ve reçete"]]],
  ["Kampanya ve Reklam", [["Kampanyalar", "Kampanyalar"], ["Reklam", "Reklam takibi"]]],
  ["Müşteriler", [["Müşteriler", "Müşteriler"], ["Yorumlar", "Yorumlar"], ["Kurumsal", "Kurumsal hesaplar"], ["Gruplar", "Müşteri grupları"]]],
  ["Raporlar", [["Özet", "Özet"], ["Yogunluk", "Sipariş yoğunluğu"], ...raporMenusu, ["Giderler", "Gelir ve gider"], ["KampanyaRapor", "Kampanya ve teslimat puanı"]]],
  ["Site Ayarları", [["Gorunum", "Logo, renk ve yazı"], ["AnaSayfaYazilari", "Ana sayfa yazıları"], ["Acilis", "Açılış animasyonu"], ["KurumsalSayfasi", "Kurumsal sayfası"], ["Blog", "Blog yazıları"], ["Rehberler", "İçerik ve Rehberler"], ["Sayfalar", "Sayfalar (iade, KVKK…)"]]],
  ["Yönetim Paneli Ayarları", [["Ayarlar", "Genel ayarlar"], ["Bildirimler", "Bildirimler"], ["Personel", "Personel ve yetkiler"], ["Kayitlar", "İşlem kayıtları"], ["Hatalar", "Hata kayıtları"], ["Yedek", "Yedek indir"], ["Sifirla", "Deneme verilerini sıfırla"]]],
];

// Personelin görebileceği bölümler; işletme sahibi ("sahip") hepsini görür.
const bolumYetkisi: Record<string, string> = { Bildirimler: "siparis", "Siparişler": "siparis", "Ürünler": "urun", Malzemeler: "urun", Kategoriler: "urun", "Müşteriler": "musteri", Yorumlar: "musteri", Gruplar: "rapor", Yogunluk: "rapor", Hazirlama: "siparis", Talepler: "siparis", KuryeDurum: "siparis", TopluUrun: "urun", Giderler: "rapor", KampanyaRapor: "rapor" };
export const gorebilir = (yetkiler: string[], bolum: string) => yetkiler.includes("sahip") || yetkiler.includes(bolum.startsWith("rapor-") ? "rapor" : bolumYetkisi[bolum] ?? "sahip");

// Ayrı panel adresindeki giriş formu (üyelik açma yok).
export function PanelGiris({ kurye = false }: { kurye?: boolean }) {
  const [hata, setHata] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  // Son giren kullanıcı adı hatırlanır. Şifre burada saklanmaz; iPhone'un Parolalar'ı doldurur.
  const anahtar = kurye ? "semoza-kurye-ad" : "semoza-panel-ad";
  const [kayitli] = useState(() => { try { return localStorage.getItem(anahtar) ?? ""; } catch { return ""; } });
  async function gir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget);
    setBekliyor(true); setHata("");
    const { error } = await sb().auth.signInWithPassword({ email: kurye ? girisEpostasi(String(v.get("eposta"))) : String(v.get("eposta")), password: String(v.get("sifre")) });
    setBekliyor(false);
    if (!error) {
      try { localStorage.setItem(anahtar, String(v.get("eposta"))); } catch { /* yok sayılır */ }
      navigator.storage?.persist?.().catch(() => {});
    }
    if (error) setHata(kurye && /invalid login/i.test(error.message) ? "Kullanıcı adı veya şifre hatalı." : hataMesaji(error));
  }
  return (
    <form onSubmit={gir}>
      <label>{kurye ? "Kullanıcı adı" : "E-posta"}<input name="eposta" type={kurye ? "text" : "email"} autoComplete="username" autoCapitalize="none" defaultValue={kayitli} required /></label>
      <label>Şifre<input name="sifre" type="password" autoComplete="current-password" required /></label>
      <button className="buton" disabled={bekliyor}>{bekliyor ? "Bekleyin…" : "Giriş yap"}</button>
      {hata && <p className="hata" role="status">{hata}</p>}
    </form>
  );
}

// Stok eşiğin altına inen ürünler her ekranın üstünde uyarılır (dakikada bir bakılır).
function StokUyarisi({ sekme, git }: { sekme: string; git: () => void }) {
  const [azalan, setAzalan] = useState<Satir[]>([]);
  useEffect(() => {
    const bak = async () => {
      const { data: a } = await sb().from("ayarlar").select("deger").eq("anahtar", "stok_esik").maybeSingle();
      const { data } = await sb().from("urunler").select("kod,ad,stok").eq("aktif", true).lte("stok", Number(a?.deger ?? 3)).order("stok");
      setAzalan(data ?? []);
    };
    bak();
    const z = setInterval(bak, 60000);
    return () => clearInterval(z);
  }, [sekme]);
  if (!azalan.length) return null;
  return <p className="yp-uyari"><b>Stok azaldı ({azalan.length} ürün):</b> {azalan.slice(0, 5).map((u) => `${u.ad} (${u.stok})`).join(", ")}{azalan.length > 5 ? "…" : ""} <button className="yp-dugme bos" onClick={git}>Ürünlere git</button></p>;
}

export default function Yonetim({ uyeId, onCikis, panel = false }: { uyeId?: string; onCikis: () => void; panel?: boolean }) {
  const [yetki, setYetki] = useState<string[] | null>(null);
  const [sekme, setSekme] = useState("Siparişler");
  const [filtre, setFiltre] = useState("");
  const [ara, setAra] = useState("");
  const [menuAcik, setMenuAcik] = useState(false);
  // Telefonda menü hep kapalı başlar, ☰ ile üstte açılır. Bilgisayarda ☰ menüyü gizler/gösterir.
  const [telefon, setTelefon] = useState(false);
  const [menuGizli, setMenuGizli] = useState(false);
  useEffect(() => { setTelefon(Math.min(window.screen.width, window.screen.height) < 700); }, []);
  const [bilgi, setBilgi] = useState("");
  useEffect(() => {
    setYetki(null);
    if (!uyeId) return;
    sb().rpc("benim_yetkilerim").then(({ data }) => {
      const y = (data as string[] | null) ?? [];
      setYetki(y);
      // Sipariş yetkisi olmayan personel ilk yetkili olduğu bölümde başlar.
      const ilk = menu.flatMap(([, o]) => o).find(([h]) => gorebilir(y, h));
      if (ilk && !gorebilir(y, "Siparişler")) setSekme(ilk[0]);
    });
  }, [uyeId]);

  const yap: Yap = async (is, sonra) => {
    const { error } = await is;
    setBilgi(error ? `Kaydedilemedi. ${(error as { code?: string }).code === "P0001" ? error.message : error.message.includes("duplicate") ? "Bu kayıt zaten var." : error.message.includes("check") ? "Alanları kontrol edin." : hataMesaji(error)}` : "Kaydedildi.");
    if (!error) sonra?.();
    setTimeout(() => setBilgi(""), 3000);
  };

  // Ayrı panel adresindeki giriş, kurye girişiyle aynı görünümde.
  if (panel && !uyeId) return (
    <main className="ku-giris">
      <div className="ku-marka"><img src="/panel-192.png" alt="" /><h1>Dizayn Çiçek Yönetim</h1><p>Yönetici hesabınızla giriş yapın.</p></div>
      <section><PanelGiris /></section>
    </main>
  );

  if (!uyeId || !yetki?.length) return (
    <main className="kap hesap"><h1>Yönetim paneli</h1>
      <p>{!uyeId ? "Yönetici hesabınızla giriş yapın." : yetki === null ? "Kontrol ediliyor…" : "Bu hesabın panel yetkisi yok."}</p>
      {panel && !uyeId && <PanelGiris />}
      {(!panel || uyeId) && <button className="buton sepete" onClick={onCikis}>{panel ? "Çıkış yap" : "Siteye dön / giriş yap"}</button>}
    </main>
  );
  const sahip = yetki.includes("sahip");
  return (
    <main className={`yp${menuAcik ? " menu-acik" : ""}${telefon ? " tel" : ""}${menuGizli ? " menu-gizli" : ""}`}>
      {menuAcik && <button className="yp-perde" aria-label="Menüyü kapat" onClick={() => setMenuAcik(false)} />}
      <nav className="yp-yan" aria-label="Yönetim menüsü">
        <div className="yp-logo"><span><Logo simge={false} /></span><small>Yönetim</small></div>
        <button className="yp-kapat" aria-label="Menüyü kapat" onClick={() => setMenuAcik(false)}>✕</button>
        {menu.map(([grup, tum]): [string, [string, string, string?][]] => [grup, tum.filter(([h]) => gorebilir(yetki, h))]).filter(([, o]) => o.length).map(([grup, ogeler]) => (
          <details key={grup} open={grup === "Siparişler" || ogeler.some(([h]) => h === sekme)}>
            <summary>{grup}</summary>
            {ogeler.map(([hedef, ad, suzgec]) => (
              <button key={ad} aria-current={sekme === hedef && (suzgec === undefined || suzgec === filtre) ? "page" : undefined}
                onClick={() => { setSekme(hedef); if (suzgec !== undefined) setFiltre(suzgec); setMenuAcik(false); window.scrollTo(0, 0); }}>{ad}</button>
            ))}
          </details>
        ))}
      </nav>
      <div className="yp-ana">
        <header className="yp-ust">
          <button className="yp-kare menu" aria-label="Menü" aria-expanded={menuAcik} onClick={() => { if (telefon || window.innerWidth < 900) setMenuAcik(!menuAcik); else setMenuGizli(!menuGizli); }}>☰</button>
          <input type="search" value={ara} disabled={!gorebilir(yetki, "Siparişler")} onChange={(e) => { setAra(e.target.value); setSekme("Siparişler"); }} placeholder="Sipariş no, isim, telefon ara" aria-label="Sipariş ara" />
          <button onClick={onCikis}>{panel ? "Çıkış yap" : "Siteye dön"}</button>
        </header>
        {gorebilir(yetki, "Siparişler") && <GecikmeUyarisi git={() => { setSekme("Siparişler"); setFiltre(""); window.scrollTo(0, 0); }} />}
        {gorebilir(yetki, "Ürünler") && <StokUyarisi sekme={sekme} git={() => { setSekme("Ürünler"); window.scrollTo(0, 0); }} />}
        {sekme === "Siparişler" ? <Siparisler yap={yap} ara={ara} filtre={filtre} setFiltre={setFiltre} sahip={sahip} /> : (
          <div className="yp-kart hesap panel">
            <h2>{menu.flatMap(([, o]) => o).find(([h]) => h === sekme)?.[1]}</h2>
      {sekme === "Özet" && <Ozet />}
      {sekme === "Malzemeler" && <><Malzemeler /><MalzemeEk /></>}
      {sekme === "Hazirlama" && <Hazirlama />}
      {sekme === "Talepler" && <TalepPaneli />}
      {sekme === "KuryeDurum" && <KuryeDurumu />}
      {sekme === "TopluUrun" && <TopluUrun />}
      {sekme === "Giderler" && <Giderler />}
      {sekme === "KampanyaRapor" && <KampanyaRaporu />}
      {sekme === "Gruplar" && <Gruplar />}
      {sekme === "Yogunluk" && <Yogunluk />}
      {sekme === "Personel" && <Personel />}
      {sekme === "Kayitlar" && <Kayitlar />}
      {sekme === "Yedek" && <Yedek />}
      {sekme === "Sifirla" && <Sifirla />}
      {sekme === "Kurumsal" && <KurumsalPaneli yap={yap} />}
      {sekme === "Reklam" && <>{sahip && <TakipKimlikleri />}<ReklamPaneli yap={yap} /></>}
      {sekme.startsWith("rapor-") && <Raporlar key={sekme} sayfa={sekme} />}
      {sekme === "Kuryeler" && <Kuryeler yap={yap} />}
      {sekme === "Bildirimler" && <><BildirimPaneli sahip={sahip} />{sahip && <><details className="panel-satir"><summary>Teslimattan sonra puan sorusu</summary><p className="kucuk">Bildirimi açık üyelere otomatik gider (09:00–21:00 arası). Bildirim metnini aşağıdaki mesaj ayarlarından değiştirebilirsiniz. Üye olmayanlara sipariş detayındaki WhatsApp düğmesiyle siz gönderirsiniz.</p><AyarFormu yap={yap} alanlar={[["puan_sor_saat", "Teslimattan kaç saat sonra sorulsun (0 yazarsanız kapanır)"]]} /></details><MesajAyarlari /></>}</>}
      {sekme === "Hatalar" && <HataKayitlari />}
      {sekme === "Gorunum" && <Gorunum yap={yap} />}
      {sekme === "Acilis" && <AcilisPaneli />}
      {sekme === "AnaSayfaYazilari" && <AnaSayfaYazilari yap={yap} />}
      {sekme === "KurumsalSayfasi" && <KurumsalSayfasi yap={yap} />}
      {sekme === "Kategoriler" && <Kategoriler yap={yap} />}
      {sekme === "Sayfalar" && <Sayfalar yap={yap} />}
      {sekme === "Blog" && <RehberPaneli key="blog" tur="blog" yap={yap} />}
      {sekme === "Rehberler" && <RehberPaneli key="rehber" tur="rehber" yap={yap} />}
      
      {sekme === "Ürünler" && <Urunler yap={yap} />}
      {sekme === "Teslimat" && (<>
        <details className="panel-satir"><summary>Müşterinin seçebileceği teslimat talimatları</summary>
          <p className="kucuk">Her satıra bir seçenek yazın (en fazla 10). Kutuyu boşaltırsanız bu bölüm sitede görünmez.</p>
          <AyarFormu yap={yap} alanlar={[["teslimat_talimatlari", "Seçenekler", "uzun"]]} />
        </details>
        <Saatler yap={yap} />
        <GunKapasitesi />
        <h2>Mahalleler</h2>
        <p className="kucuk">Mahalleye dokunup bölgesini (yakin / uzak) ve 90 dakika durumunu değiştirebilirsiniz.</p>
        <TopluMahalle yap={yap} />
        <Liste yap={yap} tablo="mahalleler" anahtar="id" sira="ad" baslik={(s) => `${s.ilce} · ${s.ad} · ${s.bolge}${s.doksan_dk ? " · 90 dk" : ""}${s.aktif ? "" : " · kapalı"}`} yeni={{ aktif: true, ilce: "Şahinbey" }}
          alanlar={[["ilce", "İlçe", "secim", ilceler], ["ad", "Mahalle"], ["bolge", "Bölge", "secim", ["yakin", "uzak"]], ["doksan_dk", "90 dakika teslimat var", "evet"], ["aktif", "Teslimat açık", "evet"]]} />
        <h2>Kapalı günler</h2>
        <Liste yap={yap} tablo="kapali_gunler" anahtar="tarih" sira="tarih" baslik={(s) => `${s.tarih} ${s.aciklama}`} alanlar={[["tarih", "Tarih", "tarih"], ["aciklama", "Açıklama"]]} />
      </>)}
      {sekme === "Kampanyalar" && <Kampanyalar yap={yap} />}
      {sekme === "Yorumlar" && <Yorumlar yap={yap} />}
      {sekme === "Müşteriler" && <><Musteriler yap={yap} /><Kisitlar /></>}
      {sekme === "Ayarlar" && <Ayarlar yap={yap} />}
          </div>
        )}
      </div>
      {bilgi && <div className="bildirim" role="status">{bilgi}</div>}
      {gorebilir(yetki, "Siparişler") && <BildirimSor uygulama="panel" uyeId={uyeId} />}
    </main>
  );
}
