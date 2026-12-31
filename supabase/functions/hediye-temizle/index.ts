// Süresi dolan QR hediye dosyalarını siler. Girişsiz çağrılabilir: yalnızca veritabanının
// "silinebilir" dediği dosyaları siler, dışarıdan bilgi almaz ve dosya adı döndürmez.
import { createClient } from "npm:@supabase/supabase-js@2";

Deno.serve(async () => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data, error } = await db.rpc("hediye_temizlenecekler");
  if (error) return new Response("hata", { status: 500 });
  const adlar = (data ?? []) as string[];
  if (adlar.length) await db.storage.from("hediye-medya").remove(adlar);
  return new Response(JSON.stringify({ silinen: adlar.length }), { headers: { "Content-Type": "application/json" } });
});
