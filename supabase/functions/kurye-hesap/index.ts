// Kurye hesaplarını yalnızca yönetici açar, şifresini değiştirir, siler.
// Gizli anahtar kodda yazmaz; Supabase bu fonksiyona kendisi verir.
import { createClient } from "npm:@supabase/supabase-js@2";

const UZANTI = "@kurye.semoza.invalid"; // gerçek olmayan adres: e-posta hiç gönderilmez
const izin = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const yanit = (govde: unknown, durum = 200) =>
  new Response(JSON.stringify(govde), { status: durum, headers: { ...izin, "Content-Type": "application/json" } });
const red = (hata: string, durum = 400) => yanit({ hata }, durum);

Deno.serve(async (istek: Request) => {
  if (istek.method === "OPTIONS") return new Response("ok", { headers: izin });
  if (istek.method !== "POST") return red("Geçersiz istek.", 405);
  const adres = Deno.env.get("SUPABASE_URL")!;

  const cagiran = createClient(adres, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: istek.headers.get("Authorization") ?? "" } },
  });
  const { data: yonetici } = await cagiran.rpc("yonetici_mi");
  if (yonetici !== true) return red("Yetkiniz yok.", 403);

  const g = await istek.json().catch(() => ({}));
  const hizmet = createClient(adres, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const sifre = String(g.sifre ?? "");
  const sifreUygun = sifre.length >= 8 && sifre.length <= 72;

  if (g.islem === "ekle") {
    const ad = String(g.ad ?? "").trim();
    const kullanici = String(g.kullanici ?? "");
    if (!ad || ad.length > 60) return red("Kuryenin adını yazın.");
    if (!/^[a-z0-9._-]{3,30}$/.test(kullanici)) return red("Kullanıcı adı en az 3 karakter olmalı; harf ve rakam kullanın.");
    if (!sifreUygun) return red("Şifre en az 8 karakter olmalı.");
    const { data, error } = await hizmet.auth.admin.createUser({
      email: kullanici + UZANTI, password: sifre, email_confirm: true, user_metadata: { ad_soyad: ad },
    });
    if (error) return red(/already|exists/i.test(error.message) ? "Bu kullanıcı adı alınmış." : "Hesap açılamadı. Farklı bir şifre deneyin.");
    const { error: kayit } = await hizmet.from("kuryeler").insert({
      kullanici_id: data.user.id, ad, telefon: String(g.telefon ?? "").trim().slice(0, 20), kullanici_adi: kullanici,
    });
    if (kayit) {
      await hizmet.auth.admin.deleteUser(data.user.id);
      return red("Kurye kaydedilemedi.");
    }
    return yanit({ tamam: true });
  }

  // Şifre ve silme yalnızca bu panelden açılmış kurye hesaplarında: başka üyelere (yöneticiye) dokunulamaz.
  if (g.islem !== "sifre" && g.islem !== "sil") return red("Geçersiz istek.");
  const id = String(g.id ?? "");
  const { data: kurye } = await hizmet.from("kuryeler").select("kullanici_id").eq("kullanici_id", id).maybeSingle();
  if (!kurye) return red("Kurye bulunamadı.");
  const { data: hesap } = await hizmet.auth.admin.getUserById(id);
  if (!hesap?.user?.email?.endsWith(UZANTI)) return red("Bu hesap panelden açılmamış.");

  if (g.islem === "sifre") {
    if (!sifreUygun) return red("Şifre en az 8 karakter olmalı.");
    const { error } = await hizmet.auth.admin.updateUserById(id, { password: sifre });
    return error ? red("Şifre değiştirilemedi. Farklı bir şifre deneyin.") : yanit({ tamam: true });
  }
  const { error } = await hizmet.auth.admin.deleteUser(id);
  return error ? red("Kurye silinemedi.") : yanit({ tamam: true });
});
