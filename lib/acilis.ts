import { yerelYaz } from "./yerel";

export type AcilisAyari = { acik: boolean; dosya: string; video: boolean; sure: number; renk: string; yazi: string };
export const varsayilanYazi = "Sevdiklerinize aynı gün çiçek";

export function acilisAyari(a: Record<string, string>): AcilisAyari {
  const dosya = /^https:\/\//.test(a.acilis_dosya ?? "") ? a.acilis_dosya : "";
  return {
    acik: a.acilis_acik !== "kapali", dosya, video: /\.(mp4|mov)$/i.test(dosya),
    sure: Math.min(8, Math.max(1.5, Number(a.acilis_sure) || 2.5)),
    renk: /^#[0-9a-f]{6}$/i.test(a.acilis_renk ?? "") ? a.acilis_renk : "",
    yazi: a.acilis_yazi || varsayilanYazi,
  };
}

// Açılış, veriler gelmeden göründüğü için ayar telefonda saklanır; değişiklik bir sonraki açılışta görünür.
export function acilisSakla(a: Record<string, string>) {
  const x = acilisAyari(a);
  yerelYaz("semoza-acilis-ayar", x);
  if (x.dosya) fetch(x.dosya).catch(() => {});
}
