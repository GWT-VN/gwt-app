import { BaiViet, timBai } from "@/components/wiki/BaiViet";
import { TAI_LIEU } from "@/lib/wiki/data/san-pham";

type P = { params: Promise<{ khu: string; slug: string }> };

export function generateStaticParams() {
  return TAI_LIEU.flatMap((k) => k.bai.map((b) => ({ khu: k.khu, slug: b.slug })));
}

export async function generateMetadata({ params }: P) {
  const { khu, slug } = await params;
  const b = timBai(khu, slug);
  return { title: b ? `${b.tieuDe} · Wiki GWT` : "Wiki GWT" };
}

export default async function TrangBai({ params }: P) {
  return <BaiViet {...await params} />;
}
