"use client";
import { izle } from "../lib/izle";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { tl } from "../lib/arama";
import { useKatalog } from "../lib/katalog";
import { satirHatasi, sepetToplami, urunu, type Sepetim } from "../lib/sepet";
import { sb, hataMesaji, onizlemeMi } from "../lib/supabase";
import { yeniKimlik, yerelOku, yerelYaz } from "../lib/yerel";
import { SatirOzeti, EkKartlari } from "./Sepet";
import Ikon from "./Ikon";
import HediyeEkle from "./HediyeEkle";
import { ekUrunMu } from "../lib/urun";
import { uygunDilimler } from "../lib/teslimat";
import KonumSecimi from "./KonumSecimi";
import Harita, { type Nokta } from "./Harita";

type Kayitli = { id: string; baslik: string; alici_adi: string; alici_telefon: string; ilce: string; mahalle: string; acik_adres: string };
type Indirim = { indirim: number; kupon: string; puan: number; bakiye: number; uyari: string };
const bosIndirim: Indirim = { indirim: 0, kupon: "", puan: 0, bakiye: 0, uyari: "" };

export default function Siparis({ firma = "", kurumsal = false, sepetim, uye, onSepet, onAlisveris, onTakip }: {
  firma?: string; kurumsal?: boolean; sepetim: Sepetim; uye: User | null; onSepet: () => void; onAlisveris: () => void; onTakip: () => void;
}) {
  const k = useKatalog();
  const { sepet } = sepetim;
  const mahalle = k.mahalleler.find((m) => m.id === sepetim.mahalleId);
  const [kendime, setKendime] = useState(false);
  const [alici, setAlici] = useState({ alici_adi: "", alici_telefon: "", acik_adres: "" });
  const [gonderen, setGonderen] = useState({ gonderen_adi: "", gonderen_telefon: "" });
  const [gizli, setGizli] = useState(false);
  const [onceAra, setOnceAra] = useState(false);
  const [not, setNot] = useState("");
  const [ulasilamazsa, setUlasilamazsa] = useState("");
  const [talimatlar, setTalimatlar] = useState<string[]>([]);
  const [alternatif, setAlternatif] = useState("");
  // Aynı ürünleri başka bir kişiye de göndermek için son siparişin sepeti saklanır.
  const [sonSepet, setSonSepet] = useState<Sepetim["sepet"]>([]);
  const [nokta, setNokta] = useState<Nokta | null>(null);
  const [harita, setHarita] = useState(false);
  const [kuponYazi, setKuponYazi] = useState("");
  const [kupon, setKupon] = useState("");
  const [puanKullan, setPuanKullan] = useState(false);
  const [ind, setInd] = useState<Indirim>(bosIndirim);
  const [adresler, setAdresler] = useState<Kayitli[]>([]);
  const [hata, setHata] = useState("");
  const [adresUyari, setAdresUyari] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  const [adim, setAdim] = useState(0);
  const [sonuc, setSonuc] = useState<{ no: string; toplam: number } | null>(null);
  // "Bizi nereden gördünüz?" seçiminden gelen indirim kodu
  useEffect(() => {
    const kod = yerelOku<{ kod?: string }>("semoza-reklam", {}).kod;
    if (kod) { setKupon(kod); setKuponYazi(kod); }
    // "Tekrar sipariş ver" ile gelen alıcı bilgisi
    const tekrar = yerelOku<{ alici_adi?: string; alici_telefon?: string; acik_adres?: string } | null>("semoza-tekrar", null);
    if (tekrar?.alici_adi) setAlici((a) => (a.alici_adi ? a : { alici_adi: tekrar.alici_adi!, alici_telefon: tekrar.alici_telefon ?? "", acik_adres: tekrar.acik_adres ?? "" }));
  }, []);
  // Aynı sipariş iki kez gönderilirse veritabanı ikinci kaydı açmaz.
  const istek = useRef("");
  const ara = sepetToplami(sepet, k);
  const tel = gonderen.gonderen_telefon.replace(/[^0-9+]/g, "");

  useEffect(() => {
    if (!uye || onizlemeMi()) return;
    sb().from("adresler").select("*").eq("kullanici_id", uye.id).order("olusturma").then(({ data }) => setAdresler((data as Kayitli[]) ?? []));
    sb().from("profiller").select("ad_soyad,telefon").eq("id", uye.id).maybeSingle().then(({ data }) => {
      if (data) setGonderen((g) => ({ gonderen_adi: g.gonderen_adi || data.ad_soyad, gonderen_telefon: g.gonderen_telefon || data.telefon }));
    });
  }, [uye]);

  // Kurumsal hesapta gönderen olarak firma adı yazılır.
  useEffect(() => { if (firma) setGonderen((g) => ({ ...g, gonderen_adi: firma.slice(0, 80) })); }, [firma, uye]);

  useEffect(() => {
    if (onizlemeMi() || !ara) return;
    const z = setTimeout(() => {
      sb().rpc("indirim_hesapla", { p_ara: ara, p_kupon: kupon, p_puan: puanKullan ? 1000000 : 0, p_telefon: tel.length >= 10 ? tel : "", p_kalemler: sepetim.sepet.map((s) => ({ urun: s.urunKodu, adet: s.adet })) })
        .then(({ data }) => data && setInd(data as Indirim));
    }, 400);
    return () => clearTimeout(z);
  }, [ara, kupon, puanKullan, tel, uye, sepetim.sepet]);

  const toplam = ara - ind.indirim - ind.puan;
  // Teslimat tercihleri sipariş notunun başına yazılır; kurye ve panel görür. Nota kalan yer buna göre kısalır.
  const talimatListesi = (k.ayar.teslimat_talimatlari ?? "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 10);
  const tercihler = [talimatlar.length && `Teslimat: ${talimatlar.join(", ")}.`, ulasilamazsa && `Ulaşılamazsa: ${ulasilamazsa}.`, alternatif && `Stok sorunu: ${alternatif}.`].filter(Boolean).join(" ").slice(0, 300);
  const notSiniri = Math.max(0, Math.min(200, 300 - tercihler.length - 1));

  if (sonuc) return (
    <section className="kap hesap">
      <div className="basari">
        <span aria-hidden="true">✓</span>
        <h1>Siparişiniz alındı</h1>
        <p>Sipariş numaranız:</p>
        <p className="siparis-no">{sonuc.no}</p>
        <p>Toplam: <b>{tl(sonuc.toplam)}</b></p>
      </div>
      <p className="form-bilgi">Online ödeme henüz açık değil; sizden ödeme alınmadı. Takip için sipariş numarasını not edin.</p>
      {!kurumsal && <HediyeEkle no={sonuc.no} telefon={tel} />}
      <button className="buton sepete" onClick={onTakip}>Siparişimi takip et</button>
      <button className="ince sepete" onClick={() => {
        sepetim.yukle(sonSepet);
        istek.current = ""; setAlici({ alici_adi: "", alici_telefon: "", acik_adres: "" }); setKendime(false); setNokta(null); setHarita(false); setPuanKullan(false); setInd(bosIndirim); setKupon(""); setKuponYazi(""); setAdresUyari(""); setAdim(0); setSonuc(null); window.scrollTo(0, 0);
      }}>Aynı ürünleri başka bir kişiye de gönder</button>
      <button className="ince sepete" onClick={onAlisveris}>Alışverişe devam et</button>
    </section>
  );

  if (!sepet.length || sepet.some((s) => satirHatasi(s, mahalle, k))) return (
    <section className="kap hesap">
      <h1>Sipariş</h1>
      <p className="bos">{sepet.length ? "Sepetinizde düzeltilmesi gereken bir ürün var." : "Sepetiniz boş."}</p>
      <button className="buton sepete" onClick={onSepet}>Sepete dön</button>
    </section>
  );

  const adimlar = ["Alıcı bilgileri", "Gönderen", "Ek ürünler", "Ödeme"];
  const basliklar = ["Nereye gönderiliyor?", "Gönderen bilgileri", "Ek ürünler", "Ödeme"];
  const git = (n: number) => { setAdim(n); setHata(""); window.scrollTo(0, 0); };
  // Yalnızca açık adımdaki alanlar denetlenir; eksik alan varsa o adımda kalınır.
  const ileri = (form: HTMLFormElement | null) => {
    const alanlar = form?.querySelectorAll<HTMLInputElement>(`[data-adim="${adim}"] input, [data-adim="${adim}"] textarea, [data-adim="${adim}"] select`);
    if (alanlar && [...alanlar].some((a) => !a.reportValidity())) return;
    if (adim === 0 && !mahalle) return setHata("Teslimat mahallesini seçin.");
    git(adim + 1);
  };
  // Ek ürünler sepetteki ilk ürünün teslimat zamanıyla eklenir.
  const ilk = sepet[0];
  const ekler = ilk && !kurumsal ? k.urunler.filter((u) => ekUrunMu(u) && u.stok > 0 && !sepet.some((s) => s.urunKodu === u.kod)
    && uygunDilimler(ilk.tarih, u, mahalle, k).some((d) => d.kod === ilk.saat)).slice(0, 8) : [];

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (adim < 3) return ileri(e.currentTarget as HTMLFormElement);
    // Son adımda bütün adımlar yeniden denetlenir; eksik varsa o adıma dönülür.
    const eksik = [...(e.currentTarget as HTMLFormElement).querySelectorAll<HTMLInputElement>("input,textarea,select")].find((a) => !a.validity.valid);
    if (eksik) {
      git(Number(eksik.closest("[data-adim]")?.getAttribute("data-adim") ?? 0));
      return void setTimeout(() => eksik.reportValidity(), 50);
    }
    if (onizlemeMi()) return setHata("Bu önizlemeden sipariş verilemez. Site adresinden deneyin.");
    setBekliyor(true); setHata("");
    istek.current ||= yeniKimlik();
    try {
      const { data, error } = await sb().rpc("siparis_olustur", {
        s: {
          istek_id: istek.current, ...alici, ...gonderen,
          alici_adi: kendime ? gonderen.gonderen_adi : alici.alici_adi,
          alici_telefon: kendime ? gonderen.gonderen_telefon : alici.alici_telefon,
          mahalle_id: sepetim.mahalleId, siparis_notu: [tercihler, not.slice(0, notSiniri)].filter(Boolean).join(" ").slice(0, 300), gonderen_gizli: !kendime && gizli, once_ara: onceAra,
          lat: nokta?.lat ?? null, lng: nokta?.lng ?? null, kupon, puan: ind.puan, toplam,
          kalemler: sepet.map((x) => ({ urun: x.urunKodu, tarih: x.tarih, saat: x.saat, adet: x.adet, hediyeMesaji: x.hediyeMesaji, celenkYazisi: x.celenkYazisi, gorsel: x.gorsel })),
        },
      });
      if (error) setHata(error.code === "P0001" ? error.message : hataMesaji(error));
      else {
        const reklam = yerelOku<{ kod?: string }>("semoza-reklam", {}).kod;
        if (reklam) sb().rpc("reklam_siparis", { p_kod: reklam, p_no: (data as { no: string }).no }).then(() => yerelYaz("semoza-reklam", { gecti: true }));
        yerelYaz("semoza-tekrar", null); izle("satis", { tutar: (data as { toplam: number }).toplam }); setSonuc(data as { no: string; toplam: number }); setSonSepet(sepet); sepetim.bosalt(); window.scrollTo(0, 0); }
    } catch (x) {
      setHata(hataMesaji(x as Error));
    } finally { setBekliyor(false); }
  }

  const onay = (deger: boolean, degistir: (v: boolean) => void, yazi: string) => (
    <label className="onay"><input type="checkbox" checked={deger} onChange={(e) => degistir(e.target.checked)} /> {yazi}</label>
  );
  const metin = <T,>(o: T, set: (v: T) => void, ad: keyof T) => ({ value: o[ad] as string, onChange: (e: { target: { value: string } }) => set({ ...o, [ad]: e.target.value }) });

  return (
    <section className="kap hesap odeme-ekrani">
      <div className="hesap-ust">
        <button type="button" onClick={() => (adim ? git(adim - 1) : onSepet())} aria-label="Geri"><Ikon ad="geri" /></button>
        <h1>{basliklar[adim]}</h1>
      </div>
      <ol className="adimlar">{adimlar.map((a, i) => <li key={a} className={i < adim ? "gecti" : i === adim ? "simdi" : ""}><i>{i < adim ? "✓" : i + 1}</i>{a}</li>)}</ol>
      <form onSubmit={gonder} noValidate>
        <div className="adim-kart" data-adim="0" hidden={adim !== 0}>
        <h2>Kime gidecek?</h2>
        <div className="secenekler">
          <button type="button" aria-pressed={!kendime} onClick={() => setKendime(false)}>Başkasına</button>
          <button type="button" aria-pressed={kendime} onClick={() => setKendime(true)}>Kendime</button>
        </div>

        <h2>Teslimat adresi</h2>
        {adresler.length > 0 && (
          <label>Kayıtlı adreslerim
            <select defaultValue="" onChange={(e) => {
              const a = adresler.find((x) => x.id === e.target.value);
              if (!a) return;
              const m = k.mahalleler.find((x) => x.aktif && x.ilce === a.ilce && x.ad.toLocaleLowerCase("tr") === a.mahalle.trim().toLocaleLowerCase("tr"));
              // Sepetteki teslimat saati bu mahalleye uymuyorsa form kapanmasın diye adres uygulanmaz.
              if (m && sepet.some((x) => satirHatasi(x, m, k))) return setAdresUyari("Sepetteki teslimat günü veya saati bu adresin mahallesine uymuyor. Sepetten saati değiştirip tekrar seçin.");
              // Listede olmayan mahalle yazısı açık adrese eklenir; seçili teslimat mahallesi korunur.
              setAlici({ alici_adi: a.alici_adi, alici_telefon: a.alici_telefon, acik_adres: m ? a.acik_adres : [a.mahalle, a.acik_adres].filter(Boolean).join(", ").slice(0, 300) });
              if (m) sepetim.mahalleSec(m.id);
              setAdresUyari(m ? "" : "Bu adresin mahallesi teslimat listesinde bulunamadı. Aşağıdan ilçe ve mahalleyi kontrol edin.");
            }}>
              <option value="">Adres seçin</option>
              {adresler.map((a) => <option key={a.id} value={a.id}>{a.baslik} – {a.alici_adi}</option>)}
            </select>
          </label>
        )}
        {adresUyari && <p className="hata" role="status">{adresUyari}</p>}
        {!kendime && (<>
          <label>Alıcının adı soyadı<input {...metin<typeof alici>(alici, setAlici, "alici_adi")} minLength={2} maxLength={80} required /></label>
          <label>Alıcının telefonu<input type="tel" {...metin<typeof alici>(alici, setAlici, "alici_telefon")} minLength={10} maxLength={20} required /></label>
        </>)}
        <KonumSecimi mahalleId={sepetim.mahalleId} onSec={sepetim.mahalleSec} />
        <label>Açık adres<textarea rows={2} {...metin<typeof alici>(alici, setAlici, "acik_adres")} minLength={5} maxLength={300} required /></label>
        <button type="button" className="ince" onClick={() => setHarita(!harita)}>{harita ? "Haritayı kapat" : "Haritada işaretle (isteğe bağlı)"}</button>
        {harita && (<>
          <Harita hedef={nokta} onSec={setNokta} />
          <button type="button" className="ince" onClick={() => navigator.geolocation?.getCurrentPosition((p) => setNokta({ lat: p.coords.latitude, lng: p.coords.longitude }), () => setHata("Konum alınamadı."))}>Bulunduğum konumu işaretle</button>
        </>)}
        {nokta && <p className="kucuk">Konum işaretlendi ✓</p>}
        {onay(onceAra, setOnceAra, "Teslimattan önce alıcı aransın")}
        {talimatListesi.length > 0 && (
          <fieldset className="talimatlar">
            <legend>Teslimat talimatı (birden fazla seçilebilir)</legend>
            {talimatListesi.map((t) => (
              <button key={t} type="button" aria-pressed={talimatlar.includes(t)} onClick={() => setTalimatlar(talimatlar.includes(t) ? talimatlar.filter((x) => x !== t) : [...talimatlar, t])}>{t}</button>
            ))}
          </fieldset>
        )}
        <label>Alıcıya ulaşılamazsa
          <select value={ulasilamazsa} onChange={(e) => setUlasilamazsa(e.target.value)}>
            <option value="">Beni arayın</option>
            <option>Komşuya bırakın</option>
            <option>Güvenliğe veya danışmaya bırakın</option>
            <option>Daha sonra tekrar deneyin</option>
          </select>
        </label>
        <label>Seçtiğiniz çiçek kalmazsa
          <select value={alternatif} onChange={(e) => setAlternatif(e.target.value)}>
            <option value="">Beni arayın</option>
            <option>Benzer ve aynı değerde ürün hazırlayın</option>
            <option>Siparişi iptal edin</option>
          </select>
        </label>
        </div>
        <div className="adim-kart" data-adim="1" hidden={adim !== 1}>
        <h2>Gönderen (siz)</h2>
        <label>Adınız soyadınız<input autoComplete="name" {...metin<typeof gonderen>(gonderen, setGonderen, "gonderen_adi")} minLength={2} maxLength={80} required /></label>
        <label>Telefonunuz<input type="tel" autoComplete="tel" {...metin<typeof gonderen>(gonderen, setGonderen, "gonderen_telefon")} minLength={10} maxLength={20} required /></label>
        {!kendime && onay(gizli, setGizli, "Adım alıcıdan gizlensin")}
        <label>Satıcıya not (isteğe bağlı)<textarea rows={2} value={not} onChange={(e) => setNot(e.target.value)} maxLength={notSiniri} /></label>
        </div>
        <div data-adim="2" hidden={adim !== 2}>
          {ekler.length ? <EkKartlari ekler={ekler} ekle={(u) => sepetim.ekle({ urunKodu: u.kod, tarih: ilk.tarih, saat: ilk.saat, hediyeMesaji: "", celenkYazisi: "", gorsel: "", gorselAd: "" })} />
            : <p className="bos-kutu">Bu teslimat için eklenecek başka ürün yok. Devam edebilirsiniz.</p>}
        </div>
        <div data-adim="3" hidden={adim !== 3}>
        <div className="adim-kart">
        <h2>Özet</h2>
        {sepet.map((s) => <div className="sepet-satir" key={s.id}><div><h2>{urunu(k, s.urunKodu)?.ad} × {s.adet}</h2><SatirOzeti s={s} /></div></div>)}

        <div className="satir-form">
          <input value={kuponYazi} onChange={(e) => setKuponYazi(e.target.value.toLocaleUpperCase("en"))} placeholder="Kupon kodu" aria-label="Kupon kodu" maxLength={20} autoCapitalize="characters" />
          <button type="button" className="ince" onClick={() => setKupon(kuponYazi.trim())}>Uygula</button>
        </div>
        {ind.uyari && <p className="hata">{ind.uyari}</p>}
        {uye && ind.bakiye > 0 && onay(puanKullan, setPuanKullan, `Puanlarımı kullan (${ind.bakiye} puan = ${tl(ind.bakiye)})`)}
        <p className="toplam"><span>Ara toplam</span><span>{tl(ara)}</span></p>
        {ind.indirim > 0 && <p className="toplam"><span>İndirim ({ind.kupon})</span><span>−{tl(ind.indirim)}</span></p>}
        {ind.puan > 0 && <p className="toplam"><span>Puan</span><span>−{tl(ind.puan)}</span></p>}
        <p className="toplam"><span>Teslimat</span><span>Ücretsiz</span></p>
        <p className="toplam"><span>Toplam</span><strong>{tl(toplam)}</strong></p>

        </div>
        <div className="adim-kart">
        <h2>Ödeme</h2>
        <div className="odeme-kutulari">
          <p className="secili">🧾 <b>Online ödeme henüz açık değil</b><small>Şu an ücret alınmaz</small></p>
          <p>💳 <b>Kartla ödeme</b><small>Henüz açık değil</small></p>
        </div>
        <label className="onay"><input type="checkbox" required={adim === 3} /> Online ödemenin henüz açık olmadığını biliyorum.</label>
        {hata && <p className="form-bilgi hata" role="alert">{hata}</p>}
        </div>
        </div>
        {hata && adim < 3 && <p className="form-bilgi hata" role="alert">{hata}</p>}
        {adim < 3
          ? <button key="ileri" type="button" className="buton sepete" onClick={(e) => ileri(e.currentTarget.form)}>Devam et</button>
          : <button key="gonder" className="buton sepete" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Siparişi ver"}</button>}
      </form>
    </section>
  );
}
