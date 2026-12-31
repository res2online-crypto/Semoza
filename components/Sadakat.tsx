"use client";
import { takvimeEkle } from "../lib/takvim";
import { useEffect, useState, type FormEvent } from "react";
import { sb } from "../lib/supabase";

export function Puanlar({ uyeId }: { uyeId: string }) {
  const [seviye, setSeviye] = useState<{ ad: string; yuzde: number; kalan: number; sonraki: string } | null>(null);
  useEffect(() => { sb().rpc("musteri_seviyesi").then(({ data }) => setSeviye(data)); }, [uyeId]);
  const [hareket, setHareket] = useState<{ id: number; puan: number; aciklama: string; olusturma: string; siparis: { no: string } | null }[]>([]);
  const [tumu, setTumu] = useState(false);
  const [kod, setKod] = useState("");
  useEffect(() => {
    sb().from("puan_hareketleri").select("id,puan,aciklama,olusturma,siparis:siparisler(no)").eq("kullanici_id", uyeId).order("olusturma", { ascending: false }).then(({ data }) => setHareket((data as never) ?? []));
    sb().from("profiller").select("davet_kodu").eq("id", uyeId).maybeSingle().then(({ data }) => setKod(data?.davet_kodu ?? ""));
  }, [uyeId]);

  async function davet() {
    const url = `${window.location.origin}/?davet=${kod}#hesap`;
    const metin = `Dizayn Çiçek'e davet kodum: ${kod}`;
    try {
      if (navigator.share) await navigator.share({ text: metin, url });
      else window.open(`https://wa.me/?text=${encodeURIComponent(`${metin} ${url}`)}`, "_blank");
    } catch { /* vazgeçildi */ }
  }

  return (
    <>
      {seviye?.ad && <div className="seviye-kart"><b>{seviye.ad}{seviye.yuzde > 0 && ` · %${seviye.yuzde} indirim`}</b><br /><small>{seviye.sonraki && seviye.kalan > 0 ? `${seviye.sonraki} olmak için ${seviye.kalan} sipariş daha.` : "En yüksek seviyedesiniz."} Puanlarınızın süresi dolmaz.</small></div>}
      <div className="puan-kart">
        <h2>Puanlarım</h2>
        <div><p><small>Dizayn Çiçek Puan</small><b>{hareket.reduce((t, h) => t + h.puan, 0)} Puan</b></p><p><small>TL kazanç</small><b>{hareket.reduce((t, h) => t + h.puan, 0)} TL</b></p></div>
      </div>
      {([["🌷", "Alışverişte puan kazan", "1 puan = 1 TL değerindedir."], ["👛", "Puanını dilediğin gibi kullan", "Sipariş adımında “Puanlarımı kullan” kutusunu işaretlemen yeterli."], ["📦", "Teslimattan sonra yüklenir", "Puanlar sipariş teslim edilince hesabına eklenir."]] as const).map(([i, b, m]) => (
        <div className="bilgi-kart" key={b}><i>{i}</i><p><b>{b}</b><small>{m}</small></p></div>
      ))}
      {hareket.length > 0 && <div className="kart puan-gecmisi">
      <p className="ozet">Kazanılan: <b>{hareket.filter((h) => h.puan > 0).reduce((t, h) => t + h.puan, 0)}</b> · Harcanan / düşülen: <b>{-hareket.filter((h) => h.puan < 0).reduce((t, h) => t + h.puan, 0)}</b></p>
      {(tumu ? hareket : hareket.slice(0, 10)).map((h) => <p key={h.id}><b>{h.puan > 0 ? "+" : ""}{h.puan}</b> · {h.aciklama}<br /><small>{new Date(h.olusturma).toLocaleDateString("tr-TR")}{h.siparis && ` · ${h.siparis.no}`}</small></p>)}
      {hareket.length > 10 && !tumu && <button className="ince" onClick={() => setTumu(true)}>Tümünü göster ({hareket.length})</button>}
      </div>}
      {kod && (<div className="kart davet">
        <h2>Arkadaşını davet et</h2>
        <p>Davet kodunuz: <b className="siparis-no">{kod}</b><br />Arkadaşınızın ilk siparişi teslim edilince ikiniz de puan kazanırsınız.</p>
        <button className="ince" onClick={davet}>Kodu paylaş</button>
      </div>)}
    </>
  );
}

type Gun = { id: number; ad: string; ay: number; gun: number };
export const kalanGun = (g: { ay: number; gun: number }, an = new Date()) => {
  const bugun = new Date(an.getFullYear(), an.getMonth(), an.getDate());
  let t = new Date(an.getFullYear(), g.ay - 1, g.gun);
  if (t < bugun) t = new Date(an.getFullYear() + 1, g.ay - 1, g.gun);
  return Math.round((t.getTime() - bugun.getTime()) / 86400_000);
};

export function OzelGunler({ uyeId }: { uyeId: string }) {
  const [liste, setListe] = useState<Gun[]>([]);
  const yukle = () => sb().from("ozel_gunler").select("*").eq("kullanici_id", uyeId).then(({ data }) => setListe(data ?? []));
  useEffect(() => { yukle(); }, [uyeId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function ekle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const v = new FormData(form);
    const [, ay, gun] = String(v.get("tarih")).split("-").map(Number);
    const { error } = await sb().from("ozel_gunler").insert({ ad: String(v.get("ad")), ay, gun });
    if (!error) { form.reset(); yukle(); }
  }

  return (
    <>
      <h2>Özel günlerim</h2>
      {liste.map((g) => (
        <div className="adres" key={g.id}>
          <p><b>{g.ad}</b> · {g.gun}.{g.ay} · {kalanGun(g)} gün kaldı</p>
          <button onClick={() => takvimeEkle({ ad: g.ad, tarih: new Date(Date.now() + 3 * 3600000 + kalanGun(g) * 86400000).toISOString().slice(0, 10), aciklama: "Dizayn Çiçek hatırlatması: dizayncicek.com", yillik: true })}>Takvime ekle</button>
          <button onClick={async () => { await sb().from("ozel_gunler").delete().eq("id", g.id); yukle(); }}>Sil</button>
        </div>
      ))}
      <form onSubmit={ekle}>
        <label>Gün adı<input name="ad" placeholder="Annemin doğum günü" maxLength={60} required /></label>
        <label>Tarih<input name="tarih" type="date" required /></label>
        <button className="ince">Ekle</button>
      </form>
      <p className="kucuk">Yaklaşınca ana sayfada hatırlatırız.</p>
    </>
  );
}
