import type { Metadata } from "next";
import AnaSayfa from "../../../components/AnaSayfa";
import { urunler } from "../../../lib/veri";
import { fiyati } from "../../../lib/urun";

type Ozellik = { params: Promise<{ slug: string }> };
const bul = (slug: string) => urunler.find((u) => u.slug === slug);

export const dynamicParams = false;
export const generateStaticParams = () => urunler.map((u) => ({ slug: u.slug }));

export async function generateMetadata({ params }: Ozellik): Promise<Metadata> {
  const u = bul((await params).slug);
  return u ? { title: `${u.ad} | Dizayn Çiçek Gaziantep`, description: `${u.ad} (${u.kod}). Gaziantep içi aynı gün teslimat.` } : {};
}

export default async function Sayfa({ params }: Ozellik) {
  const { slug } = await params;
  const u = bul(slug)!;
  const veri = { "@context": "https://schema.org", "@type": "Product", name: u.ad, sku: u.kod, offers: { "@type": "Offer", price: fiyati(u), priceCurrency: "TRY" } };
  return (<>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(veri) }} />
    <AnaSayfa baslangic={{ tur: "urun", slug }} />
  </>);
}
