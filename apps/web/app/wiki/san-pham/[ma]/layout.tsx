import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { TabMayWiki } from "@/components/wiki/TabMayWiki";
import { SAN_PHAM } from "@/lib/wiki/data/san-pham";
import { tabCuaMay } from "@/lib/wiki/kieu";

const TRANG_THAI: Record<string, string> = { "dang-ban": "Đang bán", "ngung-ban": "Ngừng bán", nhap: "Bản nháp" };

/** Trang một máy: tên + hàng tab luôn đứng yên, mỗi tab là một đường link riêng (gửi cho nhau được). */
export default async function KhungMay({ params, children }: { params: Promise<{ ma: string }>; children: React.ReactNode }) {
  const { ma } = await params;
  const sp = SAN_PHAM.find((s) => s.ma === ma);
  if (!sp) notFound();
  return (
    <section className="view">
      <PageHeader tieuDe={sp.ten} meta={[sp.kieuLap, `Mã ${sp.maNoiBo}`, TRANG_THAI[sp.trangThai] ?? sp.trangThai]} />
      <TabMayWiki tab={tabCuaMay(sp)}>{children}</TabMayWiki>
    </section>
  );
}
