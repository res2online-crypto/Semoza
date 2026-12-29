"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb } from "../lib/supabase";
import { tl } from "../lib/arama";
import { bugun, tarihYazisi } from "../lib/teslimat";
import { durumAdlari } from "./Takip";
import * as r from "../lib/rapor";

export const raporMenusu: [string, string][] = [
  ["rapor-canli", "Canlı ekran"], ["rapor-ciro", "Ciro"], ["rapor-kar", "Ürün kârı"], ["rapor-bolge", "Bölgeler"],
  ["rapor-kurye", "Kurye performansı"], ["rapor-musteri", "Müşteri geçmişi"], ["rapor-iptal", "İptal ve iade"], ["rapor-ozel", "Özel günler"],
];

type Veri = { siparisler: r.Siparis[]; iadeler: r.Iade[]; maliyet: Map<string, number>; kuryeler: { kullanici_id: string; ad: string }[] };

async function oku(): Promise<Veri> {
  const siparisler: r.Siparis[] = [];
  // Veritabanı tek seferde en fazla 1000 satır verir; hepsi parça parça okunur.
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sb().from("siparisler").select("*, kalemler:siparis_kalemleri(*), gorev:kurye_gorevleri(kurye_id,teslim_zamani)").order("olusturma").range(i, i + 999);
    if (error) throw error;
    siparisler.push(...(data as unknown as (r.Siparis & { gorev: unknown })[]).map((s) => ({ ...s, gorev: (Array.isArray(s.gorev) ? s.gorev[0] : s.gorev) as r.Siparis["gorev"] })));
    if (data.length < 1000) break;
  }
  const [i, m, k] = await Promise.all([sb().from("iadeler").select("*"), sb().from("urun_maliyet").select("*"), sb().from("kuryeler").select("kullanici_id,ad")]);
  if (i.error || m.error || k.error) throw new Error("okunamadı");
  return {
    siparisler, iadeler: i.data as r.Iade[], kuryeler: k.data,
    maliyet: new Map(m.data.map((x) => [x.urun_kodu as string, x.maliyet as number])),
  };
}

