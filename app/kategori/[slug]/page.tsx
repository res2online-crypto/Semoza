import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AnaSayfa from "../../../components/AnaSayfa";
import { bolumler } from "../../../lib/veri";
import { kategoriAdi } from "../../../lib/filtre";
import { yedekKategoriler } from "../../../lib/site";

type Ozellik = { params: Promise<{ slug: string }> };
const sluglar = ["tum", ...bolumler.map((b) => b.etiket)];

export const dynamicParams = false;
export const generateStaticParams = () => sluglar.map((slug) => ({ slug }));

export async function generateMetadata({ params }: Ozellik): Promise<Metadata> {
  const ad = kategoriAdi((await params).slug, yedekKategoriler);
  return { title: `${ad} | Dizayn Çiçek Gaziantep`, description: `${ad}: Gaziantep içi aynı gün çiçek teslimatı.` };
}

export default async function Sayfa({ params }: Ozellik) {
  const { slug } = await params;
  if (!sluglar.includes(slug)) notFound();
  return <AnaSayfa baslangic={{ tur: "liste", etiket: slug }} />;
}
