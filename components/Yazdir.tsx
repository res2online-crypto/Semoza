"use client";
import { useKatalog } from "../lib/katalog";
import Cizim from "./Cicek";
import { useEffect, useState } from "react";
import KareKod from "./KareKod";
import { magazaKoku } from "../lib/adres";
import { sb } from "../lib/supabase";
import { tarihYazisi } from "../lib/teslimat";

type S = {
  no: string; alici_adi: string; alici_telefon: string; acik_adres: string; mahalle: string; ilce: string; gonderen_adi: string; gonderen_gizli: boolean;
  kalemler: { id: number; ad: string; tarih: string; saat_yazi: string; celenk_yazisi: string; secim: { hediyeMesaji?: string } }[];
};

// Firma not kâğıdına yazdırılan sayfa. Yalnızca yönetici okuyabilir.
export default function Yazdir({ no }: { no: string }) {
  const [s, setS] = useState<S[] | null>(null);
  const [bilgi, setBilgi] = useState("Yükleniyor…");
  // Kurye paketleri karıştırmasın diye adresin yanına çiçeğin görseli basılır.
  const [hazir, setHazir] = useState<Record<string, string>>({});
  const { urunler } = useKatalog();
  // Dijital hediye eklenmişse kartın yüzüne açan QR basılır (kurye kodu ayrıdır).
  const [hediye, setHediye] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!s) return;
    sb().from("hediye_medya").select("siparis_id,token").in("siparis_id", s.map((x) => (x as S & { id: string }).id))
      .then(({ data }) => setHediye(Object.fromEntries((data ?? []).map((h) => [h.siparis_id, h.token]))));
  }, [s]);
  useEffect(() => {
    if (!s) return;
    sb().from("onaylar").select("siparis_id,foto,durum").in("siparis_id", s.map((x) => (x as S & { id: string }).id))
      .then(({ data }) => setHazir(Object.fromEntries((data ?? []).filter((o) => o.durum !== "reddedildi").map((o) => [o.siparis_id, o.foto]))));
  }, [s]);
  useEffect(() => {
    // Oturum hazır olduktan sonra okunur.
    sb().auth.getSession().then(() => sb().from("siparisler").select("*, kalemler:siparis_kalemleri(*)").in("no", no.split("_")))
      .then(({ data }) => (data?.length ? setS(data as S[]) : setBilgi("Sipariş bulunamadı veya yönetici girişi gerekli.")));
  }, [no]);
  if (!s) return <main className="kap hesap"><p>{bilgi}</p></main>;
  const notlar = s.flatMap((s) => s.kalemler.map((k) => ({ s, k })));
  // Uzun yazı 10 cm'lik kareye sığsın diye harfler küçülür.
  const boy = (m: string) => (m.length > 260 ? "11pt" : m.length > 160 ? "13pt" : m.length > 80 ? "15pt" : "18pt");
  return (
    <main className="yazdir">
      <div className="yazdirma-yok">
        <button className="buton" onClick={() => window.print()}>Yazdır</button>
        <p className="kucuk">{notlar.length} not, {Math.ceil(notlar.length / 3)} adet A4. Yazdırırken kâğıt: A4, kenar boşluğu: Yok, ölçek: %100.</p>
      </div>
      {Array.from({ length: Math.ceil(notlar.length / 3) }, (_, i) => (
        <div className="a4" key={i}>
          {notlar.slice(i * 3, i * 3 + 3).map(({ s, k }) => {
            const metin = k.celenk_yazisi || k.secim?.hediyeMesaji || "";
            return (
              <article className="serit-kagit" key={k.id}>
                <div className="not-yuzu">
                  <p className="not-metni" style={{ fontSize: boy(metin) }}>{metin}</p>
                  <p className="not-gonderen">{!s.gonderen_gizli && `— ${s.gonderen_adi}`}</p>
                  {hediye[(s as typeof s & { id: string }).id] && <div className="not-hediye"><KareKod metin={`${magazaKoku()}/#hediye-${hediye[(s as typeof s & { id: string }).id]}`} /><span>Sürprizini görmek için okut</span></div>}
                </div>
                <div className="adres-yuzu">
                  <p className="adres-ad">{s.alici_adi}</p>
                  <p className="adres-tel">{s.alici_telefon}</p>
                  <p>{s.acik_adres}</p>
                  <p><b>{s.mahalle}, {s.ilce} / Gaziantep</b></p>
                  <div className="adres-alt">
                    {(() => {
                      // Tek ürünlü siparişte hazırlanan buketin fotoğrafı, yoksa ürün görseli.
                      const u = urunler.find((x) => x.kod === (k as typeof k & { urun_kodu: string }).urun_kodu);
                      const foto = (s.kalemler.length === 1 && hazir[(s as typeof s & { id: string }).id]) || u?.fotograflar[0];
                      return foto ? <img className="adres-gorsel" src={foto} alt={k.ad} /> : u ? <span className="adres-gorsel"><Cizim kap={u.kap} renk={u.renk} /></span> : null;
                    })()}
                    <p>{tarihYazisi(k.tarih)}, {k.saat_yazi}<br />{k.ad}<br />{s.no}</p>
                    <KareKod metin={s.no} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ))}
    </main>
  );
}
