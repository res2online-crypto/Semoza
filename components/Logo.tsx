"use client";
import { useKatalog } from "../lib/katalog";

// Panelden yüklenen logo görseli; yoksa yaprak simgesi ve yazı.
// "magaza": müşterinin gördüğü yerler. Yönetim paneli eski logoyu korur.
export default function Logo({ simge = true, magaza = false }: { simge?: boolean; magaza?: boolean }) {
  const { ayar } = useKatalog();
  if (ayar.logo_gorsel) return <img className="logo-gorsel" src={ayar.logo_gorsel} alt={ayar.logo_yazi} />;
  if (ayar.logo_yazi === "Dizayn Çiçek") return <img className="logo-marka" src={magaza ? "/logo-magaza.png" : "/logo-dc2.png"} alt="Dizayn Çiçek" />;
  return (
    <>
      {simge && (
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
          <path d="M17 31C5 26 3 14 6 4c10 2 15 12 11 27z" fill="var(--yesil)" />
          <path d="M19 29c-1-9 3-16 11-17 1 9-3 16-11 17z" fill="#4f8a66" />
        </svg>
      )}
      {ayar.logo_yazi}
    </>
  );
}
