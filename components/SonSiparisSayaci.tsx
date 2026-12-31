"use client";
import { useEffect, useState } from "react";
import type { Urun } from "../lib/veri";
import { sonSiparisKalan, type Kurallar, type Mahalle } from "../lib/teslimat";

// Aynı gün teslimat için kalan süre, saniye saniye.
export default function SonSiparisSayaci({ urun, mahalle, k }: { urun: Urun; mahalle: Mahalle; k: Kurallar }) {
  const [an, setAn] = useState(() => new Date());
  useEffect(() => { const z = setInterval(() => setAn(new Date()), 1000); return () => clearInterval(z); }, []);
  const s = sonSiparisKalan(urun, mahalle, k, an);
  if (!s) return <p className="son-sayac kapali">Bugün için teslimat kapandı; ileri bir gün seçin.</p>;
  const iki = (n: number) => String(n).padStart(2, "0");
  return (
    <p className="son-sayac" role="timer">
      <span>Bugün teslimat için son sipariş <b>{s.saat}</b></span>
      <strong aria-label="Kalan süre">{iki(Math.floor(s.kalan / 3600))}:{iki(Math.floor(s.kalan / 60) % 60)}:{iki(s.kalan % 60)}</strong>
    </p>
  );
}
