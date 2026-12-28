import type { Metadata, Viewport } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Semoza | Gaziantep Çiçek Siparişi ve Aynı Gün Teslimat",
  description: "Gaziantep içi aynı gün çiçek teslimatı. Gül buketi, orkide, vazoda ve kutuda çiçekler.",
  robots: { index: false }, // Yayına alınana kadar Google'a kapalı
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

// Yönetim ve kurye adreslerinde, doğru ekran hazır olana kadar mağaza ana sayfası gösterilmez.
const gizle = `if(/^(semoza-)?(yonetim|kurye)\\./.test(location.hostname))document.documentElement.classList.add("ozel-adres")`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="tr" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: gizle }} /></head><body>{children}</body></html>);
}
