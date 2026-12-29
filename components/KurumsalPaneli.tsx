"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { sb } from "../lib/supabase";
import { tl } from "../lib/arama";
import { tarihYazisi } from "../lib/teslimat";
import { talepDurumu, type Firma, type Talep } from "../lib/kurumsal";

type Mesaj = { id: string; ad: string; telefon: string; eposta: string; mesaj: string; durum: string; olusturma: string };

export default function KurumsalPaneli({ yap }: { yap: (is: PromiseLike<{ error: { message: string } | null }>, sonra?: () => void) => Promise<void> }) {
  const [veri, setVeri] = useState<{ firmalar: Firma[]; talepler: Talep[]; mesajlar: Mesaj[] } | null>(null);
  const yukle = useCallback(async () => {
    const [f, t, m] = await Promise.all([
      sb().from("kurumsal_firmalar").select("*").order("olusturma", { ascending: false }),
      sb().from("kurumsal_talepler").select("*").order("olusturma", { ascending: false }).limit(200),
      sb().from("kurumsal_mesajlar").select("*").order("olusturma", { ascending: false }).limit(100),
    ]);
    setVeri({ firmalar: (f.data as Firma[]) ?? [], talepler: (t.data as Talep[]) ?? [], mesajlar: (m.data as Mesaj[]) ?? [] });
  }, []);
  useEffect(() => { yukle(); }, [yukle]);
  if (!veri) return <p className="yukleniyor">Yükleniyor…</p>;
  const firma = (id: string) => veri.firmalar.find((f) => f.kullanici_id === id);
  const firmaDurumu = (f: Firma, durum: string) => yap(sb().from("kurumsal_firmalar").update({ durum }).eq("kullanici_id", f.kullanici_id), yukle);

  async function levhaAc(yol: string) {
    // iPhone açılır pencereyi engellemesin diye sekme dokunuş anında açılır.
    const sekme = window.open("", "_blank");
    const { data } = await sb().storage.from("vergi-levhalari").createSignedUrl(yol, 300);
    if (data && sekme) sekme.location.href = data.signedUrl; else { sekme?.close(); alert("Dosya açılamadı."); }
  }

  function teklif(e: FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    yap(sb().from("kurumsal_talepler").update({ teklif: Number(f.get("teklif")), teklif_notu: String(f.get("not")), durum: "teklif" }).eq("id", id).in("durum", ["bekliyor", "teklif"]), yukle);
  }

  return (
    <>
      <h3>Aranmak isteyenler</h3>
      {!veri.mesajlar.length && <p className="bos">Henüz form gönderen yok.</p>}
      {veri.mesajlar.map((m) => (
        <div className="panel-satir" key={m.id}>
          <p><b>{m.ad}</b> · {m.durum === "yeni" ? "Yeni" : "Arandı"} · {new Date(m.olusturma).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })}<br />
            <a href={`tel:${m.telefon}`}>{m.telefon}</a> · {m.eposta}
            {m.mesaj && <><br />{m.mesaj}</>}</p>
          {m.durum === "yeni" && <p className="dugmeler"><button className="buton" onClick={() => yap(sb().from("kurumsal_mesajlar").update({ durum: "arandi" }).eq("id", m.id), yukle)}>Arandı olarak işaretle</button></p>}
        </div>
      ))}
      <h3>Toplu sipariş talepleri</h3>
      {!veri.talepler.length && <p className="bos">Henüz talep yok.</p>}
      {veri.talepler.map((t) => (
        <div className="panel-satir" key={t.id}>
          <p><b>{firma(t.kullanici_id)?.firma}</b> · {talepDurumu[t.durum]}<br />
            Teslimat: {tarihYazisi(t.tarih)}, {t.saat}<br />
            {t.kalemler.map((k) => `${k.ad} x${k.adet}${t.mod === "liste" ? " (kişi başı)" : ""}`).join(", ")} · {t.alicilar.length} {t.mod === "liste" ? "kişi" : "adres"}
            {t.aciklama && <><br />Firma notu: {t.aciklama}</>}</p>
          <details><summary>Alıcıları gör</summary>{t.alicilar.map((a, i) => <p key={i}>{a.ad}, {a.telefon}<br />{a.adres}, {a.mahalle}/{a.ilce}{a.not && <><br />Not: {a.not}</>}</p>)}</details>
          {t.teklif != null && <p>Teklifiniz: <b>{tl(t.teklif)}</b></p>}
          {(t.durum === "bekliyor" || t.durum === "teklif") && (
            <form onSubmit={(e) => teklif(e, t.id)}>
              <label>Toplam teklif (TL)<input name="teklif" type="number" min={t.alicilar.length} required defaultValue={t.teklif ?? ""} /></label>
              <label>Firmaya not<input name="not" maxLength={500} defaultValue={t.teklif_notu} placeholder="Örn. KDV dahil, ödeme teslimatta" /></label>
              <button className="buton">{t.durum === "teklif" ? "Teklifi güncelle" : "Teklifi gönder"}</button>
            </form>
          )}
          <p className="dugmeler">
            {t.durum === "onaylandi" && <button className="buton" onClick={() => confirm(`${t.alicilar.length} sipariş oluşturulsun mu?`) && yap(sb().rpc("kurumsal_siparise_cevir", { p_id: t.id }), yukle)}>Siparişe dönüştür</button>}
            {t.durum === "siparis" && <a className="ince" href={`/#yazdir-${t.siparis_nolar.join("_")}`} target="_blank">Notları yazdır ({t.siparis_nolar.length})</a>}
            {!["siparis", "iptal", "reddedildi"].includes(t.durum) && <button className="hata" onClick={() => confirm("Talep iptal edilsin mi?") && yap(sb().from("kurumsal_talepler").update({ durum: "iptal" }).eq("id", t.id), yukle)}>İptal et</button>}
          </p>
        </div>
      ))}
      <h3>Kurumsal hesaplar</h3>
      {!veri.firmalar.length && <p className="bos">Henüz başvuru yok.</p>}
      {veri.firmalar.map((f) => (
        <div className="panel-satir" key={f.kullanici_id}>
          <p><b>{f.firma}</b> · {f.tur} · {f.durum === "onayli" ? "Onaylı" : f.durum === "beklemede" ? "Onay bekliyor" : "Reddedildi / kapalı"}<br />{f.yetkili}, {f.telefon} · {f.eposta}{f.vergi_no && ` · Vergi no: ${f.vergi_no}`}{f.vergi_dairesi && ` · ${f.vergi_dairesi} V.D.`}{f.adres && <><br />{f.adres}</>}</p>
          <p className="dugmeler">
            {f.levha_yolu && <button className="ince" onClick={() => levhaAc(f.levha_yolu)}>Vergi levhasını gör</button>}
            {f.durum !== "onayli" && <button className="buton" onClick={() => firmaDurumu(f, "onayli")}>Onayla</button>}
            {f.durum !== "reddedildi" && <button className="hata" onClick={() => confirm("Bu firmanın kurumsal girişi kapatılsın mı?") && firmaDurumu(f, "reddedildi")}>{f.durum === "onayli" ? "Kapat" : "Reddet"}</button>}
          </p>
        </div>
      ))}
    </>
  );
}
