"use client";
import { useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import { tl } from "../lib/arama";
import { bugun, tarihYazisi } from "../lib/teslimat";
import SiparisDuzenle from "./SiparisDuzenle";
import PuanSor from "./PuanSor";
import { kayitSatirlari, type Kayit } from "./Operasyon";

type Satir = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// Sipariş ayrıntısında: iptal, tutar düzeltme, iade, yeniden teslimat, denemeler ve değişiklik geçmişi.
export default function SiparisIslemleri({ siparis: s, sahip, yukle }: { siparis: Satir; sahip: boolean; yukle: () => void }) {
  const [mesaj, setMesaj] = useState("");
  const [iade, setIade] = useState<Satir | null>(null);
  const [denemeler, setDenemeler] = useState<Satir[]>([]);
  const [kayitlar, setKayitlar] = useState<Kayit[]>([]);
  const [sayac, setSayac] = useState(0);

  useEffect(() => {
    sb().from("iadeler").select("*").eq("siparis_id", s.id).maybeSingle().then(({ data }) => setIade(data));
    sb().from("teslim_denemeleri").select("*").eq("siparis_id", s.id).order("tarih").then(({ data }) => setDenemeler(data ?? []));
    if (sahip) sb().from("islem_kayitlari").select("*").eq("siparis_id", s.id).order("id", { ascending: false }).limit(50).then(({ data }) => setKayitlar((data as Kayit[]) ?? []));
  }, [s.id, s.durum, s.toplam, sahip, sayac]);

  async function calistir(ad: string, deger: Satir, form: HTMLFormElement, soru: string) {
    if (!confirm(soru)) return;
    const { error } = await sb().rpc(ad, deger);
    if (error) return setMesaj(error.code === "P0001" ? error.message : hataMesaji(error));
    setMesaj("Kaydedildi."); form.reset(); setSayac((n) => n + 1); yukle();
  }
  const oku = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return [new FormData(e.currentTarget), e.currentTarget] as const; };
  const iptal = s.durum === "iptal";

  return (
    <>
      {s.durum === "teslim_edildi" && <PuanSor id={s.id} telefon={s.gonderen_telefon} />}
      {iptal && s.iptal_sebebi && <p className="hata">İptal sebebi: {s.iptal_sebebi}</p>}
      {s.ilk_toplam != null && <p>Tutar düzeltildi: {tl(s.ilk_toplam)} → {tl(s.toplam)} ({s.duzeltme_sebebi})</p>}
      {iade && <p>İade edilen: <b>{tl(iade.tutar)}</b>{iade.sebep && ` (${iade.sebep})`}</p>}
      {denemeler.length > 0 && <div><b>Başarısız teslimat denemeleri</b>{denemeler.map((d) => <p key={d.id}>{new Date(d.tarih).toLocaleString("tr-TR")}: {d.neden}</p>)}</div>}
      {s.durum === "teslim_edilemedi" && (
        <form className="panel-satir" onSubmit={(e) => { const [f, form] = oku(e); calistir("teslim_yeniden", { p_id: s.id, p_tarih: f.get("tarih"), p_saat: f.get("saat") }, form, "Sipariş yeni gün ve saate planlansın mı?"); }}>
          <b>Yeniden teslimat planla</b>
          <label>Gün<input name="tarih" type="date" min={bugun()} defaultValue={bugun()} required /></label>
          <label>Saat<input name="saat" placeholder="14:00–17:00" maxLength={30} required /></label>
          <button className="buton">Yeniden planla</button>
        </form>
      )}
      {!iptal && s.durum !== "teslim_edildi" && <SiparisDuzenle key={s.id} siparis={s} yukle={() => { setSayac((n) => n + 1); yukle(); }} />}
      {!iptal && (
        <details className="panel-satir"><summary>İptal{sahip ? ", iade ve tutar düzeltme" : ""}</summary>
          <form onSubmit={(e) => { const [f, form] = oku(e); calistir("siparis_iptal_et", { p_id: s.id, p_sebep: f.get("sebep") }, form, "Sipariş iptal edilsin mi? Geri alınamaz."); }}>
            <label>İptal sebebi<input name="sebep" minLength={2} maxLength={200} required /></label>
            <button className="ince">Siparişi iptal et</button>
          </form>
          {sahip && (<>
            <form onSubmit={(e) => { const [f, form] = oku(e); calistir("siparis_fiyat_duzelt", { p_id: s.id, p_toplam: Number(f.get("tutar")), p_sebep: f.get("sebep") }, form, `Sipariş tutarı ${f.get("tutar")} TL olsun mu?`); }}>
              <label>Yeni tutar (TL)<input name="tutar" type="number" min={1} required /></label>
              <label>Düzeltme sebebi<input name="sebep" minLength={2} maxLength={200} required /></label>
              <button className="ince">Tutarı düzelt</button>
            </form>
            <form onSubmit={(e) => { const [f, form] = oku(e); calistir("siparis_iade", { p_id: s.id, p_tutar: Number(f.get("tutar")), p_sebep: f.get("sebep") }, form, `${f.get("tutar")} TL iade kaydedilsin mi?`); }}>
              <label>İade tutarı (TL)<input name="tutar" type="number" min={1} max={s.toplam} required /></label>
              <label>İade sebebi<input name="sebep" maxLength={200} /></label>
              <button className="ince">İadeyi kaydet</button>
              <p className="kucuk">Bu yalnızca kayıttır. Parayı müşteriye siz gönderirsiniz.</p>
            </form>
          </>)}
        </details>
      )}
      {mesaj && <p className="form-bilgi" role="status">{mesaj}</p>}
      {sahip && kayitlar.length > 0 && <details className="panel-satir"><summary>Değişiklik geçmişi ({kayitlar.length})</summary>{kayitSatirlari(kayitlar)}</details>}
    </>
  );
}
