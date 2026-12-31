"use client";
import SayfaBasligi from "./SayfaBasligi";
import { useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji, onizlemeMi } from "../lib/supabase";
import { tl } from "../lib/arama";
import { tarihYazisi } from "../lib/teslimat";
import { useKatalog } from "../lib/katalog";
import Harita, { type Nokta } from "./Harita";
import Cizim from "./Cicek";
import { fotografKucult } from "../lib/kucult";
import { yerelYaz } from "../lib/yerel";
import { DestekFormu, TeslimatPuani } from "./Talepler";
import { paylas, takvimeEkle } from "../lib/takvim";
import SiparisDegistir from "./SiparisDegistir";
import HediyeEkle from "./HediyeEkle";

export const durumAdlari: Record<string, string> = {
  yeni: "Yeni sipariş", odeme_onaylandi: "Ödeme onaylandı", hazirlaniyor: "Hazırlanıyor", hazir: "Hazır",
  kuryede: "Arabaya verildi", teslim_edildi: "Teslim edildi", teslim_edilemedi: "Teslim edilemedi", iptal: "İptal edildi",
};
const asamalar = ["yeni", "hazirlaniyor", "kuryede", "teslim_edildi"];

type Kalem = { id: number; ad: string; adet: number; tarih: string; saat: string; saat_yazi: string; urun_kodu?: string; celenk_yazisi?: string; secim?: { hediyeMesaji?: string } };
type SiparisBilgi = { kurumsal?: boolean; siparis_notu?: string; ilce?: string; mahalle?: string; acik_adres?: string; no: string; durum: string; toplam: number; sorun: string; lat: number | null; lng: number | null; onay: string | null; kurye: (Nokta & { zaman: string }) | null; kalemler: Kalem[] };

// Kuş uçuşu mesafeden yaklaşık varış süresi (şehir içi 25 km/sa)
export function varisDakika(a: Nokta, b: Nokta) {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return Math.round(((12742 * Math.asin(Math.sqrt(h)) * 1.3) / 25) * 60) + 3;
}

