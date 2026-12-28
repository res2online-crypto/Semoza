import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./kurye.css";

export const metadata: Metadata = {
  title: "Semoza | Gaziantep Çiçek Siparişi ve Aynı Gün Teslimat",
  description: "Gaziantep içi aynı gün çiçek teslimatı. Gül buketi, orkide, vazoda ve kutuda çiçekler.",
  robots: { index: false }, // Yayına alınana kadar Google'a kapalı
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Yönetim ve kurye adreslerinde, doğru ekran hazır olana kadar mağaza ana sayfası gösterilmez.
const gizle = `if(/^(semoza-)?(yonetim|kurye)\\./.test(location.hostname))document.documentElement.classList.add("ozel-adres")`;

// Kurye adresi telefona "Ana Ekrana Ekle" ile uygulama gibi kurulabilir ve internetsiz açılır.
const kuryeUygulamasi = `if(/^(semoza-)?kurye\\./.test(location.hostname)){
var ekle=function(t,o){var e=document.createElement(t);for(var k in o)e.setAttribute(k,o[k]);document.head.appendChild(e)};
ekle("link",{rel:"manifest",href:"/kurye.webmanifest"});ekle("link",{rel:"apple-touch-icon",href:"/kurye-180.png"});
ekle("meta",{name:"apple-mobile-web-app-capable",content:"yes"});ekle("meta",{name:"apple-mobile-web-app-title",content:"Semoza Kurye"});ekle("meta",{name:"apple-mobile-web-app-status-bar-style",content:"black-translucent"});ekle("meta",{name:"theme-color",content:"#163d2b"});
if("serviceWorker" in navigator)addEventListener("load",function(){navigator.serviceWorker.register("/kurye-sw.js").then(function(){return caches.open("semoza-kurye-1")}).then(function(c){
var l=["/"].concat(performance.getEntriesByType("resource").map(function(r){return r.name}).filter(function(n){return n.indexOf(location.origin+"/_next/")===0}));
return Promise.all(l.map(function(u){return c.add(u).catch(function(){})}))}).catch(function(){})})}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="tr" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: gizle }} /><script dangerouslySetInnerHTML={{ __html: kuryeUygulamasi }} /></head><body>{children}</body></html>);
}
