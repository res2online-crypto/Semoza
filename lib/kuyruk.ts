import { sb } from "./supabase";

// İnternet yokken çekilen teslim fotoğrafı telefonda (IndexedDB) bekler, bağlantı gelince gönderilir.
type Bekleyen = { token: string; dosya: Blob; tur: string };

function ac() {
  return new Promise<IDBDatabase>((ok, hata) => {
    const r = indexedDB.open("semoza-kurye", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("teslim", { keyPath: "token" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => hata(r.error);
  });
}
async function islem<T>(mod: IDBTransactionMode, is: (s: IDBObjectStore) => IDBRequest<T>) {
  const db = await ac();
  return new Promise<T>((ok, hata) => {
    const t = db.transaction("teslim", mod);
    const r = is(t.objectStore("teslim"));
    t.oncomplete = () => { db.close(); ok(r.result); };
    t.onerror = () => { db.close(); hata(t.error); };
  });
}
export const bekleyenEkle = (b: Bekleyen) => islem("readwrite", (s) => s.put(b));
export const bekleyenler = () => islem<Bekleyen[]>("readonly", (s) => s.getAll()).catch(() => [] as Bekleyen[]);

export type GonderSonucu = "tamam" | "baglanti" | string;
export async function teslimGonder({ token, dosya, tur }: Bekleyen): Promise<GonderSonucu> {
  const uz = ({ "image/png": "png", "image/webp": "webp", "image/heic": "heic" } as Record<string, string>)[tur] ?? "jpg";
  const yol = `${crypto.randomUUID()}.${uz}`;
  try {
    const yukleme = await sb().storage.from("teslim-fotograflari").upload(yol, dosya, { contentType: tur });
    if (yukleme.error) return "baglanti";
    const { error } = await sb().rpc("kurye_teslim", { p_token: token, p_foto: yol });
    if (error) return error.code === "P0001" ? error.message : "baglanti";
    return "tamam";
  } catch { return "baglanti"; }
}

let calisiyor = false;
// Bekleyenleri sırayla gönderir; görev kapanmışsa (P0001) kuyruktan çıkarır. Kalan sayıyı döndürür.
export async function kuyruguBosalt() {
  if (calisiyor) return (await bekleyenler()).length;
  calisiyor = true;
  try {
    for (const b of await bekleyenler()) if ((await teslimGonder(b)) !== "baglanti") await islem("readwrite", (s) => s.delete(b.token));
    return (await bekleyenler()).length;
  } finally { calisiyor = false; }
}
