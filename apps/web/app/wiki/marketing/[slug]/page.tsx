import { BaiViet, timBai } from "@/components/wiki/BaiViet";
import { TAI_LIEU } from "@/lib/wiki/data/san-pham";

type P = { params: Promise<{ slug: string }> };

/** Bài `.md` của thư mục marketing: thư mục này có route TĨNH riêng nên không rơi vào `/wiki/[khu]/[slug]` được. */
export function generateStaticParams() {
  return (TAI_LIEU.find((k) => k.khu === "marketing")?.bai ?? []).map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: P) {
  const b = timBai("marketing", (await params).slug);
  return { title: b ? `${b.tieuDe} · Wiki GWT` : "Wiki GWT" };
}

export default async function TrangTaiLieuMarketing({ params }: P) {
  return <BaiViet khu="marketing" slug={(await params).slug} />;
}
