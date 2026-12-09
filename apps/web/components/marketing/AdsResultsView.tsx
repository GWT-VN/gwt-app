"use client";

// Kết quả Ads (khuôn bảng + panel 08/12): tab "Chiến dịch" = bảng camp trên vỏ BangMkt (thay bảng Xếp hạng + tab "Theo camp" có
// ô chọn camp) — bấm tên camp → panel Xem nhanh `?xem=<khoá camp>`, tab Chi tiết = số từng kỳ (CampDetail). "Xu hướng" và
// "Chi tiết kỳ" là bảng chéo kỳ × creative (nhóm B: giữ dạng) — bấm dòng mở panel camp ở tab Chiến dịch.
import type { TabView } from "@/app/actions";
import { TAB_ADS, TRUONG_ADS, type DongCamp } from "@/app/wiki/marketing/du-lieu/truong-mkt";
import type { CotDanhSach } from "@/components/ui/list-view";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  buildCreatives,
  costPerNewMessage,
  costPerOrder,
  costPerResult,
  costPerSdt,
  judgeCamp,
  periodDays,
  type Camp,
  type Verdict,
} from "@/lib/marketing/ads-analysis";
import type { AdsWeek } from "@/lib/marketing/data/ads-results";
import { BangMkt, type CotMkt } from "./BangMkt";
import CampDetail from "./ads/CampDetail";
import DecisionPanel, { type Judged } from "./ads/DecisionPanel";
import PeriodDetail from "./ads/PeriodDetail";
import TrendTable from "./ads/TrendTable";
import { campLabel, CprPill, dec1, Delta, DeXuat, money, pct, TenMo } from "./ads/shared";

type Tab = "camp" | "trend" | "period";

const TABS: { id: Tab; label: string }[] = [
  { id: "camp", label: "Chiến dịch" },
  { id: "trend", label: "Xu hướng" },
  { id: "period", label: "Chi tiết kỳ" },
];

/** Số kỳ gần nhất camp có result (cùng cách lọc `judgeCamp`: bỏ kỳ 0 result). */
function soCamp(camp: Camp, weeks: AdsWeek[]): DongCamp["so"] {
  const co = camp.periods.flatMap((p, i) => (p && p.results > 0 ? [{ p, i }] : []));
  const cuoi = co.at(-1);
  if (!cuoi) return null;
  const truoc = co.at(-2);
  return { ky: cuoi.i, p: cuoi.p, ngay: periodDays(weeks[cuoi.i], camp.startDate), cprTruoc: truoc ? costPerResult(truoc.p) : null };
}

const ngayLen = (d: string) => {
  const [n, t] = d.split("/").map(Number);
  return t * 100 + n;
};

