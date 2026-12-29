"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { tl } from "../lib/arama";
import { slugla } from "../lib/urun";
import { bugun, tarihYazisi } from "../lib/teslimat";
import { durumAdlari } from "./Takip";
import Harita from "./Harita";

type Satir = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const mesajı = (e: { code?: string; message: string }) => (e.code === "P0001" ? e.message : e.message.includes("duplicate") ? "Bu kayıt zaten var." : e.message.includes("check") ? "Alanları kontrol edin." : hataMesaji(e));
const sayi = (x: unknown) => Number(String(x ?? "").trim().replace(",", "."));

function csvIndir(ad: string, satirlar: unknown[][]) {
  const hucre = (x: unknown) => { const t = String(x ?? ""); return `"${(/^[=+\-@\t\r]/.test(t) && typeof x !== "number" ? "'" + t : t).replace(/"/g, '""')}"`; };
  const url = URL.createObjectURL(new Blob(["\ufeff" + satirlar.map((s) => s.map(hucre).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = `${ad}-${bugun()}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ---- Sipariş ayrıntısı: iç not, hazırlayan, teslim bilgisi, teslimat puanı ----
export function SiparisEk({ id, durum }: { id: string; durum: string }) {
  const [v, setV] = useState<{ ic: Satir | null; teslim: Satir | null; puan: Satir | null } | null>(null);
  const [mesaj, setMesaj] = useState("");
  useEffect(() => {
    Promise.all(["siparis_ic", "teslim_bilgileri", "teslimat_puanlari"].map((t) => sb().from(t).select("*").eq("siparis_id", id).maybeSingle()))
      .then(([a, b, c]) => setV({ ic: a.data, teslim: b.data, puan: c.data }));
  }, [id, durum]);
  if (!v) return null;
  async function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await sb().from("siparis_ic").upsert({ siparis_id: id, ic_not: String(f.get("not")), hazirlayan: String(f.get("hazirlayan")) });
    setMesaj(error ? mesajı(error) : "Kaydedildi.");
  }
  return (
    <section className="sip-kart">
      <h3><i aria-hidden="true">🗒️</i>Ekip notu</h3>
      {v.teslim?.teslim_alan && <p><b>Teslim alan:</b> {v.teslim.teslim_alan}</p>}
      {v.teslim?.lat != null && <p><a href={`https://www.google.com/maps?q=${v.teslim.lat},${v.teslim.lng}`} target="_blank" rel="noreferrer">📍 Teslim edildiği konumu aç</a></p>}
      {v.puan && <p><b>Teslimat puanı:</b> {"★".repeat(v.puan.puan)}{"☆".repeat(5 - v.puan.puan)} {v.puan.yorum}</p>}
      <form onSubmit={kaydet}>
        <label>Hazırlayan personel<input name="hazirlayan" maxLength={60} defaultValue={v.ic?.hazirlayan ?? ""} /></label>
        <label>İç not (müşteri görmez)<textarea name="not" rows={2} maxLength={500} defaultValue={v.ic?.ic_not ?? ""} /></label>
        <button className="ince">Notu kaydet</button>
        {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
      </form>
    </section>
  );
}

// ---- Günün hazırlama listesi ----
export function Hazirlama() {
  const [gun, setGun] = useState(bugun());
  const [v, setV] = useState<{ siparisler: Satir[]; recete: Satir[]; malzeme: Satir[]; ic: Satir[] } | null>(null);
  const yukle = useCallback(async () => {
    const [s, r, m, i] = await Promise.all([
      sb().from("siparis_kalemleri").select("*, siparis:siparisler!inner(id,no,durum,mahalle,siparis_notu)").eq("tarih", gun),
      sb().from("recete").select("*"), sb().from("malzemeler").select("*"), sb().from("siparis_ic").select("*"),
    ]);
    setV({ siparisler: s.data ?? [], recete: r.data ?? [], malzeme: m.data ?? [], ic: i.data ?? [] });
  }, [gun]);
  useEffect(() => { yukle(); }, [yukle]);
  if (!v) return <p className="yukleniyor">Yükleniyor…</p>;
  const isler = v.siparisler.filter((k) => !["iptal", "teslim_edildi"].includes(k.siparis.durum)).sort((a, b) => String(a.saat_yazi).localeCompare(String(b.saat_yazi)));
  const urunler = new Map<string, number>();
  isler.forEach((k) => urunler.set(k.ad, (urunler.get(k.ad) ?? 0) + k.adet));
  // Henüz hazırlanmaya başlanmamış siparişlerin malzemesi stoktan düşmemiştir.
  const gerekli = new Map<number, number>();
  isler.filter((k) => ["yeni", "odeme_onaylandi"].includes(k.siparis.durum)).forEach((k) =>
    v.recete.filter((r) => r.urun_kodu === k.urun_kodu).forEach((r) => gerekli.set(r.malzeme_id, (gerekli.get(r.malzeme_id) ?? 0) + Number(r.miktar) * k.adet)));
  return (<>
    <div className="yazdirma-yok">
      <label>Teslimat günü<input type="date" value={gun} onChange={(e) => e.target.value && setGun(e.target.value)} /></label>
      <p className="dugmeler"><button className="ince" onClick={yukle}>Yenile</button><button className="ince" onClick={() => window.print()}>Yazdır / PDF</button></p>
    </div>
    <h2>{tarihYazisi(gun)} · {isler.length} iş</h2>
    {!isler.length && <p className="bos">Bu gün için hazırlanacak sipariş yok.</p>}
    {urunler.size > 0 && <div className="panel-satir"><b>Toplam ürün</b>{[...urunler].map(([ad, n]) => <p key={ad}>{n} × {ad}</p>)}</div>}
    {gerekli.size > 0 && <div className="panel-satir"><b>Başlanacak işler için malzeme</b>{[...gerekli].map(([id, n]) => {
      const m = v.malzeme.find((x) => x.id === id);
      return <p key={id}>{m?.ad}: {n} {m?.birim}{m && Number(m.stok) < n && <span className="hata"> · Yetersiz (eldeki {Number(m.stok)})</span>}</p>;
    })}</div>}
    {isler.map((k, i) => {
      const ic = v.ic.find((x) => x.siparis_id === k.siparis.id);
      const recete = v.recete.filter((r) => r.urun_kodu === k.urun_kodu);
      return (
        <div className="panel-satir" key={k.id}>
          <p><b>{i + 1}. {k.saat_yazi}</b> · {k.siparis.no} · {durumAdlari[k.siparis.durum]}<br />{k.ad} × {k.adet} · {k.siparis.mahalle}</p>
          {recete.length > 0 && <p className="kucuk">Reçete: {recete.map((r) => `${Number(r.miktar) * k.adet} ${v.malzeme.find((x) => x.id === r.malzeme_id)?.ad ?? ""}`).join(", ")}</p>}
          {k.secim?.hediyeMesaji && <p>💌 {k.secim.hediyeMesaji}</p>}
          {k.celenk_yazisi && <p>Çelenk: {k.celenk_yazisi}</p>}
          {k.siparis.siparis_notu && <p>📝 {k.siparis.siparis_notu}</p>}
          {ic && (ic.hazirlayan || ic.ic_not) && <p className="kucuk">{ic.hazirlayan && `Hazırlayan: ${ic.hazirlayan}. `}{ic.ic_not}</p>}
        </div>
      );
    })}
  </>);
}

// ---- Toplu ürün işlemleri ----
export function TopluUrun() {
  const [urunler, setUrunler] = useState<Satir[]>([]);
  const [kategori, setKategori] = useState("");
  const [secili, setSecili] = useState<string[]>([]);
  const [mesaj, setMesaj] = useState("");
  const yukle = useCallback(() => { sb().from("urunler").select("kod,ad,fiyat,indirimli,stok,aktif,etiketler").order("kod").then(({ data }) => setUrunler(data ?? [])); }, []);
  useEffect(yukle, [yukle]);
  const etiketler = [...new Set(urunler.flatMap((u) => u.etiketler))].sort();
  const liste = urunler.filter((u) => !kategori || u.etiketler.includes(kategori));
  const secilenler = liste.filter((u) => secili.includes(u.kod));

  async function uygula(ad: string, deger: (u: Satir) => Satir | null) {
    if (!secilenler.length) return setMesaj("Önce ürün seçin.");
    if (!confirm(`${secilenler.length} ürün: ${ad}. Devam edilsin mi?`)) return;
    let olmayan = 0;
    for (const u of secilenler) {
      const v = deger(u);
      if (!v) { olmayan++; continue; }
      const { error } = await sb().from("urunler").update(v).eq("kod", u.kod);
      if (error) olmayan++;
    }
    setMesaj(olmayan ? `${olmayan} ürün değiştirilemedi.` : "Tamamlandı."); yukle();
  }
  const oku = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return new FormData(e.currentTarget); };

  async function aktar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const satirlar = String(new FormData(form).get("liste")).split("\n").map((x) => x.split(x.includes("\t") ? "\t" : ";").map((h) => h.trim())).filter((x) => x[0]);
    let no = Math.max(0, ...urunler.map((u) => Number(u.kod.slice(4))));
    const yeni: Satir[] = [];
    for (const [ad, tur, fiyat, stok, kategoriler, aciklama] of satirlar) {
      if (/^ürün adı$/i.test(ad)) continue; // başlık satırı
      const f = Math.round(sayi(fiyat));
      if (!(f > 0)) return setMesaj(`"${ad}" satırında fiyat okunamadı. Hiçbir ürün eklenmedi.`);
      const kod = `SMZ-${String(++no).padStart(4, "0")}`;
      yeni.push({ kod, slug: `${slugla(ad)}-${no}`, ad, tur: tur || "Karışık", tip: "cicek", fiyat: f, stok: Math.round(sayi(stok)) || 0, etiketler: (kategoriler ?? "").split(/[, ]+/).filter(Boolean), aciklama: aciklama ?? "", kap: "buket", renk: "#c2233b", aktif: false });
    }
    if (!yeni.length || !confirm(`${yeni.length} ürün SATIŞA KAPALI olarak eklenecek. Devam edilsin mi?`)) return;
    const { error } = await sb().from("urunler").insert(yeni);
    if (error) return setMesaj(mesajı(error));
    form.reset(); setMesaj(`${yeni.length} ürün eklendi. Fotoğraflarını ekleyip satışa açın.`); yukle();
  }

  return (<>
    {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
    <h2>Toplu değiştir</h2>
    <label>Kategori<select value={kategori} onChange={(e) => { setKategori(e.target.value); setSecili([]); }}><option value="">Tüm ürünler</option>{etiketler.map((x) => <option key={x}>{x}</option>)}</select></label>
    <label className="onay"><input type="checkbox" checked={liste.length > 0 && secilenler.length === liste.length} onChange={(e) => setSecili(e.target.checked ? liste.map((u) => u.kod) : [])} /> Tümünü seç ({secilenler.length}/{liste.length})</label>
    <div className="panel-satir secim-listesi">{liste.map((u) => (
      <label className="onay" key={u.kod}><input type="checkbox" checked={secili.includes(u.kod)} onChange={(e) => setSecili(e.target.checked ? [...secili, u.kod] : secili.filter((x) => x !== u.kod))} /> {u.ad} · {tl(u.indirimli ?? u.fiyat)} · stok {u.stok}{u.aktif ? "" : " · kapalı"}</label>
    ))}</div>
    <form onSubmit={(e) => { const y = sayi(oku(e).get("yuzde")); if (!y || y <= -90 || y > 500) return setMesaj("Yüzdeyi kontrol edin."); uygula(`fiyatlar %${y} değişecek`, (u) => {
      const f = Math.round((u.fiyat * (100 + y)) / 100), i = u.indirimli ? Math.round((u.indirimli * (100 + y)) / 100) : null;
      return { fiyat: f, indirimli: i && i < f ? i : null };
    }); }}>
      <label>Fiyat değişimi (%) — indirim için eksi yazın<input name="yuzde" inputMode="decimal" placeholder="10 veya -5" required /></label>
      <button className="ince">Fiyatları değiştir</button>
    </form>
    <form onSubmit={(e) => { const s = Math.round(sayi(oku(e).get("stok"))); if (!(s >= 0)) return setMesaj("Stok sayısını kontrol edin."); uygula(`stok ${s} olacak`, () => ({ stok: s })); }}>
      <label>Yeni stok<input name="stok" inputMode="numeric" required /></label>
      <button className="ince">Stokları değiştir</button>
    </form>
    <p className="dugmeler"><button className="ince" onClick={() => uygula("satışa kapatılacak", () => ({ aktif: false }))}>Satışa kapat</button><button className="ince" onClick={() => uygula("satışa açılacak", () => ({ aktif: true }))}>Satışa aç</button>
      <button className="ince" onClick={() => csvIndir("semoza-urunler", [["Kod", "Ürün adı", "Fiyat", "İndirimli", "Stok", "Satışta", "Kategoriler"], ...urunler.map((u) => [u.kod, u.ad, u.fiyat, u.indirimli ?? "", u.stok, u.aktif ? "evet" : "hayır", u.etiketler.join(" ")])])}>Ürünleri Excel'e aktar</button></p>
    <h2>Excel'den ürün ekle</h2>
    <p className="kucuk">Excel'de sütunları şu sırayla yazın: Ürün adı · Çiçek türü · Fiyat · Stok · Kategoriler · Açıklama. Satırları kopyalayıp aşağıya yapıştırın (veya aralarına ; koyun).</p>
    <form onSubmit={aktar}>
      <label>Ürün satırları<textarea name="liste" rows={6} required placeholder="Kırmızı Gül Buketi;Gül;1250;10;gul;15 adet gül" /></label>
      <button className="buton">Ürünleri ekle</button>
    </form>
  </>);
}

// ---- Malzeme: fire, sayım, alış fiyatı, geçmiş, reçete maliyeti ----
export function MalzemeEk() {
  const [v, setV] = useState<{ m: Satir[]; h: Satir[]; t: Satir[]; r: Satir[]; u: Satir[] } | null>(null);
  const [mesaj, setMesaj] = useState("");
  const yukle = useCallback(async () => {
    const [m, h, t, r, u] = await Promise.all([sb().from("malzemeler").select("*").order("ad"), sb().from("malzeme_hareketleri").select("*").order("id", { ascending: false }).limit(100),
      sb().from("tedarikciler").select("*").order("ad"), sb().from("recete").select("*"), sb().from("urunler").select("kod,ad,fiyat,indirimli").order("ad")]);
    setV({ m: m.data ?? [], h: h.data ?? [], t: t.data ?? [], r: r.data ?? [], u: u.data ?? [] });
  }, []);
  useEffect(() => { yukle(); }, [yukle]);
  if (!v) return null;
  const turler: Record<string, string> = { giris: "Giriş", cikis: "Çıkış", fire: "Fire / bozulma", sayim: "Sayım düzeltme" };
  const oku = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return [new FormData(e.currentTarget), e.currentTarget] as const; };
  async function bitir(is: PromiseLike<{ error: { message: string } | null }>, form?: HTMLFormElement) {
    const { error } = await is;
    setMesaj(error ? mesajı(error) : "Kaydedildi.");
    if (!error) form?.reset();
    yukle();
  }
  const ad = (id: number) => v.m.find((x) => x.id === id)?.ad ?? "";
  const maliyetler = v.u.filter((u) => v.r.some((r) => r.urun_kodu === u.kod)).map((u) => ({ u, maliyet: v.r.filter((r) => r.urun_kodu === u.kod).reduce((t, r) => t + Number(r.miktar) * Number(v.m.find((x) => x.id === r.malzeme_id)?.alis_fiyati ?? 0), 0) }));
  return (<>
    {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
    <details className="panel-satir"><summary>Giriş, çıkış, fire ve sayım kaydı</summary>
      <form onSubmit={(e) => { const [f, form] = oku(e); bitir(sb().rpc("malzeme_hareket", { p_id: Number(f.get("id")), p_miktar: sayi(f.get("miktar")), p_tur: f.get("tur") }), form); }}>
        <label>Malzeme<select name="id" required defaultValue=""><option value="" disabled>Seçin</option>{v.m.map((x) => <option key={x.id} value={x.id}>{x.ad} ({Number(x.stok)} {x.birim})</option>)}</select></label>
        <label>İşlem<select name="tur">{Object.entries(turler).map(([k, a]) => <option key={k} value={k}>{a}</option>)}</select></label>
        <label>Miktar (sayımda: elde kalan toplam)<input name="miktar" inputMode="decimal" required /></label>
        <button className="ince">Kaydet</button>
      </form>
    </details>
    <details className="panel-satir"><summary>Alış fiyatı ve tedarikçi</summary>
      {v.m.map((x) => (
        <form key={`${x.id}-${x.alis_fiyati}-${x.tedarikci_id}`} onSubmit={(e) => { const [f] = oku(e); bitir(sb().from("malzemeler").update({ alis_fiyati: sayi(f.get("fiyat")) || 0, tedarikci_id: Number(f.get("t")) || null }).eq("id", x.id)); }}>
          <b>{x.ad}</b>
          <label>Birim alış fiyatı (TL)<input name="fiyat" inputMode="decimal" defaultValue={Number(x.alis_fiyati) || ""} /></label>
          <label>Tedarikçi<select name="t" defaultValue={x.tedarikci_id ?? ""}><option value="">Yok</option>{v.t.map((t) => <option key={t.id} value={t.id}>{t.ad}</option>)}</select></label>
          <button className="ince">Kaydet</button>
        </form>
      ))}
    </details>
    <details className="panel-satir"><summary>Reçeteye göre ürün maliyeti ({maliyetler.length})</summary>
      {!maliyetler.length && <p className="bos">Reçetesi olan ürün yok.</p>}
      {maliyetler.map(({ u, maliyet }) => <p key={u.kod}>{u.ad}: maliyet <b>{tl(Math.round(maliyet))}</b> · satış {tl(u.indirimli ?? u.fiyat)} · fark {tl(Math.round((u.indirimli ?? u.fiyat) - maliyet))}</p>)}
    </details>
    <details className="panel-satir"><summary>Stok hareket geçmişi (son 100)</summary>
      {!v.h.length && <p className="bos">Henüz hareket yok.</p>}
      {v.h.map((h) => <p className="kucuk" key={h.id}>{new Date(h.tarih).toLocaleString("tr-TR")} · {ad(h.malzeme_id)} · {turler[h.tur] ?? h.tur} {Number(h.degisim) > 0 ? "+" : ""}{Number(h.degisim)} → {Number(h.kalan)}</p>)}
    </details>
  </>);
}

// ---- Gider, tedarikçi ve gelir-gider ----
const giderTurleri: Record<string, string> = { malzeme: "Malzeme", tedarikci: "Tedarikçi ödemesi", teslimat: "Teslimat", personel: "Personel", kira: "Kira / fatura", diger: "Diğer" };
export function Giderler() {
  const [ay, setAy] = useState(bugun().slice(0, 7));
  const [v, setV] = useState<{ g: Satir[]; t: Satir[]; s: Satir[]; i: Satir[] } | null>(null);
  const [mesaj, setMesaj] = useState("");
  const yukle = useCallback(async () => {
    const bas = `${ay}-01`, son = new Date(Date.UTC(Number(ay.slice(0, 4)), Number(ay.slice(5)), 0)).toISOString().slice(0, 10);
    const [g, t, s, i] = await Promise.all([sb().from("giderler").select("*").gte("tarih", bas).lte("tarih", son).order("tarih"), sb().from("tedarikciler").select("*").order("ad"),
      sb().from("siparisler").select("id,toplam,durum").neq("durum", "iptal").gte("olusturma", `${bas}T00:00:00+03:00`).lte("olusturma", `${son}T23:59:59+03:00`), sb().from("iadeler").select("*")]);
    setV({ g: g.data ?? [], t: t.data ?? [], s: s.data ?? [], i: i.data ?? [] });
  }, [ay]);
  useEffect(() => { yukle(); }, [yukle]);
  if (!v) return <p className="yukleniyor">Yükleniyor…</p>;
  const gelir = v.s.reduce((t, s) => t + s.toplam - (v.i.find((x) => x.siparis_id === s.id)?.tutar ?? 0), 0);
  const gider = v.g.reduce((t, g) => t + g.tutar, 0);
  const oku = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return [new FormData(e.currentTarget), e.currentTarget] as const; };
  async function bitir(is: PromiseLike<{ error: { message: string } | null }>, form?: HTMLFormElement) {
    const { error } = await is;
    setMesaj(error ? mesajı(error) : "Kaydedildi.");
    if (!error) form?.reset();
    yukle();
  }
  const tedarikci = (id: number) => v.t.find((x) => x.id === id)?.ad ?? "";
  return (<>
    <label>Ay<input type="month" value={ay} onChange={(e) => e.target.value && setAy(e.target.value)} /></label>
    <div className="rapor-kutular">
      <div className="kutu-bilgi"><small>Sipariş geliri</small><h2>{tl(gelir)}</h2></div>
      <div className="kutu-bilgi"><small>Gider</small><h2>{tl(gider)}</h2></div>
      <div className="kutu-bilgi"><small>Fark</small><h2>{tl(gelir - gider)}</h2></div>
    </div>
    <p className="kucuk">Gelir sipariş tutarlarından hesaplanır (iptal ve iadeler düşülür). Muhasebe kaydı yerine geçmez.</p>
    <p className="dugmeler"><button className="ince" onClick={() => csvIndir(`semoza-gelir-gider-${ay}`, [["Tarih", "Tür", "Tutar", "Tedarikçi", "Açıklama"], ...v.g.map((g) => [g.tarih, giderTurleri[g.tur], g.tutar, tedarikci(g.tedarikci_id), g.aciklama]), ["", "Sipariş geliri", gelir], ["", "Toplam gider", gider], ["", "Fark", gelir - gider]])}>Excel'e aktar</button>
      <button className="ince" onClick={() => window.print()}>Yazdır / PDF</button></p>
    {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
    <h2>Gider ekle</h2>
    <form onSubmit={(e) => { const [f, form] = oku(e); bitir(sb().from("giderler").insert({ tarih: f.get("tarih"), tur: f.get("tur"), tutar: Math.round(sayi(f.get("tutar"))), tedarikci_id: Number(f.get("t")) || null, aciklama: f.get("aciklama") }), form); }}>
      <label>Tarih<input name="tarih" type="date" defaultValue={bugun()} required /></label>
      <label>Tür<select name="tur">{Object.entries(giderTurleri).map(([k, a]) => <option key={k} value={k}>{a}</option>)}</select></label>
      <label>Tutar (TL)<input name="tutar" type="number" min={1} required /></label>
      <label>Tedarikçi<select name="t" defaultValue=""><option value="">Yok</option>{v.t.map((t) => <option key={t.id} value={t.id}>{t.ad}</option>)}</select></label>
      <label>Açıklama<input name="aciklama" maxLength={300} /></label>
      <button className="buton">Gideri kaydet</button>
    </form>
    {v.g.map((g) => <p className="panel-satir" key={g.id}>{tarihYazisi(g.tarih)} · {giderTurleri[g.tur]} · <b>{tl(g.tutar)}</b> {tedarikci(g.tedarikci_id)} {g.aciklama} <button className="hata" onClick={() => confirm("Gider silinsin mi?") && bitir(sb().from("giderler").delete().eq("id", g.id))}>Sil</button></p>)}
    <h2>Tedarikçiler</h2>
    <form onSubmit={(e) => { const [f, form] = oku(e); bitir(sb().from("tedarikciler").insert({ ad: f.get("ad"), telefon: f.get("telefon"), notlar: f.get("notlar") }), form); }}>
      <label>Tedarikçi adı<input name="ad" minLength={2} maxLength={80} required /></label>
      <label>Telefonu<input name="telefon" type="tel" /></label>
      <label>Not (ne alınıyor, fiyatlar)<textarea name="notlar" rows={2} /></label>
      <button className="ince">Tedarikçi ekle</button>
    </form>
    {v.t.map((t) => <p className="panel-satir" key={t.id}><b>{t.ad}</b> {t.telefon && <a href={`tel:${t.telefon}`}>{t.telefon}</a>} {t.notlar} <button className="hata" onClick={() => confirm("Tedarikçi silinsin mi?") && bitir(sb().from("tedarikciler").delete().eq("id", t.id))}>Sil</button></p>)}
  </>);
}

// ---- Kampanya, kupon ve puan maliyeti; teslimat puanları ----
export function KampanyaRaporu() {
  const [v, setV] = useState<{ s: Satir[]; p: Satir[] } | null>(null);
  useEffect(() => {
    Promise.all([sb().from("siparisler").select("kupon_kodu,indirim,puan_kullanilan,toplam,durum").neq("durum", "iptal").limit(1000), sb().from("teslimat_puanlari").select("*").order("olusturma", { ascending: false }).limit(200)])
      .then(([s, p]) => setV({ s: s.data ?? [], p: p.data ?? [] }));
  }, []);
  if (!v) return <p className="yukleniyor">Yükleniyor…</p>;
  const m = new Map<string, { adet: number; indirim: number; ciro: number }>();
  v.s.filter((x) => x.indirim > 0).forEach((x) => {
    const t = m.get(x.kupon_kodu || "Diğer") ?? { adet: 0, indirim: 0, ciro: 0 };
    t.adet++; t.indirim += x.indirim; t.ciro += x.toplam; m.set(x.kupon_kodu || "Diğer", t);
  });
  const ort = v.p.length ? v.p.reduce((t, x) => t + x.puan, 0) / v.p.length : 0;
  return (<>
    <div className="rapor-kutular">
      <div className="kutu-bilgi"><small>Toplam indirim maliyeti</small><h2>{tl(v.s.reduce((t, x) => t + (x.indirim || 0), 0))}</h2></div>
      <div className="kutu-bilgi"><small>Puanla ödenen</small><h2>{tl(v.s.reduce((t, x) => t + (x.puan_kullanilan || 0), 0))}</h2></div>
      <div className="kutu-bilgi"><small>Teslimat puanı</small><h2>{v.p.length ? `${ort.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} / 5 (${v.p.length})` : "—"}</h2></div>
    </div>
    <h2>Kampanya kodlarına göre</h2>
    {!m.size && <p className="bos">Henüz indirimli sipariş yok.</p>}
    {[...m].map(([kod, x]) => <p className="panel-satir" key={kod}><b>{kod}</b> · {x.adet} sipariş · indirim {tl(x.indirim)} · satış {tl(x.ciro)}</p>)}
    {v.p.filter((x) => x.yorum).length > 0 && <><h2>Teslimat yorumları</h2>{v.p.filter((x) => x.yorum).map((x) => <p className="panel-satir" key={x.siparis_id}>{"★".repeat(x.puan)} {x.yorum}</p>)}</>}
  </>);
}

// ---- Kurye durumu: vardiya, müsaitlik, anlık konum ----
export function KuryeDurumu() {
  const [v, setV] = useState<{ k: Satir[]; d: Satir[]; v: Satir[]; g: Satir[] } | null>(null);
  const [secili, setSecili] = useState("");
  const yukle = useCallback(async () => {
    const gunBasi = `${bugun()}T00:00:00+03:00`;
    const [k, d, vr, g] = await Promise.all([sb().from("kuryeler").select("kullanici_id,ad,telefon,aktif").order("ad"), sb().from("kurye_durumlari").select("*"),
      sb().from("kurye_vardiyalari").select("*").or(`bas.gte.${gunBasi},bit.is.null`),
      sb().from("kurye_gorevleri").select("kurye_id,lat,lng,zaman,teslim_zamani,siparis:siparisler!inner(no,durum,mahalle)").or(`teslim_zamani.gte.${gunBasi},zaman.gte.${gunBasi}`)]);
    setV({ k: k.data ?? [], d: d.data ?? [], v: vr.data ?? [], g: g.data ?? [] });
  }, []);
  useEffect(() => { yukle(); const z = setInterval(() => { if (!document.hidden) yukle(); }, 20000); return () => clearInterval(z); }, [yukle]);
  if (!v) return <p className="yukleniyor">Yükleniyor…</p>;
  const sure = (dk: number) => `${Math.floor(dk / 60)} sa ${dk % 60} dk`;
  const vardiyada = v.k.filter((k) => v.v.some((x) => x.kurye_id === k.kullanici_id && !x.bit));
  return (<>
    <p className="kucuk">20 saniyede bir yenilenir. Konum yalnızca kurye "Yola çıktım" deyip ekranı açık tutarken gelir. Vardiyada: <b>{vardiyada.length}</b> kurye.</p>
    {!v.k.length && <p className="bos">Henüz kurye yok.</p>}
    {v.k.filter((k) => k.aktif).map((k) => {
      const acik = v.v.find((x) => x.kurye_id === k.kullanici_id && !x.bit);
      const dk = Math.round(v.v.filter((x) => x.kurye_id === k.kullanici_id).reduce((t, x) => t + (Date.parse(x.bit ?? new Date().toISOString()) - Date.parse(x.bas)), 0) / 60000);
      const gorevler = v.g.filter((x) => x.kurye_id === k.kullanici_id);
      const yolda = gorevler.filter((x) => x.siparis.durum === "kuryede");
      const konum = [...yolda].filter((x) => x.lat != null).sort((a, b) => String(b.zaman).localeCompare(String(a.zaman)))[0];
      const musait = v.d.find((x) => x.kurye_id === k.kullanici_id)?.musait ?? true;
      return (
        <div className="panel-satir" key={k.kullanici_id}>
          <p><b>{k.ad}</b> · {acik ? (musait ? "Müsait" : "Meşgul") : "Vardiyada değil"}<br />
            Bugün: {gorevler.filter((x) => x.siparis.durum === "teslim_edildi").length} teslim, {gorevler.filter((x) => x.siparis.durum === "teslim_edilemedi").length} başarısız, çalışma {sure(dk)}</p>
          {yolda.map((x) => <p className="kucuk" key={x.siparis.no}>Yolda: {x.siparis.no} · {x.siparis.mahalle}</p>)}
          {konum && <p className="dugmeler"><button className="ince" onClick={() => setSecili(secili === k.kullanici_id ? "" : k.kullanici_id)}>Haritada göster</button><small>Son konum {new Date(konum.zaman).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</small></p>}
          {konum && secili === k.kullanici_id && <Harita kurye={{ lat: konum.lat, lng: konum.lng }} />}
        </div>
      );
    })}
  </>);
}
