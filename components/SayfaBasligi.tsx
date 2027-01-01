import type { CSSProperties } from "react";
import { useKatalog } from "../lib/katalog";
import Cizim from "./Cicek";

export type BaslikSayfasi = "takip" | "giris" | "iletisim" | "sss" | "bilgi" | "favori" | "hediye";

// Sade sayfaların üstündeki çiçekli başlık alanı. Yazılar, görseller ve renkler panelden değiştirilir.
export default function SayfaBasligi({ sayfa, baslik, alt }: { sayfa: BaslikSayfasi; baslik?: string; alt?: string }) {
  const { ayar } = useKatalog();
  const a = (son: string) => ayar[`baslik_${sayfa}${son}`] ?? "";
  // Kurumsal ve bilgi sayfalarında görselli alan yok; yalnızca başlık yazılır.
  if (sayfa === "iletisim" || sayfa === "sss" || sayfa === "bilgi") return (
    <div className="duz-baslik">
      <h1>{baslik ?? (a("") || ayar[`${sayfa}_baslik`])}</h1>
      {(alt ?? a("_alt")) && <p>{alt ?? a("_alt")}</p>}
    </div>
  );
  const renk = (d: string) => (/^#[0-9a-f]{6}$/i.test(d) ? d : "");
  const zemin = renk(a("_zemin")), yazi = renk(a("_yazi_renk")), gorsel = a("_gorsel");
  const stil: CSSProperties & Record<string, string> = {};
  if (gorsel) stil["--bg"] = `linear-gradient(rgba(0,0,0,.28),rgba(0,0,0,.28)),url("${encodeURI(gorsel)}") center/cover`;
  else if (zemin) stil["--bg"] = zemin;
  if (yazi) stil["--by"] = yazi;
  const sus = (yan: "sol" | "sag", kap: "buket" | "vazo", cicekRengi: string) => {
    const resim = a(`_${yan}`);
    if (!resim && a("_cicek") === "gizle") return null;
    return <i className={yan} aria-hidden="true">{resim ? <img src={resim} alt="" /> : <Cizim kap={kap} renk={cicekRengi} />}</i>;
  };
  const altYazi = alt ?? a("_alt");
  return (
    <div className="sayfa-basligi" style={stil}>
      {sus("sol", "buket", "#e8799a")}
      {sus("sag", "vazo", "#f0a24a")}
      <h1>{baslik ?? (a("") || ayar[`${sayfa}_baslik`])}</h1>
      {altYazi && <p>{altYazi}</p>}
    </div>
  );
}
