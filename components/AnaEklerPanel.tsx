"use client";
import { useCallback, useEffect, useState } from "react";
import { sb } from "../lib/supabase";
import { gorselYukle } from "./SiteDuzenle";
import { listeOku, type Oneri, type Yuvarlak } from "../lib/vitrin";
import type { Kategori } from "../lib/site";

type Yap = (is: PromiseLike<{ error: { message: string } | null }>, sonra?: () => void) => Promise<void>;

function useVeri() {
  const [veri, setVeri] = useState<{ ayar: Record<string, string>; kategoriler: Kategori[]; urunler: { kod: string; ad: string }[] } | null>(null);
  const yukle = useCallback(async () => {
    const [a, k, u] = await Promise.all([sb().from("ayarlar").select("*"), sb().from("kategoriler").select("*").order("sira"), sb().from("urunler").select("kod,ad").order("ad")]);
    if (a.error || k.error || u.error) return;
    setVeri({ ayar: Object.fromEntries((a.data as { anahtar: string; deger: string }[]).map((x) => [x.anahtar, x.deger])), kategoriler: k.data as Kategori[], urunler: u.data as { kod: string; ad: string }[] });
  }, []);
  useEffect(() => { yukle(); }, [yukle]);
  return veri;
}

export function GorselSec({ baslik, olcu, deger, sec }: { olcu: string; baslik: string; deger: string; sec: (adres: string) => void }) {
  const [bekliyor, setBekliyor] = useState(false);
  return (
    <>
    <small className="olcu">{olcu}</small>
    <label>{bekliyor ? "Yükleniyor…" : deger ? "Görseli değiştir" : baslik}
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={bekliyor} onChange={async (e) => {
        const d = e.target.files?.[0]; e.target.value = "";
        if (!d) return;
        setBekliyor(true);
        const yeni = await gorselYukle(d);
        setBekliyor(false);
        if (yeni) sec(yeni);
      }} />
    </label>
    </>
  );
}

const Kategoriler = ({ deger, sec, liste }: { deger: string; sec: (v: string) => void; liste: Kategori[] }) => (
  <label>Dokununca açılacak kategori
    <select value={deger} onChange={(e) => sec(e.target.value)}><option value="tum">Tüm ürünler</option>{liste.map((k) => <option key={k.etiket} value={k.etiket}>{k.ad}</option>)}</select>
  </label>
);

// Sıra değiştirme, silme ve ekleme her iki listede ortaktır.
function ListeFormu<T>({ anahtar, ilk, yeni, ekleYazisi, satir, yap, ek }: {
  anahtar: string; ilk: T[]; yeni: () => T; ekleYazisi: string; yap: Yap;
  satir: (x: T, degis: (p: Partial<T>) => void) => React.ReactNode; ek?: (doldur: (l: T[]) => void) => React.ReactNode;
}) {
  const [liste, setListe] = useState<(T & { _: string })[]>(() => ilk.map((x) => ({ ...x, _: crypto.randomUUID() })));
  const tasi = (i: number, yon: number) => setListe((l) => { const s = [...l]; [s[i], s[i + yon]] = [s[i + yon], s[i]]; return s; });
  return (
    <div className="liste-formu">
      {liste.length === 0 && ek?.((l) => setListe(l.map((x) => ({ ...x, _: crypto.randomUUID() }))))}
      {liste.map((x, i) => (
        <fieldset key={x._}>
          <legend>{i + 1}. sıra</legend>
          {satir(x, (p) => setListe((l) => l.map((y) => (y._ === x._ ? { ...y, ...p } : y))))}
          <div className="liste-dugmeler">
            <button type="button" className="ince" disabled={i === 0} onClick={() => tasi(i, -1)}>↑ Yukarı</button>
            <button type="button" className="ince" disabled={i === liste.length - 1} onClick={() => tasi(i, 1)}>↓ Aşağı</button>
            <button type="button" className="hata" onClick={() => setListe((l) => l.filter((y) => y._ !== x._))}>Sil</button>
          </div>
        </fieldset>
      ))}
      <button type="button" className="ince" onClick={() => setListe((l) => [...l, { ...yeni(), _: crypto.randomUUID() }])}>+ {ekleYazisi}</button>
      <button type="button" className="buton" onClick={() => yap(sb().from("ayarlar").upsert({ anahtar, deger: JSON.stringify(liste.map(({ _, ...x }) => x)) }))}>Kaydet</button>
    </div>
  );
}

