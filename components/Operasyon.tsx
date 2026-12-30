"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { tl } from "../lib/arama";
import { durumAdlari } from "./Takip";
import { musteriGruplari, yogunluk, type AnalizSiparis } from "../lib/analiz";

type Satir = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const hata = (e: { code?: string; message: string }) => (e.code === "P0001" ? e.message : e.message.includes("duplicate") ? "Bu kayıt zaten var." : hataMesaji(e));

// ---- İşlem kayıtları ----
export type Kayit = { id: number; tarih: string; kim: string; tablo: string; kayit: string; islem: string; degisiklik: Satir | null };
const tablolar: Record<string, string> = { siparisler: "Sipariş", urunler: "Ürün", ayarlar: "Ayar", kuponlar: "Kupon", mahalleler: "Mahalle", dilimler: "Teslimat saati", kapali_gunler: "Kapalı gün", kategoriler: "Kategori", sayfalar: "Sayfa", iadeler: "İade", personel: "Personel", malzemeler: "Malzeme", recete: "Reçete", kurye_gorevleri: "Kurye ataması", kuryeler: "Kurye" };
const alanlar: Record<string, string> = { durum: "Durum", toplam: "Tutar", stok: "Stok", fiyat: "Fiyat", indirimli: "İndirimli fiyat", deger: "Değer", sorun: "Sorun", iptal_sebebi: "İptal sebebi", duzeltme_sebebi: "Düzeltme sebebi", aktif: "Açık", ad: "Ad", kurye_id: "Kurye", tutar: "Tutar", sebep: "Sebep", yetkiler: "Yetkiler" };
const yaz = (alan: string, x: unknown) => (alan === "durum" ? durumAdlari[String(x)] ?? String(x) : x === true ? "evet" : x === false ? "hayır" : String(x ?? "boş").slice(0, 60));

export const kayitSatirlari = (l: Kayit[]) => l.map((k) => (
  <p key={k.id} className="panel-satir kucuk">
    <b>{new Date(k.tarih).toLocaleString("tr-TR")} · {k.kim}</b><br />
    {tablolar[k.tablo] ?? k.tablo} {k.kayit} {k.islem}
    {k.islem === "değiştirdi" && Object.entries(k.degisiklik ?? {}).filter(([a]) => alanlar[a]).map(([a, [eski, yeni]]) => <span key={a}><br />{alanlar[a]}: {a === "kurye_id" ? "değişti" : `${yaz(a, eski)} → ${yaz(a, yeni)}`}</span>)}
  </p>
));

