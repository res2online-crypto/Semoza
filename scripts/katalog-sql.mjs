// Ürün ve fiyat listesini lib/ dosyalarından SQL'e çevirir; böylece veritabanı ile site aynı fiyatı bilir.
import { build } from "esbuild";

export async function katalogSql() {
  const r = await build({ stdin: { contents: 'export * from "./lib/veri"; export * from "./lib/secenekler";', resolveDir: ".", loader: "ts" }, bundle: true, format: "esm", write: false });
  const m = await import("data:text/javascript;base64," + Buffer.from(r.outputFiles[0].text).toString("base64"));
  const q = (v) => "'" + String(v).replaceAll("'", "''") + "'";
  const urunler = m.urunler.map((u) => {
    const a = m.ayar(u);
    return `(${q(u.kod)},${q(u.ad)},${u.indirimli ?? u.fiyat},array[${a.kaplar.map(q)}],${q(a.varsayilan)},${a.renkler.length},${a.kurdele})`;
  });
  const bilesenler = m.bilesenler.map((b) => `(${q(b.kod)},${q(b.tur)},${q(b.ad)},${b.fark},${b.stok > 0})`);
  return `insert into public.katalog_urunler (kod,ad,fiyat,kaplar,varsayilan,renk_sayisi,kurdele) values
${urunler.join(",\n")};
insert into public.katalog_bilesenler (kod,tur,ad,fark,stokta) values
${bilesenler.join(",\n")};
`;
}

if (process.argv[1]?.endsWith("katalog-sql.mjs")) process.stdout.write(await katalogSql());