export function YuvarlakPanel({ anahtar, ustMu, yap }: { anahtar: string; ustMu: boolean; yap: Yap }) {
  const veri = useVeri();
  if (!veri) return <p className="yukleniyor">Yükleniyor…</p>;
  const hazirlar = veri.kategoriler.filter((k) => k.aktif && (ustMu ? k.ust : k.menude && !k.ust)).map((k) => ({ ad: k.ad, gorsel: k.gorsel, kategori: k.etiket }));
  return <ListeFormu<Yuvarlak> anahtar={anahtar} ilk={listeOku<Yuvarlak>(veri.ayar[anahtar])} yeni={() => ({ ad: "", gorsel: "", kategori: "tum" })} ekleYazisi="Yeni yuvarlak ekle" yap={yap}
    ek={(doldur) => <><p className="kucuk">Liste boşken sitede kategorileriniz görünür. Onları buraya alıp değiştirebilir veya sıfırdan ekleyebilirsiniz.</p><button type="button" className="ince" onClick={() => doldur(hazirlar)}>Şu an görünenleri listeye al</button></>}
    satir={(x, degis) => <>
      {x.gorsel && <img className="daire-onizleme" src={x.gorsel} alt="" />}
      <GorselSec baslik="Resim yükle" olcu={ustMu ? "Ölçü: 600 × 600 piksel (kare). Telefonda yuvarlak, bilgisayarda üstte kemer içinde görünür; çiçek ortada, kenarlarda biraz boşluk olsun." : "Ölçü: 600 × 600 piksel (kare). Yuvarlak içinde görünür, köşeler kesilir."} deger={x.gorsel} sec={(gorsel) => degis({ gorsel })} />
      <label>Altındaki yazı<input maxLength={30} value={x.ad} onChange={(e) => degis({ ad: e.target.value })} /></label>
      <Kategoriler deger={x.kategori} sec={(kategori) => degis({ kategori })} liste={veri.kategoriler} />
    </>} />;
}

export function OneriPanel({ yap }: { yap: Yap }) {
  const veri = useVeri();
  if (!veri) return <p className="yukleniyor">Yükleniyor…</p>;
  return <ListeFormu<Oneri> anahtar="oneri_liste" ilk={listeOku<Oneri>(veri.ayar.oneri_liste)} yeni={() => ({ gorsel: "", x: 50, y: 75, urun: "" })} ekleYazisi="Yeni görsel ekle" yap={yap}
    satir={(x, degis) => <>
      <GorselSec baslik="Görsel yükle" olcu="Ölçü: 900 × 1200 piksel (dik)." deger={x.gorsel} sec={(gorsel) => degis({ gorsel })} />
      {x.gorsel && <>
        <p className="kucuk">Yuvarlak noktanın duracağı yere resmin üzerinde dokunun.</p>
        <div className="nokta-sec" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); degis({ x: Math.round(((e.clientX - r.left) / r.width) * 100), y: Math.round(((e.clientY - r.top) / r.height) * 100) }); }}>
          <img src={x.gorsel} alt="" /><span className="oneri-nokta" style={{ left: `${x.x}%`, top: `${x.y}%` }} />
        </div>
      </>}
      <label>Noktaya dokununca önerilecek ürün
        <select value={x.urun} onChange={(e) => degis({ urun: e.target.value })}><option value="">Ürün seçin</option>{veri.urunler.map((u) => <option key={u.kod} value={u.kod}>{u.ad}</option>)}</select>
      </label>
    </>} />;
}

