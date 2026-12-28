"use client";
import { useEffect } from "react";
import { sb, onizlemeMi } from "../lib/supabase";
import { panelAdresiMi, kuryeAdresiMi } from "../lib/adres";

// Sayfada oluşan yazılım hatasını kaydeder. Adresin gizli bağlantı kısmı (kurye, onay) gönderilmez.
export default function HataIzle() {
  useEffect(() => {
    if (onizlemeMi() || window.location.hostname === "localhost") return;
    const gorulen = new Set<string>();
    const bildir = (mesaj: string, kaynak: string) => {
      // İnternet kesintisi ve tarayıcı eklentisi kaynaklı gürültü kaydedilmez.
      if (!mesaj || /Script error|Failed to fetch|Load failed|NetworkError|AbortError|ResizeObserver|-extension:/i.test(mesaj + kaynak)) return;
      if (gorulen.has(mesaj) || gorulen.size >= 5) return;
      gorulen.add(mesaj);
      const adres = window.location.pathname + (window.location.hash ? window.location.hash.split("-")[0] : "");
      sb().rpc("hata_bildir", { p_uygulama: panelAdresiMi() ? "panel" : kuryeAdresiMi() ? "kurye" : "magaza", p_mesaj: mesaj, p_kaynak: kaynak, p_adres: adres }).then(() => {}, () => {});
    };
    const hata = (e: ErrorEvent) => bildir(e.message, `${(e.filename ?? "").split("/").pop()?.split(/[?#]/)[0]}:${e.lineno}`);
    const red = (e: PromiseRejectionEvent) => bildir(String(e.reason?.message ?? e.reason), "promise");
    window.addEventListener("error", hata);
    window.addEventListener("unhandledrejection", red);
    return () => { window.removeEventListener("error", hata); window.removeEventListener("unhandledrejection", red); };
  }, []);
  return null;
}
