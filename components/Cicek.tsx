// Gerçek ürün fotoğrafları yüklenene kadar kullanılan özgün çizimler.
import type { Kap } from "../lib/veri";

const koyu = (r: string, y = 22) => `color-mix(in srgb, ${r} ${100 - y}%, #3d0a1c)`;
const acik = (r: string, y = 35) => `color-mix(in srgb, ${r} ${100 - y}%, #fff)`;

// Açık renkler papatya, koyu ve canlı renkler katmanlı gül olarak çizilir.
function Cicek({ x, y, r, renk }: { x: number; y: number; r: number; renk: string }) {
  const papatya = /^#(f[a-f]|e[c-f])/i.test(renk);
  const halka = (n: number, uz: number, en: number, kay: number, dolgu: string, don = 0) =>
    Array.from({ length: n }, (_, i) => (
      <ellipse key={dolgu + i} rx={r * en} ry={r * uz} cy={-r * kay} style={{ fill: dolgu }} stroke="rgba(60,20,35,.16)" strokeWidth=".7" transform={`rotate(${(360 / n) * i + don})`} />
    ));
  if (papatya) return (
    <g transform={`translate(${x} ${y})`}>
      {halka(10, 0.72, 0.27, 0.66, renk)}{halka(8, 0.5, 0.22, 0.42, acik(renk, 60), 22)}
      <circle r={r * 0.4} fill="#f2b92f" /><circle r={r * 0.2} fill="#d9931b" />
    </g>
  );
  return (
    <g transform={`translate(${x} ${y})`}>
      {halka(6, 0.74, 0.66, 0.5, koyu(renk, 12))}
      {halka(5, 0.56, 0.5, 0.34, renk, 30)}
      {halka(4, 0.4, 0.36, 0.2, acik(renk, 14), 10)}
      <circle r={r * 0.3} style={{ fill: koyu(renk, 18) }} />
      <path d={`M${-r * 0.2} 0 a${r * 0.2} ${r * 0.2} 0 1 1 ${r * 0.34} ${r * 0.12}`} fill="none" stroke={"rgba(255,255,255,.55)"} strokeWidth="1.2" strokeLinecap="round" />
    </g>
  );
}