export function Kayitlar() {
  const [l, setL] = useState<Kayit[] | null>(null);
  const [tablo, setTablo] = useState("");
  useEffect(() => {
    let q = sb().from("islem_kayitlari").select("*").order("id", { ascending: false }).limit(200);
    if (tablo) q = q.eq("tablo", tablo);
    q.then(({ data }) => setL((data as Kayit[]) ?? []));
  }, [tablo]);
  return (<>
    <p className="kucuk">Yönetici, personel ve kuryelerin yaptığı değişiklikler. Kayıtlar silinemez. Son 200 kayıt gösterilir.</p>
    <label>Tür<select value={tablo} onChange={(e) => setTablo(e.target.value)}><option value="">Tümü</option>{Object.entries(tablolar).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
    {!l ? <p className="yukleniyor">Yükleniyor…</p> : l.length ? kayitSatirlari(l) : <p className="bos">Henüz kayıt yok.</p>}
  </>);
}

// ---- Personel ----
export const yetkiAdlari: Record<string, string> = { siparis: "Siparişler", urun: "Ürün ve malzeme", musteri: "Müşteri ve yorumlar", rapor: "Raporlar" };
export function Personel() {
  const [l, setL] = useState<Satir[]>([]);
  const [mesaj, setMesaj] = useState("");
  const yukle = useCallback(() => { sb().from("personel").select("*").order("ad").then(({ data }) => setL(data ?? [])); }, []);
  useEffect(yukle, [yukle]);
  async function bitir(is: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await is;
    setMesaj(error ? hata(error) : "Kaydedildi."); yukle();
  }
  async function ekle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    const yetkiler = f.getAll("yetki").map(String);
    if (!yetkiler.length) return setMesaj("En az bir yetki seçin.");
    await bitir(sb().rpc("personel_ekle", { p_eposta: f.get("eposta"), p_ad: f.get("ad"), p_yetkiler: yetkiler }));
    form.reset();
  }
  return (<>
    <p className="kucuk">Personel önce mağaza sitesinden kendi e-postasıyla üye olur, sonra buradan yetki verirsiniz. Yönetim paneline aynı e-posta ve şifreyle girer.</p>
    <form onSubmit={ekle}>
      <label>Ad soyad<input name="ad" maxLength={60} required /></label>
      <label>Üyelik e-postası<input name="eposta" type="email" autoCapitalize="none" required /></label>
      {Object.entries(yetkiAdlari).map(([k, v]) => <label className="onay" key={k}><input type="checkbox" name="yetki" value={k} /> {v}</label>)}
      <button className="buton">Personeli kaydet</button>
    </form>
    {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
    {l.map((p) => (
      <div className="panel-satir" key={p.kullanici_id}>
        <p><b>{p.ad}</b>{!p.aktif && " (kapalı)"}<br />{p.eposta}<br />{p.yetkiler.map((y: string) => yetkiAdlari[y]).join(", ")}</p>
        <p className="dugmeler">
          <button className="ince" onClick={() => bitir(sb().from("personel").update({ aktif: !p.aktif }).eq("kullanici_id", p.kullanici_id))}>{p.aktif ? "Erişimi kapat" : "Erişimi aç"}</button>
          <button className="hata" onClick={() => confirm("Personel silinsin mi?") && bitir(sb().from("personel").delete().eq("kullanici_id", p.kullanici_id))}>Sil</button>
        </p>
      </div>
    ))}
  </>);
}

// ---- Malzeme stoğu ve ürün reçetesi ----
export function Malzemeler() {
  const [m, setM] = useState<Satir[]>([]);
  const [u, setU] = useState<Satir[]>([]);
  const [r, setR] = useState<Satir[]>([]);
  const [urun, setUrun] = useState("");
  const [mesaj, setMesaj] = useState("");
  const yukle = useCallback(async () => {
    const [a, b, c] = await Promise.all([sb().from("malzemeler").select("*").order("ad"), sb().from("urunler").select("kod,ad").order("ad"), sb().from("recete").select("*")]);
    setM(a.data ?? []); setU(b.data ?? []); setR(c.data ?? []);
  }, []);
  useEffect(() => { yukle(); }, [yukle]);
  async function bitir(is: PromiseLike<{ error: { message: string } | null }>, form?: HTMLFormElement) {
    const { error } = await is;
    setMesaj(error ? hata(error) : "Kaydedildi.");
    if (!error) form?.reset();
    yukle();
  }
  const oku = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return [new FormData(e.currentTarget), e.currentTarget] as const; };
  const sayi = (f: FormData, ad: string) => Number(String(f.get(ad)).replace(",", "."));
  return (<>
    <p className="kucuk">Sipariş "Hazırlanıyor" olunca reçetedeki malzemeler stoktan düşer. Eksi sayı, malzeme açığı demektir.</p>
    {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
    <h2>Malzemeler</h2>
    <form onSubmit={(e) => { const [f, form] = oku(e); bitir(sb().from("malzemeler").insert({ ad: String(f.get("ad")).trim(), birim: String(f.get("birim")), stok: sayi(f, "stok"), esik: sayi(f, "esik") }), form); }}>
      <label>Yeni malzeme<input name="ad" placeholder="Kırmızı gül, cam vazo…" maxLength={80} required /></label>
      <label>Birim<select name="birim"><option>adet</option><option>dal</option><option>metre</option><option>paket</option></select></label>
      <label>Eldeki miktar<input name="stok" inputMode="decimal" defaultValue="0" required /></label>
      <label>Uyarı sınırı<input name="esik" inputMode="decimal" defaultValue="5" required /></label>
      <button className="ince">Malzeme ekle</button>
    </form>
    {m.map((x) => (
      <form className="panel-satir" key={x.id} onSubmit={(e) => { const [f, form] = oku(e); const giris = sayi(f, "giris"); if (giris) bitir(sb().from("malzemeler").update({ stok: Number(x.stok) + giris }).eq("id", x.id), form); }}>
        <p><b>{x.ad}</b>: {Number(x.stok)} {x.birim}{Number(x.stok) <= Number(x.esik) && <span className="hata"> · Azaldı</span>}</p>
        <label>Giriş (+) veya düşüm (-)<input name="giris" inputMode="decimal" placeholder="örn. 50 veya -3" required /></label>
        <p className="dugmeler"><button className="ince">Stoğu güncelle</button>
          <button type="button" className="hata" onClick={() => confirm(`${x.ad} silinsin mi? Reçetelerden de çıkar.`) && bitir(sb().from("malzemeler").delete().eq("id", x.id))}>Sil</button></p>
      </form>
    ))}
    <h2>Ürün reçetesi</h2>
    <label>Ürün<select value={urun} onChange={(e) => setUrun(e.target.value)}><option value="">Seçin</option>{u.map((x) => <option key={x.kod} value={x.kod}>{x.ad}{r.some((y) => y.urun_kodu === x.kod) ? " ✓" : ""}</option>)}</select></label>
    {urun && (<>
      {r.filter((x) => x.urun_kodu === urun).map((x) => {
        const k = m.find((y) => y.id === x.malzeme_id);
        return <p key={x.malzeme_id}>{k?.ad}: {Number(x.miktar)} {k?.birim} <button className="hata" onClick={() => bitir(sb().from("recete").delete().eq("urun_kodu", urun).eq("malzeme_id", x.malzeme_id))}>Çıkar</button></p>;
      })}
      <form onSubmit={(e) => { const [f, form] = oku(e); bitir(sb().from("recete").upsert({ urun_kodu: urun, malzeme_id: Number(f.get("malzeme")), miktar: sayi(f, "miktar") }), form); }}>
        <label>Malzeme<select name="malzeme" required defaultValue=""><option value="" disabled>Seçin</option>{m.map((x) => <option key={x.id} value={x.id}>{x.ad}</option>)}</select></label>
        <label>Bir üründe kaç tane<input name="miktar" inputMode="decimal" required /></label>
        <button className="ince">Reçeteye ekle</button>
      </form>
    </>)}
  </>);
}

// ---- Müşteri grupları ve yoğunluk ----
function useSiparisler() {
  const [l, setL] = useState<AnalizSiparis[] | null>(null);
  useEffect(() => {
    (async () => {
      const hepsi: AnalizSiparis[] = [];
      for (let i = 0; ; i += 1000) {
        const { data } = await sb().from("siparisler").select("gonderen_adi,gonderen_telefon,toplam,durum,olusturma,kalemler:siparis_kalemleri(tarih,saat_yazi)").order("olusturma").range(i, i + 999);
        hepsi.push(...((data ?? []) as AnalizSiparis[]));
        if (!data || data.length < 1000) break;
      }
      setL(hepsi);
    })();
  }, []);
  return l;
}

export function Gruplar() {
  const l = useSiparisler();
  const [grup, setGrup] = useState("VIP");
  const [mesaj, setMesaj] = useState("");
  if (!l) return <p className="yukleniyor">Yükleniyor…</p>;
  const hepsi = musteriGruplari(l);
  const secili = hepsi.filter((x) => x.grup === grup);
  return (<>
    <p className="kucuk">VIP: 5+ sipariş veya 10.000 TL+. Yeni: ilk siparişi son 30 günde. Düzenli: 2+ sipariş. Kaybedilen: 90 gündür sipariş yok.</p>
    <p className="dugmeler">{["VIP", "Yeni", "Düzenli", "Tek seferlik", "Kaybedilen"].map((g) => <button key={g} className="ince" aria-pressed={g === grup} onClick={() => { setGrup(g); setMesaj(""); }}>{g === grup ? "✓ " : ""}{g} ({hepsi.filter((x) => x.grup === g).length})</button>)}</p>
    {secili.length > 0 && <button className="buton" onClick={async () => { try { await navigator.clipboard.writeText(secili.map((x) => x.telefon).join("\n")); setMesaj("Numaralar kopyalandı."); } catch { setMesaj("Kopyalanamadı."); } }}>Numaraları kopyala</button>}
    {mesaj && <p className="form-bilgi">{mesaj}</p>}
    <p className="kucuk">Kampanya mesajı yalnızca izin veren müşterilere gönderilebilir.</p>
    {secili.map((x) => <p className="panel-satir" key={x.telefon}><b>{x.ad}</b> · {x.telefon}<br />{x.adet} sipariş · {tl(x.tutar)} · son: {new Date(x.son).toLocaleDateString("tr-TR")}</p>)}
    {!secili.length && <p className="bos">Bu grupta müşteri yok.</p>}
  </>);
}

export function Yogunluk() {
  const l = useSiparisler();
  if (!l) return <p className="yukleniyor">Yükleniyor…</p>;
  const y = yogunluk(l);
  const tablo = (ad: string, satirlar: [string, number][]) => {
    const en = Math.max(1, ...satirlar.map((x) => x[1]));
    return (<><h2>{ad}</h2>{satirlar.length ? satirlar.map(([k, n]) => (
      <div className="yogun" key={k}><span>{k}</span><i style={{ width: `${(n / en) * 45}%` }} /><b>{n}</b></div>
    )) : <p className="bos">Henüz veri yok.</p>}</>);
  };
  return <>{tablo("Teslimat günleri", y.teslimGunu)}{tablo("Teslimat saatleri", y.teslimSaati)}{tablo("Sipariş verilen günler", y.siparisGunu)}{tablo("Sipariş verilen saatler", y.siparisSaati)}</>;
}

// ---- Yedek ----
export function Yedek() {
  const [mesaj, setMesaj] = useState("");
  async function indir() {
    setMesaj("Hazırlanıyor…");
    const { data, error } = await sb().rpc("yedek_al");
    if (error) return setMesaj(hata(error));
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = `dizayn-cicek-yedek-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setMesaj("Yedek indirildi. Dosyayı güvenli bir yerde saklayın.");
  }
  return (<>
    <p className="kucuk">Sipariş, müşteri, ürün ve ayar kayıtlarının tamamı tek dosya olarak iner. Fotoğraflar dahil değildir. Dosyada kişisel bilgiler vardır; kimseyle paylaşmayın.</p>
    <button className="buton" onClick={indir}>Yedeği indir</button>
    {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
  </>);
}

// ---- Satış öncesi deneme kayıtlarını temizleme ----
export function Sifirla() {
  const [onay, setOnay] = useState("");
  const [mesaj, setMesaj] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  const [kilitli, setKilitli] = useState<boolean | null>(null);
  useEffect(() => {
    sb().from("ayarlar").select("deger").eq("anahtar", "satis_basladi").maybeSingle().then(({ data }) => setKilitli(data?.deger === "1"));
  }, []);

  async function sifirla(e: FormEvent) {
    e.preventDefault();
    setBekliyor(true); setMesaj("");
    const { data, error } = await sb().rpc("deneme_sifirla", { p_onay: onay });
    setBekliyor(false);
    if (error) return setMesaj(hata(error));
    setOnay("");
    setMesaj(`${data.siparis} sipariş ve deneme kayıtları temizlendi. Öncesinin yedeği veritabanında saklandı.`);
  }
  async function kilitle() {
    if (!window.confirm("Sıfırlama kalıcı olarak kapatılacak. Gerçek satışa başladınız mı?")) return;
    const { error } = await sb().from("ayarlar").update({ deger: "1" }).eq("anahtar", "satis_basladi");
    if (error) return setMesaj(hata(error));
    setKilitli(true);
  }

  if (kilitli === null) return <p className="yukleniyor">Yükleniyor…</p>;
  if (kilitli) return <p className="kucuk">Gerçek satış başladı olarak işaretlendi. Kayıtlarınız korunsun diye sıfırlama kapalı.</p>;
  return (<>
    <p className="kucuk"><b>Silinir:</b> siparişler, kurye görevleri, puan hareketleri, yorumlar, bildirim geçmişi, destek ve kurumsal talepler. Stoklar geri eklenir.<br /><b>Kalır:</b> ürünler, fiyatlar, üyeler, adresler, kuponlar, kuryeler, sayfalar ve ayarlar.</p>
    <form className="sip-kart" onSubmit={sifirla}>
      <label>Onaylamak için SIFIRLA yazın<input value={onay} onChange={(e) => setOnay(e.target.value)} autoCapitalize="characters" required /></label>
      <button className="buton" disabled={bekliyor}>{bekliyor ? "Temizleniyor…" : "Deneme verilerini sıfırla"}</button>
    </form>
    {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
    <h3>Satışa başlarken</h3>
    <p className="kucuk">Gerçek siparişler gelmeye başlamadan önce buna bir kez basın. Sonrasında sıfırlama yapılamaz.</p>
    <button className="ince" onClick={kilitle}>Gerçek satışa başladım, sıfırlamayı kilitle</button>
  </>);
}
