// Müşteri uygulaması açılırken görünen kısa animasyon. Sayfayla birlikte hazır gelir, kendiliğinden kaybolur.
// Panelden video veya görsel yüklenmişse hazır animasyonun yerine o gösterilir (aşağıdaki küçük kod yerleştirir).
const yerlestir = `(function(){var kok=document.documentElement,e=document.getElementById("acilis");if(!e||!kok.classList.contains("acilis"))return;
e.onclick=function(){kok.classList.remove("acilis")};
var a;try{a=JSON.parse(localStorage.getItem("semoza-acilis-ayar"))}catch(x){}if(!a)return;
var y=document.getElementById("acilis-yazi");if(y&&a.yazi)y.textContent=a.yazi;
if(!a.dosya||!/^https:/.test(a.dosya))return;
var m=document.createElement(a.video?"video":"img"),geri=function(){e.classList.remove("ozel");m.remove()};
m.onerror=geri;if(a.video){m.muted=true;m.autoplay=true;m.playsInline=true;m.setAttribute("muted","");m.setAttribute("playsinline","")}
m.alt="";m.src=a.dosya;document.getElementById("acilis-ozel").appendChild(m);e.classList.add("ozel");
if(a.video){var p=m.play();if(p)p.catch(geri)}})()`;

export default function Acilis() {
  return (
    <div id="acilis" aria-hidden="true" suppressHydrationWarning>
      {Array.from({ length: 10 }, (_, i) => <i key={i} className="ac-yaprak" />)}
      <svg width="150" height="150" viewBox="0 0 34 34">
        <circle className="ac-halka" cx="17" cy="17" r="16.3" />
        <path className="ac-sol" d="M17 31C5 26 3 14 6 4c10 2 15 12 11 27z" />
        <path className="ac-sag" d="M19 29c-1-9 3-16 11-17 1 9-3 16-11 17z" />
      </svg>
      <p className="ac-ad">{"semoza".split("").map((h, i) => <span key={i} style={{ animationDelay: `${0.75 + i * 0.08}s` }}>{h}</span>)}</p>
      <p className="ac-alt" id="acilis-yazi" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "Sevdiklerinize aynı gün çiçek" }} />
      <div id="acilis-ozel" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} />
      <script dangerouslySetInnerHTML={{ __html: yerlestir }} />
    </div>
  );
}