export function VideoPanel({ yap }: { yap: Yap }) {
  const veri = useVeri();
  return veri ? <VideoFormu ayar={veri.ayar} kategoriler={veri.kategoriler} yap={yap} /> : <p className="yukleniyor">Yükleniyor…</p>;
}

function VideoFormu({ ayar, kategoriler, yap }: { ayar: Record<string, string>; kategoriler: Kategori[]; yap: Yap }) {
  const [v, setV] = useState({ video_dosya: ayar.video_dosya ?? "", video_baslik: ayar.video_baslik ?? "", video_metin: ayar.video_metin ?? "", video_dugme: ayar.video_dugme ?? "", video_kategori: ayar.video_kategori || "tum", video_sira: ayar.video_sira || "2" });
  const [bekliyor, setBekliyor] = useState(false);
  const degis = (p: Partial<typeof v>) => setV((o) => ({ ...o, ...p }));
  async function yukle(d: File) {
    if (d.size > 20 * 1024 * 1024) return alert("Dosya 20 MB'den büyük. Daha kısa bir video seçin (10-15 saniye yeterli).");
    // iPhone'un .mov dosyası diğer telefonlarda da açılsın diye video/mp4 olarak saklanır.
    const tur = d.type === "image/gif" ? "image/gif" : "video/mp4";
    const yol = `site/${crypto.randomUUID()}.${tur === "image/gif" ? "gif" : "mp4"}`;
    setBekliyor(true);
    const { error } = await sb().storage.from("urun-gorselleri").upload(yol, d, { contentType: tur });
    setBekliyor(false);
    if (error) return alert("Yüklenemedi. MP4, MOV veya GIF seçip tekrar deneyin.");
    degis({ video_dosya: sb().storage.from("urun-gorselleri").getPublicUrl(yol).data.publicUrl });
  }
  return (
    <div className="liste-formu">
      {v.video_dosya && (v.video_dosya.endsWith(".gif") ? <img className="video-onizleme" src={v.video_dosya} alt="" /> : <video className="video-onizleme" src={v.video_dosya} autoPlay muted loop playsInline />)}
      <small className="olcu">Ölçü: 1280 × 720 piksel (yatay video veya GIF), 10-15 saniye.</small>
      <label>{bekliyor ? "Yükleniyor, bekleyin…" : "Video veya GIF yükle (en fazla 20 MB)"}
        <input type="file" accept="video/mp4,video/quicktime,image/gif" disabled={bekliyor} onChange={(e) => { const d = e.target.files?.[0]; e.target.value = ""; if (d) yukle(d); }} />
      </label>
      {v.video_dosya && <button type="button" className="hata" onClick={() => degis({ video_dosya: "" })}>Videoyu kaldır</button>}
      <label>Başlık (boş bırakılabilir)<input maxLength={100} value={v.video_baslik} onChange={(e) => degis({ video_baslik: e.target.value })} /></label>
      <label>Yazı (boş bırakılabilir)<textarea rows={3} maxLength={400} value={v.video_metin} onChange={(e) => degis({ video_metin: e.target.value })} /></label>
      <label>Düğme yazısı (boşsa düğme görünmez)<input maxLength={40} value={v.video_dugme} onChange={(e) => degis({ video_dugme: e.target.value })} /></label>
      <Kategoriler deger={v.video_kategori} sec={(video_kategori) => degis({ video_kategori })} liste={kategoriler} />
      <label>Sitede nerede dursun
        <select value={v.video_sira} onChange={(e) => degis({ video_sira: e.target.value })}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}. ürün sırasından sonra</option>)}</select>
      </label>
      <button type="button" className="buton" onClick={() => yap(sb().from("ayarlar").upsert(Object.entries(v).map(([anahtar, deger]) => ({ anahtar, deger: deger.trim() }))))}>Kaydet</button>
    </div>
  );
}
