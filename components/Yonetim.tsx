"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { tl, eslesir } from "../lib/arama";
import { slugla } from "../lib/urun";
import { bugun, tarihYazisi } from "../lib/teslimat";
import { bolumler, ilceler } from "../lib/veri";
import { durumAdlari } from "./Takip";
import { magazaKoku } from "../lib/adres";
import { fotografKucult } from "../lib/kucult";

type Satir = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Sonuc = PromiseLike<{ error: { message: string } | null }>;

// Alan tanımı: [sütun, başlık, tür, seçenekler]
type Alan = [string, string, ("metin" | "sayi" | "evet" | "secim" | "tarih" | "saat" | "liste")?, string[]?];

function Form({ alanlar, ilk, onKaydet, dugme = "Kaydet" }: { alanlar: Alan[]; ilk: Satir; onKaydet: (v: Satir) => void; dugme?: string }) {
  function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v: Satir = {};
    for (const [ad, , tur] of alanlar) {
      const x = String(f.get(ad) ?? "").trim();
      v[ad] = tur === "evet" ? f.has(ad) : tur === "sayi" ? (x === "" ? null : Number(x)) : tur === "tarih" ? x || null : tur === "liste" ? x.split(/[\s,]+/).filter(Boolean) : x;
    }
    onKaydet(v);
  }
  return (
    <form onSubmit={gonder}>
      {alanlar.map(([ad, baslik, tur = "metin", secenek]) => tur === "evet" ? (
        <label className="onay" key={ad}><input type="checkbox" name={ad} defaultChecked={Boolean(ilk[ad])} /> {baslik}</label>
      ) : (
        <label key={ad}>{baslik}
          {tur === "secim"
            ? <select name={ad} defaultValue={ilk[ad] ?? secenek![0]}>{secenek!.map((s) => <option key={s}>{s}</option>)}</select>
            : <input name={ad} type={tur === "sayi" ? "number" : tur === "tarih" ? "date" : tur === "saat" ? "time" : "text"} defaultValue={Array.isArray(ilk[ad]) ? ilk[ad].join(" ") : String(ilk[ad] ?? "").slice(0, tur === "saat" ? 5 : 2000)} />}
        </label>
      ))}
      <button className="buton">{dugme}</button>
    </form>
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

// Sıradaki aşama düğmesi ve hazırlanan ürünün fotoğraf onayı
function Asama({ siparis: s, onayAcik, yap, yukle }: { siparis: Satir; onayAcik: boolean; yap: Yap; yukle: () => void }) {
  const [yukleniyor, setYukleniyor] = useState(false);
  const o: Satir | undefined = Array.isArray(s.onay) ? s.onay[0] : s.onay;
  const ilerle = (durum: string) => yap(sb().from("siparisler").update({ durum }).eq("id", s.id), yukle);
  const onayla = (deger: Satir) => yap(sb().from("onaylar").update(deger).eq("siparis_id", s.id), yukle);

  async function fotografEkle(dosya?: File) {
    if (!dosya) return;
    setYukleniyor(true);
    const kucuk = await fotografKucult(dosya);
    const yol = `hazirlik/${crypto.randomUUID()}.${kucuk.type === "image/png" ? "png" : kucuk.type === "image/webp" ? "webp" : "jpg"}`;
    const { error } = await sb().storage.from("urun-gorselleri").upload(yol, kucuk, { contentType: kucuk.type });
    setYukleniyor(false);
    if (error) return alert("Fotoğraf yüklenemedi. Tekrar deneyin.");
    const foto = sb().storage.from("urun-gorselleri").getPublicUrl(yol).data.publicUrl;
    await yap(sb().from("onaylar").upsert({ siparis_id: s.id, foto, durum: "hazir", gonderim: null, sebep: "", otomatik: false }), yukle);
  }

  if (s.durum === "yeni" || s.durum === "odeme_onaylandi") return <button className="buton sepete" onClick={() => ilerle("hazirlaniyor")}>Hazırlanmaya başla</button>;
  if (s.durum === "kuryede") return <button className="buton sepete" onClick={() => confirm("Teslim fotoğrafını kurye kendi sayfasından çeker. Buradan işaretlerseniz FOTOĞRAF KAYDEDİLMEZ. Devam edilsin mi?") && ilerle("teslim_edildi")}>Fotoğrafsız teslim edildi</button>;
  if (s.durum !== "hazirlaniyor" && s.durum !== "hazir") return null;
  if (!onayAcik) return <button className="buton sepete" onClick={() => ilerle("kuryede")}>Arabaya verildi</button>;
  const mesaj = o && `Semoza: ${s.no} numaralı siparişiniz hazır. 15 dakika içinde fotoğrafı onaylayın veya reddedin: ${magazaKoku()}/#onay-${o.token}`;
  return (
    <div className="onay-kutu">
      {o && <a href={o.foto} target="_blank" rel="noreferrer"><img src={o.foto} alt="Hazırlanan ürün" /></a>}
      {o?.durum === "bekliyor" && <p><b>Müşteri onayı bekleniyor.</b> Otomatik onay: {new Date(new Date(o.gonderim).getTime() + 15 * 60000).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</p>}
      {o?.durum === "onaylandi" && <p><b>✓ {o.otomatik ? "Süre doldu, otomatik onaylandı" : "Müşteri onayladı"}</b></p>}
      {o?.durum === "reddedildi" && <p className="hata"><b>Müşteri reddetti.</b>{o.sebep && ` ${o.sebep}`}</p>}
      {o?.durum !== "onaylandi" && <label>{o ? "Yeni fotoğraf çek" : "Hazırlanan ürünün fotoğrafını çek"}<input type="file" accept="image/*" disabled={yukleniyor} onChange={(e) => { fotografEkle(e.target.files?.[0]); e.target.value = ""; }} /></label>}
      {yukleniyor && <p>Yükleniyor…</p>}
      {o && (o.durum === "hazir" || o.durum === "bekliyor") && (
        <a className="buton sepete" href={wa(s.gonderen_telefon, mesaj!)} target="_blank" rel="noreferrer" onClick={() => { if (o.durum === "hazir") onayla({ durum: "bekliyor" }); }}>
          {o.durum === "hazir" ? "Müşteriye WhatsApp'tan gönder" : "Bağlantıyı tekrar gönder"}
        </a>
      )}
      {o && o.durum !== "onaylandi" && <button onClick={() => confirm("Müşteri telefonda onayladı mı?") && onayla({ durum: "onaylandi", otomatik: false })}>Müşteri telefonda onayladı</button>}
      {o?.durum === "onaylandi" && <button className="buton sepete" onClick={() => ilerle("kuryede")}>Arabaya verildi</button>}
    </div>
  );
}

function Siparisler({ yap }: { yap: Yap }) {
  const [veri, yukle] = useTablo("siparisler", "olusturma", "*, kalemler:siparis_kalemleri(*), gorev:kurye_gorevleri(token,teslim_foto,teslim_zamani), onay:onaylar(*)");
  const [ayarlar, ayarYukle] = useTablo("ayarlar", "anahtar");
  const onayAcik = ayarlar.find((a) => a.anahtar === "foto_onay")?.deger !== "kapali";
  // Süresi dolan onaylar işlenir; liste açıkken 20 saniyede bir yenilenir.
  useEffect(() => {
    const z = setInterval(async () => { if (!document.hidden) { await sb().rpc("onay_suresi_dolanlar"); yukle(); } }, 20000);
    return () => clearInterval(z);
  }, [yukle]);
  const [ara, setAra] = useState("");
  const [durum, setDurum] = useState("");
  const [gun, setGun] = useState("");
  const [acik, setAcik] = useState("");
  const liste = [...veri].reverse().filter((s) =>
    (!durum || s.durum === durum) && (!gun || s.kalemler.some((k: Satir) => k.tarih === gun)) &&
    (!ara || eslesir(`${s.no} ${s.alici_adi} ${s.gonderen_adi} ${s.alici_telefon} ${s.gonderen_telefon} ${s.mahalle} ${s.kalemler.map((k: Satir) => k.ad).join(" ")}`, ara)));

  async function gorselAc(yol: string, kova = "musteri-gorselleri") {
    const pencere = window.open("", "_blank");
    const { data } = await sb().storage.from(kova).createSignedUrl(yol, 300);
    if (data && pencere) pencere.location.href = data.signedUrl; else pencere?.close();
  }

  return (
    <>
      <button className={onayAcik ? "buton sepete" : "ince sepete"} aria-pressed={onayAcik}
        onClick={() => confirm(onayAcik ? "Fotoğraf onayı KAPATILSIN mı? Siparişler onaysız arabaya verilebilir." : "Fotoğraf onayı AÇILSIN mı?") && yap(sb().from("ayarlar").update({ deger: onayAcik ? "kapali" : "acik" }).eq("anahtar", "foto_onay"), ayarYukle)}>
        Fotoğraf onayı: {onayAcik ? "AÇIK" : "KAPALI"} (değiştir)
      </button>
      <input type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Ara: numara, isim, telefon, ürün" aria-label="Sipariş ara" />
      <div className="satir-form">
        <select value={durum} onChange={(e) => setDurum(e.target.value)} aria-label="Durum"><option value="">Tüm durumlar</option>{Object.entries(durumAdlari).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input type="date" value={gun} onChange={(e) => setGun(e.target.value)} aria-label="Teslimat günü" />
      </div>
      <button className="ince" onClick={yukle}>Yenile ({liste.length})</button>
      {liste.map((s) => {
        const gorev = Array.isArray(s.gorev) ? s.gorev[0] : s.gorev;
        const kuryeAdresi = gorev && `${magazaKoku()}/#kurye-${gorev.token}`;
        const mesaj = `Semoza: ${s.no} numaralı siparişinizin durumu "${durumAdlari[s.durum]}".${s.sorun ? ` Sebep: ${s.sorun}` : ""}`;
        return (
          <div className="panel-satir" key={s.id}>
            <button className="panel-baslik" onClick={() => setAcik(acik === s.id ? "" : s.id)}>
              {s.no} · {durumAdlari[s.durum]}<br /><small>{s.alici_adi} · {s.mahalle} · {s.kalemler[0]?.tarih} {s.kalemler[0]?.saat_yazi} · {tl(s.toplam)}</small>
            </button>
            {acik === s.id && (
              <div>
                <p><b>Alıcı:</b> {s.alici_adi}, {s.alici_telefon}<br />{s.acik_adres}, {s.mahalle}, {s.ilce}</p>
                <p><b>Gönderen:</b> {s.gonderen_adi}, {s.gonderen_telefon}{s.gonderen_gizli && " (alıcıdan gizli)"}</p>
                {s.once_ara && <p className="hata">Teslimattan önce alıcı aranacak.</p>}
                {s.siparis_notu && <p>Sipariş notu: {s.siparis_notu}</p>}
                {s.kalemler.map((k: Satir) => (
                  <p key={k.id}><b>{k.ad} × {k.adet}</b> ({k.urun_kodu})<br />{tarihYazisi(k.tarih)}, {k.saat_yazi}
                    {k.celenk_yazisi && <><br />Çelenk yazısı: {k.celenk_yazisi}</>}
                    {k.secim?.hediyeMesaji && <><br />Mesaj: {k.secim.hediyeMesaji}</>}
                    {k.gorsel && <><br /><button onClick={() => gorselAc(k.gorsel)}>Müşteri görselini aç</button></>}
                  </p>
                ))}
                <p>Toplam {tl(s.toplam)}{s.indirim > 0 && ` (indirim ${tl(s.indirim)} ${s.kupon_kodu})`}{s.puan_kullanilan > 0 && ` (puan ${s.puan_kullanilan})`}</p>
                {gorev?.teslim_foto && <p><b>Teslim:</b> {new Date(gorev.teslim_zamani).toLocaleString("tr-TR")}<br /><button className="ince" onClick={() => gorselAc(gorev.teslim_foto, "teslim-fotograflari")}>Teslim fotoğrafını aç</button></p>}
                <Asama siparis={s} onayAcik={onayAcik} yap={yap} yukle={yukle} />
                <label>Durumu elle düzelt
                  <select value={s.durum} disabled={s.durum === "iptal"} onChange={(e) => (e.target.value !== "iptal" || confirm("Sipariş iptal edilsin mi? Geri alınamaz.")) && yap(sb().from("siparisler").update({ durum: e.target.value }).eq("id", s.id), yukle)}>
                    {Object.entries(durumAdlari).filter(([k]) => k === s.durum || (k !== "hazir" && k !== "odeme_onaylandi")).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </label>
                <p className="dugmeler">
                  <a className="ince" href={`/#yazdir-${s.no}`} target="_blank">Notu yazdır</a>
                  {kuryeAdresi && <a className="ince" href={`https://wa.me/?text=${encodeURIComponent(`Teslimat ${s.no}: ${kuryeAdresi}`)}`} target="_blank" rel="noreferrer">Kuryeye gönder</a>}
                  {kuryeAdresi && <a className="ince" href={kuryeAdresi} target="_blank" rel="noreferrer">Kurye sayfası</a>}
                  <a className="ince" href={wa(s.gonderen_telefon, mesaj)} target="_blank" rel="noreferrer">WhatsApp'tan bildir</a>
                  <a className="ince" href={`tel:${s.alici_telefon}`}>Alıcıyı ara</a>
                  <a className="ince" href={`tel:${s.gonderen_telefon}`}>Göndericiyi ara</a>
                </p>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

const urunAlanlari: Alan[] = [
  ["ad", "Ürün adı"], ["tur", "Çiçek türü"], ["tip", "Ürün tipi", "secim", ["cicek", "celenk", "ferforje", "kisisel"]],
  ["fiyat", "Fiyat (TL)", "sayi"], ["indirimli", "İndirimli fiyat (boş bırakılabilir)", "sayi"], ["stok", "Stok", "sayi"],
  ["etiketler", `Kategoriler (boşlukla: ${bolumler.map((b) => b.etiket).join(" ")})`, "liste"],
  ["aciklama", "Açıklama"], ["kap", "Çizim (fotoğraf yoksa)", "secim", ["buket", "vazo", "kutu", "beton", "orkide", "seramik", "celenk", "ferforje"]], ["renk", "Çizim rengi"],
  ["doksan_dk", "90 dakika teslimata uygun", "evet"], ["aktif", "Satışta", "evet"],
];

function Urunler({ yap }: { yap: Yap }) {
  const [veri, yukle] = useTablo("urunler", "kod");
  const [acik, setAcik] = useState("");
  const [ara, setAra] = useState("");
  const yeniKod = `SMZ-${String(Math.max(0, ...veri.map((u) => Number(u.kod.slice(4)))) + 1).padStart(4, "0")}`;
  const temiz = (v: Satir) => ({ ...v, indirimli: v.indirimli || null });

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
  puan_yuzde: "Sadakat puanı (%)", davet_puani: "Davet ödülü (puan)", sirket_telefon: "Şirket telefonu", sirket_whatsapp: "WhatsApp numarası", duyuru: "Üst duyuru yazısı", kampanya_yazi: "Kategori sayfası kampanya yazısı", kampanya_kodu: "Kampanya kupon kodu (boşsa şerit görünmez)",
};

function Ayarlar({ yap }: { yap: Yap }) {
  const [veri, yukle] = useTablo("ayarlar", "anahtar");
  return <>{veri.filter((a) => a.anahtar !== "foto_onay").map((a) => (
    <form className="panel-satir" key={a.anahtar} onSubmit={(e) => { e.preventDefault(); yap(sb().from("ayarlar").update({ deger: String(new FormData(e.currentTarget).get("deger")) }).eq("anahtar", a.anahtar), yukle); }}>
      <label>{ayarAdlari[a.anahtar] ?? a.anahtar}<input name="deger" defaultValue={a.deger} /></label>
      <button className="ince">Kaydet</button>
    </form>
  ))}</>;
}

function Ozet() {
  const [s] = useTablo("siparisler", "olusturma", "durum,toplam,olusturma,kalemler:siparis_kalemleri(tarih)");
  const [u] = useTablo("urunler", "stok", "kod,ad,stok");
  const [y] = useTablo("yorumlar", "id", "id,onay");
  const [b] = useTablo("stok_bildirimleri", "id");
  const gecerli = s.filter((x) => x.durum !== "iptal");
  const kutu = (ad: string, deger: string | number) => <div className="kutu-bilgi"><small>{ad}</small><h2>{deger}</h2></div>;
  return (
    <>
      {kutu("Bugün gelen sipariş", s.filter((x) => bugun(new Date(x.olusturma)) === bugun()).length)}
      {kutu("Bugün teslim edilecek", gecerli.filter((x) => x.durum !== "teslim_edildi" && x.kalemler.some((k: Satir) => k.tarih === bugun())).length)}
      {kutu("Bekleyen (yeni) sipariş", s.filter((x) => x.durum === "yeni").length)}
      {kutu("Toplam sipariş tutarı", tl(gecerli.reduce((t, x) => t + x.toplam, 0)))}
      {kutu("Onay bekleyen yorum", y.filter((x) => !x.onay).length)}
      {kutu("Stok bildirimi bekleyen", b.filter((x) => !x.bildirildi).length)}
      <h2>Azalan stok</h2>
      {u.filter((x) => x.stok <= 3).map((x) => <p key={x.kod}>{x.ad}: {x.stok}</p>)}
    </>
  );
}

function Musteriler({ yap }: { yap: Yap }) {
  const [p] = useTablo("profiller", "olusturma");
  const [b, bYukle] = useTablo("stok_bildirimleri", "id");
  const [a] = useTablo("aboneler", "olusturma");
  return (
    <>
      <h2>Üyeler ({p.length})</h2>
      {p.map((x) => <p key={x.id}>{x.ad_soyad || "(isimsiz)"} · {x.telefon}</p>)}
      <h2>Stok bildirimi isteyenler</h2>
      {b.filter((x) => !x.bildirildi).map((x) => (
        <p className="dugmeler" key={x.id}>{x.urun_kodu} · {x.telefon}
          <a className="ince" href={wa(x.telefon, `Semoza: Beklediğiniz ${x.urun_kodu} kodlu ürün tekrar stokta.`)} target="_blank" rel="noreferrer">WhatsApp</a>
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
  if (!veri.length) return <p>Henüz yorum yok.</p>;
  return <>{[...veri].reverse().map((y) => (
    <div className="panel-satir" key={y.id}>
      <p>{y.urun_kodu} · {y.puan}★ · {y.ad}<br />{y.metin}</p>
      <p className="dugmeler">
        <button className="ince" onClick={() => yap(sb().from("yorumlar").update({ onay: !y.onay }).eq("id", y.id), yukle)}>{y.onay ? "Yayından kaldır" : "Onayla"}</button>
        <button className="hata" onClick={() => confirm("Silinsin mi?") && yap(sb().from("yorumlar").delete().eq("id", y.id), yukle)}>Sil</button>
      </p>
    </div>
  ))}</>;
}

const sekmeler = ["Özet", "Siparişler", "Ürünler", "Teslimat", "Kampanyalar", "Yorumlar", "Müşteriler", "Ayarlar"];

// Ayrı panel adresindeki giriş formu (üyelik açma yok).
function PanelGiris() {
  const [hata, setHata] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  async function gir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget);
    setBekliyor(true); setHata("");
    const { error } = await sb().auth.signInWithPassword({ email: String(v.get("eposta")), password: String(v.get("sifre")) });
    setBekliyor(false);
    if (error) setHata(hataMesaji(error));
  }
  return (
    <form onSubmit={gir}>
      <label>E-posta<input name="eposta" type="email" autoComplete="username" required /></label>
      <label>Şifre<input name="sifre" type="password" autoComplete="current-password" required /></label>
      <button className="buton" disabled={bekliyor}>{bekliyor ? "Bekleyin…" : "Giriş yap"}</button>
      {hata && <p className="hata" role="status">{hata}</p>}
    </form>
  );
}

export default function Yonetim({ uyeId, onCikis, panel = false }: { uyeId?: string; onCikis: () => void; panel?: boolean }) {
  const [yetki, setYetki] = useState<boolean | null>(null);
  const [sekme, setSekme] = useState(sekmeler[0]);
  const [bilgi, setBilgi] = useState("");
  useEffect(() => { setYetki(null); if (uyeId) sb().rpc("yonetici_mi").then(({ data }) => setYetki(Boolean(data))); }, [uyeId]);

  const yap: Yap = async (is, sonra) => {
    const { error } = await is;
    setBilgi(error ? `Kaydedilemedi. ${(error as { code?: string }).code === "P0001" ? error.message : error.message.includes("duplicate") ? "Bu kayıt zaten var." : error.message.includes("check") ? "Alanları kontrol edin." : hataMesaji(error)}` : "Kaydedildi.");
    if (!error) sonra?.();
    setTimeout(() => setBilgi(""), 3000);
  };

  if (!uyeId || !yetki) return (
    <main className="kap hesap"><h1>Yönetim paneli</h1>
      <p>{!uyeId ? "Yönetici hesabınızla giriş yapın." : yetki === null ? "Kontrol ediliyor…" : "Bu hesabın yönetici yetkisi yok."}</p>
      {panel && !uyeId && <PanelGiris />}
      {(!panel || uyeId) && <button className="buton sepete" onClick={onCikis}>{panel ? "Çıkış yap" : "Siteye dön / giriş yap"}</button>}
    </main>
  );
  return (
    <main className="kap hesap panel">
      <button onClick={onCikis}>{panel ? "Çıkış yap" : "‹ Siteye dön"}</button>
      <h1>Yönetim</h1>
      <div className="cipler">{sekmeler.map((s) => <button key={s} aria-pressed={s === sekme} onClick={() => setSekme(s)}>{s}</button>)}</div>
      {sekme === "Özet" && <Ozet />}
      {sekme === "Siparişler" && <Siparisler yap={yap} />}
      {sekme === "Ürünler" && <Urunler yap={yap} />}
      {sekme === "Teslimat" && (<>
        <Saatler yap={yap} />
        <h2>Mahalleler</h2>
        <p className="kucuk">Mahalleye dokunup bölgesini (yakin / uzak) ve 90 dakika durumunu değiştirebilirsiniz.</p>
        <TopluMahalle yap={yap} />
        <Liste yap={yap} tablo="mahalleler" anahtar="id" sira="ad" baslik={(s) => `${s.ilce} · ${s.ad} · ${s.bolge}${s.doksan_dk ? " · 90 dk" : ""}${s.aktif ? "" : " · kapalı"}`} yeni={{ aktif: true, ilce: "Şahinbey" }}
          alanlar={[["ilce", "İlçe", "secim", ilceler], ["ad", "Mahalle"], ["bolge", "Bölge", "secim", ["yakin", "uzak"]], ["doksan_dk", "90 dakika teslimat var", "evet"], ["aktif", "Teslimat açık", "evet"]]} />
        <h2>Kapalı günler</h2>
        <Liste yap={yap} tablo="kapali_gunler" anahtar="tarih" sira="tarih" baslik={(s) => `${s.tarih} ${s.aciklama}`} alanlar={[["tarih", "Tarih", "tarih"], ["aciklama", "Açıklama"]]} />
      </>)}
      {sekme === "Kampanyalar" && (<>
        <p className="kucuk">"Otomatik" kampanyalar kod istemez. Müşteriye özel indirim için e-posta yazın.</p>
        <Liste yap={yap} tablo="kuponlar" anahtar="kod" sira="kod" yeni={{ aktif: true, min_tutar: 0 }} baslik={(s) => `${s.kod} · ${s.tip === "yuzde" ? "%" + s.deger : tl(s.deger)}${s.otomatik ? " · otomatik" : ""}${s.aktif ? "" : " · kapalı"} · ${s.kullanim ?? 0} kullanım`}
          alanlar={[["kod", "Kod (BÜYÜK harf ve rakam, İngilizce harf)"], ["ad", "Kampanya adı"], ["tip", "Tip", "secim", ["yuzde", "tutar"]], ["deger", "Değer (% veya TL)", "sayi"], ["min_tutar", "En az sepet tutarı", "sayi"], ["baslangic", "Başlangıç", "tarih"], ["bitis", "Bitiş", "tarih"], ["limit_sayi", "Kullanım sınırı", "sayi"], ["eposta", "Yalnızca bu e-postaya"], ["ilk_siparis", "Yalnızca ilk alışveriş", "evet"], ["otomatik", "Otomatik uygulansın", "evet"], ["aktif", "Açık", "evet"]]} />
      </>)}
      {sekme === "Yorumlar" && <Yorumlar yap={yap} />}
      {sekme === "Müşteriler" && <Musteriler yap={yap} />}
      {sekme === "Ayarlar" && <Ayarlar yap={yap} />}
      {bilgi && <div className="bildirim" role="status">{bilgi}</div>}
    </main>
  );
}
