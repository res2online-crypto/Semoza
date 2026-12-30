import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AnaSayfa from "../../../components/AnaSayfa";
import { bilgiSayfalari } from "../../../lib/bilgi";

type Ozellik = { params: Promise<{ slug: string }> };
const sluglar = [...Object.keys(bilgiSayfalari), "iletisim"];

export const dynamicParams = false;
export const generateStaticParams = () => sluglar.map((slug) => ({ slug }));
export async function generateMetadata({ params }: Ozellik): Promise<Metadata> {
  const { slug } = await params;
  return { title: `${bilgiSayfalari[slug]?.baslik ?? "İletişim ve destek"} | Dizayn Çiçek` };
}
export default async function Sayfa({ params }: Ozellik) {
  const { slug } = await params;
  if (!sluglar.includes(slug)) notFound();
  return <AnaSayfa baslangic={{ tur: "bilgi", sayfa: slug }} />;
}
