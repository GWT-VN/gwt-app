import { notFound } from "next/navigation";
import Markdown, { slugTieuDe } from "@/components/marketing/Markdown";
import { HinhMinhHoa } from "@/components/wiki/HinhMinhHoa";
import { HoiDap } from "@/components/wiki/HoiDap";
import { MaTrenVoi } from "@/components/wiki/MaTrenVoi";
import { SAN_PHAM } from "@/lib/wiki/data/san-pham";
import { doiSoPhan, TAB_MAY } from "@/lib/wiki/kieu";
import { bangMa, tachHoiDap } from "@/lib/wiki/tach";

type P = { params: Promise<{ ma: string; slug: string }> };

export function generateStaticParams() {
  return SAN_PHAM.flatMap((sp) => sp.phan.filter((p) => p.coNoiDung).map((p) => ({ ma: sp.ma, slug: p.slug })));
}

export async function generateMetadata({ params }: P) {
  const { ma, slug } = await params;
  const sp = SAN_PHAM.find((s) => s.ma === ma);
  const t = TAB_MAY.flatMap((x) => x.trang).find((x) => x.slug === slug);
  return { title: sp && t ? `${t.ten} — ${sp.ten} · Wiki GWT` : "Wiki GWT" };
}

/** Nội dung một tab: Hỏi đáp thành câu bấm mở, Lỗi có ô mã ở đầu; còn lại là nguyên văn một Phần của `pkb.md`, bỏ dòng tiêu đề "# PHẦN n — …" (tên tab đã nói rồi). */
export default async function TrangPhan({ params }: P) {
  const { ma, slug } = await params;
  const sp = SAN_PHAM.find((s) => s.ma === ma);
  if (!sp?.phan.find((x) => x.slug === slug)?.coNoiDung) notFound();
  const md = doiSoPhan(sp, slug);
  const hinh = sp.hinh?.filter((h) => h.phan === slug);
  if (slug === "hoi-dap") {
    return tachHoiDap(md, slugTieuDe).map((n) => (
      <section key={n.ten} className="mt-8 first:mt-0">
        <h2 className="mt-0 mb-3 text-[16px] leading-[24px] font-semibold">{n.ten}</h2>
        <HoiDap cau={n.cau.map((c) => {
          const o = hinh?.filter((h) => h.sau === c.neo) ?? [];
          return { neo: c.neo, hoi: c.hoi, dap: <>{o.length > 0 && <HinhMinhHoa hinh={o} />}<Markdown>{c.md}</Markdown></> };
        })} />
      </section>
    ));
  }
  return <>{slug === "loi-xu-ly" && <MaTrenVoi ma={bangMa(sp)} />}<Markdown hinh={hinh}>{md}</Markdown></>;
}
