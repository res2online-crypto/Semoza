"use client";
import SayfaBasligi from "./SayfaBasligi";
import { bilgiSayfalari, sorular } from "../lib/bilgi";
import { sadelestir } from "../lib/arama";
import { useKatalog } from "../lib/katalog";
import { sayfaBolumleri, type Sayfa } from "../lib/site";
import { DestekFormu } from "./Talepler";

const kisaAdlar: Record<string, string> = { sss: "Sıkça sorulan sorular", teslimat: "Teslimat koşulları", iade: "İptal ve iade", gizlilik: "Gizlilik ve KVKK", cerez: "Çerez politikası", satis: "Mesafeli satış sözleşmesi", onbilgi: "Ön bilgilendirme", kosullar: "Kullanım şartları" };

// Sayfa altındaki bağlantılar: hazır sayfalar ve panelden eklenenler
export function altSayfalar(sayfalar: Sayfa[], iletisim = ""): [string, string][] {
  const ek = sayfalar.filter((s) => !(s.slug in bilgiSayfalari));
  return [["iletisim", iletisim || "İletişim ve destek"], ...ek.map((s): [string, string] => [s.slug, s.baslik]),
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
  const { ayar } = useKatalog();
  return (
    <>
      <div className="kart">
      {ayar.iletisim_adres && <p className="satirli">📍 {ayar.iletisim_adres}</p>}
      {ayar.iletisim_metin && <p className="satirli">{ayar.iletisim_metin}</p>}
      {ayar.sirket_telefon || ayar.sirket_whatsapp ? (
        <p className="dugmeler">
          {ayar.sirket_telefon && <a className="ince esit" href={`tel:${ayar.sirket_telefon}`}>Ara</a>}
          {ayar.sirket_whatsapp && <a className="ince esit" href={`https://wa.me/${ayar.sirket_whatsapp.replace(/\D/g, "").replace(/^0/, "90")}`} target="_blank" rel="noreferrer">WhatsApp</a>}
        </p>
      ) : <p>Telefon ve WhatsApp numarası yakında eklenecek.</p>}
      </div>
      <h2>{ayar.iletisim_form_baslik || "Bize yazın"}</h2>
      <DestekFormu />
      <div className="kart">
        <h2>Yardım asistanı</h2>
        <p className="kucuk">Çiçek seçimi, teslimat ve sipariş sorularında yardımcı olur.</p>
        <button className="buton" onClick={() => window.dispatchEvent(new Event("semoza-asistan"))}>💬 Asistanı aç</button>
      </div>
    </>
  );
}

export default function Bilgi({ sayfa }: { sayfa: string }) {
  const { sayfalar, hazir, ayar } = useKatalog();
  const ozel = sayfalar.find((x) => x.slug === sayfa);
  const s = ozel ? { baslik: ozel.baslik, taslak: ozel.taslak, bolumler: sayfaBolumleri(ozel.icerik) } : bilgiSayfalari[sayfa];
  return (
    <section className="kap hesap bilgi">
      <SayfaBasligi baslik={sayfa === "iletisim" ? ayar.iletisim_baslik || "İletişim ve destek" : s?.baslik ?? (hazir ? "Sayfa bulunamadı" : "Yükleniyor…")} alt={sayfa === "iletisim" ? "Size yardımcı olmaktan mutluluk duyarız." : sayfa === "sss" ? "Merak ettikleriniz burada." : undefined} />
      {sayfa === "iletisim" && <Destek />}
      {s?.taslak && <p className="form-bilgi">TASLAK: Bu metin avukat onayından geçmedi ve henüz geçerli değildir.</p>}
      {s?.bolumler.map(([b, m], i) => sayfa === "sss"
        ? <details key={i}><summary>{b || m}</summary><p className="satirli">{m}</p></details>
        : <div key={i}>{b && <h2>{b}</h2>}<p className="satirli">{m}</p></div>)}
    </section>
  );
}