const Yaprak = ({ x, y, a, b = 1, renk = "#5b8a5f" }: { x: number; y: number; a: number; b?: number; renk?: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${a}) scale(${b})`}>
    <path d="M0 0 C10 -13 30 -13 42 0 C30 13 10 13 0 0Z" fill={renk} /><path d="M3 0 H36" stroke="rgba(255,255,255,.35)" strokeWidth="1.2" />
  </g>
);

export default function Cizim({ kap, renk, govde, yakin, sunum }: {
  kap: Kap; renk: string; govde?: string; yakin?: boolean; sunum?: boolean;
}) {
  const orkide = kap === "orkide";
  if (kap === "celenk" || kap === "ferforje") return (
    <svg viewBox={yakin ? "55 40 90 99" : "0 0 200 220"} aria-hidden="true" focusable="false">
      {kap === "celenk"
        ? <><path d="M70 130 L45 212 M130 130 L155 212 M100 140 V212" stroke="#8a6a45" strokeWidth="6" /><circle cx="100" cy="92" r="55" fill="none" stroke="#5b8a5f" strokeWidth="26" />
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => <Cicek key={a} x={100 + 55 * Math.cos(a * Math.PI / 180)} y={92 + 55 * Math.sin(a * Math.PI / 180)} r={11} renk={a % 60 ? "#fbfaf3" : renk} />)}
            <path d="M70 135 l-12 45 18 -8 14 14 6 -46z" fill="#163d2b" /></>
        : <><path d="M100 40 V205 M60 212 Q100 180 140 212 M100 80 Q50 70 55 120 Q60 150 100 140 M100 80 Q150 70 145 120 Q140 150 100 140" stroke="#3b3f3d" strokeWidth="5" fill="none" />
            {[[100, 45], [70, 85], [130, 85], [58, 120], [142, 120], [100, 110], [100, 150]].map(([x, y]) => <Cicek key={`${x}-${y}`} x={x} y={y} r={14} renk={renk} />)}</>}
      {sunum && <rect x="132" y="170" width="52" height="30" rx="3" fill="#fff" stroke="#c9b98f" />}
    </svg>
  );
  const noktalar = orkide
    ? [[78, 66], [105, 45], [130, 62], [112, 90], [142, 98]]
    : [[68, 84], [99, 60], [132, 82], [80, 112], [122, 110], [101, 92]];
  return (
    <svg viewBox={yakin ? "55 40 90 99" : "0 0 200 220"} aria-hidden="true" focusable="false">
      <ellipse cx="100" cy="209" rx="58" ry="6" fill="rgba(20,40,30,.13)" />
      {noktalar.map(([x, y], i) => (
        <path key={"s" + i} d={`M100 165 Q ${(x + 100) / 2} ${y + 40} ${x} ${y}`} stroke="#4f7a55" strokeWidth="3" fill="none" />
      ))}
      {!orkide && (<>
        <Yaprak x={96} y={110} a={-165} b={1.45} renk="#6f9a6a" /><Yaprak x={106} y={108} a={-12} b={1.45} />
        <Yaprak x={94} y={92} a={-132} b={1.3} /><Yaprak x={106} y={90} a={-48} b={1.3} renk="#7ea878" />
        <Yaprak x={98} y={120} a={145} b={1.2} renk="#4f7a55" /><Yaprak x={104} y={120} a={35} b={1.2} renk="#6f9a6a" />
        {[[52, 62], [60, 52], [146, 56], [154, 68], [78, 40], [124, 40], [46, 106], [156, 108]].map(([x, y]) => (
          <g key={`${x}-${y}`}><path d={`M100 130 L${x} ${y}`} stroke="#8fae88" strokeWidth="1.2" /><circle cx={x} cy={y} r="4" fill="#fffdf6" stroke="#cfd8c8" /></g>
        ))}
      </>)}
      {orkide && <><Yaprak x={96} y={146} a={-160} b={1.3} /><Yaprak x={104} y={146} a={-18} b={1.3} renk="#6f9a6a" /></>}
      {noktalar.map(([x, y], i) => <Cicek key={i} x={x} y={y} r={orkide ? 13 : 21} renk={renk} />)}
      {kap === "buket" && (<><path d="M46 112 L100 208 L154 112 Q128 140 100 132 Q72 140 46 112Z" fill={govde ?? "#e3cda6"} /><path d="M46 112 L100 208 L92 132 Q70 138 46 112Z" fill="rgba(255,255,255,.3)" /><path d="M154 112 L100 208 L116 134 Q136 136 154 112Z" fill="rgba(90,60,20,.14)" /><path d="M84 171 h32 l-6 12 h-20z M100 177 l-20 24 10 -1 4 9z M100 177 l20 24 -10 -1 -4 9z" fill="#2f5d43" /><circle cx="100" cy="177" r="6" fill="#3e7354" /></>)}
      {kap === "vazo" && (<path d="M72 135 h56 q-6 20 4 38 q10 30 -16 36 h-32 q-26 -6 -16 -36 q10 -18 4 -38z" fill={govde ?? "#a0cdd2"} fillOpacity=".55" stroke="rgba(40,60,60,.35)" strokeWidth="2" />)}
      {kap === "kutu" && (<><rect x="55" y="138" width="90" height="68" rx="5" fill={govde ?? "#2f5d43"} /><rect x="51" y="132" width="98" height="16" rx="4" fill={govde ?? "#3e7354"} stroke="rgba(0,0,0,.2)" /></>)}
      {(kap === "beton" || orkide) && (<path d="M62 145 h76 l-10 62 h-56z" fill={govde ?? "#b9b6ae"} stroke="rgba(0,0,0,.2)" strokeWidth="2" />)}
      {kap === "seramik" && (<><path d="M60 140 h80 l-8 62 q-2 8 -10 8 h-44 q-8 0 -10 -8z" fill="#fff" stroke="#c9ccc9" strokeWidth="2" /><rect x="80" y="156" width="40" height="32" rx="3" fill="#e4efe8" stroke="#163d2b" /><path d="M84 184l11-14 8 9 6-6 7 11" stroke="#163d2b" strokeWidth="2" fill="none" /></>)}
      {sunum && (<><rect x="132" y="160" width="52" height="38" rx="3" fill="#fff" stroke="#c9b98f" transform="rotate(8 158 179)" /><path d="M142 174h32M142 182h24" stroke="#163d2b" strokeWidth="2" transform="rotate(8 158 179)" /></>)}
    </svg>
  );
}