const Kutu = ({ ad, deger }: { ad: string; deger: string | number }) => <div className="kutu-bilgi"><small>{ad}</small><h2>{deger}</h2></div>;
function Tablo({ basliklar, satirlar }: { basliklar: string[]; satirlar: (string | number)[][] }) {
  if (!satirlar.length) return <p className="bos">Henüz kayıt yok.</p>;
  return (
    <div className="rapor-kaydir"><table className="rapor">
      <thead><tr>{basliklar.map((b) => <th key={b}>{b}</th>)}</tr></thead>
      <tbody>{satirlar.map((s, i) => <tr key={i}>{s.map((h, j) => <td key={j}>{h}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

export default function Raporlar({ sayfa }: { sayfa: string }) {
  const [veri, setVeri] = useState<Veri | null>(null);
  const [hata, setHata] = useState("");
  const [bilgi, setBilgi] = useState("");
  const [donem, setDonem] = useState<"gun" | "hafta" | "ay">("gun");
  const [ara, setAra] = useState("");
  const [acik, setAcik] = useState("");
  const yukle = useCallback(() => oku().then((v) => { setVeri(v); setHata(""); }).catch(() => setHata("Rapor verisi alınamadı. İnterneti kontrol edip tekrar deneyin.")), []);
  useEffect(() => {
    yukle();
    if (sayfa !== "rapor-canli") return;
    const z = setInterval(() => { if (!document.hidden) yukle(); }, 20000);
    return () => clearInterval(z);
  }, [sayfa, yukle]);

  if (!veri) return <p>{hata || "Yükleniyor…"}</p>;
  const { siparisler: s, iadeler, maliyet, kuryeler } = veri;
  const iade = new Map(iadeler.map((x) => [x.siparis_id, x.tutar]));
  const ust = <><p className="dugmeler yazdirma-yok"><button className="ince" onClick={() => window.print()}>Yazdır / PDF</button></p>{hata && <p className="hata">{hata}</p>}{bilgi && <p className="form-bilgi" role="status">{bilgi}</p>}</>;
  const toplamTutar = (l: r.Siparis[]) => l.reduce((t, x) => t + r.netTutar(x, iade), 0);
  const gun = bugun();

  if (sayfa === "rapor-canli") {
    const bugunku = s.filter((x) => r.siparisGunu(x) === gun && r.gecerli(x));
    const teslimat = s.filter((x) => r.gecerli(x) && x.kalemler.some((k) => k.tarih === gun));
    const say = (d: string[]) => teslimat.filter((x) => d.includes(x.durum)).length;
    return (<>{ust}<p className="kucuk">20 saniyede bir kendiliğinden yenilenir.</p>
      <div className="rapor-kutular">
        <Kutu ad="Bugün gelen sipariş" deger={bugunku.length} /><Kutu ad="Bugünkü ciro" deger={tl(toplamTutar(bugunku))} />
        <Kutu ad="Bugün teslim edilecek" deger={teslimat.length} /><Kutu ad="Yeni" deger={say(["yeni", "odeme_onaylandi"])} />
        <Kutu ad="Hazırlanıyor" deger={say(["hazirlaniyor", "hazir"])} /><Kutu ad="Arabada" deger={say(["kuryede"])} />
        <Kutu ad="Teslim edildi" deger={say(["teslim_edildi"])} /><Kutu ad="Teslim edilemedi" deger={say(["teslim_edilemedi"])} />
      </div>
      <h3>Son gelen siparişler</h3>
      <Tablo basliklar={["Saat", "Sipariş", "Mahalle", "Tutar", "Durum"]} satirlar={s.slice(-10).reverse().map((x) => [new Date(x.olusturma).toLocaleString("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }), x.no, x.mahalle, tl(x.toplam), durumAdlari[x.durum]])} />
    </>);
  }

  if (sayfa === "rapor-ciro") {
    const anahtar = (x: r.Siparis) => (donem === "gun" ? r.siparisGunu(x) : donem === "hafta" ? r.haftaBasi(r.siparisGunu(x)) : r.siparisGunu(x).slice(0, 7));
    const yaz = (a: string) => (donem === "ay" ? new Date(`${a}-15`).toLocaleDateString("tr-TR", { month: "long", year: "numeric" }) : donem === "hafta" ? `${tarihYazisi(a)} haftası` : tarihYazisi(a));
    const satirlar = r.topla(s, anahtar, iade).sort((a, b) => b.ad.localeCompare(a.ad)).slice(0, 60);
    const arasi = (ilk: string) => toplamTutar(s.filter((x) => r.siparisGunu(x) >= ilk));
    return (<>{ust}<p className="kucuk">Sipariş gününe göre; iptaller ve iadeler düşülür. Ödeme sistemi açılana kadar tutarlar sipariş tutarıdır, deneme siparişleri dahildir.</p>
      <div className="rapor-kutular">
        <Kutu ad="Bugün" deger={tl(arasi(gun))} /><Kutu ad="Bu hafta" deger={tl(arasi(r.haftaBasi(gun)))} />
        <Kutu ad="Bu ay" deger={tl(arasi(gun.slice(0, 7) + "-01"))} /><Kutu ad="Tümü" deger={tl(toplamTutar(s))} />
      </div>
      <p className="dugmeler">{([["gun", "Günlük"], ["hafta", "Haftalık"], ["ay", "Aylık"]] as const).map(([k, ad]) => <button key={k} className={donem === k ? "yp-dugme" : "yp-dugme bos"} aria-pressed={donem === k} onClick={() => setDonem(k)}>{ad}</button>)}</p>
      <Tablo basliklar={["Dönem", "Sipariş", "Ciro", "Ortalama sepet"]} satirlar={satirlar.map((x) => [yaz(x.ad), x.adet, tl(x.tutar), tl(Math.round(x.tutar / x.adet))])} />
    </>);
  }

  if (sayfa === "rapor-kar") {
    const urunler = r.urunKari(s, maliyet, iade);
    const bilinen = urunler.filter((u) => u.kar != null);
    return (<>{ust}<p className="kucuk">Yalnızca teslim edilen siparişler. Maliyeti (bir adet ürünün size kaça mal olduğunu) kutuya yazıp Kaydet'e basın. Müşteriler maliyeti göremez.</p>
      <div className="rapor-kutular">
        <Kutu ad="Satış (maliyeti girilenler)" deger={tl(bilinen.reduce((t, u) => t + u.satis, 0))} />
        <Kutu ad="Maliyet" deger={tl(bilinen.reduce((t, u) => t + u.gider!, 0))} />
        <Kutu ad="Kâr" deger={tl(bilinen.reduce((t, u) => t + u.kar!, 0))} />
      </div>
      <Tablo basliklar={["Ürün", "Adet", "Satış", "Maliyet", "Kâr"]} satirlar={urunler.map((u) => [u.ad, u.adet, tl(u.satis), u.gider == null ? "Girilmedi" : tl(u.gider), u.kar == null ? "—" : tl(u.kar)])} />
      <MaliyetGirisi maliyet={maliyet} kaydedildi={(m) => { setBilgi(m); yukle(); }} />
    </>);
  }

  if (sayfa === "rapor-bolge") {
    const b = r.topla(s, (x) => `${x.mahalle}, ${x.ilce}`, iade).sort((a, c) => c.adet - a.adet);
    return (<>{ust}<Tablo basliklar={["Mahalle", "Sipariş", "Ciro"]} satirlar={b.map((x) => [x.ad, x.adet, tl(x.tutar)])} /></>);
  }

  if (sayfa === "rapor-kurye") {
    const satirlar = kuryeler.map((k) => {
      const l = s.filter((x) => x.gorev?.kurye_id === k.kullanici_id);
      const teslim = l.filter((x) => x.durum === "teslim_edildi");
      const olculen = teslim.map(r.zamaninda).filter((x) => x != null);
      return [k.ad, teslim.length, teslim.filter((x) => x.gorev?.teslim_zamani && bugun(new Date(x.gorev.teslim_zamani)) === gun).length,
        olculen.length ? `%${Math.round((olculen.filter(Boolean).length / olculen.length) * 100)}` : "—", l.filter((x) => x.durum === "teslim_edilemedi").length];
    });
    return (<>{ust}<p className="kucuk">"Zamanında": seçilen saat aralığı bitmeden teslim edilenler. Yalnızca kuryenin kurye ekranından girdiği teslimatlar sayılır.</p>
      <Tablo basliklar={["Kurye", "Toplam teslim", "Bugün", "Zamanında", "Teslim edilemedi"]} satirlar={satirlar} /></>);
  }

  if (sayfa === "rapor-musteri") {
    const m = r.musteriler(s, iade);
    const o = r.tekrarOrani(m);
    const q = ara.trim().toLocaleLowerCase("tr");
    const liste = m.filter((x) => !q || `${x.ad} ${x.telefon}`.toLocaleLowerCase("tr").includes(q)).slice(0, 100);
    return (<>{ust}<p className="kucuk">Müşteriler gönderen telefonuna göre ayrılır (üyesiz siparişler dahil).</p>
      <div className="rapor-kutular">
        <Kutu ad="Alışveriş yapan müşteri" deger={o.alan} /><Kutu ad="Tekrar alışveriş yapan" deger={o.tekrar} /><Kutu ad="Tekrar oranı" deger={`%${o.yuzde}`} />
      </div>
      <input type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="İsim veya telefon ara" aria-label="Müşteri ara" />
      {!liste.length && <p className="bos">Müşteri bulunamadı.</p>}
      {liste.map((x) => (
        <div className="panel-satir" key={x.telefon}>
          <p><b>{x.ad}</b> · {x.telefon}<br />{x.adet} sipariş · {tl(x.tutar)}</p>
          <button className="ince" onClick={() => setAcik(acik === x.telefon ? "" : x.telefon)}>{acik === x.telefon ? "Geçmişi kapat" : "Geçmişi gör"}</button>
          {acik === x.telefon && <Tablo basliklar={["Tarih", "Sipariş", "Ürünler", "Tutar", "Durum"]} satirlar={x.siparisler.map((y) => [tarihYazisi(r.siparisGunu(y)), y.no, y.kalemler.map((k) => `${k.ad} x${k.adet}`).join(", "), tl(y.toplam), durumAdlari[y.durum]])} />}
        </div>
      ))}
    </>);
  }

  if (sayfa === "rapor-iptal") {
    const iptal = s.filter((x) => x.durum === "iptal");
    const edilemeyen = s.filter((x) => x.durum === "teslim_edilemedi");
    async function iadeKaydet(e: FormEvent<HTMLFormElement>) {
      e.preventDefault();
      const form = e.currentTarget, f = new FormData(form);
      const no = String(f.get("no")).trim().toUpperCase(), tutar = Number(f.get("tutar"));
      const sip = s.find((x) => x.no === no);
      if (!sip) return setBilgi("Bu numarayla sipariş yok.");
      if (sip.durum === "iptal") return setBilgi("Sipariş zaten iptal; ciroya dahil değil.");
      if (!(tutar > 0 && tutar <= sip.toplam && Number.isInteger(tutar))) return setBilgi(`Tutar 1 ile ${sip.toplam} TL arasında tam sayı olmalı.`);
      const { error } = await sb().from("iadeler").upsert({ siparis_id: sip.id, tutar, sebep: String(f.get("sebep")) });
      if (error) return setBilgi("Kaydedilemedi. Tekrar deneyin.");
      form.reset(); setBilgi("İade kaydedildi."); yukle();
    }
    const no = (id: string) => s.find((x) => x.id === id)?.no ?? "";
    return (<>{ust}
      <div className="rapor-kutular">
        <Kutu ad="İptal" deger={iptal.length} /><Kutu ad="İptal oranı" deger={s.length ? `%${Math.round((iptal.length / s.length) * 100)}` : "%0"} />
        <Kutu ad="İptal tutarı" deger={tl(iptal.reduce((t, x) => t + x.toplam, 0))} /><Kutu ad="Teslim edilemedi" deger={edilemeyen.length} />
        <Kutu ad="İade tutarı" deger={tl(iadeler.reduce((t, x) => t + x.tutar, 0))} />
      </div>
      <h3>İade kaydet</h3>
      <p className="kucuk">Bu yalnızca kayıttır; müşteriye para göndermez.</p>
      <form onSubmit={iadeKaydet}>
        <label>Sipariş numarası<input name="no" required placeholder="SMZ-…" autoCapitalize="characters" /></label>
        <label>İade tutarı (TL)<input name="tutar" type="number" min={1} required /></label>
        <label>Sebep<input name="sebep" maxLength={200} /></label>
        <button className="buton">İadeyi kaydet</button>
      </form>
      <h3>İadeler</h3>
      <Tablo basliklar={["Tarih", "Sipariş", "Tutar", "Sebep"]} satirlar={iadeler.map((x) => [tarihYazisi(bugun(new Date(x.tarih))), no(x.siparis_id), tl(x.tutar), x.sebep])} />
      <h3>İptal edilen ve teslim edilemeyenler</h3>
      <Tablo basliklar={["Tarih", "Sipariş", "Tutar", "Durum", "Açıklama"]} satirlar={[...iptal, ...edilemeyen].map((x) => [tarihYazisi(r.siparisGunu(x)), x.no, tl(x.toplam), durumAdlari[x.durum], x.sorun ?? ""])} />
    </>);
  }

  return (<>{ust}<p className="kucuk">Teslimatı özel gün veya bir gün öncesi olan siparişler.</p>
    <Tablo basliklar={["Özel gün", "Sipariş", "Ciro", "En çok satılanlar"]} satirlar={r.ozelGunSatisi(s, iade).map((x) => [x.ad, x.adet, tl(x.tutar), x.urunler])} />
  </>);
}

function MaliyetGirisi({ maliyet, kaydedildi }: { maliyet: Map<string, number>; kaydedildi: (m: string) => void }) {
  const [urunler, setUrunler] = useState<{ kod: string; ad: string }[]>([]);
  useEffect(() => { sb().from("urunler").select("kod,ad").order("kod").then(({ data }) => setUrunler(data ?? [])); }, []);
  async function kaydet(e: FormEvent<HTMLFormElement>, kod: string) {
    e.preventDefault();
    const deger = String(new FormData(e.currentTarget).get("maliyet")).trim();
    const { error } = deger === "" ? await sb().from("urun_maliyet").delete().eq("urun_kodu", kod) : await sb().from("urun_maliyet").upsert({ urun_kodu: kod, maliyet: Math.round(Number(deger)) });
    kaydedildi(error ? "Kaydedilemedi. Tekrar deneyin." : "Maliyet kaydedildi.");
  }
  return (<>
    <h3>Ürün maliyetleri</h3>
    {urunler.map((u) => (
      <form className="maliyet-satir" key={`${u.kod}-${maliyet.get(u.kod) ?? ""}`} onSubmit={(e) => kaydet(e, u.kod)}>
        <span>{u.ad}<small>{u.kod}</small></span>
        <input name="maliyet" type="number" min={0} defaultValue={maliyet.get(u.kod) ?? ""} placeholder="TL" aria-label={`${u.ad} maliyeti`} />
        <button className="yp-dugme">Kaydet</button>
      </form>
    ))}
  </>);
}
