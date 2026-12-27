"use client";
import { useState, type FormEvent } from "react";
import { bilgiSayfalari, sorular } from "../lib/bilgi";
import { sadelestir } from "../lib/arama";
import { useKatalog } from "../lib/katalog";

// Hazır cevaplı yardım asistanı. Yapay zekâ servisi bağlı DEĞİLDİR.
export function cevapBul(soru: string) {
  const kelimeler = sadelestir(soru).split(/[^a-z0-9]+/).filter((k) => k.length > 2);
  let en = { puan: 0, cevap: "" };
  for (const [s, c] of sorular) {
    const baslik = sadelestir(s), tum = sadelestir(c);
    const puan = kelimeler.reduce((t, k) => { const kok = k.slice(0, 5); return t + (baslik.includes(kok) ? 2 : tum.includes(kok) ? 1 : 0); }, 0);
    if (puan > en.puan) en = { puan, cevap: c };
  }
  return en.puan >= 2 ? en.cevap : "Bu soruya hazır cevabım yok. Lütfen bizi arayın veya WhatsApp'tan yazın.";
}

function Destek() {
  const { ayar } = useKatalog();
  const [konusma, setKonusma] = useState<[string, string][]>([]);
  function sor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const s = String(new FormData(form).get("soru")).trim();
    if (s) setKonusma((k) => [...k, [s, cevapBul(s)]]);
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
  const s = bilgiSayfalari[sayfa];
  return (
    <section className="kap hesap bilgi">
      <h1>{sayfa === "iletisim" ? "İletişim ve destek" : s?.baslik ?? "Sayfa bulunamadı"}</h1>
      {sayfa === "iletisim" && <Destek />}
      {s?.taslak && <p className="form-bilgi">TASLAK: Bu metin avukat onayından geçmedi ve henüz geçerli değildir.</p>}
      {s?.bolumler.map(([b, m]) => sayfa === "sss"
        ? <details key={b}><summary>{b}</summary><p>{m}</p></details>
        : <div key={b}><h2>{b}</h2><p>{m}</p></div>)}
    </section>
  );
}
