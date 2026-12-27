// Yalnızca telefondan inceleme için tek dosyalık önizleme üretir.
import { createRoot } from "react-dom/client";
import AnaSayfa from "../components/AnaSayfa";
(window as { __onizleme?: boolean }).__onizleme = true;
createRoot(document.getElementById("kok")!).render(<AnaSayfa />);
