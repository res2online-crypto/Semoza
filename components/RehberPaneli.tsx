"use client";
import { useState, type FormEvent } from "react";
import { sb } from "../lib/supabase";
import { useKatalog } from "../lib/katalog";
import { blogKonulari, hazirYazilar, useYazilar, type Yazi } from "../lib/rehber";
import { slugla } from "../lib/urun";
import { AyarFormu, Gorsel } from "./SiteDuzenle";

type Yap = (is: PromiseLike<{ error: { message: string } | null }>, sonra?: () => void) => Promise<void>;

function YaziFormu({ y, tur, yap, bitti, sluglar }: { y?: Yazi; tur: "rehber" | "blog"; yap: Yap; bitti: () => void; sluglar: string[] }) {
  const { kategoriler } = useKatalog();
  const hazirMi = y && hazirYazilar.some((h) => h.slug === y.slug);
  function kaydet(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const al = (a: string) => String(f.get(a) ?? "").trim();
    const slug = y?.slug ?? slugla(al("baslik")).slice(0, 80);
    if (!slug || (!y && sluglar.includes(slug))) return alert("Farklı bir başlık yazın.");
    yap(sb().from("yazilar").upsert({ slug, baslik: al("baslik"), ozet: al("ozet"), icerik: al("icerik"), gorsel: al("gorsel"), kategori: al("kategori"), konu: al("konu"), sira: Number(al("sira")) || 100, tur, aktif: f.has("aktif") }), bitti);
  }
  return (
    <form onSubmit={kaydet}>
      <label>Başlık<input name="baslik" required maxLength={120} defaultValue={y?.baslik} /></label>
      {tur === "blog" && <label>Konu (üstteki şeritte görünür)<input name="konu" list="blog-konulari" maxLength={60} defaultValue={y?.konu} placeholder="Örneğin: Çiçek Bakımı" /><datalist id="blog-konulari">{blogKonulari.map((k) => <option key={k} value={k} />)}</datalist></label>}
      <label>Kısa açıklama (kartta görünür)<textarea name="ozet" rows={2} maxLength={300} defaultValue={y?.ozet} /></label>
      <label>Yazı<textarea name="icerik" rows={14} maxLength={30000} defaultValue={y?.icerik} /></label>
      <p className="kucuk">Her bölümün ilk satırı alt başlık olur. Bölümler arasında bir boş satır bırakın.</p>
      <Gorsel ad="gorsel" baslik="Kapak fotoğrafı yükle (boşsa çizim görünür)" ilk={y?.gorsel ?? ""} />
      <label>“Uygun çiçekleri gör” düğmesinin kategorisi
        <select name="kategori" defaultValue={y?.kategori ?? ""}>
          <option value="">Düğme gösterilmesin</option>
          {y?.kategori && !kategoriler.some((k) => k.etiket === y.kategori) && <option value={y.kategori}>{y.kategori}</option>}
          {kategoriler.map((k) => <option key={k.etiket} value={k.etiket}>{k.ad}</option>)}
        </select>
      </label>
      <label>Sıra (küçük sayı önde)<input name="sira" type="number" defaultValue={y?.sira ?? 100} /></label>
      <label className="onay"><input type="checkbox" name="aktif" defaultChecked={y?.aktif ?? true} /> Sitede görünsün</label>
      <button className="buton">Kaydet</button>
      {y && <button type="button" className="hata" onClick={() => confirm(hazirMi ? "Değişiklikleriniz silinip hazır yazıya dönülsün mü?" : "Yazı silinsin mi?") && yap(sb().from("yazilar").delete().eq("slug", y.slug), bitti)}>{hazirMi ? "Hazır yazıya dön" : "Yazıyı sil"}</button>}
    </form>
  );
}

export default function RehberPaneli({ yap, tur }: { yap: Yap; tur: "rehber" | "blog" }) {
  const [hepsi, hazir, yukle] = useYazilar();
  const yazilar = hepsi.filter((y) => y.tur === tur);
  const [acik, setAcik] = useState("");
  if (!hazir) return <p className="yukleniyor">Yükleniyor…</p>;
  const bitti = () => { setAcik(""); yukle(); };
  const sluglar = hepsi.map((y) => y.slug);
  return (
    <>
      <p className="kucuk">{tur === "blog" ? "Sitedeki Blog sayfası" : "Sitenin en altındaki “İçerik ve Rehberler” bölümü"} buradan düzenlenir. Başka sitelerin yazı ve fotoğraflarını izinsiz kullanmayın.</p>
      {tur === "blog" && <details className="panel-satir"><summary>Blog sayfasının üst bölümü (başlık, yazı, büyük fotoğraf)</summary><AyarFormu yap={yap} alanlar={[["blog_baslik", "Başlık (boşsa: Semoza Blog)"], ["blog_metin", "Başlığın altındaki yazı", "uzun"], ["blog_kapak", "Büyük fotoğraf yükle (yatay, 1200 × 800)", "gorsel"]]} /></details>}
      <button className="ince" onClick={() => setAcik(acik === "+" ? "" : "+")}>+ Yeni yazı</button>
      {acik === "+" && <YaziFormu tur={tur} yap={yap} bitti={bitti} sluglar={sluglar} />}
      {yazilar.map((y) => (
        <div className="panel-satir" key={y.slug}>
          <button className="panel-baslik" onClick={() => setAcik(acik === y.slug ? "" : y.slug)}>{y.baslik}{y.aktif ? "" : " · gizli"}</button>
          {acik === y.slug && <YaziFormu tur={tur} y={y} yap={yap} bitti={bitti} sluglar={sluglar} />}
        </div>
      ))}
    </>
  );
}
