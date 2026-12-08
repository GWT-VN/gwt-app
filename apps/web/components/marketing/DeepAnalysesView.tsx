"use client";

// Phân tích chuyên sâu (video_deep_analysis) theo khuôn bảng + panel Xem nhanh 08/12 (vỏ BangMkt): bấm tên → panel
// `?xem=`, ⤢ = trang `[id]` (đủ cấu trúc theo mốc + transcript).
import type { TabView } from "@/app/actions";
import { TAB_SAU, TRUONG_SAU } from "@/app/wiki/marketing/du-lieu/truong-mkt";
import { Button } from "@/components/ui/button";
import type { CotDanhSach } from "@/components/ui/list-view";
import Link from "next/link";
import { BangMkt, type CotMkt } from "./BangMkt";
import { TenMo } from "./ads/shared";
import { CatBadge, Field } from "./DetailBits";
import { cat5a, platformLabel } from "@/lib/marketing/format";
import type { DeepRow } from "@/lib/marketing/supabase-mkt";

const ten = (r: DeepRow) => r.video_title || "(chưa đặt tiêu đề)";
const href = (r: DeepRow) => `/wiki/marketing/du-lieu/phan-tich-sau/${r.id}`;

export default function DeepAnalysesView({ rows, tabRieng = [], coTab = false, quyenTabChung = false }: {
  rows: DeepRow[];
  tabRieng?: TabView[];
  coTab?: boolean;
  quyenTabChung?: boolean;
}) {
  const cot: CotMkt<DeepRow>[] = [
    { id: "video", ten: "Video", kieu: "sap", khoa: true, chinh: true, toiThieu: 200, rongToiDa: 360, sap: ten, chu: ten,
      nghia: { tang: "Tên từ A đến Z", giam: "Tên từ Z đến A" },
      o: (r, mo) => <TenMo onOpen={mo}>{ten(r)}</TenMo> },
    { id: "kenh", ten: "Kênh", kieu: "sap", rongToiDa: 200, sap: (r) => r.channel_name, chu: (r) => r.channel_name,
      nghia: { tang: "Kênh từ A đến Z", giam: "Kênh từ Z đến A" }, o: (r) => r.channel_name || null },
    { id: "nen_tang", ten: "Nền tảng", kieu: "sap", sap: (r) => platformLabel(r.platform),
      nghia: { tang: "Từ A đến Z", giam: "Từ Z đến A" }, o: (r) => platformLabel(r.platform) },
    { id: "tuyen", ten: "Tuyến", kieu: "sap", sap: (r) => cat5a(r.content_category),
      nghia: { tang: "A1 trước", giam: "A5 trước" }, o: (r) => <CatBadge cat={cat5a(r.content_category)} /> },
    { id: "loi_khuyen", ten: "Lời khuyên", kieu: "sap", sap: (r) => r.useful_advice?.length || null,
      nghia: { tang: "Ít trước", giam: "Nhiều trước" }, o: (r) => (r.useful_advice?.length ? `${r.useful_advice.length} mẹo` : null) },
    { id: "viral", ten: "Yếu tố viral", kieu: "sap", sap: (r) => r.viral_elements?.length || null,
      nghia: { tang: "Ít trước", giam: "Nhiều trước" },
      o: (r) => (r.viral_elements?.length ? `${r.viral_elements.length} yếu tố` : null) },
  ];
  const cotDs: CotDanhSach<DeepRow>[] = [
    { id: "video", ten: "Video", rong: "minmax(0,2fr)", dienThoai: "tren", o: ten },
    { id: "kenh", ten: "Kênh", rong: "minmax(0,1fr)", dienThoai: "duoi", o: (r) => r.channel_name || null },
    { id: "tuyen", ten: "Tuyến", rong: "minmax(0,1fr)", dienThoai: "duoiPhai", o: (r) => cat5a(r.content_category) },
  ];

  return (
    <BangMkt
      bang="mkt_sau_tab"
      tieuDe="Video đã mổ sâu"
      nhan="video"
      viDuTen="VD: A2 mổ sâu TikTok"
      rows={rows}
      khoa={(r) => r.id}
      hrefMo={href}
      cot={cot}
      cotDs={cotDs}
      truong={TRUONG_SAU}
      tabCoDinh={TAB_SAU}
      timTrong={(r) => [r.video_title, r.channel_name].filter(Boolean).join(" ")}
      // Panel ít chữ (B6): lời khuyên + áp cho GWT; cấu trúc theo mốc, chấm khung, transcript ở trang đầy đủ.
      chiTiet={(r) => (
        <div className="drawer-body">
          {r.useful_advice?.length ? (
            <div className="field-block">
              <div className="fl">▸ Lời khuyên dùng ngay</div>
              <ul className="m-0 grid gap-2 ps-4">
                {r.useful_advice.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            </div>
          ) : null}
          {r.gwt_application && <Field label="▸ Áp cho GWT" formula>{r.gwt_application}</Field>}
          <Button asChild className="mt-3 w-full whitespace-normal text-center">
            <Link href={href(r)}>Mở đầy đủ (cấu trúc, transcript) →</Link>
          </Button>
        </div>
      )}
      tabRieng={tabRieng}
      coTab={coTab}
      quyenTabChung={quyenTabChung}
      timGoiY="Tiêu đề, kênh…"
      rongThat={{ tieuDe: "Chưa có bản phân tích chuyên sâu nào", moTa: "Bản mổ sâu của video mẫu sẽ hiện ở đây khi được thêm vào bảng video_deep_analysis." }}
    />
  );
}
