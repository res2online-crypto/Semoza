import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
const r = await build({ stdin: { contents: 'export * from "./lib/arama"; export * from "./lib/veri"; export * from "./lib/filtre"; export * from "./lib/urun"; export * from "./lib/teslimat"; export * from "./lib/bilgi"; export * from "./lib/menu"; export * from "./lib/metin";', resolveDir: ".", loader: "ts" }, bundle: true, format: "esm", write: false });
const m = await import("data:text/javascript;base64," + Buffer.from(r.outputFiles[0].text).toString("base64"));
assert(m.eslesir("Kırmızı Gül Buketi", "GUL"));
assert(m.eslesir("Kırmızı Gül Buketi", "kirmizi buket"));
assert(m.eslesir("Çift Dallı Beyaz Orkide", "ÇİFT orkıde"));
assert(!m.eslesir("Mor Orkide", "papatya"));
const kodlar = m.urunler.map((u) => u.kod);
assert.equal(new Set(kodlar).size, kodlar.length, "ürün kodları benzersiz olmalı");
assert(m.urunler.every((u) => !u.indirimli || u.indirimli < u.fiyat));
assert(m.urunler.every((u) => u.slug === m.slugla(u.ad) || u.kod === "SMZ-0013"), "adresler ürün adına uymalı");
assert(m.bolumler.every((b) => m.urunler.some((u) => u.etiketler.includes(b.etiket))));
assert(m.kategoriler.every((k) => m.bolumler.some((b) => b.etiket === k.etiket)), "kategori hedefi var olmalı");
const f = (x) => m.filtrele(m.urunler, { ...m.bosFiltre, ...x });
const artan = f({ sirala: "ucuz" }).map(m.gecerliFiyat);
assert.deepEqual(artan, [...artan].sort((a, b) => a - b), "ucuzdan pahalıya");
assert(f({ indirimli: true }).every((u) => u.indirimli));
assert(f({ tur: "Orkide" }).every((u) => u.tur === "Orkide") && f({ tur: "Orkide" }).length === 2);
assert.equal(["a", "b", "c"].reduce((t, fiyat) => t + f({ fiyat }).length, 0), m.urunler.length, "her ürün bir fiyat aralığında");
assert.equal(f({ sirala: "coksatan" })[0].etiketler.includes("coksatan"), true);

// Teslimat kuralları (saatler Gaziantep, UTC+3)
const d = (kod, grup, bas, bit) => ({ kod, grup, bas, bit, aktif: true });
const k = { kapali: ["2027-01-01"], ayar: { son_siparis: "16:00", hazirlik_dk: "60", gun_sayisi: "60" },
  dilimler: [d("Y1", "yakin", "09:00", "12:00"), d("Y2", "yakin", "12:00", "15:00"), d("Y3", "yakin", "15:00", "17:00"), d("U1", "uzak", "09:00", "18:00"), d("C1", "celenk", "11:00", "13:00"), d("D90", "doksan", "09:00", "18:00")] };
const yakin = { bolge: "yakin", doksan_dk: true }, uzak = { bolge: "uzak", doksan_dk: false };
const gul = m.urunler[0], celenk = m.urunler.find((u) => u.tip === "celenk");
const kod = (tarih, an, urun = gul, mah = yakin) => m.uygunDilimler(tarih, urun, mah, k, new Date(an + "+03:00")).map((x) => x.kod).join();
assert.equal(kod("2026-12-28", "2026-12-28T08:00:00"), "Y1,Y2,Y3");
assert.equal(kod("2026-12-28", "2026-12-28T10:00:00"), "D90,Y1,Y2,Y3");
assert.equal(kod("2026-12-28", "2026-12-28T13:00:00"), "D90,Y2,Y3");
assert.equal(kod("2026-12-28", "2026-12-28T16:40:00"), "", "90 dakika ve aynı gün kapandı");
assert.equal(kod("2026-12-29", "2026-12-28T23:00:00"), "Y1,Y2,Y3", "ileri günde 90 dakika yok");
assert.equal(kod("2026-12-29", "2026-12-28T10:00:00", gul, uzak), "U1", "uzak bölgede tek aralık");
assert.equal(kod("2026-12-29", "2026-12-28T10:00:00", celenk), "C1", "çelenkte tek saat");
assert.equal(kod("2027-01-01", "2026-12-28T10:00:00"), "", "kapalı gün");
assert.equal(kod("2026-12-27", "2026-12-28T10:00:00"), "", "geçmiş gün");
assert.equal(kod("2026-12-29", "2026-12-28T10:00:00", gul, null), "", "adres yoksa saat yok");
assert.equal(m.sorular.length >= 10, true);
console.log("Tüm kontroller geçti");

assert.equal(m.dilimYazisi({ grup: "celenk", bas: "11:00:00", bit: "11:00:00" }), "11:00");
assert(m.doksanDurumu(gul, yakin, k, new Date("2026-12-28T01:49:00+03:00")).includes("09:00–16:30"));
console.log("Saat kontrolleri geçti");

// Kategori ağacı
const baba = { buketi: "cicek", papatya: "buketi" };
assert.deepEqual(m.ustleriyle(["papatya"], baba), ["papatya", "buketi", "cicek"], "alt kategori üstlerinde de görünür");
assert(!m.altinaKonur(baba, "cicek", "papatya"), "kendi altına taşınamaz");
assert(!m.altinaKonur(baba, "", "papatya"), "en fazla üç kat");
assert(m.altinaKonur(baba, "", "buketi"));
assert.deepEqual(m.agacSirasi(["cicek", "papatya", "buketi", "tek"].map((etiket) => ({ etiket })), baba).map((x) => x.derinlik), [0, 1, 2, 0]);
assert.deepEqual(m.menuOku("bozuk").baba, {});

// Kart yazısı ve son sipariş sayacı
assert.equal(m.duzelt("herşey gönlünce olsun , iyiki varsın").metin, "Her şey gönlünce olsun, iyi ki varsın");
assert.equal(m.duzelt("Doğum günün kutlu olsun").degisen.length, 0);
assert(m.kartaSigar("İyi ki varsın") && !m.kartaSigar("a\n".repeat(20)));
const kalan = m.sonSiparisKalan(gul, { bolge: "yakin", doksan_dk: false }, k, new Date("2027-01-05T13:00:00+03:00"));
assert.deepEqual(kalan, { kalan: 3 * 3600, saat: "16:00" });
assert.equal(m.sonSiparisKalan(gul, { bolge: "yakin", doksan_dk: false }, k, new Date("2027-01-05T16:00:00+03:00")), null);
console.log("Kart yazısı ve sayaç testleri geçti.");
