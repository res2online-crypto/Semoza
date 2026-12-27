// Gerçek ürün fotoğrafları yüklenene kadar kullanılan özgün çizimler.
import type { Kap } from "../lib/veri";

function Cicek({ x, y, r, renk }: { x: number; y: number; r: number; renk: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <ellipse key={a} rx={r * 0.55} ry={r} cy={-r * 0.6} fill={renk} stroke="rgba(60,30,40,.18)" strokeWidth=".8" transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.45} fill="#f3c648" />
    </g>
  );
}

export default function Cizim({ kap, renk, govde, yakin, sunum }: {
  kap: Kap; renk: string; govde?: string; yakin?: boolean; sunum?: boolean;
}) {
  const orkide = kap === "orkide";
  const noktalar = orkide
    ? [[78, 66], [105, 45], [130, 62], [112, 90], [142, 98]]
    : [[70, 82], [100, 58], [130, 80], [86, 108], [117, 106], [100, 86]];
  return (
    <svg viewBox={yakin ? "55 40 90 99" : "0 0 200 220"} aria-hidden="true" focusable="false">
      {noktalar.map(([x, y], i) => (
        <path key={"s" + i} d={`M100 165 Q ${(x + 100) / 2} ${y + 40} ${x} ${y}`} stroke="#4f7a55" strokeWidth="3" fill="none" />
      ))}
      <ellipse cx="66" cy="118" rx="22" ry="9" fill="#6f9a6a" transform="rotate(35 66 118)" />
      <ellipse cx="136" cy="122" rx="22" ry="9" fill="#5b8a5f" transform="rotate(-35 136 122)" />
      {noktalar.map(([x, y], i) => <Cicek key={i} x={x} y={y} r={orkide ? 12 : 15} renk={renk} />)}
      {kap === "buket" && (<><path d="M52 118 L100 206 L148 118 Q100 150 52 118Z" fill={govde ?? "#d9c3a0"} /><path d="M82 172 h36 l-5 11 h-26z" fill="#2f5d43" /></>)}
      {kap === "vazo" && (<path d="M72 135 h56 q-6 20 4 38 q10 30 -16 36 h-32 q-26 -6 -16 -36 q10 -18 4 -38z" fill={govde ?? "#a0cdd2"} fillOpacity=".55" stroke="rgba(40,60,60,.35)" strokeWidth="2" />)}
      {kap === "kutu" && (<><rect x="55" y="138" width="90" height="68" rx="5" fill={govde ?? "#2f5d43"} /><rect x="51" y="132" width="98" height="16" rx="4" fill={govde ?? "#3e7354"} stroke="rgba(0,0,0,.2)" /></>)}
      {(kap === "beton" || orkide) && (<path d="M62 145 h76 l-10 62 h-56z" fill={govde ?? "#b9b6ae"} stroke="rgba(0,0,0,.2)" strokeWidth="2" />)}
      {sunum && (<><rect x="132" y="160" width="52" height="38" rx="3" fill="#fff" stroke="#c9b98f" transform="rotate(8 158 179)" /><path d="M142 174h32M142 182h24" stroke="#163d2b" strokeWidth="2" transform="rotate(8 158 179)" /></>)}
    </svg>
  );
}
