import { useKatalog } from "../lib/katalog";

export type BaslikSayfasi = "takip" | "giris" | "iletisim" | "sss" | "bilgi" | "favori" | "hediye";

// Sade sayfaların üstündeki resimsiz başlık. Yazılar yönetim panelinden değiştirilir.
export default function SayfaBasligi({ sayfa, baslik, alt }: { sayfa: BaslikSayfasi; baslik?: string; alt?: string }) {
  const { ayar } = useKatalog();
  const altYazi = alt ?? ayar[`baslik_${sayfa}_alt`];
  return (
    <div className="duz-baslik">
      <h1>{baslik ?? (ayar[`baslik_${sayfa}`] || ayar[`${sayfa}_baslik`])}</h1>
      {altYazi && <p>{altYazi}</p>}
    </div>
  );
}
