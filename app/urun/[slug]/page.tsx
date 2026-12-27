import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AnaSayfa from "../../../components/AnaSayfa";
import { urunler } from "../../../lib/veri";
import { slug, urunBul } from "../../../lib/secenekler";

type Ozellik = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => urunler.map((u) => ({ slug: slug(u) }));

export async function generateMetadata({ params }: Ozellik): Promise<Metadata> {
  const u = urunBul((await params).slug);
  return u ? { title: `${u.ad} | Semoza Gaziantep`, description: `${u.ad} (${u.kod}). Gaziantep içi aynı gün teslimat.` } : {};
}

export default async function Sayfa({ params }: Ozellik) {
  const u = urunBul((await params).slug);
  if (!u) notFound();
  return <AnaSayfa baslangic={{ tur: "urun", slug: slug(u) }} />;
}
