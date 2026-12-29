"use client";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { sb, onizlemeMi } from "./supabase";

// Kurumsal hesap: kurumsal üye ol ile açılan ya da firma kaydı olan hesap. Yöneticiler kısıtlanmaz.
export function useKurumsalHesap(uye: User | null) {
  const [durum, setDurum] = useState<{ id: string; firma: string | null } | null>(null);
  const id = uye?.id, beyan = uye?.user_metadata?.hesap_turu === "kurumsal";
  useEffect(() => {
    if (!id || onizlemeMi()) return;
    Promise.all([sb().rpc("yonetici_mi"), sb().from("kurumsal_firmalar").select("firma").eq("kullanici_id", id).maybeSingle()])
      .then(([y, f]) => setDurum(y.data ? null : beyan || f.data ? { id, firma: (f.data?.firma as string) ?? "" } : null));
  }, [id, beyan]);
  const gecerli = durum && durum.id === id ? durum : null;
  return { kurumsal: Boolean(gecerli), firma: gecerli?.firma ?? "" };
}
