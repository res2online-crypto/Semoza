import HataIzle from "../components/HataIzle";
import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./kurye.css";
import "./acilis.css";
import Acilis from "../components/Acilis";

export const metadata: Metadata = {
  title: "Dizayn Çiçek | Gaziantep Çiçek Siparişi ve Aynı Gün Teslimat",
  description: "Gaziantep içi aynı gün çiçek teslimatı. Gül buketi, orkide, vazoda ve kutuda çiçekler.",
  robots: { index: false }, // Yayına alınana kadar Google'a kapalı
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Yönetim ve kurye adreslerinde, doğru ekran hazır olana kadar mağaza ana sayfası gösterilmez.
const gizle = `if(/^(semoza-)?(yonetim|kurye)\\./.test(location.hostname))document.documentElement.classList.add("ozel-adres")`;

// Üç adres de telefona "Ana Ekrana Ekle" ile uygulama gibi kurulabilir; her birinin adı ve simgesi ayrıdır.
const uygulama = `(function(){var h=location.hostname;
var u=/^(semoza-)?kurye\\./.test(h)?["kurye","Dizayn Çiçek Kurye","/kurye-sw.js","semoza-kurye-1"]:/^(semoza-)?yonetim\\./.test(h)?["panel","Dizayn Çiçek Panel","/sw.js","semoza-1"]:["magaza","Dizayn Çiçek","/sw.js","semoza-1"];
var ekle=function(t,o){var e=document.createElement(t);for(var k in o)e.setAttribute(k,o[k]);document.head.appendChild(e)};
ekle("link",{rel:"icon",type:"image/png",href:"/amblem.png"});ekle("link",{rel:"manifest",href:"/"+u[0]+".webmanifest"});ekle("link",{rel:"apple-touch-icon",href:"/"+u[0]+"-180.png"});
ekle("meta",{name:"apple-mobile-web-app-capable",content:"yes"});ekle("meta",{name:"apple-mobile-web-app-title",content:u[1]});ekle("meta",{name:"theme-color",content:"#13854b"});
// Açılış animasyonu yalnızca ana ekrana eklenmiş mağaza uygulamasında, her açılışta bir kez.
try{if(u[0]==="magaza"&&(navigator.standalone||matchMedia("(display-mode: standalone)").matches)&&!sessionStorage.getItem("semoza-acilis")){var a={};try{a=JSON.parse(localStorage.getItem("semoza-acilis-ayar"))||{}}catch(x){}if(a.acik===false)throw 0;var k=document.documentElement.style;if(a.sure)k.setProperty("--ac-sure",a.sure+"s");if(a.renk)k.setProperty("--ac-renk",a.renk);sessionStorage.setItem("semoza-acilis","1");document.documentElement.classList.add("acilis")}}catch(e){}
if(u[0]==="kurye")ekle("meta",{name:"apple-mobile-web-app-status-bar-style",content:"black-translucent"});
addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__kurulum=e;dispatchEvent(new Event("kurulum-hazir"))});
if("serviceWorker" in navigator)addEventListener("load",function(){navigator.serviceWorker.register(u[2]).then(function(){return caches.open(u[3])}).then(function(c){
var l=["/"].concat(performance.getEntriesByType("resource").map(function(r){return r.name}).filter(function(n){return n.indexOf(location.origin+"/_next/")===0}));
return Promise.all(l.map(function(x){return c.add(x).catch(function(){})}))}).catch(function(){})})})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="tr" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: gizle }} /><script dangerouslySetInnerHTML={{ __html: uygulama }} /></head><body><Acilis />{children}<HataIzle /></body></html>);
}
