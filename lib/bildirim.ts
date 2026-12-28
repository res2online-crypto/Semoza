import { sb, hataMesaji } from "./supabase";
import { yerelOku, yerelYaz } from "./yerel";

export type Uygulama = "magaza" | "panel" | "kurye";
export const bildirimDestegi = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const abonelik = async () => (await navigator.serviceWorker.ready).pushManager.getSubscription();

const bayt = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));

export async function bildirimDurumu() {
  const a = await abonelik();
  if (!a || Notification.permission !== "granted") return null;
  const { data } = await sb().rpc("bildirim_durumu", { p_endpoint: a.endpoint });
  return data as { aktif: boolean; kampanya: boolean } | null;
}

// Başarılıysa boş yazı, değilse kullanıcıya gösterilecek sebep döner. İzin penceresi için dokunuştan hemen sonra çağrılmalı.
export async function bildirimAc(uygulama: Uygulama, kampanya: boolean): Promise<string> {
  if ((await Notification.requestPermission()) !== "granted") return "Bildirim izni verilmedi. Telefonun Ayarlar > Bildirimler bölümünden izin verebilirsiniz.";
  try {
    let a = await abonelik();
    if (!a) {
      const { data, error } = await sb().functions.invoke("bildirim", { method: "GET" });
      if (error || !data?.anahtar) return "Bildirim sunucusuna ulaşılamadı. Tekrar deneyin.";
      a = await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bayt(data.anahtar) });
    }
    yerelYaz(`semoza-bildirim-kapali-${uygulama}`, false);
    const j = a.toJSON();
    const { error } = await sb().rpc("bildirim_kaydet", { p_endpoint: a.endpoint, p_p256dh: j.keys!.p256dh, p_auth: j.keys!.auth, p_uygulama: uygulama, p_kampanya: kampanya });
    if (!error && uygulama === "magaza") yerelYaz("semoza-bildirim-kampanya", kampanya);
    return error ? (error.code === "P0001" ? error.message : hataMesaji(error)) : "";
  } catch { return "Bu telefonda bildirim açılamadı."; }
}

// Çıkışta veya kapatınca bu telefona bildirim gitmez.
export async function bildirimKapat() {
  try {
    if (!("serviceWorker" in navigator) || !(await navigator.serviceWorker.getRegistration())) return;
    const a = await abonelik();
    if (a) await sb().rpc("bildirim_kapat", { p_endpoint: a.endpoint });
  } catch { /* çıkışı engellemez */ }
}

// Kullanıcı ayardan kendisi kapattıysa otomatik açılmaz.
export async function bildirimElleKapat(uygulama: Uygulama) {
  yerelYaz(`semoza-bildirim-kapali-${uygulama}`, true);
  await bildirimKapat();
}

// İzin daha önce verildiyse sessizce yeniden bağlar (giriş, çıkış veya üyelikten sonra).
export async function bildirimYenile(uygulama: Uygulama) {
  if (!bildirimDestegi() || Notification.permission !== "granted" || yerelOku(`semoza-bildirim-kapali-${uygulama}`, false)) return;
  if (!(await navigator.serviceWorker.getRegistration()) || !(await abonelik())) return;
  const d = await bildirimDurumu();
  await bildirimAc(uygulama, d?.kampanya ?? yerelOku("semoza-bildirim-kampanya", false));
}
