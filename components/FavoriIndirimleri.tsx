"use client";
import { useEffect, useState } from "react";
import { sb, onizlemeMi } from "../lib/supabase";
import { tl } from "../lib/arama";
import { fiyati } from "../lib/urun";
import type { Urun } from "../lib/veri";

// Favoriye eklendiği günden bu yana ucuzlayan ürünler (yalnızca site içinde gösterilir).
export default function FavoriIndirimleri({ uyeId, urunler, onUrun }: { uyeId?: string; urunler: Urun[]; onUrun: (u: Urun) => void }) {
  const [eski, setEski] = useState<{ urun_kodu: string; fiyat: number | null }[]>([]);
  useEffect(() => {
    if (!uyeId || onizlemeMi()) return setEski([]);
    sb().from("favoriler").select("urun_kodu,fiyat").then(({ data }) => setEski(data ?? []));
  }, [uyeId]);
  const inen = eski.flatMap((f) => {
    const u = urunler.find((x) => x.kod === f.urun_kodu);
    return u && f.fiyat && fiyati(u) < f.fiyat ? [{ u, once: f.fiyat }] : [];
  });
  if (!inen.length) return null;
  return (
    <div className="kap hesap">
      {inen.map(({ u, once }) => <button key={u.kod} className="ince sepete" onClick={() => onUrun(u)}>🔔 İndirime girdi: {u.ad} <s>{tl(once)}</s> {tl(fiyati(u))}</button>)}
    </div>
  );
}