// Sipariş durumu; 10 saniyede bir yenilenir.
function Durum({ no, telefon }: { no: string; telefon: string }) {
  const k = useKatalog();
  const [s, setS] = useState<SiparisBilgi | null>(null);
  const [hata, setHata] = useState("");
  const [yenile, setYenile] = useState(0);
  const [degisiklik, setDegisiklik] = useState<string | null>(null);

  useEffect(() => {
    let acik = true;
    const oku = async () => {
      const { data, error } = await sb().rpc("siparis_sorgula", { p_no: no, p_telefon: telefon });
      if (!acik) return;
      if (error) setHata(hataMesaji(error));
      else if (!data) setHata("Bu numara ve telefonla sipariş bulunamadı.");
      else { setS(data as SiparisBilgi); setHata(""); }
      const oneri = await sb().rpc("degisiklik_bekleyen", { p_no: no, p_telefon: telefon });
      if (acik) setDegisiklik((oneri.data as string | null) ?? null);
    };
    oku();
    const z = setInterval(() => { if (!document.hidden) oku(); }, 10000);
    return () => { acik = false; clearInterval(z); };
  }, [no, telefon, yenile]);

  if (!s) return <p className="form-bilgi">{hata || "Yükleniyor…"}</p>;
  const adim = asamalar.indexOf(s.durum === "odeme_onaylandi" ? "yeni" : s.durum === "hazir" ? "hazirlaniyor" : s.durum);
  const hedef = s.lat && s.lng ? { lat: s.lat, lng: s.lng } : null;
  const destek = k.ayar.sirket_telefon;
  return (
    <div className="takip">
      <h2>{s.no}</h2>
      <p><b>{durumAdlari[s.durum] ?? s.durum}</b> · {tl(s.toplam)}</p>
      {adim >= 0 && <ol className="asamalar">{asamalar.map((a, i) => <li key={a} className={i <= adim ? "gecti" : ""}>{durumAdlari[a]}</li>)}</ol>}
      {degisiklik && <p><a className="buton" href={`/#degisiklik-${degisiklik}`} target="_blank">Ürün değişikliğini görüp onaylayın</a></p>}
      {s.onay && <p><a className="buton" href={`/#onay-${s.onay}`} target="_blank">Ürün fotoğrafını onaylayın</a></p>}
      {s.durum === "teslim_edilemedi" && <p className="hata">Teslimat yapılamadı{s.sorun ? `: ${s.sorun}` : ""}. Sizinle iletişime geçeceğiz.</p>}
      {s.durum === "kuryede" && (s.kurye ? (<>
        <p>{hedef ? `Tahmini varış: yaklaşık ${varisDakika(s.kurye, hedef)} dakika` : "Kuryenin konumu haritada."}<br /><small>Son konum: {new Date(s.kurye.zaman).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}</small></p>
        <Harita hedef={hedef} kurye={s.kurye} />
      </>) : <p>Kurye yola çıktı; konumu henüz gelmedi.</p>)}
      {s.kalemler.map((x, i) => <p className="takip-kalem" key={i}><b>{x.ad} × {x.adet}</b><br />📅 {tarihYazisi(x.tarih)}, {x.saat_yazi}</p>)}
      {s.durum !== "iptal" && <div className="takip-dugmeler">
        {/* Paylaşılan yazıda ad, telefon ve adres bulunmaz. */}
        <button type="button" className="ince" onClick={() => paylas(`Dizayn Çiçek siparişi ${s.no}: ${durumAdlari[s.durum] ?? s.durum}. Teslimat: ${s.kalemler[0] ? `${tarihYazisi(s.kalemler[0].tarih)}, ${s.kalemler[0].saat_yazi}` : "-"}`)}>Durumu paylaş</button>
        {s.durum !== "teslim_edildi" && s.kalemler[0] && <button type="button" className="ince" onClick={() => takvimeEkle({ ad: `Çiçek teslimatı ${s.no}`, tarih: s.kalemler[0].tarih, aciklama: s.kalemler[0].saat_yazi })}>Takvime ekle</button>}
      </div>}
      {k.ayar.sirket_whatsapp && <p><a className="ince" href={`https://wa.me/${k.ayar.sirket_whatsapp.replace(/\D/g, "").replace(/^0/, "90")}?text=${encodeURIComponent(`Merhaba, ${s.no} numaralı siparişimin durumunu öğrenmek istiyorum.`)}`} target="_blank" rel="noreferrer">WhatsApp'tan sorun</a></p>}
      {destek && <p><a href={`tel:${destek}`}>Bizi arayın: {destek}</a></p>}
      {s.durum === "teslim_edildi" && <TeslimatPuani no={s.no} telefon={telefon} />}
      {!s.kurumsal && ["yeni", "odeme_onaylandi", "hazirlaniyor", "hazir"].includes(s.durum)
        ? <>
          <SiparisDegistir no={s.no} telefon={telefon} ilce={s.ilce ?? ""} mahalle={s.mahalle ?? ""} adres={s.acik_adres ?? ""} not={s.siparis_notu ?? ""} kalemler={s.kalemler} yenile={() => setYenile((n) => n + 1)} />
          <HediyeEkle no={s.no} telefon={telefon} />
        </>
        : s.durum === "kuryede" && <p className="form-bilgi">Siparişiniz yola çıktığı için buradan değiştirilemez. Bize ulaşın.</p>}
      {s.durum !== "iptal" && (
        <details className="panel-satir"><summary>{s.durum === "teslim_edildi" ? "Sorun bildir" : "Bize mesaj gönder"}</summary>
          <DestekFormu siparisNo={s.no} telefon={telefon} tur={s.durum === "teslim_edildi" ? "sikayet" : "degisiklik"} turler={s.durum === "teslim_edildi" ? ["sikayet", "soru"] : ["degisiklik", "iptal", "soru"]} />
        </details>
      )}
    </div>
  );
}

function YorumFormu({ kod, ad }: { kod: string; ad: string }) {
  const [bilgi, setBilgi] = useState("");
  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = new FormData(e.currentTarget);
    const { error } = await sb().rpc("yorum_yaz", { p_kod: kod, p_puan: Number(v.get("puan")), p_metin: String(v.get("metin")) });
    if (error) return setBilgi(error.code === "P0001" ? error.message : hataMesaji(error));
    const dosya = v.get("foto");
    if (dosya instanceof File && dosya.size) {
      const kucuk = await fotografKucult(dosya);
      const uid = (await sb().auth.getSession()).data.session?.user.id;
      const uz = ({ "image/png": "png", "image/webp": "webp" } as Record<string, string>)[kucuk.type] ?? "jpg";
      const yol = `${uid}/${crypto.randomUUID()}.${uz}`;
      const yukleme = await sb().storage.from("yorum-fotograflari").upload(yol, kucuk, { contentType: kucuk.type });
      const foto = yukleme.error ? yukleme : await sb().rpc("yorum_foto", { p_kod: kod, p_foto: yol });
      if (foto.error) return setBilgi("Yorumunuz kaydedildi ama fotoğraf yüklenemedi.");
    }
    setBilgi("Teşekkürler. Yorumunuz onaydan sonra yayınlanacak.");
  }
  return (
    <form onSubmit={gonder}>
      <label>{ad} için puanınız<select name="puan" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} yıldız</option>)}</select></label>
      <label>Yorumunuz<textarea name="metin" rows={2} maxLength={500} /></label>
      <label>Fotoğraf ekle (isteğe bağlı)<input name="foto" type="file" accept="image/*" /></label>
      <button className="ince">Yorumu gönder</button>
      {bilgi && <p className="form-bilgi">{bilgi}</p>}
    </form>
  );
}

