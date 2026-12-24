import { notFound } from "next/navigation";
import TraCuuFact from "@/components/wiki/TraCuuFact";
import { SAN_PHAM } from "@/lib/wiki/data/san-pham";
import { CONG_BO } from "@/lib/wiki/kieu";

export function generateStaticParams() {
  return SAN_PHAM.map((sp) => ({ ma: sp.ma }));
}

export async function generateMetadata({ params }: { params: Promise<{ ma: string }> }) {
  const { ma } = await params;
  const sp = SAN_PHAM.find((s) => s.ma === ma);
  return { title: sp ? `Tra số liệu — ${sp.ten} · Wiki GWT` : "Wiki GWT" };
}

export default async function TrangTraCuu({
  params,
  searchParams,
}: {
  params: Promise<{ ma: string }>;
  searchParams: Promise<{ congBo?: string }>;
}) {
  const { ma } = await params;
  const { congBo } = await searchParams;
  const sp = SAN_PHAM.find((s) => s.ma === ma);
  if (!sp) notFound();

  return (
    <>
      <p className="mt-0 mb-4 text-[14px] leading-[20px] text-muted-foreground">
        Mỗi số liệu có một mã <span className="chip mono">F-…</span> và một màu cho biết được nói với khách tới đâu.{" "}
        <b>Không có mã thì không nói.</b>
      </p>

      <div className="wiki-chu-giai">
        {(["🟢", "🟡", "🔵", "🔴"] as const).map((n) => (
          <div key={n} className={`wiki-chu-giai-muc ${CONG_BO[n].lop}`}>
            <b>
              <span aria-hidden="true">{n}</span> {CONG_BO[n].ten}
            </b>
            <span>{CONG_BO[n].giaiThich}</span>
          </div>
        ))}
      </div>

      <TraCuuFact
        facts={sp.facts}
        congBoBanDau={congBo && CONG_BO[congBo] ? congBo : undefined}
      />
    </>
  );
}
