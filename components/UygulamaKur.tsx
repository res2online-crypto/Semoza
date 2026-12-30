"use client";
import { useEffect, useState } from "react";
import { yerelOku, yerelYaz } from "../lib/yerel";

type Kurulum = Event & { prompt: () => void };

// Telefondan girene "uygulama gibi ekleyin" kartı. Eklenmişse veya kapatılmışsa görünmez.
export default function UygulamaKur() {
  const [tur, setTur] = useState<"" | "ios" | "diger">("");
  const [kurulum, setKurulum] = useState<Kurulum | null>(null);
  useEffect(() => {
    const kurulu = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
    if (kurulu || !window.matchMedia("(pointer: coarse)").matches || yerelOku("semoza-kurma-kapali", false)) return;
    setTur(/iPhone|iPad/.test(navigator.userAgent) ? "ios" : "diger");
    const al = () => setKurulum((window as unknown as { __kurulum?: Kurulum }).__kurulum ?? null);
    al();
    window.addEventListener("kurulum-hazir", al);
    return () => window.removeEventListener("kurulum-hazir", al);
  }, []);
  if (!tur) return null;
  const kapat = () => { yerelYaz("semoza-kurma-kapali", true); setTur(""); };
  return (
    <div className="kap"><div className="sepet-hatirlatma uygulama-kur">
      <span><b>Dizayn Çiçek uygulamasını ekleyin.</b>{" "}
        {kurulum ? <button className="ince" onClick={() => { kurulum.prompt(); kapat(); }}>Ana ekrana ekle</button>
          : tur === "ios" ? "Safari’de Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokunun."
          : "Tarayıcı menüsünden “Ana ekrana ekle”yi seçin."}
      </span>
      <button aria-label="Kapat" onClick={kapat}>✕</button>
    </div></div>
  );
}
