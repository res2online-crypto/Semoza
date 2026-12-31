"use client";
import { useEffect, useState, type FormEvent } from "react";
import { sb, hataMesaji } from "../lib/supabase";
import Logo from "./Logo";

type Bilgi = { no: string; urunler: string; puanlandi: boolean };

// Teslimattan sonra gönderilen memnuniyet sorusunun açtığı sayfa.
export default function PuanSayfasi({ token }: { token: string }) {
  const [b, setB] = useState<Bilgi | null>(null);
  const [mesaj, setMesaj] = useState("Yükleniyor…");
  const [puan, setPuan] = useState(0);
  const [bitti, setBitti] = useState(false);
  const [hata, setHata] = useState("");
  useEffect(() => {
    sb().rpc("puan_bilgi", { p_token: token }).then(({ data }) => (data ? setB(data as Bilgi) : setMesaj("Bu bağlantının süresi dolmuş.")));
  }, [token]);
  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!puan) return setHata("Önce yıldız seçin.");
    const { error } = await sb().rpc("puan_ver", { p_token: token, p_puan: puan, p_yorum: String(new FormData(e.currentTarget).get("yorum")) });
    if (error) return setHata(error.code === "P0001" ? error.message : hataMesaji(error));
    setBitti(true);
  }
  return (
    <main className="kap onay-sayfa hediye-sayfa">
      <div className="onay-marka"><Logo magaza /></div>
      <div className="hediye-kart puan-davet">
        {!b ? <p>{mesaj}</p> : bitti || b.puanlandi ? (<>
          <h1>Teşekkür ederiz 🌷</h1>
          <p>Değerlendirmeniz bize ulaştı.</p>
        </>) : (
          <form onSubmit={gonder}>
            <h1>Memnun kaldınız mı?</h1>
            <p>Gönderdiğimiz çiçekten ve teslimat deneyiminden memnun kaldınız mı?</p>
            <p><small>{b.urunler} · {b.no}</small></p>
            <p className="yildiz-sec">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n} yıldız`} aria-pressed={n <= puan} onClick={() => { setPuan(n); setHata(""); }}>{n <= puan ? "★" : "☆"}</button>)}</p>
            <label>Eklemek istedikleriniz (isteğe bağlı)<textarea name="yorum" rows={3} maxLength={300} /></label>
            <button className="buton sepete">Puanımı gönder</button>
            {hata && <p className="hata" role="status">{hata}</p>}
          </form>
        )}
        <a className="ince sepete" href="/">Siteye git</a>
      </div>
    </main>
  );
}
