import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Bu anahtar "herkese açık" türdendir; verileri veritabanındaki RLS kuralları korur.
// Gizli (service_role / secret) anahtar ASLA koda yazılmaz.
const ADRES = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://fgctwkgdhjmrfxgnmwvu.supabase.co";
const ANAHTAR = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_o42zISU6c-BKW9xlCCt9ag_xWlidmHE";

let istemci: SupabaseClient | null = null;
export const sb = () => (istemci ??= createClient(ADRES, ANAHTAR));

export async function acikGirisler(): Promise<("google" | "apple")[]> {
  try {
    const d = await (await fetch(`${ADRES}/auth/v1/settings`, { headers: { apikey: ANAHTAR } })).json();
    return (["google", "apple"] as const).filter((p) => d?.external?.[p] === true);
  } catch { return []; }
}

export const onizlemeMi = () => typeof window !== "undefined" && Boolean((window as { __onizleme?: boolean }).__onizleme);

export function hataMesaji(e: { message?: string } | null | undefined): string {
  const m = (e?.message ?? "").toLowerCase();
  if (m.includes("invalid login")) return "E-posta veya şifre hatalı.";
  if (m.includes("not confirmed")) return "Önce e-postanıza gelen onay bağlantısına dokunun.";
  if (m.includes("already registered")) return "Bu e-posta ile zaten üyelik var.";
  if (m.includes("password")) return "Şifre en az 8 karakter olmalı ve öncekinden farklı olmalı.";
  if (m.includes("not authorized")) return "Deneme döneminde bu adrese e-posta gönderilemiyor.";
  if (m.includes("rate limit") || m.includes("security purposes")) return "Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin.";
  if (m.includes("fetch")) return "Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin.";
  return "İşlem tamamlanamadı. Lütfen tekrar deneyin.";
}
