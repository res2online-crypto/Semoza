"use client";
import Logo from "./Logo";
import { useEffect, useState } from "react";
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
  useEffect(() => {
    // Oturum hazır olduktan sonra okunur.
    sb().auth.getSession().then(() => sb().from("siparisler").select("*, kalemler:siparis_kalemleri(*)").in("no", no.split("_")))
      .then(({ data }) => (data?.length ? setS(data as S[]) : setBilgi("Sipariş bulunamadı veya yönetici girişi gerekli.")));
  }, [no]);
  if (!s) return <main className="kap hesap"><p>{bilgi}</p></main>;
  return (
    <main className="yazdir">
      <button className="buton yazdirma-yok" onClick={() => window.print()}>Yazdır</button>
      {s.flatMap((s) => s.kalemler.map((k) => (
        <article className="not-kagidi" key={k.id}>
          <header><strong><Logo simge={false} /></strong><small>Gaziantep</small></header>
          <p className="not-metni">{k.celenk_yazisi || k.secim?.hediyeMesaji || " "}</p>
          {!s.gonderen_gizli && <p className="not-gonderen">— {s.gonderen_adi}</p>}
          <footer>
            <p><b>{s.alici_adi}</b> · {s.alici_telefon}</p>
            <p>{s.acik_adres}, {s.mahalle}, {s.ilce}/Gaziantep</p>
            <p>{s.no} · {k.ad} · {tarihYazisi(k.tarih)} {k.saat_yazi}</p>
          </footer>
        </article>
      )))}
    </main>
  );
}
