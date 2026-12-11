import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from "@/components/ui/table";
import {
  costPerNewMessage,
  costPerOrder,
  costPerResult,
  costPerSdt,
  periodDays,
  totalOf,
  type Camp,
  type CreativeGroup,
  type PeriodStat,
  type Verdict,
} from "@/lib/marketing/ads-analysis";
import type { AdsWeek } from "@/lib/marketing/data/ads-results";
import { CprPill, dec1, Delta, money } from "./shared";

/**
 * Số từng kỳ của MỘT camp (`camp`) hoặc gộp cả creative (`camp` trống) — nội dung tab "Chi tiết" của panel Xem nhanh bảng
 * Chiến dịch (khuôn 08/12 B6; trước 08/12 là tab "Theo camp" có ô chọn camp). Tên camp + đề xuất đã ở tiêu đề / thuộc tính
 * panel → ở đây chỉ chuẩn nhóm, lý do, ghi chú, tổng và bảng kỳ. `gon` = chỉ bảng (khối "cả creative" dưới camp).
 */
export default function CampDetail({
  weeks,
  group,
  camp,
  verdict = null,
  gon = false,
}: {
  weeks: AdsWeek[];
  group: CreativeGroup;
  camp?: Camp;
  verdict?: Verdict | null;
  gon?: boolean;
}) {
  const benchmark = group.group.benchmarkCpr;
  const periods = camp ? camp.periods : group.periods;
  const total = totalOf(periods);
  /** Số ngày có mặt trong kỳ: camp tính từ ngày lên; creative lấy camp lên sớm nhất có số kỳ đó. */
  const daysOf = (wi: number) => {
    const camps = camp ? [camp] : group.camps.filter((c) => c.periods[wi]);
    return Math.max(...camps.map((c) => periodDays(weeks[wi], c.startDate)));
  };

  const rows: { wi: number; p: PeriodStat; days: number }[] = [];
  periods.forEach((p, wi) => {
    if (p) rows.push({ wi, p, days: daysOf(wi) });
  });

  const tong: { so: string | number; nhan: string }[] = total
    ? [
        { so: money(total.cost * 1000), nhan: "Tổng chi" },
        { so: total.results.toLocaleString("vi-VN"), nhan: "Result" },
        ...(total.newMessages != null
          ? [{ so: total.newMessages, nhan: `New message${costPerNewMessage(total) != null ? ` · ${money(costPerNewMessage(total)!)}/mess` : ""}` }]
          : []),
        ...(total.sdt != null ? [{ so: total.sdt, nhan: "SĐT" }] : []),
        { so: money(costPerResult(total)!), nhan: "Cost/result TB" },
        ...(costPerSdt(total) != null ? [{ so: money(costPerSdt(total)!), nhan: "Cost/SĐT TB" }] : []),
        ...(total.orders != null
          ? [{ so: total.orders, nhan: `Khách mua${costPerOrder(total) != null ? ` · ${money(costPerOrder(total)!)}/khách` : ""}` }]
          : []),
      ]
    : [];

  return (
    <>
      {!gon && (
        <>
          <p className="ads-muted">
            Chuẩn {group.group.label.toLowerCase()} {money(benchmark)}
            {camp && ` · budget ${camp.budgetDaily}/ngày`}
          </p>
          {verdict && (verdict.reasons.length > 0 || verdict.flags.length > 0) && (
            <p className="ads-reason">{[...verdict.reasons, ...verdict.flags].join(" · ")}</p>
          )}
          {camp?.note && <p className="ads-muted">Ghi chú: {camp.note}</p>}
          {tong.length > 0 && (
            <div className="ads-stats">
              {tong.map((x) => (
                <div key={x.nhan} className="ads-stat">
                  <div className="num">{x.so}</div>
                  <div className="lab">{x.nhan}</div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <TableWrap vien role="region" tabIndex={0} aria-label={camp ? "Vùng cuộn kết quả từng kỳ của camp" : "Vùng cuộn kết quả từng kỳ của cả creative"}>
        <Table variant="thuong" className="min-w-[640px]" aria-label={camp ? "Kết quả từng kỳ của camp" : "Kết quả từng kỳ của cả creative"}>
          <TableHeader>
            <TableRow>
              <TableHead>Kỳ</TableHead>
              <TableHead phai>Chi</TableHead>
              <TableHead>Result</TableHead>
              <TableHead>New mess</TableHead>
              <TableHead>SĐT</TableHead>
              <TableHead phai>Cost/result</TableHead>
              <TableHead phai>Cost/SĐT</TableHead>
              <TableHead>Khách mua</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(({ wi, p, days }, i) => {
              const prev = i > 0 ? rows[i - 1] : null;
              const cpr = costPerResult(p);
              const perSdt = costPerSdt(p);
              return (
                <TableRow key={weeks[wi].id}>
                  <TableCell className="ad-name-col">
                    {weeks[wi].label} <span className="ads-muted">{days} ngày</span>
                  </TableCell>
                  <TableCell phai className="num-cell">
                    {money(p.cost * 1000)}
                    <small className="ads-sub-num">
                      {money((p.cost * 1000) / days)}/ngày
                      <Delta cur={p.cost / days} prev={prev && prev.p.cost / prev.days} goodWhenUp neutral />
                    </small>
                  </TableCell>
                  <TableCell className="num-cell">
                    {p.results}
                    <small className="ads-sub-num">
                      {dec1(p.results / days)}/ngày
                      <Delta cur={p.results / days} prev={prev && prev.p.results / prev.days} goodWhenUp />
                    </small>
                  </TableCell>
                  <TableCell className="num-cell">
                    {p.newMessages ? (
                      <>
                        {p.newMessages}
                        <small className="ads-sub-num">{money(costPerNewMessage(p)!)}/mess</small>
                      </>
                    ) : (
                      null
                    )}
                  </TableCell>
                  <TableCell className="num-cell">
                    {p.sdt ?? null}
                    {p.sdt != null && (
                      <small className="ads-sub-num">
                        {dec1(p.sdt / days)}/ngày
                        <Delta
                          cur={p.sdt / days}
                          prev={prev && prev.p.sdt != null ? prev.p.sdt / prev.days : null}
                          goodWhenUp
                        />
                      </small>
                    )}
                  </TableCell>
                  <TableCell phai className="num-cell">
                    <CprPill cpr={cpr} benchmark={benchmark} />
                    <Delta cur={cpr} prev={prev && costPerResult(prev.p)} goodWhenUp={false} />
                  </TableCell>
                  <TableCell phai className="num-cell">{perSdt != null ? money(perSdt) : null}</TableCell>
                  <TableCell className="num-cell">
                    {p.orders ? (
                      <>
                        <span className="sdt-val">{p.orders}</span>
                        <small className="ads-sub-num">{money(costPerOrder(p)!)}/khách</small>
                      </>
                    ) : (
                      null
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableWrap>
      {!gon && (
        <p className="ads-muted ads-caption">
          Mũi tên so với kỳ trước, đã quy về mỗi ngày nên kỳ 2 tuần vẫn so được với kỳ 1 tuần. Xanh = tốt lên, đỏ = xấu
          đi; mũi tên chi tiêu chỉ báo hướng.
        </p>
      )}
    </>
  );
}
