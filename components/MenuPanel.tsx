"use client";
import { useState } from "react";
import { sb } from "../lib/supabase";
import { GorselSec } from "./AnaEklerPanel";
import { gorselBoylari, menuOku, type MenuAyar, type MenuGorsel } from "../lib/menu";
import type { Kategori } from "../lib/site";

// Kayıttan hemen önce güncel hali okunur; başka yerde yapılan değişiklik ezilmez.
export async function menuDegistir(degis: (m: MenuAyar) => void) {
  const { data, error } = await sb().from("ayarlar").select("deger").eq("anahtar", "menu_agaci").maybeSingle();
  if (error) return { error };
  const m = menuOku(data?.deger), onceki = JSON.stringify(m);
  degis(m);
  // Değişiklik yoksa yazılmaz: ayar yetkisi olmayan personel de kategori düzenleyebilsin.
  if (JSON.stringify(m) === onceki) return { error: null };
  return sb().from("ayarlar").upsert({ anahtar: "menu_agaci", deger: JSON.stringify(m) });
}

const bos = (): MenuGorsel => ({ gorsel: "", baslik: "", dugme: "", kategori: "" });

// Ana kategorinin açılır menüsünde sağda duran iki görsel.
export function MenuGorselleri({ etiket, menu, kategoriler, kaydet }: {
  etiket: string; menu: MenuAyar; kategoriler: Kategori[]; kaydet: (is: PromiseLike<{ error: { message: string } | null }>) => void;
}) {
  const [liste, setListe] = useState<MenuGorsel[]>(() => [0, 1].map((i) => ({ ...bos(), ...menu.gorsel[etiket]?.[i] })));
  const [boy, setBoy] = useState(menu.boy[etiket] in gorselBoylari ? menu.boy[etiket] : "dikey");
  const degis = (i: number, v: Partial<MenuGorsel>) => setListe((l) => l.map((x, j) => (j === i ? { ...x, ...v } : x)));
  return (
    <fieldset>
      <legend>Açılır menüdeki görseller (bilgisayar)</legend>
      <label>Görsel şekli
        <select value={boy} onChange={(e) => setBoy(e.target.value)}>{Object.entries(gorselBoylari).map(([k, v]) => <option key={k} value={k}>{v.ad} · {v.olcu}</option>)}</select>
      </label>
      {liste.map((g, i) => (
        <fieldset key={i}>
          <legend>{i + 1}. görsel</legend>
          {g.gorsel && <img className="video-onizleme" src={g.gorsel} alt="" />}
          <GorselSec baslik="Görsel yükle" olcu={`Ölçü: ${gorselBoylari[boy].olcu}. Alt kısmına yazı ve düğme gelir.`} deger={g.gorsel} sec={(gorsel) => degis(i, { gorsel })} />
          <label>Görselin üzerindeki yazı<input maxLength={40} value={g.baslik} onChange={(e) => degis(i, { baslik: e.target.value })} /></label>
          <label>Düğme yazısı (boşsa "Hemen İncele")<input maxLength={24} value={g.dugme} onChange={(e) => degis(i, { dugme: e.target.value })} /></label>
          <label>Dokununca açılacak kategori
            <select value={g.kategori} onChange={(e) => degis(i, { kategori: e.target.value })}>
              <option value="">Bu kategori</option>
              {kategoriler.map((k) => <option key={k.etiket} value={k.etiket}>{k.ad}</option>)}
            </select>
          </label>
          {g.gorsel && <button type="button" className="hata" onClick={() => degis(i, { gorsel: "" })}>Görseli kaldır</button>}
        </fieldset>
      ))}
      <button type="button" className="buton" onClick={() => kaydet(menuDegistir((m) => { m.gorsel[etiket] = liste; m.boy[etiket] = boy; }))}>Görselleri kaydet</button>
    </fieldset>
  );
}