export default function AdsResultsView({ weeks, tabRieng = [], coTab = false, quyenTabChung = false }: {
  weeks: AdsWeek[];
  tabRieng?: TabView[];
  coTab?: boolean;
  quyenTabChung?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const groups = useMemo(() => buildCreatives(weeks), [weeks]);
  const verdicts = useMemo(() => {
    const m = new Map<string, Verdict | null>();
    for (const g of groups) for (const c of g.camps) m.set(c.key, judgeCamp(c, weeks));
    return m;
  }, [groups, weeks]);
  const judged: Judged[] = useMemo(
    () =>
      groups.flatMap((g) =>
        g.camps.flatMap((camp) => {
          const verdict = verdicts.get(camp.key);
          return verdict ? [{ camp, verdict }] : [];
        }),
      ),
    [groups, verdicts],
  );
  // Thứ tự mặc định = bảng Xếp hạng cũ (camp đang chạy, cost/result so chuẩn rẻ lên đầu), rồi camp "Thiếu số", rồi camp đã tắt.
  const dong: DongCamp[] = useMemo(() => {
    const ds: DongCamp[] = groups.flatMap((group) =>
      group.camps.map((camp) => ({ camp, group, verdict: verdicts.get(camp.key) ?? null, hang: null, so: soCamp(camp, weeks) })),
    );
    const xep = ds.filter((d) => d.verdict && d.verdict.decision !== "stale").sort((a, b) => a.verdict!.ratio! - b.verdict!.ratio!);
    xep.forEach((d, i) => (d.hang = i + 1));
    return [...xep, ...ds.filter((d) => d.verdict?.decision === "stale"), ...ds.filter((d) => !d.verdict)];
  }, [groups, verdicts, weeks]);

  const [tab, setTab] = useState<Tab>("camp");
  const [periodIdx, setPeriodIdx] = useState(weeks.length - 1);
  const tabsRef = useRef<HTMLDivElement>(null);
  const latestLabel = weeks[weeks.length - 1]?.label ?? "";

  // Bấm camp ở thẻ Cần quyết định / Xu hướng / Chi tiết kỳ → tab Chiến dịch + panel camp đó. Dòng gộp creative → camp lên
  // gần nhất còn chạy (panel có thêm bảng gộp cả creative).
  const open = (key: string) => {
    const g = groups.find((x) => x.key === key);
    const k = g ? (g.camps.findLast((c) => verdicts.get(c.key)) ?? g.camps.at(-1))?.key : key;
    if (!k) return;
    setTab("camp");
    const p = new URLSearchParams(sp.toString());
    p.set("xem", k);
    p.delete("xem_tab");
    router.replace(`${pathname}?${p}`, { scroll: false });
    tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const cpr = (r: DongCamp) => (r.so ? costPerResult(r.so.p) : null);
  const tyLe = (r: DongCamp) => {
    const c = cpr(r);
    return c != null ? c / r.group.group.benchmarkCpr : null;
  };
  const cot: CotMkt<DongCamp>[] = [
    { id: "camp", ten: "Camp", kieu: "sap", khoa: true, chinh: true, toiThieu: 200, rongToiDa: 360,
      sap: (r) => campLabel(r.camp), chu: (r) => campLabel(r.camp), nghia: { tang: "Từ A đến Z", giam: "Từ Z đến A" },
      o: (r, mo) => <TenMo onOpen={mo}>{campLabel(r.camp)}</TenMo> },
    { id: "hang", ten: "Hạng", kieu: "sap", sap: (r) => r.hang, nghia: { tang: "Rẻ nhất trước", giam: "Đắt nhất trước" },
      o: (r) => r.hang },
    { id: "de_xuat", ten: "Đề xuất", kieu: "loc", o: (r) => <DeXuat decision={r.verdict?.decision ?? null} /> },
    { id: "cpr", ten: "Cost/result", kieu: "sap", phai: true, sap: cpr, nghia: { tang: "Rẻ trước", giam: "Đắt trước" },
      o: (r) => <CprPill cpr={cpr(r)} benchmark={r.group.group.benchmarkCpr} /> },
    { id: "so_chuan", ten: "So chuẩn", kieu: "sap", sap: tyLe, nghia: { tang: "Rẻ hơn chuẩn trước", giam: "Đắt hơn chuẩn trước" },
      o: (r) => {
        const t = tyLe(r);
        if (t == null) return null;
        return <span className={t <= 1 ? "text-(--color-text-success)" : "text-(--color-text-danger)"}>{t <= 1 ? "−" : "+"}{pct(Math.abs(t - 1))}</span>;
      } },
    { id: "ky_truoc", ten: "Kỳ trước", kieu: "sap", phai: true, sap: (r) => r.so?.cprTruoc ?? null, nghia: { tang: "Rẻ trước", giam: "Đắt trước" },
      o: (r) => (r.so?.cprTruoc != null
        ? <>{money(r.so.cprTruoc)}<Delta cur={cpr(r)} prev={r.so.cprTruoc} goodWhenUp={false} /></>
        : r.verdict && r.so && <span className="text-(--color-text-tertiary)">mới</span>) },
    { id: "ky", ten: "Kỳ", kieu: "sap", sap: (r) => r.so?.ky ?? null, nghia: { tang: "Cũ trước", giam: "Mới trước" },
      o: (r) => (r.so ? weeks[r.so.ky].label : null) },
    { id: "result_ngay", ten: "Result/ngày", kieu: "sap", sap: (r) => (r.so ? r.so.p.results / r.so.ngay : null),
      nghia: { tang: "Ít trước", giam: "Nhiều trước" }, o: (r) => (r.so ? dec1(r.so.p.results / r.so.ngay) : null) },
    { id: "new_mess", ten: "New mess", kieu: "sap", sap: (r) => r.so?.p.newMessages || null, nghia: { tang: "Ít trước", giam: "Nhiều trước" },
      o: (r) => r.so?.p.newMessages || null },
    { id: "cost_mess", ten: "Cost/mess", kieu: "sap", phai: true, anMacDinh: true, sap: (r) => costPerNewMessage(r.so?.p),
      nghia: { tang: "Rẻ trước", giam: "Đắt trước" }, o: (r) => { const c = costPerNewMessage(r.so?.p); return c != null ? money(c) : null; } },
    { id: "sdt", ten: "SĐT", kieu: "sap", sap: (r) => r.so?.p.sdt ?? null, nghia: { tang: "Ít trước", giam: "Nhiều trước" },
      o: (r) => r.so?.p.sdt ?? null },
    { id: "cost_sdt", ten: "Cost/SĐT", kieu: "sap", phai: true, sap: (r) => costPerSdt(r.so?.p), nghia: { tang: "Rẻ trước", giam: "Đắt trước" },
      o: (r) => { const c = costPerSdt(r.so?.p); return c != null ? money(c) : null; } },
    { id: "khach", ten: "Khách mua", kieu: "sap", sap: (r) => r.so?.p.orders || null, nghia: { tang: "Ít trước", giam: "Nhiều trước" },
      o: (r) => r.so?.p.orders || null },
    { id: "cost_khach", ten: "Cost/khách", kieu: "sap", phai: true, anMacDinh: true, sap: (r) => costPerOrder(r.so?.p),
      nghia: { tang: "Rẻ trước", giam: "Đắt trước" }, o: (r) => { const c = costPerOrder(r.so?.p); return c != null ? money(c) : null; } },
    { id: "nhom", ten: "Nhóm SP", kieu: "loc", anMacDinh: true, o: (r) => r.group.group.label },
    { id: "ngay_len", ten: "Ngày lên", kieu: "sap", anMacDinh: true, sap: (r) => ngayLen(r.camp.startDate),
      nghia: { tang: "Lên sớm trước", giam: "Lên muộn trước" }, o: (r) => r.camp.startDate },
    // Dữ liệu chép từ Sheet ghi "—" = chưa đặt budget → ô trống (luật ô bảng Ticket/KH: không "—").
    { id: "budget", ten: "Budget/ngày", kieu: "thuong", phai: true, anMacDinh: true, o: (r) => (r.camp.budgetDaily && r.camp.budgetDaily !== "—" ? r.camp.budgetDaily : null) },
    { id: "ghi_chu", ten: "Ghi chú", kieu: "thuong", anMacDinh: true, rongToiDa: 260, chu: (r) => r.camp.note, o: (r) => r.camp.note || null },
  ];
  const cotDs: CotDanhSach<DongCamp>[] = [
    { id: "camp", ten: "Camp", rong: "minmax(0,2fr)", dienThoai: "tren", o: (r) => campLabel(r.camp) },
    { id: "de_xuat", ten: "Đề xuất", rong: "minmax(0,1fr)", dienThoai: "duoi", o: (r) => <DeXuat decision={r.verdict?.decision ?? null} /> },
    { id: "cpr", ten: "Cost/result", rong: "minmax(0,1fr)", phai: true, dienThoai: "duoiPhai",
      o: (r) => <CprPill cpr={cpr(r)} benchmark={r.group.group.benchmarkCpr} /> },
  ];

  return (
    <>
      <style>{`
        .ads-muted { color: var(--ink-3); font-size: .74rem; font-weight: 500 }
        .ads-caption { margin: 0 0 8px }
        .ads-decide { margin-bottom: 8px }
        .ads-decide-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 6px; margin-bottom: 10px }
        .ads-decide-head h2 { font-size: 1.05rem; margin: 0 }
        .ads-decide-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px }
        .ads-decide-card { background: var(--surface); border: 1px solid var(--line); border-radius: var(--wiki-radius-sm); padding: 12px 14px }
        .ads-decide-title { display: flex; align-items: center; gap: 6px; font-weight: 600; font-size: .9rem }
        .ads-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block }
        .ads-decide-hint { margin: 2px 0 6px }
        .ads-decide-item { display: block; width: 100%; text-align: left; background: none; border: 0; border-top: 1px solid var(--line); padding: 8px 4px; cursor: pointer; color: inherit; font: inherit }
        .ads-decide-item:hover { background: var(--surface-2) }
        .ads-decide-name { font-weight: 600; font-size: .84rem; color: var(--ink) }
        .ads-reason { font-size: .76rem; color: var(--ink-2); line-height: 1.4 }
        .ads-flag { font-size: .74rem; color: var(--a1-ink); line-height: 1.4 }
        .ads-stale { margin: 10px 0 0 }
        .section-head { display: flex; align-items: center; gap: 8px; margin: 22px 0 10px; font-size: .76rem; font-weight: 600; text-transform: uppercase; letter-spacing: .05em; color: var(--ink-3) }
        .section-head::after { content: ''; flex: 1; height: 1px; background: var(--line) }
        .section-head.active { color: var(--good) }
        .cpr-pill { display: inline-block; font-family: var(--font-mono); font-size: .72rem; font-weight: 600; padding: 2px 8px; border-radius: 4px; font-variant-numeric: tabular-nums; white-space: nowrap }
        .ads-delta { font-weight: 700; font-size: .8rem }
        .ads-delta-good { color: var(--good) }
        .ads-delta-bad { color: var(--color-text-danger) }
        .ads-sub td:first-child { padding-left: 26px; color: var(--ink-2); font-size: .8rem }
        .ads-sub-num, .ads-note { display: block; font-size: .7rem; color: var(--ink-3); font-weight: 500; white-space: nowrap }
        .ads-note { white-space: normal; max-width: 260px }
        .sdt-val { font-weight: 600; color: var(--good) }
        .ad-name-col { white-space: nowrap }
        .inactive-table { opacity: 0.7 }
        .ads-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px; margin: 12px 0 14px }
        .ads-stat { background: var(--surface); border: 1px solid var(--line); border-radius: var(--wiki-radius-sm); padding: 12px 14px }
        .ads-stat .num { font-family: var(--font-mono); font-size: 1.3rem; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -.02em }
        .ads-stat .lab { font-size: .72rem; color: var(--ink-3); font-weight: 500; margin-top: 2px }
        @media (max-width: 640px) {
          .ads-stats { grid-template-columns: repeat(2, 1fr) }
          .cpr-pill { font-size: .66rem; padding: 2px 5px }
        }
      `}</style>
      <DecisionPanel judged={judged} periodLabel={latestLabel} onOpen={open} />

      <div ref={tabsRef} className="scroll-mt-20">
        <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
          <TabsList aria-label="Góc xem kết quả quảng cáo" variant="pill" className="mb-3 max-w-full flex-wrap">
            {TABS.map((t) => <TabsTrigger key={t.id} value={t.id}>{t.label}</TabsTrigger>)}
          </TabsList>
          <TabsContent value="camp">
            <BangMkt
              bang="mkt_ads_tab"
              tieuDe="Chiến dịch"
              nhan="camp"
              viDuTen="VD: Camp nên tắt"
              rows={dong}
              khoa={(r) => r.camp.key}
              cot={cot}
              cotDs={cotDs}
              truong={TRUONG_ADS}
              tabCoDinh={TAB_ADS}
              timTrong={(r) => [campLabel(r.camp), r.camp.note].filter(Boolean).join(" ")}
              chiTiet={(r) => (
                <>
                  <CampDetail weeks={weeks} group={r.group} camp={r.camp} verdict={r.verdict} />
                  {r.group.camps.length > 1 && (
                    <>
                      <div className="section-head">Cả creative · {r.group.camps.length} camp (số gộp)</div>
                      <CampDetail weeks={weeks} group={r.group} gon />
                    </>
                  )}
                </>
              )}
              tabRieng={tabRieng}
              coTab={coTab}
              quyenTabChung={quyenTabChung}
              timGoiY="Tên camp, creative, ghi chú…"
              rongThat={{ tieuDe: "Chưa có camp nào", moTa: "Kết quả Facebook Ads từng kỳ sẽ hiện ở đây." }}
            />
          </TabsContent>
          <TabsContent value="trend">
            <TrendTable weeks={weeks} groups={groups} verdicts={verdicts} onOpen={open} />
          </TabsContent>
          <TabsContent value="period">
            <PeriodDetail weeks={weeks} periodIdx={periodIdx} onPeriod={setPeriodIdx} onOpen={open} />
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
