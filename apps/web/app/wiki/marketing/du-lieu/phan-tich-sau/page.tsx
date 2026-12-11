import { listTabView } from "@/app/actions";
import { PageHeader } from "@/components/ui/page-header";
import DataError from "@/components/marketing/DataError";
import DeepAnalysesView from "@/components/marketing/DeepAnalysesView";
import { getDeepAnalyses } from "@/lib/marketing/supabase-mkt";
import { hoiQuyen } from "@/lib/nen-tang/kiem-quyen";
import { kiemTraVaoCua, requireNhanSu } from "@/lib/nen-tang/phien";

export const metadata = { title: "Phân tích chuyên sâu" };

export default async function Page() {
  let rows: Awaited<ReturnType<typeof getDeepAnalyses>>["rows"] | null = null;
  let total: number | null = null;
  let loi: unknown = null;
  try {
    const kq = await getDeepAnalyses();
    rows = kq.rows;
    total = kq.total;
  } catch (e) {
    loi = e;
  }
  // Hàng tab: như Phân tích video — action `bang_view` gác khu CSKH, người ngoài CS không thấy hàng tab.
  const u = await requireNhanSu();
  const coTab = (await kiemTraVaoCua(u.email ?? "")).duocVao;
  const [tabRieng, quyen] = coTab
    ? await Promise.all([listTabView("mkt_sau_tab"), hoiQuyen({ viewChung: ["he_thong.view_chung", "QUANLY"] })])
    : [[], { viewChung: false }];

  return (
    <section className="view">
      <div className="page-head">
        <PageHeader duongDan={<div className="eyebrow">Dữ liệu Supabase · video_deep_analysis</div>} tieuDe={<>Phân tích chuyên sâu</>} />
        <p>
          Bản mổ SÂU của video mẫu{total != null ? ` — ${total} video` : ""}: cấu trúc theo mốc thời gian, lời khuyên
          dùng ngay, cơ chế phễu và cách áp cho GWT. Bấm tên video để xem nhanh; ⤢ mở đầy đủ kèm full transcript.
        </p>
      </div>
      {loi ? <DataError error={loi} /> : <DeepAnalysesView rows={rows ?? []} tabRieng={tabRieng} coTab={coTab} quyenTabChung={quyen.viewChung} />}
    </section>
  );
}
