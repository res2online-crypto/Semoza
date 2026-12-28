// Müşteri uygulaması açılırken görünen kısa animasyon. Sayfayla birlikte hazır gelir, kendiliğinden kaybolur.
export default function Acilis() {
  return (
    <div id="acilis" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => <i key={i} className="ac-yaprak" />)}
      <svg width="150" height="150" viewBox="0 0 34 34">
        <circle className="ac-halka" cx="17" cy="17" r="16.3" />
        <path className="ac-sol" d="M17 31C5 26 3 14 6 4c10 2 15 12 11 27z" />
        <path className="ac-sag" d="M19 29c-1-9 3-16 11-17 1 9-3 16-11 17z" />
      </svg>
      <p className="ac-ad">{"semoza".split("").map((h, i) => <span key={i} style={{ animationDelay: `${0.75 + i * 0.08}s` }}>{h}</span>)}</p>
      <p className="ac-alt">Sevdiklerinize aynı gün çiçek</p>
    </div>
  );
}