// Üyenin kendi siparişleri
export function Siparislerim({ uyeId }: { uyeId: string }) {
  const [gecmis, setGecmis] = useState(false);
  const [liste, setListe] = useState<{ olusturma: string; no: string; durum: string; toplam: number; alici_adi: string; alici_telefon: string; acik_adres: string; kalemler: Kalem[] }[] | null>(null);
  const [hata, setHata] = useState("");
  const k = useKatalog();
  const [acik, setAcik] = useState("");
  useEffect(() => {
    sb().from("siparisler").select("olusturma,no,durum,toplam,alici_adi,alici_telefon,acik_adres,kalemler:siparis_kalemleri(id,ad,adet,tarih,saat,saat_yazi,urun_kodu,secim)").eq("kullanici_id", uyeId).order("olusturma", { ascending: false })
      .then(({ data, error }) => (error ? setHata("Siparişler yüklenemedi.") : setListe(data ?? [])));
  }, [uyeId]);
  if (hata) return <p className="hata">{hata}</p>;
  if (!liste) return <p className="yukleniyor">Yükleniyor…</p>;
  if (!liste.length) return <p className="bos">Henüz siparişiniz yok.</p>;
  const bitti = (d: string) => d === "teslim_edildi" || d === "iptal";
  const gorunen = liste.filter((s) => bitti(s.durum) === gecmis);
  return <>
    <div className="sekmeler">
      <button aria-pressed={!gecmis} onClick={() => setGecmis(false)}>Devam edenler</button>
      <button aria-pressed={gecmis} onClick={() => setGecmis(true)}>Geçmiş siparişlerim</button>
    </div>
    {k.ayar.sirket_telefon && <p className="destek-serit">🎧 Aklınıza takılan her konuda bize ulaşın. <a className="ince" href={`tel:${k.ayar.sirket_telefon}`}>Ara</a></p>}
    {!gorunen.length && <p className="bos-kutu">{gecmis ? "Tamamlanan siparişiniz yok." : "Devam eden siparişiniz yok."}</p>}
    {gorunen.map((s) => (
    <div className="siparis-kart" key={s.no}>
      <div className="siparis-kart-ust">
        <p>Sipariş tarihi: {new Date(s.olusturma).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}<br />Toplam tutar: <b>{tl(s.toplam)}</b></p>
        <button onClick={() => setAcik(acik === s.no ? "" : s.no)}>{acik === s.no ? "Kapat" : "Detay ›"}</button>
      </div>
      <p><b>{s.no}</b> · {s.kalemler.reduce((t, x) => t + x.adet, 0)} ürün</p>
      <p>Durum: <span className={`durum-rozet ${s.durum}`}>{durumAdlari[s.durum]}</span></p>
      <div className="kucuk-urunler">{s.kalemler.map((x, i) => {
        const u = k.urunler.find((y) => y.kod === x.urun_kodu);
        return u && (u.fotograflar[0] ? <img key={i} src={u.fotograflar[0]} alt={x.ad} /> : <span key={i}><Cizim kap={u.kap} renk={u.renk} /></span>);
      })}</div>
      {/* Alıcı bilgisi hazır gelir; gün ve saat ürün sayfasında yeniden seçilir. */}
      {s.kalemler.map((x, i) => {
        const u = k.urunler.find((y) => y.kod === x.urun_kodu);
        return u && <button key={i} className="ince" onClick={() => {
          yerelYaz("semoza-tekrar", { alici_adi: s.alici_adi, alici_telefon: s.alici_telefon, acik_adres: s.acik_adres });
          window.location.href = `/urun/${u.slug}`;
        }}>Tekrar sipariş ver: {x.ad}</button>;
      })}
      {acik === s.no && (<>
        <Durum no={s.no} telefon="" />
        {s.durum === "teslim_edildi" && s.kalemler.map((x, i) => <YorumFormu key={i} kod={x.urun_kodu!} ad={x.ad} />)}
      </>)}
    </div>
  ))}</>;
}

