"use client";
import { useState, type FormEvent } from "react";
import { bilgiSayfalari, sorular } from "../lib/bilgi";
import { sadelestir } from "../lib/arama";
import { useKatalog } from "../lib/katalog";
import { sayfaBolumleri, type Sayfa } from "../lib/site";

const kisaAdlar: Record<string, string> = { sss: "Sıkça sorulan sorular", teslimat: "Teslimat koşulları", iade: "İptal ve iade", gizlilik: "Gizlilik ve KVKK", cerez: "Çerez politikası", satis: "Mesafeli satış sözleşmesi", onbilgi: "Ön bilgilendirme", kosullar: "Kullanım şartları" };

// Sayfa altındaki bağlantılar: hazır sayfalar ve panelden eklenenler
export function altSayfalar(sayfalar: Sayfa[]): [string, string][] {
  const ek = sayfalar.filter((s) => !(s.slug in bilgiSayfalari));
  return [["iletisim", "İletişim ve destek"], ...ek.map((s): [string, string] => [s.slug, s.baslik]),
    ...Object.keys(bilgiSayfalari).map((k): [string, string] => [k, sayfalar.find((s) => s.slug === k)?.baslik ?? kisaAdlar[k]])];
}

// Hazır cevaplı yardım asistanı. Yapay zekâ servisi bağlı DEĞİLDİR.
export function cevapBul(soru: string, liste: [string, string][] = sorular) {
  const kelimeler = sadelestir(soru).split(/[^a-z0-9]+/).filter((k) => k.length > 2);
  let en = { puan: 0, cevap: "" };
  for (const [s, c] of liste) {
    const baslik = sadelestir(s), tum = sadelestir(c);
    const puan = kelimeler.reduce((t, k) => { const kok = k.slice(0, 5); return t + (baslik.includes(kok) ? 2 : tum.includes(kok) ? 1 : 0); }, 0);
    if (puan > en.puan) en = { puan, cevap: c };
  }
  return en.puan >= 2 ? en.cevap : "Bu soruya hazır cevabım yok. Lütfen bizi arayın veya WhatsApp'tan yazın.";
}

function Destek() {
  const { ayar, sayfalar } = useKatalog();
  const sss = sayfalar.find((x) => x.slug === "sss");
  const [konusma, setKonusma] = useState<[string, string][]>([]);
  function sor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const s = String(new FormData(form).get("soru")).trim();
    if (s) setKonusma((k) => [...k, [s, cevapBul(s, sss ? sayfaBolumleri(sss.icerik) : sorular)]]);
    form.reset();
  }
  return (
    <>
      <p>Semoza · Şahinbey, Gaziantep</p>
      {ayar.sirket_telefon || ayar.sirket_whatsapp ? (
        <p className="dugmeler">
          {ayar.sirket_telefon && <a className="ince" href={`tel:${ayar.sirket_telefon}`}>Ara</a>}
          {ayar.sirket_whatsapp && <a className="ince" href={`https://wa.me/${ayar.sirket_whatsapp.replace(/\D/g, "").replace(/^0/, "90")}`} target="_blank" rel="noreferrer">WhatsApp</a>}
        </p>
      ) : <p>Telefon ve WhatsApp numarası yakında eklenecek.</p>}
      <h2>Yardım asistanı</h2>
      <p className="kucuk">Sık sorulan konularda hazır cevap verir.</p>
      {konusma.map(([s, c], i) => <div key={i}><p className="soru">{s}</p><p className="form-bilgi">{c}</p></div>)}
      <form onSubmit={sor}>
        <label>Sorunuz<input name="soru" maxLength={200} placeholder="Örn. aynı gün teslimat var mı?" /></label>
        <button className="buton">Sor</button>
      </form>
    </>
  );
}

export default function Bilgi({ sayfa }: { sayfa: string }) {
  const { sayfalar, hazir } = useKatalog();
  const ozel = sayfalar.find((x) => x.slug === sayfa);
  const s = ozel ? { baslik: ozel.baslik, taslak: ozel.taslak, bolumler: sayfaBolumleri(ozel.icerik) } : bilgiSayfalari[sayfa];
  return (
    <section className="kap hesap bilgi">
      <h1>{sayfa === "iletisim" ? "İletişim ve destek" : s?.baslik ?? (hazir ? "Sayfa bulunamadı" : "Yükleniyor…")}</h1>
      {sayfa === "iletisim" && <Destek />}
      {s?.taslak && <p className="form-bilgi">TASLAK: Bu metin avukat onayından geçmedi ve henüz geçerli değildir.</p>}
      {s?.bolumler.map(([b, m], i) => sayfa === "sss"
        ? <details key={i}><summary>{b || m}</summary><p className="satirli">{m}</p></details>
        : <div key={i}>{b && <h2>{b}</h2>}<p className="satirli">{m}</p></div>)}
    </section>
  );
}
