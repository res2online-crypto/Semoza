import Cizim from "./Cicek";

// Sade sayfaların üstündeki çiçekli başlık alanı.
export default function SayfaBasligi({ baslik, alt }: { baslik: string; alt?: string }) {
  return (
    <div className="sayfa-basligi">
      <i className="sol" aria-hidden="true"><Cizim kap="buket" renk="#e8799a" /></i>
      <i className="sag" aria-hidden="true"><Cizim kap="vazo" renk="#f0a24a" /></i>
      <h1>{baslik}</h1>
      {alt && <p>{alt}</p>}
    </div>
  );
}
