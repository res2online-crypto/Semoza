"use client";
import { useEffect, useState } from "react";
import { yerelOku, yerelYaz } from "../lib/yerel";
import { izle, izlemeBaslat, kimlikler } from "../lib/izle";

// Çerez onayı ve reklam takibi. Takip kimliği girilmemişse hiçbir şey görünmez.
export default function Izleme({ ayar, sayfa, urun, gizle }: { ayar: Record<string, string>; sayfa: string; urun?: { kod: string; fiyat: number }; gizle: boolean }) {
  const k = kimlikler(ayar);
  const var_ = Boolean(k.ga4 || k.meta || k.tiktok);
  const [onay, setOnay] = useState<string | null>(null);
  useEffect(() => { setOnay(yerelOku<string>("semoza-cerez", "")); }, []);
  // Şifre yenileme ve takip bağlantıları gizli kod taşıdığı için bu sayfalarda takip başlamaz.
  const guvenli = !["takip", "kurye", "yonetim", "yazdir"].includes(sayfa) && !(typeof location !== "undefined" && /token|type=/.test(location.hash + location.search));
  useEffect(() => {
    if (!var_ || onay !== "evet" || !guvenli) return;
    izlemeBaslat(k);
    izle("sayfa", { sayfa });
    if (urun) izle("urun", { urun: urun.kod, tutar: urun.fiyat });
  }, [var_, onay, sayfa, urun?.kod]); // eslint-disable-line react-hooks/exhaustive-deps
  const sec = (x: string) => { yerelYaz("semoza-cerez", x); setOnay(x); };
  if (!var_ || onay !== "" || gizle) return null;
  return (
    <div className="cerez-serit" role="dialog" aria-label="Çerez tercihi">
      <p>Reklamlarımızı ölçmek için Google, Meta ve TikTok çerezleri kullanmak istiyoruz. Ayrıntı: Çerez politikası.</p>
      <div><button className="ince" onClick={() => sec("hayir")}>Reddet</button><button className="ince" onClick={() => sec("evet")}>Kabul et</button></div>
    </div>
  );
}
