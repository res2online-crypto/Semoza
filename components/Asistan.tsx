"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Urun } from "../lib/veri";
import { useKatalog } from "../lib/katalog";
import { sorular } from "../lib/bilgi";
import { sayfaBolumleri } from "../lib/site";
import { tl } from "../lib/arama";
import { fiyati } from "../lib/urun";
import { cevapBul } from "./Bilgi";
import Cizim from "./Cicek";

// Hazır seçenekli yardım asistanı. Yapay zekâ servisi bağlı DEĞİLDİR.
type Secenek = { yazi: string; is: () => void };
type Mesaj = { ben?: boolean; metin: string; urunler?: Urun[] };

const OZEL_GUNLER: [string, (u: Urun) => boolean][] = [
  ["🎂 Doğum günü", (u) => u.etiketler.some((e) => ["kutu", "vazo", "tasarim"].includes(e))],
  ["❤️ Sevgi / yıl dönümü", (u) => u.etiketler.includes("gul")],
  ["🎉 Açılış / kutlama", (u) => u.tip === "celenk" || u.tip === "ferforje"],
  ["🌿 Geçmiş olsun", (u) => u.etiketler.some((e) => ["mevsim", "vazo"].includes(e))],
  ["🏡 Yeni ev / tebrik", (u) => u.etiketler.some((e) => ["orkide", "tasarim"].includes(e))],
];
const BUTCELER: [string, number, number][] = [["1.000 TL altı", 0, 999], ["1.000 – 2.000 TL", 1000, 2000], ["2.000 TL üstü", 2001, Infinity], ["Fark etmez", 0, Infinity]];

