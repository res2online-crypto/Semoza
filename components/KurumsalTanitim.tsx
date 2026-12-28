"use client";
import { useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";

// Kurumsal sayfasının görsel bölümü: tanıtım, "sizi arayalım" formu, hizmet kartları ve yardım kutusu.
export function KurumsalUst() {
  const [bilgi, setBilgi] = useState("");
  const [tamam, setTamam] = useState(false);
  const [bekliyor, setBekliyor] = useState(false);

  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBekliyor(true); setBilgi("");
    const { error } = await sb().rpc("kurumsal_mesaj_birak", { p: Object.fromEntries(new FormData(form)) });
    setBekliyor(false); setTamam(!error);
    if (error) return setBilgi(error.code === "P0001" ? error.message : hataMesaji(error));
    form.reset(); setBilgi("Talebiniz bize ulaştı. Sizi arayacağız.");
  }

  return (
    <>
      <div className="kr-afis">
        <h2>Kurumunuza özel çiçek ve hediye hizmeti</h2>
        <p>Açılıştan personel kutlamasına, toplu teslimattan özel tasarıma kadar yanınızdayız. Formu doldurun, sizi arayalım.</p>
        <Cizim />
      </div>
      <form onSubmit={gonder}>
        <label>Adınız soyadınız<input name="ad" required minLength={2} maxLength={80} autoComplete="name" placeholder="Adınız soyadınız" /></label>
        <label>Telefon numaranız<input name="telefon" type="tel" required minLength={10} maxLength={20} autoComplete="tel" placeholder="05xx xxx xx xx" /></label>
        <label>Şirket e-postası<input name="eposta" type="email" required maxLength={120} autoComplete="email" placeholder="ad@firmaniz.com" /></label>
        <label>İstek veya önerileriniz<textarea name="mesaj" rows={4} maxLength={500} placeholder="Ne için, kaç adet, hangi tarih?" /></label>
        <button className="buton sepete" disabled={bekliyor}>{bekliyor ? "Gönderiliyor…" : "Gönder"}</button>
        {bilgi && <p className={tamam ? "form-bilgi" : "hata"} role="status">{bilgi}</p>}
        <p className="kucuk">Deneme sürümü: gerçek bilgi yazmayın.</p>
      </form>
    </>
  );
}

const kartlar = [
  ["kirmizi", "Etkinlik ve açılışlar", "Açılış, toplantı, terfi ve organizasyonlarınız için çelenk, ferforje ve masa aranjmanları hazırlıyoruz.",
    <path key="a" d="M12 3a6 6 0 1 1 0 12 6 6 0 0 1 0-12Zm0 3.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5ZM8.500 14 7 21l5-2.500L17 21l-1.500-7" />],
  ["yesil", "Müşteri ve iş ortağı hediyeleri", "İş ortaklarınıza ve müşterilerinize, notunuzla birlikte Gaziantep içinde adresine teslim hediyeler gönderin.",
    <path key="b" d="M4 9h16v4H4zM5.500 13h13v8h-13zM12 9v12M12 9C10 4 5 4 6.500 7.500 7.500 9 12 9 12 9Zm0 0c2-5 7-5 5.500-1.500C16.500 9 12 9 12 9Z" />],
  ["mavi", "Personel kutlamaları", "Doğum günü, yeni iş, emeklilik gibi günlerde çalışanlarınızı mutlu edin. Liste verin, tek tek teslim edelim.",
    <path key="c" d="M8 4h8v6a4 4 0 0 1-8 0V4ZM8 6H4c0 4 2 5 4 5m8-5h4c0 4-2 5-4 5m-4 3v4m-4 3h8l-1-3H9l-1 3Z" />],
] as const;

export function KurumsalAlt({ onYardim }: { onYardim: () => void }) {
  return (
    <>
      {kartlar.map(([renk, baslik, metin, cizgi]) => (
        <div className={`kr-kart ${renk}`} key={baslik}>
          <i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">{cizgi}</svg></i>
          <h3>{baslik}</h3>
          <p>{metin}</p>
        </div>
      ))}
      <div className="kr-yardim">
        <h3>🎧 Aklınıza takılan bir şey mi var?</h3>
        <p>Sipariş, fiyat veya teslimatla ilgili sorularınız için bize ulaşın.</p>
        <button type="button" className="buton" onClick={onYardim}>Bize ulaşın</button>
      </div>
    </>
  );
}

function Cizim() {
  const kutu = (x: number, y: number, w: number, h: number, renk: string, serit: string) => (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="6" fill={renk} />
      <rect x={x - 5} y={y} width={w + 10} height={h * 0.22} rx="5" fill={renk} />
      <rect x={x + w / 2 - 7} y={y} width="14" height={h} fill={serit} />
      <path d={`M${x + w / 2} ${y}c-10-30-48-34-38-12 6 12 38 12 38 12Zm0 0c10-30 48-34 38-12-6 12-38 12-38 12Z`} fill={serit} />
    </g>
  );
  const cicek = (x: number, y: number, renk: string, r: number) => (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx="0" cy={-r} r={r * 0.85} fill={renk} transform={`rotate(${a})`} />)}
      <circle r={r * 0.6} fill="#ffd34d" />
    </g>
  );
  return (
    <svg viewBox="0 0 320 190" role="img" aria-label="Hediye kutuları ve çiçekler">
      <ellipse cx="160" cy="176" rx="145" ry="12" fill="#cdebd9" />
      <path d="M62 120C40 90 48 62 56 50M70 120c2-34 16-52 30-60M250 130c6-40 26-58 34-68" stroke="#2f9e63" strokeWidth="4" fill="none" />
      {cicek(56, 46, "#ff6f91", 13)}{cicek(101, 57, "#b06ee8", 11)}{cicek(285, 58, "#ff8a3d", 13)}
      {kutu(112, 74, 100, 102, "#ffb72b", "#f0622f")}
      {kutu(46, 116, 76, 60, "#13a05c", "#d8f5e4")}
      {kutu(204, 122, 66, 54, "#ff6f91", "#ffe0e8")}
    </svg>
  );
}
