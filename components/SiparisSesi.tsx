"use client";
import { useEffect, useRef, useState } from "react";
import { sb } from "../lib/supabase";
import { yerelOku, yerelYaz } from "../lib/yerel";

// Panel açıkken yeni sipariş gelince sesle uyarır. Telefon sesi ancak bir dokunuştan sonra çalabildiği için düğmeyle açılır.
export default function SiparisSesi() {
  const [acik, setAcik] = useState(false);
  const [yeni, setYeni] = useState("");
  const ses = useRef<AudioContext | null>(null);
  const son = useRef<string | null>(null);
  function cal() {
    const c = ses.current;
    if (!c) return;
    c.resume();
    [0, 0.25, 0.5].forEach((t, i) => {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = [880, 1175, 1568][i];
      g.gain.setValueAtTime(0.25, c.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + t + 0.22);
      o.connect(g).connect(c.destination);
      o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.23);
    });
  }
  const hazirla = () => { ses.current ??= new AudioContext(); };
  useEffect(() => {
    if (!yerelOku("semoza-ses", false)) return;
    setAcik(true);
    document.addEventListener("pointerdown", hazirla, { once: true });
    return () => document.removeEventListener("pointerdown", hazirla);
  }, []);
  useEffect(() => {
    const bak = async () => {
      const { data, error } = await sb().from("siparisler").select("no,olusturma").order("olusturma", { ascending: false }).limit(1);
      if (error) return;
      const s = (data as { no: string; olusturma: string }[] | null)?.[0];
      const zaman = s?.olusturma ?? "";
      if (son.current !== null && zaman > son.current) { setYeni(s!.no); if (yerelOku("semoza-ses", false)) cal(); }
      son.current = zaman;
    };
    bak();
    const z = setInterval(bak, 20000);
    return () => clearInterval(z);
  }, []);
  const degistir = () => {
    yerelYaz("semoza-ses", !acik); setAcik(!acik);
    if (!acik) { hazirla(); cal(); }
  };
  return (
    <>
      <button className={acik ? "yp-dugme" : "yp-dugme bos"} aria-pressed={acik} onClick={degistir}>🔔 Sipariş sesi: {acik ? "AÇIK" : "KAPALI"}</button>
      {yeni && <p className="yp-uyari" role="status"><b>Yeni sipariş geldi: {yeni}</b> <button className="ince" onClick={() => setYeni("")}>Tamam</button></p>}
    </>
  );
}
