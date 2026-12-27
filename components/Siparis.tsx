"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { ilceler, aktifIlceler } from "../lib/veri";
import { tl } from "../lib/arama";
import { satirHatasi, sepetToplami, urunuBul, type useSepet } from "../lib/sepet";
import { sb, hataMesaji, onizlemeMi } from "../lib/supabase";
import { SatirOzeti } from "./Sepet";

type Kayitli = { id: string; baslik: string; alici_adi: string; alici_telefon: string; ilce: string; mahalle: string; acik_adres: string };
const bosAlici = { alici_adi: "", alici_telefon: "", ilce: "", mahalle: "", acik_adres: "" };
const yeniKimlik = () => "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));

export default function Siparis({ sepetim, uye, ilkIlce, onSepet, onAlisveris }: {
  sepetim: ReturnType<typeof useSepet>; uye: User | null; ilkIlce: string; onSepet: () => void; onAlisveris: () => void;
}) {
  const { sepet } = sepetim;
  const [alici, setAlici] = useState({ ...bosAlici, ilce: aktifIlceler.includes(ilkIlce) ? ilkIlce : "" });
  const [gonderen, setGonderen] = useState({ gonderen_adi: "", gonderen_telefon: "" });
  const [not, setNot] = useState("");
  const [adresler, setAdresler] = useState<Kayitli[]>([]);
  const [hata, setHata] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  const [sonuc, setSonuc] = useState<{ no: string; toplam: number } | null>(null);
  // Aynı sipariş iki kez gönderilirse veritabanı ikinci kaydı açmaz.
  const istek = useRef("");

  useEffect(() => {
    if (!uye || onizlemeMi()) return;
    sb().from("adresler").select("*").order("olusturma").then(({ data }) => setAdresler((data as Kayitli[]) ?? []));
    sb().from("profiller").select("ad_soyad,telefon").maybeSingle().then(({ data }) => {
      if (data) setGonderen((g) => ({ gonderen_adi: g.gonderen_adi || data.ad_soyad, gonderen_telefon: g.gonderen_telefon || data.telefon }));
    });
  }, [uye]);

  if (sonuc) return (
    <section className="kap hesap">
      <h1>Siparişiniz alındı</h1>
      <p>Sipariş numaranız:</p>
      <p className="siparis-no">{sonuc.no}</p>
      <p>Toplam: <b>{tl(sonuc.toplam)}</b></p>
      <p className="form-bilgi">Bu bir deneme siparişidir: ödeme alınmadı, teslimat yapılmayacak. Takip için sipariş numarasını not edin.</p>
      <button className="buton sepete" onClick={onAlisveris}>Alışverişe devam et</button>
    </section>
  );

  if (!sepet.length || sepet.some((s) => satirHatasi(s))) return (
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
          istek_id: istek.current, ...alici, ...gonderen, siparis_notu: not, toplam: sepetToplami(sepet),
          kalemler: sepet.map((x) => ({ urun: x.urunKodu, ...x.secim, tarih: x.tarih, saat: x.saat, adet: x.adet, ad: urunuBul(x.urunKodu)!.ad })),
        },
      });
      if (error) setHata(error.code === "P0001" ? error.message : hataMesaji(error));
      else { setSonuc(data as { no: string; toplam: number }); sepetim.bosalt(); window.scrollTo(0, 0); }
    } catch (x) {
      setHata(hataMesaji(x as Error));
    } finally { setBekliyor(false); }
  }

  const alan = (k: keyof typeof bosAlici) => ({ value: alici[k], onChange: (e: { target: { value: string } }) => setAlici({ ...alici, [k]: e.target.value }) });

  return (
    <section className="kap hesap">
      <h1>Sipariş bilgileri</h1>
      <p className="form-bilgi">Deneme sürümü: gerçek isim, telefon ve adres yazmayın. Ödeme alınmaz.</p>
      <form onSubmit={gonder}>
        <h2>Alıcı</h2>
        {adresler.length > 0 && (
          <label>Kayıtlı adreslerim
            <select defaultValue="" onChange={(e) => {
              const a = adresler.find((x) => x.id === e.target.value);
              if (a) setAlici({ alici_adi: a.alici_adi, alici_telefon: a.alici_telefon, ilce: aktifIlceler.includes(a.ilce) ? a.ilce : "", mahalle: a.mahalle, acik_adres: a.acik_adres });
            }}>
              <option value="">Adres seçin</option>
              {adresler.map((a) => <option key={a.id} value={a.id}>{a.baslik} – {a.alici_adi}</option>)}
            </select>
          </label>
        )}
        <label>Alıcının adı soyadı<input {...alan("alici_adi")} minLength={2} maxLength={80} required /></label>
        <label>Alıcının telefonu<input type="tel" {...alan("alici_telefon")} minLength={10} maxLength={20} required /></label>
        <label>İlçe
          <select {...alan("ilce")} required>
            <option value="" disabled>Seçin</option>
            {ilceler.map((i) => <option key={i} value={i} disabled={!aktifIlceler.includes(i)}>{i}{aktifIlceler.includes(i) ? "" : " (teslimat yok)"}</option>)}
          </select>
        </label>
        <label>Mahalle<input {...alan("mahalle")} minLength={2} maxLength={80} required /></label>
        <label>Açık adres<textarea rows={2} {...alan("acik_adres")} minLength={5} maxLength={300} required /></label>

        <h2>Gönderen</h2>
        <label>Adınız soyadınız<input autoComplete="name" value={gonderen.gonderen_adi} onChange={(e) => setGonderen({ ...gonderen, gonderen_adi: e.target.value })} minLength={2} maxLength={80} required /></label>
        <label>Telefonunuz<input type="tel" autoComplete="tel" value={gonderen.gonderen_telefon} onChange={(e) => setGonderen({ ...gonderen, gonderen_telefon: e.target.value })} minLength={10} maxLength={20} required /></label>
        <label>Sipariş notu (isteğe bağlı)<textarea rows={2} value={not} onChange={(e) => setNot(e.target.value)} maxLength={300} /></label>

        <h2>Ödeme</h2>
        <p>Kartla ödeme 9. aşamada eklenecek.</p>

        <h2>Özet</h2>
        {sepet.map((s) => (
          <div className="sepet-satir" key={s.id}><div><h2>{urunuBul(s.urunKodu)!.ad} × {s.adet}</h2><SatirOzeti s={s} /></div></div>
        ))}
        <p className="toplam"><span>Toplam</span><strong>{tl(sepetToplami(sepet))}</strong></p>
        <label className="onay"><input type="checkbox" required /> Bunun deneme siparişi olduğunu biliyorum.</label>
        {hata && <p className="form-bilgi hata" role="alert">{hata}</p>}
        <button className="buton" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Deneme siparişini ver"}</button>
      </form>
    </section>
  );
}
