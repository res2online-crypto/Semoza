import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const r = await build({ entryPoints: ["preview/giris.tsx"], bundle: true, minify: true, write: false, jsx: "automatic", define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_SUPABASE_URL": '""', "process.env.NEXT_PUBLIC_SUPABASE_KEY": '""' } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const css = readFileSync("app/globals.css", "utf8");
writeFileSync("preview/semoza.html", `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><title>Semoza – Ana sayfa önizlemesi</title><meta name="claude:search" content="Semoza çiçek mağazasının ana sayfa taslağı. Örnek ürünler, Türkçe arama ve teslimat ilçesi seçimi denenebilir; satış yapılmaz."><style>${css}</style></head><body><div id="kok"></div><script>${js}</script></body></html>`);