export default function Asistan({ yuksek, onUrun, onTakip, onListe, onSayfa }: {
  yuksek: boolean; onUrun: (u: Urun) => void; onTakip: () => void; onListe: (etiket: string) => void; onSayfa: (sayfa: string) => void;
}) {
  const k = useKatalog();
  const { ayar } = k;
  const [acik, setAcik] = useState(false);
  const [mesajlar, setMesajlar] = useState<Mesaj[]>([]);
  const [adim, setAdim] = useState<{ tur: "ana" } | { tur: "gun" } | { tur: "butce"; gun: number } | { tur: "konu"; secenekler: Secenek[] }>({ tur: "ana" });
  const son = useRef<HTMLDivElement>(null);

  // Destek sayfasındaki düğme de asistanı açar.
  useEffect(() => {
    const ac = () => setAcik(true);
    window.addEventListener("semoza-asistan", ac);
    return () => window.removeEventListener("semoza-asistan", ac);
  }, []);
  useEffect(() => {
    if (!acik) return;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [acik]);
  useEffect(() => { if (mesajlar.length) son.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [mesajlar]);

  const kapat = () => setAcik(false);
  const git = (is: () => void) => () => { kapat(); is(); };
  const yaz = (soru: string, cevap: string, secenekler: Secenek[] = [], urunler?: Urun[]) => {
    setMesajlar((m) => [...m, { ben: true, metin: soru }, { metin: cevap, urunler }]);
    setAdim({ tur: "konu", secenekler });
  };
  const bastan = () => { setMesajlar([]); setAdim({ tur: "ana" }); };

  const iletisim: Secenek[] = [
    ...(ayar.sirket_telefon ? [{ yazi: "📞 Bizi arayın", is: () => { window.location.href = `tel:${ayar.sirket_telefon}`; } }] : []),
    ...(ayar.sirket_whatsapp ? [{ yazi: "💬 WhatsApp'tan yazın", is: () => { window.open(`https://wa.me/${ayar.sirket_whatsapp.replace(/\D/g, "").replace(/^0/, "90")}`, "_blank"); } }] : []),
  ];
  const doksanVar = k.dilimler.some((d) => d.grup === "doksan");

  const anaSecenekler: Secenek[] = [
    { yazi: "💐 Hediye / çiçek seçmeme yardım et", is: () => { setMesajlar((m) => [...m, { ben: true, metin: "Çiçek seçmeme yardım et" }, { metin: "Seve seve. Hangi gün için arıyorsunuz?" }]); setAdim({ tur: "gun" }); } },
    { yazi: "⚡ 90 dakikada teslimat", is: () => doksanVar
      ? yaz("90 dakikada teslimat", "Uygun ürün ve mahallelerde, gün içinde 90 dakikada teslim ediyoruz. Ürün sayfasında mahallenizi seçince uygunsa ⚡ saati görünür. Teslimat ücretsizdir.", [],
        k.urunler.filter((u) => u.doksan_dk && u.stok > 0).slice(0, 4))
      : yaz("90 dakikada teslimat", "90 dakikada teslimat şu an kapalı. Aynı gün ya da ileri tarihli saat aralığı seçebilirsiniz.") },
    { yazi: "📦 Siparişimle ilgili yardım", is: () => yaz("Siparişimle ilgili yardım", "Sipariş numaranız ve telefonunuzla siparişinizin durumunu görebilirsiniz. İptal için hazırlık başlamadan bize ulaşın.",
      [{ yazi: "🔎 Siparişimi takip et", is: git(onTakip) }, { yazi: "↩️ İptal ve iade koşulları", is: git(() => onSayfa("iade")) }, ...iletisim]) },
    { yazi: "🎁 Kampanya ve indirimler", is: () => {
      const indirimli = k.urunler.filter((u) => u.indirimli && u.stok > 0).slice(0, 4);
      yaz("Kampanya ve indirimler", indirimli.length ? "Şu an indirimde olan ürünler:" : "Şu an indirimli ürün yok. Üye olursanız alışverişlerinizden puan kazanırsınız.",
        indirimli.length ? [{ yazi: "Tüm kampanyalar ›", is: git(() => onListe("kampanya")) }] : [], indirimli);
    } },
    { yazi: "💳 Ödeme sorunları", is: () => yaz("Ödeme", "Kartla ödeme henüz açık değil; sitemiz şu an deneme yayınında. Sizden kart bilgisi istenmez.", iletisim) },
  ];

  const secenekler: Secenek[] =
    adim.tur === "ana" ? anaSecenekler
    : adim.tur === "gun" ? OZEL_GUNLER.map(([ad], i) => ({ yazi: ad, is: () => { setMesajlar((m) => [...m, { ben: true, metin: ad }, { metin: "Bütçeniz ne kadar?" }]); setAdim({ tur: "butce", gun: i }); } }))
    : adim.tur === "butce" ? BUTCELER.map(([ad, alt, ust]) => ({ yazi: ad, is: () => {
      const uygun = k.urunler.filter((u) => u.stok > 0 && OZEL_GUNLER[adim.gun][1](u));
      const butceli = uygun.filter((u) => fiyati(u) >= alt && fiyati(u) <= ust);
      const liste = (butceli.length ? butceli : uygun.length ? uygun : k.urunler.filter((u) => u.stok > 0)).slice(0, 4);
      yaz(ad, butceli.length ? "Bunları önerebilirim:" : "Tam bu aralıkta bulamadım, şunlara bakabilirsiniz:", [], liste);
    } }))
    : adim.secenekler;

  function sor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const s = String(new FormData(form).get("soru")).trim();
    if (!s) return;
    const sss = k.sayfalar.find((x) => x.slug === "sss");
    yaz(s, cevapBul(s, sss ? sayfaBolumleri(sss.icerik) : sorular), iletisim);
    form.reset();
  }

  if (!acik) return (
    <button className={yuksek ? "asistan-ac yuksek" : "asistan-ac"} onClick={() => setAcik(true)} aria-label="Semoza Asistan'ı aç"><span aria-hidden="true">💬</span></button>
  );

  return (
    <div className="asistan" role="dialog" aria-modal="true" aria-label="Semoza Asistan">
      <header>
        <span className="asistan-simge" aria-hidden="true">🌸</span>
        <div><b>Semoza Asistan</b><small>Çevrimiçi · otomatik yardım</small></div>
        <button onClick={bastan} aria-label="Baştan başla">↻</button>
        <button onClick={kapat} aria-label="Kapat">✕</button>
      </header>
      <div className="asistan-govde" aria-live="polite">
        <p className="balon">Merhaba, ben Semoza Asistan 🌸<br />Size nasıl yardımcı olabilirim?</p>
        {mesajlar.map((m, i) => (
          <div key={i} className={m.ben ? "satir ben" : "satir"}>
            <p className="balon">{m.metin}</p>
            {m.urunler && m.urunler.length > 0 && <div className="asistan-urunler">{m.urunler.map((u) => (
              <button key={u.kod} onClick={git(() => onUrun(u))}>
                {u.fotograflar[0] ? <img src={u.fotograflar[0]} alt="" /> : <span><Cizim kap={u.kap} renk={u.renk} /></span>}
                <b>{u.ad}</b><small>{tl(fiyati(u))}</small>
              </button>
            ))}</div>}
          </div>
        ))}
        <div className="asistan-secenekler">
          {secenekler.map((s) => <button key={s.yazi} onClick={s.is}>{s.yazi}</button>)}
          {adim.tur !== "ana" && <button className="geri" onClick={() => setAdim({ tur: "ana" })}>‹ Ana seçenekler</button>}
        </div>
        <div ref={son} />
      </div>
      <form onSubmit={sor}>
        <input name="soru" maxLength={200} placeholder="Sorunuzu yazın" aria-label="Sorunuz" autoComplete="off" />
        <button aria-label="Gönder">➤</button>
      </form>
    </div>
  );
}
