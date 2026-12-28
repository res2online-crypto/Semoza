// Bekleyen bildirimleri telefonlara gönderir. Girişsiz çağrılabilir: yalnızca kuyrukta bekleyeni gönderir,
// dışarıdan içerik almaz. GET, telefonun abone olurken kullandığı AÇIK anahtarı döndürür.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const cevap = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (istek) => {
  if (istek.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  let { data: a } = await db.from("bildirim_sistemi").select("acik,gizli").eq("id", 1).maybeSingle();
  if (!a?.acik) {
    const k = webpush.generateVAPIDKeys();
    await db.from("bildirim_sistemi").update({ acik: k.publicKey, gizli: k.privateKey }).eq("id", 1).is("acik", null);
    ({ data: a } = await db.from("bildirim_sistemi").select("acik,gizli").eq("id", 1).maybeSingle());
  }
  if (!a?.acik) return cevap({ hata: "Hazır değil" }, 503);
  if (istek.method === "GET") return cevap({ anahtar: a.acik });

  webpush.setVapidDetails("https://semoza.res2online.workers.dev", a.acik, a.gizli!);
  const dun = new Date(Date.now() - 86400000).toISOString();
  const { data: bekleyen } = await db.from("bildirimler").update({ gonderildi: new Date().toISOString() })
    .is("gonderildi", null).gt("olusturma", dun).select("kullanici_id,uygulama,baslik,govde,url");
  let giden = 0;
  for (const b of bekleyen ?? []) {
    const sorgu = db.from("bildirim_abonelikleri").select("endpoint,p256dh,auth").eq("uygulama", b.uygulama).eq("aktif", true);
    // Sahibi olmayan satır kampanyadır: izin veren herkese (üye veya misafir) gider.
    const { data: abone } = await (b.kullanici_id ? sorgu.eq("kullanici_id", b.kullanici_id) : sorgu.eq("kampanya", true)).limit(1000);
    await Promise.all((abone ?? []).map(async (x) => {
      try {
        await webpush.sendNotification({ endpoint: x.endpoint, keys: { p256dh: x.p256dh, auth: x.auth } },
          JSON.stringify({ baslik: b.baslik, govde: b.govde, url: b.url }), { TTL: 86400, urgency: "high" });
        giden++;
      } catch (e) {
        const kod = (e as { statusCode?: number }).statusCode;
        if (kod === 404 || kod === 410) await db.from("bildirim_abonelikleri").update({ aktif: false }).eq("endpoint", x.endpoint);
        else console.error("gonderilemedi", kod);
      }
    }));
  }
  return cevap({ giden });
});
