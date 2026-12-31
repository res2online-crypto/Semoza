"use client";
import { useState, type FormEvent } from "react";
import MesajAlani from "./MesajAlani";
import { sb, hataMesaji } from "../lib/supabase";
import { useKatalog } from "../lib/katalog";
import { dilimYazisi, gunler, tarihYazisi, uygunDilimler } from "../lib/teslimat";

export type DegisenKalem = { id: number; ad: string; urun_kodu?: string; tarih: string; saat: string; saat_yazi: string; celenk_yazisi?: string; secim?: { hediyeMesaji?: string } };
type Props = { no: string; telefon: string; ilce: string; mahalle: string; adres: string; not: string; kalemler: DegisenKalem[]; yenile: () => void };

// Müşteri, sipariş arabaya verilene kadar gün, saat, adres ve yazıları değiştirebilir veya iptal edebilir.
export default function SiparisDegistir({ no, telefon, ilce, mahalle, adres, not, kalemler, yenile }: Props) {
  const k = useKatalog();
  const [acik, setAcik] = useState<"" | "zaman" | "adres" | "not" | "iptal">("");
  const [bilgi, setBilgi] = useState("");
  const [bekliyor, setBekliyor] = useState(false);
  const yer = k.mahalleler.find((m) => m.ilce === ilce && m.ad === mahalle);

  async function calistir(is: () => PromiseLike<{ error: { code?: string; message: string } | null }>, basarili: string) {
    setBekliyor(true); setBilgi("");
    const { error } = await is();
    setBekliyor(false);
    if (error) return setBilgi(error.code === "P0001" ? error.message : hataMesaji(error));
    setBilgi(basarili); setAcik(""); yenile();
  }
  const dugme = (x: "zaman" | "adres" | "not" | "iptal", ad: string) => (
    <button type="button" className="ince" aria-pressed={acik === x} onClick={() => { setBilgi(""); setAcik(acik === x ? "" : x); }}>{ad}</button>
  );

  return (
    <div className="siparis-degistir">
      <div className="takip-dugmeler">{dugme("zaman", "Gün / saat değiştir")}{dugme("adres", "Adresi güncelle")}{dugme("not", "Notu güncelle")}{dugme("iptal", "Siparişi iptal et")}</div>
      {acik === "zaman" && kalemler.map((x) => <ZamanFormu key={x.id} x={x} mahalle={yer} bekliyor={bekliyor} kaydet={(tarih, saat) => calistir(() => sb().rpc("siparis_zaman_degistir", { p_no: no, p_telefon: telefon, p_kalem: x.id, p_tarih: tarih, p_saat: saat }), "Teslimat zamanı güncellendi.")} />)}
      {acik === "adres" && (
        <form className="panel-satir" onSubmit={(e) => {
          e.preventDefault();
          const v = new FormData(e.currentTarget);
          calistir(() => sb().rpc("siparis_adres_degistir", { p_no: no, p_telefon: telefon, p_mahalle: Number(v.get("mahalle")), p_adres: String(v.get("adres")) }), "Teslimat adresi güncellendi.");
        }}>
          <label>Mahalle<select name="mahalle" required defaultValue={yer?.id ?? ""}>
            <option value="">Mahalle seçin</option>
            {k.mahalleler.filter((m) => m.aktif).map((m) => <option key={m.id} value={m.id}>{m.ilce} / {m.ad}</option>)}
          </select></label>
          <label>Açık adres<textarea name="adres" rows={3} required minLength={5} maxLength={300} defaultValue={adres} /></label>
          <button className="buton" disabled={bekliyor}>Adresi kaydet</button>
        </form>
      )}
      {acik === "not" && (
        <form className="panel-satir" onSubmit={(e) => {
          e.preventDefault();
          const v = new FormData(e.currentTarget);
          calistir(() => sb().rpc("siparis_not_degistir", { p_no: no, p_telefon: telefon, p_not: String(v.get("not")), p_yazilar: kalemler.map((x) => ({ id: x.id, yazi: String(v.get(`yazi-${x.id}`)) })) }), "Notunuz güncellendi.");
        }}>
          {kalemler.map((x) => {
            const celenk = ["celenk", "ferforje"].includes(k.urunler.find((u) => u.kod === x.urun_kodu)?.tip ?? "");
            return <label key={x.id}>{celenk ? "Çelenk yazısı" : "Hediye mesajı"} ({x.ad})<MesajAlani name={`yazi-${x.id}`} satir={2} enCok={celenk ? 120 : 250} ilk={(celenk ? x.celenk_yazisi : x.secim?.hediyeMesaji) ?? ""} /></label>;
          })}
          <label>Satıcıya not<textarea name="not" rows={2} maxLength={300} defaultValue={not} /></label>
          <button className="buton" disabled={bekliyor}>Kaydet</button>
        </form>
      )}
      {acik === "iptal" && (
        <form className="panel-satir" onSubmit={(e: FormEvent<HTMLFormElement>) => {
          e.preventDefault();
          const sebep = String(new FormData(e.currentTarget).get("sebep"));
          if (confirm("Siparişiniz iptal edilsin mi? Bu işlem geri alınamaz.")) calistir(() => sb().rpc("siparis_musteri_iptal", { p_no: no, p_telefon: telefon, p_sebep: sebep }), "Siparişiniz iptal edildi.");
        }}>
          <label>İptal sebebi (isteğe bağlı)<input name="sebep" maxLength={150} /></label>
          <button className="buton" disabled={bekliyor}>Siparişi iptal et</button>
        </form>
      )}
      {bilgi && <p className="form-bilgi" role="status">{bilgi}</p>}
    </div>
  );
}

function ZamanFormu({ x, mahalle, bekliyor, kaydet }: { x: DegisenKalem; mahalle: ReturnType<typeof useKatalog>["mahalleler"][number] | undefined; bekliyor: boolean; kaydet: (tarih: string, saat: string) => void }) {
  const k = useKatalog();
  const [tarih, setTarih] = useState("");
  const [saat, setSaat] = useState("");
  const urun = k.urunler.find((u) => u.kod === x.urun_kodu);
  if (!urun || !mahalle) return <p className="form-bilgi">{x.ad}: gün ve saat değişikliği için lütfen bize ulaşın.</p>;
  return (
    <form className="panel-satir" onSubmit={(e) => { e.preventDefault(); kaydet(tarih, saat); }}>
      <p><b>{x.ad}</b><br /><small>Şu an: {tarihYazisi(x.tarih)}, {x.saat_yazi}</small></p>
      <label>Yeni gün<select required value={tarih} onChange={(e) => { setTarih(e.target.value); setSaat(""); }}>
        <option value="">Gün seçin</option>
        {gunler(urun, mahalle, k).filter((g) => g.uygun).map((g) => <option key={g.tarih} value={g.tarih}>{g.yazi}</option>)}
      </select></label>
      <label>Yeni saat<select required value={saat} onChange={(e) => setSaat(e.target.value)} disabled={!tarih}>
        <option value="">Saat seçin</option>
        {uygunDilimler(tarih, urun, mahalle, k).map((d) => <option key={d.kod} value={d.kod}>{dilimYazisi(d)}</option>)}
      </select></label>
      <button className="buton" disabled={bekliyor}>Kaydet</button>
    </form>
  );
}
