// Ana sayfanın altındaki tanıtım yazıları. Panelde: Site Düzenleme → Ana sayfa yazıları.
// "- " ile başlayan satır madde olur; maddede iki noktadan öncesi kalın yazılır.
export const YAZI_SAYISI = 6;

function bolumle(metin: string) {
  const parcalar: { liste: boolean; satirlar: string[] }[] = [];
  for (const ham of metin.split("\n")) {
    const x = ham.trim();
    if (!x) continue;
    const liste = x.startsWith("- ");
    const son = parcalar[parcalar.length - 1];
    if (liste && son?.liste) son.satirlar.push(x.slice(2));
    else parcalar.push({ liste, satirlar: [liste ? x.slice(2) : x] });
  }
  return parcalar;
}

export default function TanitimYazilari({ ayar }: { ayar: Record<string, string> }) {
  const bolumler = Array.from({ length: YAZI_SAYISI }, (_, i) => ({ baslik: ayar[`yazi${i + 1}_baslik`] ?? "", metin: ayar[`yazi${i + 1}_metin`] ?? "" }))
    .filter((b) => b.baslik || b.metin);
  if (!bolumler.length) return null;
  return (
    <div className="uzun-yazi">
      <div className="kap">
        {bolumler.map((b, i) => (
          <section key={i}>
            {b.baslik && <h2>{b.baslik}</h2>}
            {bolumle(b.metin).map((p, j) => p.liste
              ? <ul key={j}>{p.satirlar.map((s, n) => { const k = s.indexOf(":"); return <li key={n}>{k > 0 && k < 40 ? <><b>{s.slice(0, k + 1)}</b>{s.slice(k + 1)}</> : s}</li>; })}</ul>
              : <p key={j}>{p.satirlar[0]}</p>)}
          </section>
        ))}
      </div>
    </div>
  );
}
