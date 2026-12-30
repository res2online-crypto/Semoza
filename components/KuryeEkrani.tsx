"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { sb } from "../lib/supabase";
import { bugun, tarihYazisi } from "../lib/teslimat";
import Cizim from "./Cicek";
import type { Kap } from "../lib/veri";
import { durumAdlari } from "./Takip";
import { PanelGiris } from "./Yonetim";
import Kurye from "./Kurye";
import Okutucu from "./Okutucu";
import { siraOner, siraUygula } from "../lib/sira";
import { kuyruguBosalt } from "../lib/kuyruk";
import { yerelOku, yerelYaz } from "../lib/yerel";
import Simge from "./KuryeSimge";
import { SifreDegistir } from "./KuryeHesap";
import BildirimAyari from "./BildirimAyari";
import BildirimSor from "./BildirimSor";
import { bildirimKapat } from "../lib/bildirim";

type Bulunan = { token: string; no: string; durum: string; alici: string; mahalle: string; ilce: string };

// Kare kod okutma ekranı. Normal günde siparişi açar; özel günde tek dokunuşla teslim eder ve sıradakine geçer.
function Okutma({ onAc, onKapat }: { onAc: (token: string) => void; onKapat: () => void }) {
  const [bulunan, setBulunan] = useState<Bulunan | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [sayi, setSayi] = useState(0);
  const [mesgul, setMesgul] = useState(false);
  const son = useRef("");

  async function ara(kod: string) {
    const no = kod.trim().toUpperCase();
    if (!no || no === son.current) return;
    son.current = no;
    setMesgul(true); setMesaj("");
    const [{ data, error }, ayar] = await Promise.all([sb().rpc("kurye_bul", { p_no: no }), sb().from("ayarlar").select("deger").eq("anahtar", "ozel_gun").maybeSingle()]);
    setMesgul(false);
    if (error) {
      setTimeout(() => (son.current = ""), 4000); // aynı kod yeniden denenebilsin
      return setMesaj(error.code === "P0001" ? error.message : "Sorgulanamadı. İnterneti kontrol edip tekrar okutun.");
    }
    const b = data as Bulunan;
    if ((ayar.data as { deger?: string } | null)?.deger !== "acik") return onAc(b.token);
    setBulunan(b);
  }
  async function teslim() {
    setMesgul(true);
    const { error } = await sb().rpc("kurye_hizli_teslim", { p_no: bulunan!.no });
    setMesgul(false);
    if (error) return setMesaj(error.code === "P0001" ? error.message : "Kaydedilemedi. Tekrar deneyin.");
    setSayi((n) => n + 1);
    setMesaj(`✓ ${bulunan!.no} teslim edildi. Sıradakini okutun.`);
    setBulunan(null);
  }

  return (
    <main className="ku">
      <header className="ku-ust">
        <button className="ku-hap" onClick={onKapat}>‹ Listeye dön</button>
        <h1>Kare kod okut</h1>
        <small>Kodu kameraya gösterin</small>
      </header>
      <div className="ku-govde ku-ic">
      <Okutucu onKod={ara} dur={Boolean(bulunan) || mesgul} />
      {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
      {bulunan && (
        <div className="kurye-kart">
          <strong>{bulunan.mahalle}, {bulunan.ilce}</strong>
          <span>{bulunan.alici} · {bulunan.no}</span>
          <button className="buton sepete" disabled={mesgul} onClick={teslim}>Teslim ettim</button>
          <button className="ince sepete" onClick={() => { setBulunan(null); son.current = ""; }}>Vazgeç</button>
        </div>
      )}
      {sayi > 0 && <p><b>{sayi}</b> sipariş teslim ettiniz.</p>}
      <form className="sip-kart" onSubmit={(e) => { e.preventDefault(); son.current = ""; ara(String(new FormData(e.currentTarget).get("no"))); e.currentTarget.reset(); }}>
        <label>Kod okunmazsa sipariş numarasını yazın<input name="no" placeholder="SMZ-…" autoCapitalize="characters" /></label>
        <button className="ince">Bul</button>
      </form>
      </div>
    </main>
  );
}

type Is = { token: string; no: string; durum: string; alici: string; mahalle: string; ilce: string; tarih: string; saat: string; bana: boolean; lat?: number | null; lng?: number | null; gorsel?: string | null; kap?: Kap; renk?: string; urun?: string; cesit?: number };

// Ayrı kurye adresi: giriş ve günün teslimat listesi.
export default function KuryeEkrani({ uyeId, onCikis }: { uyeId?: string; onCikis: () => void }) {
  const [liste, setListe] = useState<Is[] | null>(null);
  const [hata, setHata] = useState("");
  const [acik, setAcik] = useState("");
  const [okut, setOkut] = useState(false);
  const [sekme, setSekme] = useState<"is" | "biten" | "hesap">("is");
  const [duzenle, setDuzenle] = useState(false);
  // Takvimde seçilen gün aralığı; boşsa bugün.
  const [aralik, setAralik] = useState({ bas: "", bit: "" });

  const [sira, setSira] = useState<string[]>([]);
  const [bekleyenFoto, setBekleyenFoto] = useState(0);
  useEffect(() => { setSira(yerelOku<string[]>("semoza-kurye-sira", [])); }, []);
  const siraKaydet = (s: string[]) => { setSira(s); yerelYaz("semoza-kurye-sira", s); };

  // İnternet yoksa en son alınan liste telefondan gösterilir.
  const yukle = useCallback(async () => {
    setBekleyenFoto(await kuyruguBosalt());
    const { data, error } = await sb().rpc("kurye_listem");
    if (error?.code === "P0001") return setHata(error.message);
    if (error) {
      const kayitli = yerelOku<{ uye?: string; liste?: Is[] }>("semoza-kurye-liste", {});
      if (kayitli.uye === uyeId && kayitli.liste) setListe(kayitli.liste);
      return setHata("İnternet yok. Son alınan liste gösteriliyor.");
    }
    setHata(""); setListe(data as Is[]); yerelYaz("semoza-kurye-liste", { uye: uyeId, liste: data });
  }, [uyeId]);
  useEffect(() => { window.addEventListener("online", yukle); return () => window.removeEventListener("online", yukle); }, [yukle]);
  // Çıkışta müşteri bilgileri telefondan silinir.
  const cikis = async () => {
    try { Object.keys(localStorage).filter((a) => a === "semoza-kurye-liste" || a.startsWith("semoza-gorev-")).forEach((a) => localStorage.removeItem(a)); } catch { /* yok sayılır */ }
    await bildirimKapat();
    onCikis();
  };
  useEffect(() => {
    setListe(null); setAcik(""); setOkut(false); setHata("");
    if (!uyeId) return;
    yukle();
    const z = setInterval(() => { if (!document.hidden) yukle(); }, 30000);
    return () => clearInterval(z);
  }, [uyeId, yukle]);

  if (!uyeId) return (
    <main className="ku-giris">
      <div className="ku-marka"><img src="/kurye-192.png" alt="" /><h1>Dizayn Çiçek Kurye</h1><p>Kurye hesabınızla giriş yapın.</p></div>
      <section><PanelGiris kurye /></section>
    </main>
  );
  if (acik) return <Kurye token={acik} sahiplen onGeri={() => { setAcik(""); yukle(); }} />;

  if (okut) return <Okutma onAc={(token) => { setOkut(false); setAcik(token); }} onKapat={() => { setOkut(false); yukle(); }} />;

  const bas = aralik.bas || bugun();
  const bit = aralik.bit && aralik.bit >= bas ? aralik.bit : bas;
  // Bugün seçiliyken gecikmiş teslimatlar da görünür.
  const secili = (x: Is) => (x.tarih >= bas && x.tarih <= bit) || (x.tarih < bugun() && bas <= bugun() && bit >= bugun());
  const acikIsler = liste?.filter((x) => x.durum !== "teslim_edildi") ?? [];
  const ileri = acikIsler.filter((x) => x.tarih > bugun() && !secili(x)).length;
  const siraliListe = siraUygula(acikIsler.filter(secili), sira);
  // Yolda olduğunuz teslimat her zaman en üstte durur.
  const bekleyen = [...siraliListe].sort((a, b) => Number(b.bana && b.durum === "kuryede") - Number(a.bana && a.durum === "kuryede") || Number(a.tarih > bugun()) - Number(b.tarih > bugun()));
  const yolda = (x?: Is) => Boolean(x?.bana && x.durum === "kuryede");
  const tasi = (i: number, yon: number) => {
    const s = bekleyen.map((x) => x.token);
    [s[i], s[i + yon]] = [s[i + yon], s[i]];
    siraKaydet(s);
  };
  const biten = liste?.filter((x) => x.durum === "teslim_edildi") ?? [];
  const toplam = bekleyen.length + biten.length;
  const rozet = (x: Is) => <span className={`yp-rozet ${x.durum}`}>{durumAdlari[x.durum]}{x.bana && x.durum !== "teslim_edildi" ? " · sizde" : ""}</span>;
  const icerik = (x: Is, no?: number) => (
    <>
      <span className="ku-saat"><b>{no && <span className="ku-no">{no}</span>}{x.saat}</b>{rozet(x)}</span>
      {x.tarih < bugun() && <span className="hata">{tarihYazisi(x.tarih)} · gecikmiş</span>}
      {x.tarih > bugun() && <b>📅 {tarihYazisi(x.tarih)}</b>}
      <strong>{x.mahalle}, {x.ilce}</strong>
      <span>{x.alici} · {x.no}</span>
      {x.urun && <span className="ku-urun">
        <i>{x.gorsel ? <img src={x.gorsel} alt="" /> : x.kap && <Cizim kap={x.kap} renk={x.renk ?? "#c2233b"} />}</i>
        <span>{x.urun}{(x.cesit ?? 1) > 1 ? ` + ${x.cesit! - 1} ürün daha` : ""}</span>
      </span>}
    </>
  );
  return (
    <main className="ku">
      <header className="ku-ust">
        <div className="ku-ust-satir">
          <div>
            <small>{tarihYazisi(bugun())}</small>
            <h1>{sekme === "is" ? "Teslimatlar" : sekme === "biten" ? "Tamamlananlar" : "Hesabım"}</h1>
          </div>
          <button className="ku-hap" onClick={yukle}>↻ Yenile</button>
        </div>
        {sekme !== "hesap" && toplam > 0 && <>
          <div className="ku-ilerleme"><i style={{ width: `${(biten.length / toplam) * 100}%` }} /></div>
          <small>{toplam} teslimatın {biten.length} tanesi tamam · {bekleyen.length} kaldı</small>
        </>}
      </header>
      <div className="ku-govde">
        {hata && <p className="ku-kutu hata">{hata}</p>}
        {bekleyenFoto > 0 && <p className="ku-kutu yp-uyari">{bekleyenFoto} teslim fotoğrafı internet bekliyor. Silinmez; bağlantı gelince gönderilir.</p>}
        {!liste && !hata && <p className="ku-bos">Yükleniyor…</p>}

        {sekme === "is" && <>
          <div className="ku-kutu ku-takvim">
            <label>Başlangıç<input type="date" value={bas} onChange={(e) => setAralik({ bas: e.target.value, bit: e.target.value })} /></label>
            <label>Bitiş<input type="date" value={bit} min={bas} onChange={(e) => setAralik({ bas, bit: e.target.value })} /></label>
            {(bas !== bugun() || bit !== bugun()) && <button className="ku-btn acik" onClick={() => setAralik({ bas: "", bit: "" })}>Bugüne dön</button>}
          </div>
          {ileri > 0 && <p className="ku-kutu yp-uyari">Seçtiğiniz günlerin dışında {ileri} ileri tarihli teslimatınız var.</p>}
          {liste && !bekleyen.length && <div className="ku-bos"><Simge ad="tamam" /><p>Seçilen günde bekleyen teslimat yok.</p></div>}
          {bekleyen.length > 1 && <div className="ku-dugmeler">
            <button className="ku-btn acik" onClick={() => siraKaydet(siraOner(bekleyen).map((x) => x.token))}>Sırayı öner</button>
            <button className="ku-btn acik" aria-pressed={duzenle} onClick={() => setDuzenle(!duzenle)}>{duzenle ? "Bitti" : "Sırayı değiştir"}</button>
          </div>}
          {bekleyen.map((x, i) => (
            <div key={x.token} className={`kurye-kart${i ? "" : " ku-ilk"}`}>
              {!i && <span className="ku-etiket">SIRADAKİ TESLİMAT</span>}
              <button className="ku-ac" onClick={() => setAcik(x.token)}>{icerik(x, i + 1)}</button>
              {!i && <div className="ku-dugmeler">
                <button className="ku-btn" onClick={() => setAcik(x.token)}>Teslimatı aç</button>
                {x.lat != null && <a className="ku-btn acik" href={`https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}`} target="_blank" rel="noreferrer"><Simge ad="yol" />Yol tarifi</a>}
              </div>}
              {duzenle && bekleyen.length > 1 && <p className="sira">
                <button className="ince" disabled={!i || yolda(x) || yolda(bekleyen[i - 1])} onClick={() => tasi(i, -1)} aria-label="Yukarı al">▲</button>
                <button className="ince" disabled={i === bekleyen.length - 1 || yolda(x)} onClick={() => tasi(i, 1)} aria-label="Aşağı al">▼</button>
              </p>}
            </div>
          ))}
        </>}

        {sekme === "biten" && <>
          {!biten.length && <div className="ku-bos"><p className="bos">Bugün henüz tamamlanan teslimat yok.</p></div>}
          {biten.map((x) => <div key={x.token} className="kurye-kart">{icerik(x)}</div>)}
        </>}

        {sekme === "hesap" && <SifreDegistir />}
        {sekme === "hesap" && <div className="ku-kutu"><BildirimAyari uygulama="kurye" /></div>}
        {sekme === "hesap" && <div className="ku-kutu">
          <p>Bugün <b>{biten.length}</b> teslimat tamamladınız.</p>
          <p>Çıkış yapınca müşteri bilgileri bu telefondan silinir.</p>
          <div className="ku-dugmeler"><button className="ku-btn acik" onClick={cikis}>Çıkış yap</button></div>
        </div>}
      </div>
      <BildirimSor uygulama="kurye" uyeId={uyeId} />
      <nav className="ku-alt">
        <button aria-current={sekme === "is" ? "page" : undefined} onClick={() => setSekme("is")}><Simge ad="liste" />Teslimatlar</button>
        <button className="ku-okut" onClick={() => setOkut(true)}><span><Simge ad="okut" /></span>Kod okut</button>
        <button aria-current={sekme === "biten" ? "page" : undefined} onClick={() => setSekme("biten")}><Simge ad="tamam" />Tamamlanan</button>
        <button aria-current={sekme === "hesap" ? "page" : undefined} onClick={() => setSekme("hesap")}><Simge ad="kisi" />Hesabım</button>
      </nav>
    </main>
  );
}
