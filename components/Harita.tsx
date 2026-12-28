"use client";
import { useEffect, useRef } from "react";
import type { Map as LHarita, CircleMarker } from "leaflet";

export type Nokta = { lat: number; lng: number };
const GAZIANTEP: Nokta = { lat: 37.0662, lng: 37.3833 };

// Ücretsiz OpenStreetMap haritası. onSec verilirse dokunarak nokta işaretlenir.
export default function Harita({ hedef, kurye, onSec }: { hedef?: Nokta | null; kurye?: Nokta | null; onSec?: (n: Nokta) => void }) {
  const kutu = useRef<HTMLDivElement>(null);
  const harita = useRef<LHarita | null>(null);
  const isaretler = useRef<CircleMarker[]>([]);
  const sec = useRef(onSec); sec.current = onSec;
  const guncel = useRef({ hedef, kurye }); guncel.current = { hedef, kurye };

  async function ciz() {
    const L = (await import("leaflet")).default;
    const h = harita.current;
    if (!h) return;
    isaretler.current.forEach((m) => m.remove());
    const koy = (n: Nokta, renk: string, ad: string) => L.circleMarker([n.lat, n.lng], { radius: 10, color: "#fff", weight: 3, fillColor: renk, fillOpacity: 1 }).bindTooltip(ad).addTo(h);
    const { hedef: t, kurye: k } = guncel.current;
    isaretler.current = [t && koy(t, "#c2233b", "Teslimat adresi"), k && koy(k, "#13854b", "Kurye")].filter(Boolean) as CircleMarker[];
    if (k) h.panTo([k.lat, k.lng]);
  }

  useEffect(() => {
    let iptal = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (iptal || !kutu.current) return;
      const m = guncel.current.kurye ?? guncel.current.hedef ?? GAZIANTEP;
      harita.current = L.map(kutu.current).setView([m.lat, m.lng], 13);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(harita.current);
      harita.current.on("click", (e) => sec.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
      ciz();
    })();
    return () => { iptal = true; harita.current?.remove(); harita.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { ciz(); }, [hedef?.lat, hedef?.lng, kurye?.lat, kurye?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={kutu} className="harita" />;
}
