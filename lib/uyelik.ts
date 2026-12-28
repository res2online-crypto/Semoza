"use client";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { sb, onizlemeMi } from "./supabase";

// Oturum ve favoriler. Üye değilse favoriler yalnızca açık sayfada tutulur;
// giriş yapınca hesaba aktarılır.
export function useUyelik(onSifreYenile: () => void, onHata: (m: string) => void) {
  const [uye, setUye] = useState<User | null>(null);
  const [yenileme, setYenileme] = useState(false);
  const [oturumHazir, setOturumHazir] = useState(false);
  const [favoriler, setFavoriler] = useState<string[]>([]);

  useEffect(() => {
    if (onizlemeMi()) return;
    const { data } = sb().auth.onAuthStateChange((olay, oturum) => {
      setUye(oturum?.user ?? null);
      setOturumHazir(true);
      if (olay === "PASSWORD_RECOVERY") { setYenileme(true); onSifreYenile(); }
      if (olay === "SIGNED_OUT") setFavoriler([]);
    });
    return () => data.subscription.unsubscribe();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const id = uye?.id;
  useEffect(() => {
    if (!id) return;
    (async () => {
      if (favoriler.length) await sb().from("favoriler").upsert(favoriler.map((urun_kodu) => ({ kullanici_id: id, urun_kodu })), { ignoreDuplicates: true });
      const { data } = await sb().from("favoriler").select("urun_kodu");
      if (data) setFavoriler(data.map((x) => x.urun_kodu as string));
    })();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function favoriDegistir(kod: string) {
    const vardi = favoriler.includes(kod);
    const uygula = (ekle: boolean) => setFavoriler((f) => (ekle ? [...new Set([...f, kod])] : f.filter((k) => k !== kod)));
    uygula(!vardi);
    if (!id) return;
    const { error } = vardi
      ? await sb().from("favoriler").delete().eq("urun_kodu", kod)
      : await sb().from("favoriler").insert({ urun_kodu: kod });
    if (error) { uygula(vardi); onHata("Favori kaydedilemedi."); }
  }

  return { uye, oturumHazir, yenileme, yenilemeBitti: () => setYenileme(false), favoriler, favoriDegistir };
}
