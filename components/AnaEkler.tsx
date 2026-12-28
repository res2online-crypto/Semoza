"use client";
import { useEffect, useState } from "react";
import { sb, onizlemeMi } from "../lib/supabase";
import { yerelOku, yerelYaz } from "../lib/yerel";

type Yorum = { id: number; urun_kodu: string; ad: string; puan: number; metin: string };

// Ürünlerin onaylı yorumlarını bir kez okur (puana göre sıralama ve anasayfa için).
export function useYorumlar() {
  const [liste, setListe] = useState<Yorum[]>([]);
  useEffect(() => {
    if (onizlemeMi()) return;
    sb().from("yorumlar").select("id,urun_kodu,ad,puan,metin").eq("onay", true).order("olusturma", { ascending: false }).limit(500)
      .then(({ data }) => setListe((data as Yorum[]) ?? []));
  }, []);
  return liste;
}

export function MusteriYorumlari({ urunAdi, onUrun }: { urunAdi: (kod: string) => string | undefined; onUrun: (kod: string) => void }) {
  const liste = useYorumlar().filter((y) => y.metin && y.puan >= 4 && urunAdi(y.urun_kodu)).slice(0, 4);
  if (!liste.length) return null;
  return (
    <div className="kap">
      <h2>Müşteri yorumları</h2>
      {liste.map((y) => (
        <button className="panel-satir yorum-kart" key={y.id} onClick={() => onUrun(y.urun_kodu)}>
          <span className="yildiz">{"★".repeat(y.puan)}{"☆".repeat(5 - y.puan)}</span>
          <span>{y.metin}</span>
          <small>{y.ad} · {urunAdi(y.urun_kodu)}</small>
        </button>
      ))}
    </div>
  );
}

// Açılır duyuru penceresi: aynı duyuru aynı kişiye bir kez gösterilir.
export function Duyuru({ baslik, metin }: { baslik?: string; metin?: string }) {
  const [acik, setAcik] = useState(false);
  const imza = `${baslik ?? ""}|${metin ?? ""}`;
  useEffect(() => { setAcik(!onizlemeMi() && Boolean(baslik) && yerelOku("semoza-duyuru", "") !== imza); }, [imza, baslik]);
  if (!acik) return null;
  return (
    <div className="pencere-arka duyuru-arka">
      <div className="pencere" role="dialog" aria-modal="true" aria-label={baslik}>
        <h2>{baslik}</h2>
        {metin && <p className="satirli">{metin}</p>}
        <button className="buton sepete" onClick={() => { yerelYaz("semoza-duyuru", imza); setAcik(false); }}>Tamam</button>
      </div>
    </div>
  );
}
