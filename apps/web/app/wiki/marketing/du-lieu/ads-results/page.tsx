import { listTabView } from "@/app/actions";
import { PageHeader } from "@/components/ui/page-header";
import AdsResultsView from "@/components/marketing/AdsResultsView";
import { ADS_WEEKS, getLatestWeek } from "@/lib/marketing/data/ads-results";
import { hoiQuyen } from "@/lib/nen-tang/kiem-quyen";
import { kiemTraVaoCua, requireNhanSu } from "@/lib/nen-tang/phien";

export const metadata = { title: "Kết quả Ads" };

export default async function Page() {
  const latest = getLatestWeek();
  const activeCount = latest.ads.filter((a) => a.status === "active" || a.status === "new").length;
  // Hàng tab của bảng Chiến dịch: như Phân tích video — action `bang_view` gác khu CSKH, người ngoài CS không thấy hàng tab.
  const u = await requireNhanSu();
  const coTab = (await kiemTraVaoCua(u.email ?? "")).duocVao;
  const [tabRieng, quyen] = coTab
    ? await Promise.all([listTabView("mkt_ads_tab"), hoiQuyen({ viewChung: ["he_thong.view_chung", "QUANLY"] })])
    : [[], { viewChung: false }];

  return (
    <section className="view">
      <div className="page-head">
        <PageHeader duongDan={<div className="eyebrow">Dữ liệu ads · Facebook</div>} tieuDe={<>Kết quả chạy Ads</>} />
        <p>
          Theo dõi chi phí và hiệu quả từng campaign Facebook Ads
          {` — ${activeCount} camp đang chạy kỳ ${latest.label}, ${ADS_WEEKS.length} kỳ đã ghi nhận`}.
          Cost/Result = Chi phí ÷ Số message. Mỗi creative (video gốc) có thể chạy nhiều camp — tắt rồi lên lại là camp mới.
        </p>
      </div>
      <AdsResultsView weeks={ADS_WEEKS} tabRieng={tabRieng} coTab={coTab} quyenTabChung={quyen.viewChung} />
    </section>
  );
}
