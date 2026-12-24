import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown, { slugTieuDe } from "@/components/marketing/Markdown";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { TAI_LIEU } from "@/lib/wiki/data/san-pham";
import { TIN_CAY_BAI } from "@/lib/wiki/kieu";
import { tranh } from "@/lib/wiki/may";
import { keBen } from "@/lib/wiki/nav";
import { donBai } from "@/lib/wiki/tach";

export const timBai = (khu: string, slug: string) => TAI_LIEU.find((k) => k.khu === khu)?.bai.find((b) => b.slug === slug);

/** Một bài tài liệu — dùng chung cho `/wiki/[khu]/[slug]` và `/wiki/marketing/[slug]` (Next đòi route riêng). */
export function BaiViet({ khu, slug }: { khu: string; slug: string }) {
  const b = timBai(khu, slug);
  if (!b) notFound();
  const anh = tranh(`/wiki/${khu}/${slug}`);
  const { truoc, sau } = keBen(`/wiki/${khu}/${slug}`);
  return (
    <section className="view">
      <PageHeader tieuDe={b.tieuDe} meta={[
        ...(TIN_CAY_BAI[b.hang] ? [<Badge key="hang" variant="soft" color={b.hang === "D" ? "warning" : "secondary"}>{TIN_CAY_BAI[b.hang]}</Badge>] : []),
        ...(b.nguon ? [`Nguồn: ${b.nguon}`] : []),
      ]} />
      {b.hang === "D" && (
        <Alert color="warning" className="mt-4">
          <AlertDescription>Bài do AI tổng hợp, chưa kiểm nguồn. Đọc để hiểu, không đọc số cho khách.</AlertDescription>
        </Alert>
      )}
      <div className="mt-6 flow-root">
      {anh && (
        <div className="relative mb-6 h-48 overflow-hidden rounded-(--radius-xl) @2xl:float-right @2xl:mb-4 @2xl:ml-8 @2xl:h-80 @2xl:w-52">
          <Image src={anh} alt="" fill unoptimized className="object-cover object-[50%_42%]" />
        </div>
      )}
      <Markdown>{donBai(b.noiDung, slugTieuDe)}</Markdown>
      </div>
      <nav className="wiki-dieu-huong" aria-label="Bài cùng mục">
        {truoc ? <Link href={truoc.href}>← {truoc.ten}</Link> : <span />}
        {sau && <Link href={sau.href}>{sau.ten} →</Link>}
      </nav>
    </section>
  );
}