// Kime ne gönderildiği, alıcıya göre gruplanır.
export function HediyeGecmisi({ uyeId }: { uyeId: string }) {
  type S = { olusturma: string; no: string; alici_adi: string; alici_telefon: string; acik_adres: string; kalemler: Kalem[] };
  const [liste, setListe] = useState<S[] | null>(null);
  const [hata, setHata] = useState("");
  const k = useKatalog();
  useEffect(() => {
    sb().from("siparisler").select("olusturma,no,alici_adi,alici_telefon,acik_adres,kalemler:siparis_kalemleri(id,ad,adet,tarih,saat,saat_yazi,urun_kodu,secim)").eq("kullanici_id", uyeId).neq("durum", "iptal").order("olusturma", { ascending: false })
      .then(({ data, error }) => (error ? setHata("Geçmiş yüklenemedi.") : setListe((data ?? []) as S[])));
  }, [uyeId]);
  if (hata) return <p className="hata">{hata}</p>;
  if (!liste) return <p className="yukleniyor">Yükleniyor…</p>;
  if (!liste.length) return <p className="bos">Henüz gönderdiğiniz bir hediye yok.</p>;
  const kisiler = new Map<string, S[]>();
  liste.forEach((s) => { const a = `${s.alici_adi.trim().toLocaleLowerCase("tr")}|${s.alici_telefon.replace(/\D/g, "").slice(-10)}`; kisiler.set(a, [...(kisiler.get(a) ?? []), s]); });
  return <>{[...kisiler].map(([a, siparisler]) => (
    <details className="panel-satir" key={a}>
      <summary>{siparisler[0].alici_adi} · {siparisler.length} gönderim</summary>
      {siparisler.map((s) => s.kalemler.map((x, i) => {
        const u = k.urunler.find((y) => y.kod === x.urun_kodu);
        return (
          <div className="takip-kalem" key={s.no + i}>
            <p><b>{x.ad} × {x.adet}</b><br />📅 {tarihYazisi(x.tarih)}{x.secim?.hediyeMesaji ? <><br />💌 {x.secim.hediyeMesaji}</> : null}</p>
            {u && <button className="ince" onClick={() => { yerelYaz("semoza-tekrar", { alici_adi: s.alici_adi, alici_telefon: s.alici_telefon, acik_adres: s.acik_adres }); window.location.href = `/urun/${u.slug}`; }}>Tekrar gönder</button>}
          </div>
        );
      }))}
    </details>
  ))}</>;
}

// Üyenin teslim edilen ürünleri için puan ve yorum
export function Degerlendirmeler({ uyeId }: { uyeId: string }) {
  const [liste, setListe] = useState<{ kod: string; ad: string }[] | null>(null);
  useEffect(() => {
    sb().from("siparisler").select("kalemler:siparis_kalemleri(ad,urun_kodu)").eq("kullanici_id", uyeId).eq("durum", "teslim_edildi")
      .then(({ data }) => setListe([...new Map((data ?? []).flatMap((s) => s.kalemler).map((x) => [x.urun_kodu as string, { kod: x.urun_kodu as string, ad: x.ad as string }])).values()]));
  }, [uyeId]);
  if (!liste) return <p className="yukleniyor">Yükleniyor…</p>;
  if (!liste.length) return <p>Teslim edilen siparişiniz olunca ürünleri burada değerlendirebilirsiniz.</p>;
  return <>{liste.map((x) => <YorumFormu key={x.kod} kod={x.kod} ad={x.ad} />)}</>;
}

export default function Takip() {
  const [sorgu, setSorgu] = useState<{ no: string; telefon: string } | null>(null);
  const [hata, setHata] = useState("");
  function ara(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (onizlemeMi()) return setHata("Bu önizlemede sipariş takibi çalışmaz.");
    const v = Object.fromEntries(new FormData(e.currentTarget)) as { no: string; telefon: string };
    setSorgu(v);
  }
  return (
    <section className="kap hesap">
      <SayfaBasligi sayfa="takip" />
      <form onSubmit={ara}>
        <label>Sipariş numarası<input name="no" autoCapitalize="characters" autoCorrect="off" maxLength={20} required /></label>
        <label>Gönderen telefonu<input name="telefon" type="tel" maxLength={20} required /></label>
        <button className="buton">Sorgula</button>
      </form>
      {hata && <p className="form-bilgi" role="status">{hata}</p>}
      {sorgu && <Durum key={sorgu.no + sorgu.telefon} {...sorgu} />}
    </section>
  );
}
