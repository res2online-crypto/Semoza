"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

// Arka kamerayla kare kod okur. "dur" doğruyken okumaya ara verir.
export default function Okutucu({ onKod, dur }: { onKod: (kod: string) => void; dur: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const geri = useRef(onKod);
  const bekle = useRef(dur);
  geri.current = onKod;
  bekle.current = dur;
  const [hata, setHata] = useState("");

  useEffect(() => {
    let akis: MediaStream | undefined;
    let zaman: ReturnType<typeof setInterval> | undefined;
    let kapandi = false;
    const tuval = document.createElement("canvas");
    (async () => {
      try {
        akis = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      } catch {
        return setHata("Kamera açılamadı. Safari'de kamera iznini verin veya kodu elle yazın.");
      }
      if (kapandi || !video.current) return akis.getTracks().forEach((t) => t.stop());
      video.current.srcObject = akis;
      video.current.play().catch(() => {});
      zaman = setInterval(() => {
        const v = video.current;
        if (bekle.current || !v?.videoWidth) return;
        const oran = Math.min(1, 640 / v.videoWidth);
        tuval.width = v.videoWidth * oran;
        tuval.height = v.videoHeight * oran;
        const c = tuval.getContext("2d", { willReadFrequently: true })!;
        c.drawImage(v, 0, 0, tuval.width, tuval.height);
        const resim = c.getImageData(0, 0, tuval.width, tuval.height);
        const kod = jsQR(resim.data, resim.width, resim.height)?.data;
        if (kod) geri.current(kod);
      }, 200);
    })();
    return () => { kapandi = true; clearInterval(zaman); akis?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return hata ? <p className="hata">{hata}</p> : <video ref={video} className="okutucu" playsInline muted />;
}
