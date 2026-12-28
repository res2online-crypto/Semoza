"use client";
import { useEffect, useState } from "react";
import { sb, hataMesaji, onizlemeMi } from "../lib/supabase";
import { tl } from "../lib/arama";
import { yerelOku, yerelYaz } from "../lib/yerel";

type Kazanc = { kod: string; tip: "yuzde" | "tutar"; deger: number; min_tutar: number };

// Ziyaretçiye bir kez "Bizi nereden gördünüz?" diye sorar ve seçtiği reklamın indirimini saklar.
export default function ReklamSorusu() {
  const [secenekler, setSecenekler] = useState<string[]>([]);
  const [kazanc, setKazanc] = useState<Kazanc | null>(null);
  const [hata, setHata] = useState("");

  useEffect(() => {
    if (onizlemeMi() || yerelOku("semoza-reklam", null)) return;
    const z = setTimeout(() => sb().rpc("reklam_secenekleri").then(({ data }) => Array.isArray(data) && setSecenekler(data.filter((x) => typeof x === "string"))), 1500);
    return () => clearTimeout(z);
  }, []);
  if (!secenekler.length) return null;

  async function sec(ad: string) {
    const { data, error } = await sb().rpc("reklam_sec", { p_kaynak: ad });
    if (error) return setHata(error.code === "P0001" ? error.message : hataMesaji(error));
    const k = data as Kazanc;
    yerelYaz("semoza-reklam", { kod: k.kod });
    setKazanc(k);
  }
  const kapat = () => { if (!kazanc) yerelYaz("semoza-reklam", { gecti: true }); setSecenekler([]); };

  return (
    <div className="pencere-arka">
      <div className="pencere" role="dialog" aria-modal="true" aria-label="Bizi nereden gördünüz?">
        {kazanc ? (<>
          <h2>🎉 {kazanc.tip === "yuzde" ? `%${kazanc.deger}` : tl(kazanc.deger)} indirim kazandınız</h2>
          <p>Kodunuz <b>{kazanc.kod}</b>. Sipariş adımında kendiliğinden uygulanır.{kazanc.min_tutar > 0 && ` En az ${tl(kazanc.min_tutar)} alışverişte geçerlidir.`}</p>
          <button className="buton sepete" onClick={kapat}>Alışverişe başla</button>
        </>) : (<>
          <h2>Bizi nereden gördünüz?</h2>
          <p className="kucuk">Seçin, size özel indiriminiz tanımlansın.</p>
          {secenekler.map((s) => <button key={s} className="ince sepete" onClick={() => sec(s)}>{s}</button>)}
          {hata && <p className="hata" role="status">{hata}</p>}
          <button className="gec" onClick={kapat}>Şimdi değil</button>
        </>)}
      </div>
    </div>
  );
}
