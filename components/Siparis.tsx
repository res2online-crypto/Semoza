"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { tl } from "../lib/arama";
import { useKatalog } from "../lib/katalog";
import { satirHatasi, sepetToplami, urunu, type Sepetim } from "../lib/sepet";
import { sb, hataMesaji, onizlemeMi } from "../lib/supabase";
import { yeniKimlik, yerelOku, yerelYaz } from "../lib/yerel";
import { SatirOzeti } from "./Sepet";
import KonumSecimi from "./KonumSecimi";
import Harita, { type Nokta } from "./Harita";

type Kayitli = { id: string; baslik: string; alici_adi: string; alici_telefon: string; ilce: string; mahalle: string; acik_adres: string };
type Indirim = { indirim: number; kupon: string; puan: number; bakiye: number; uyari: string };
const bosIndirim: Indirim = { indirim: 0, kupon: "", puan: 0, bakiye: 0, uyari: "" };

export default function Siparis({ sepetim, uye, onSepet, onAlisveris, onTakip }: {
  sepetim: Sepetim; uye: User | null; onSepet: () => void; onAlisveris: () => void; onTakip: () => void;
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
  const [nokta, setNokta] = useState<Nokta | null>(null);
  const [harita, setHarita] = useState(false);
  const [kuponYazi, setKuponYazi] = useState("");
  const [kupon, setKupon] = useState("");
  const [puanKullan, setPuanKullan] = useState(false);
  const [ind, setInd] = useState<Indirim>(bosIndirim);
  const [adresler, setAdresler] = useState<Kayitli[]>([]);
  const [hata, setHata] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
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

  useEffect(() => {
    if (onizlemeMi() || !ara) return;
    const z = setTimeout(() => {
      sb().rpc("indirim_hesapla", { p_ara: ara, p_kupon: kupon, p_puan: puanKullan ? 1000000 : 0, p_telefon: tel.length >= 10 ? tel : "" })
        .then(({ data }) => data && setInd(data as Indirim));
    }, 400);
    return () => clearTimeout(z);
  }, [ara, kupon, puanKullan, tel, uye]);

  const toplam = ara - ind.indirim - ind.puan;

  if (sonuc) return (
    <section className="kap hesap">
      <h1>Siparişiniz alındı</h1>
      <p>Sipariş numaranız:</p>
      <p className="siparis-no">{sonuc.no}</p>
      <p>Toplam: <b>{tl(sonuc.toplam)}</b></p>
      <p className="form-bilgi">Bu bir deneme siparişidir: ödeme alınmadı, teslimat yapılmayacak. Takip için sipariş numarasını not edin.</p>
      <button className="buton sepete" onClick={onTakip}>Siparişimi takip et</button>
      <button className="ince sepete" onClick={onAlisveris}>Alışverişe devam et</button>
    </section>
  );

  if (!sepet.length || sepet.some((s) => satirHatasi(s, mahalle, k))) return (
    <section className="kap hesap">
      <h1>Sipariş</h1>
      <p>{sepet.length ? "Sepetinizde düzeltilmesi gereken bir ürün var." : "Sepetiniz boş."}</p>
      <button className="buton sepete" onClick={onSepet}>Sepete dön</button>
    </section>
  );

  async function gonder(e: FormEvent) {
    e.preventDefault();
    if (onizlemeMi()) return setHata("Bu önizlemeden sipariş verilemez. Site adresinden deneyin.");
    setBekliyor(true); setHata("");
    istek.current ||= yeniKimlik();
    try {
      const { data, error } = await sb().rpc("siparis_olustur", {
        s: {
          istek_id: istek.current, ...alici, ...gonderen,
          alici_adi: kendime ? gonderen.gonderen_adi : alici.alici_adi,
          alici_telefon: kendime ? gonderen.gonderen_telefon : alici.alici_telefon,
          mahalle_id: sepetim.mahalleId, siparis_notu: not, gonderen_gizli: !kendime && gizli, once_ara: onceAra,
          lat: nokta?.lat ?? null, lng: nokta?.lng ?? null, kupon, puan: ind.puan, toplam,
          kalemler: sepet.map((x) => ({ urun: x.urunKodu, tarih: x.tarih, saat: x.saat, adet: x.adet, hediyeMesaji: x.hediyeMesaji, celenkYazisi: x.celenkYazisi, gorsel: x.gorsel })),
        },
      });
      if (error) setHata(error.code === "P0001" ? error.message : hataMesaji(error));
      else {
        const reklam = yerelOku<{ kod?: string }>("semoza-reklam", {}).kod;
        if (reklam) sb().rpc("reklam_siparis", { p_kod: reklam, p_no: (data as { no: string }).no }).then(() => yerelYaz("semoza-reklam", { gecti: true }));
        yerelYaz("semoza-tekrar", null); setSonuc(data as { no: string; toplam: number }); sepetim.bosalt(); window.scrollTo(0, 0); }
    } catch (x) {
      setHata(hataMesaji(x as Error));
    } finally { setBekliyor(false); }
  }

  const onay = (deger: boolean, degistir: (v: boolean) => void, yazi: string) => (
    <label className="onay"><input type="checkbox" checked={deger} onChange={(e) => degistir(e.target.checked)} /> {yazi}</label>
  );
  const metin = <T,>(o: T, set: (v: T) => void, ad: keyof T) => ({ value: o[ad] as string, onChange: (e: { target: { value: string } }) => set({ ...o, [ad]: e.target.value }) });

  return (
    <section className="kap hesap">
      <h1>Sipariş bilgileri</h1>
      <p className="form-bilgi">Deneme sürümü: gerçek isim, telefon ve adres yazmayın. Ödeme alınmaz.</p>
      <form onSubmit={gonder}>
        <h2>Kime gidecek?</h2>
        <div className="secenekler">
          <button type="button" aria-pressed={!kendime} onClick={() => setKendime(false)}>Başkasına</button>
          <button type="button" aria-pressed={kendime} onClick={() => setKendime(true)}>Kendime</button>
        </div>

        <h2>Gönderen (siz)</h2>
        <label>Adınız soyadınız<input autoComplete="name" {...metin<typeof gonderen>(gonderen, setGonderen, "gonderen_adi")} minLength={2} maxLength={80} required /></label>
        <label>Telefonunuz<input type="tel" autoComplete="tel" {...metin<typeof gonderen>(gonderen, setGonderen, "gonderen_telefon")} minLength={10} maxLength={20} required /></label>
        {!kendime && onay(gizli, setGizli, "Adım alıcıdan gizlensin")}

        <h2>Teslimat adresi</h2>
        {adresler.length > 0 && (
          <label>Kayıtlı adreslerim
            <select defaultValue="" onChange={(e) => {
              const a = adresler.find((x) => x.id === e.target.value);
              if (!a) return;
              setAlici({ alici_adi: a.alici_adi, alici_telefon: a.alici_telefon, acik_adres: a.acik_adres });
              const m = k.mahalleler.find((x) => x.ilce === a.ilce && x.ad.toLocaleLowerCase("tr") === a.mahalle.trim().toLocaleLowerCase("tr"));
              sepetim.mahalleSec(m?.id ?? 0);
              if (!m) setHata("Kayıtlı adresin mahallesi teslimat listesinde yok. Sepette mahalle seçin.");
            }}>
              <option value="">Adres seçin</option>
              {adresler.map((a) => <option key={a.id} value={a.id}>{a.baslik} – {a.alici_adi}</option>)}
            </select>
          </label>
        )}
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
        <label>Satıcıya not (isteğe bağlı)<textarea rows={2} value={not} onChange={(e) => setNot(e.target.value)} maxLength={300} /></label>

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

        <h2>Ödeme</h2>
        <p>Kartla ödeme henüz açık değil.</p>
        <label className="onay"><input type="checkbox" required /> Bunun deneme siparişi olduğunu biliyorum.</label>
        {hata && <p className="form-bilgi hata" role="alert">{hata}</p>}
        <button className="buton" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Deneme siparişini ver"}</button>
      </form>
    </section>
  );
}
