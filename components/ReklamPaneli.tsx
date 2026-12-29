"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb } from "../lib/supabase";
import { tl } from "../lib/arama";
import { yeniKimlik } from "../lib/yerel";

type Satir = { kod: string; kaynak: string; tip: string; deger: number; min_tutar: number; aktif: boolean; secim: number; siparis: number; ciro: number };

export default function ReklamPaneli({ yap }: { yap: (is: PromiseLike<{ error: { message: string } | null }>, sonra?: () => void) => Promise<void> }) {
  const [veri, setVeri] = useState<Satir[] | null>(null);
  const yukle = useCallback(async () => {
    const [{ data: k }, { data: s }] = await Promise.all([
      sb().from("kuponlar").select("kod,kaynak,tip,deger,min_tutar,aktif").neq("kaynak", "").order("kaynak"),
      sb().from("reklam_siparisleri").select("kod, siparis:siparisler(toplam,durum)"),
    ]);
    const siparisler = (s ?? []) as unknown as { kod: string; siparis: { toplam: number; durum: string } }[];
    setVeri(await Promise.all(((k ?? []) as Satir[]).map(async (x) => {
      const { count } = await sb().from("reklam_secimleri").select("*", { count: "exact", head: true }).eq("kod", x.kod);
      const l = siparisler.filter((y) => y.kod === x.kod && y.siparis.durum !== "iptal");
      return { ...x, secim: count ?? 0, siparis: l.length, ciro: l.reduce((t, y) => t + y.siparis.toplam, 0) };
    })));
  }, []);
  useEffect(() => { yukle(); }, [yukle]);

  function ekle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    const kaynak = String(f.get("kaynak")).trim();
    if (veri?.some((x) => x.kaynak === kaynak)) return alert("Bu seçenek zaten var.");
    yap(sb().from("kuponlar").insert({
      kod: "R" + yeniKimlik().replace(/-/g, "").slice(0, 7).toUpperCase(), kaynak, ad: `Reklam: ${kaynak}`,
      tip: String(f.get("tip")), deger: Number(f.get("deger")), min_tutar: Number(f.get("min")) || 0,
    }), () => { form.reset(); yukle(); });
  }

  return (
    <>
      <p className="kucuk">Buraya eklediğiniz seçenekler siteye ilk gelen ziyaretçiye "Bizi nereden gördünüz?" penceresinde gösterilir. Hiç seçenek yoksa pencere çıkmaz. Doğru ölçüm için indirimleri birbirine yakın tutun; yoksa ziyaretçi gördüğü yeri değil, denk geleni seçebilir.</p>
      <form onSubmit={ekle}>
        <label>Seçenek adı<input name="kaynak" required maxLength={60} placeholder="Örn. Karataş billboard" /></label>
        <label>İndirim tipi<select name="tip" defaultValue="yuzde"><option value="yuzde">Yüzde (%)</option><option value="tutar">Tutar (TL)</option></select></label>
        <label>İndirim miktarı<input name="deger" type="number" min={1} required /></label>
        <label>En az sepet tutarı (TL, isteğe bağlı)<input name="min" type="number" min={0} /></label>
        <button className="buton">Seçenek ekle</button>
      </form>
      <h3>Sonuçlar</h3>
      {!veri ? <p className="yukleniyor">Yükleniyor…</p> : !veri.length ? <p className="bos">Henüz seçenek eklemediniz.</p> : [...veri].sort((a, b) => b.siparis - a.siparis || b.secim - a.secim).map((x) => (
        <div className="panel-satir" key={x.kod}>
          <p><b>{x.kaynak}</b> · {x.tip === "yuzde" ? `%${x.deger}` : tl(x.deger)} indirim{x.aktif ? "" : " · kapalı"}<br />{x.secim} kişi seçti · {x.siparis} sipariş · {tl(x.ciro)}</p>
          <p className="dugmeler">
            <button className="ince" onClick={() => {
              const d = Number(prompt(`Yeni indirim miktarı (${x.tip === "yuzde" ? "%" : "TL"})`, String(x.deger)));
              if (d > 0) yap(sb().from("kuponlar").update({ deger: d }).eq("kod", x.kod), yukle);
            }}>Miktarı değiştir</button>
            <button className="ince" onClick={() => yap(sb().from("kuponlar").update({ aktif: !x.aktif }).eq("kod", x.kod), yukle)}>{x.aktif ? "Kapat" : "Aç"}</button>
            <button className="hata" onClick={() => confirm("Seçenek ve sonuçları listeden silinsin mi? Saklamak isterseniz Kapat'ı kullanın.") && yap(sb().from("kuponlar").delete().eq("kod", x.kod), yukle)}>Sil</button>
          </p>
        </div>
      ))}
    </>
  );
}
