import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { NutMoTen } from "@/components/ui/list-view";
import { chuChinh } from "@/components/ui/table-styles";
import { cn } from "@/lib/utils";
import type { Camp, Decision } from "@/lib/marketing/ads-analysis";
import { TEN_DE_XUAT } from "@/app/wiki/marketing/du-lieu/truong-mkt";

/** Tiền (đồng) → "689k" / "12,6tr". */
export function money(dong: number): string {
  if (dong >= 1_000_000) return `${(dong / 1_000_000).toFixed(1).replace(".", ",")}tr`;
  return `${Math.round(dong / 1000)}k`;
}

/** Số lẻ 1 chữ số kiểu Việt: 2,4 */
export function dec1(v: number): string {
  return v.toFixed(1).replace(".", ",");
}

export function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

export function campLabel(c: Pick<Camp, "creative" | "name" | "startDate">): string {
  return c.name === c.creative ? `${c.name} · lên ${c.startDate}` : `${c.creative} · ${c.name} · lên ${c.startDate}`;
}

/**
 * Tên mở bản ghi ở CỘT CHÍNH của mọi bảng Marketing / Ads (CEO 30/11): chữ chính (550 14/20, `--color-text-cot-chinh`)
 * dù bảng có bật `cotChinh` hay không, rê gạch chân như tên khách ở Ticket — không phải Button link xanh. `<button>`
 * (Enter/Space tự nhiên); hàng vẫn nhận chuột ở các ô khác. Câu dài xuống dòng (không cắt câu mẫu — a11y 27/11).
 * Tên truy cập = chữ đang hiện (WCAG 2.5.3, kể cả badge "Mới"/"Tắt" trong nút); `ngu` = ngữ cảnh chỉ đọc cho trình đọc
 * màn hình, đặt TRƯỚC chữ hiện (vd tên creative cho dòng con "↳ lên 01/11").
 */
export function TenMo({ onOpen, children, ngu }: { onOpen: () => void; children: ReactNode; ngu?: string }) {
  return (
    <NutMoTen onClick={onOpen} ngu={ngu} className={cn(chuChinh, "whitespace-normal [overflow-wrap:anywhere]")}>
      {children}
    </NutMoTen>
  );
}

type Tone = "good" | "ok" | "warn" | "bad";

/** Màu theo CPR so với chuẩn: ≤ 80% xanh lá · ≤ chuẩn xanh dương · < 1,5 lần vàng · còn lại đỏ. */
export function toneOf(cpr: number, benchmark: number): Tone {
  const r = cpr / benchmark;
  if (r <= 0.8) return "good";
  if (r <= 1) return "ok";
  if (r < 1.5) return "warn";
  return "bad";
}

/** Màu token semantic của DS Badge (trước 21/12 là viên tự vẽ `.cpr-pill` + màu wiki riêng). */
const TONE_MAU = { good: "success", ok: "info", warn: "warning", bad: "danger" } as const satisfies Record<Tone, string>;

export function CprPill({ cpr, benchmark }: { cpr: number | null; benchmark: number }) {
  if (cpr == null) return null;
  return (
    <Badge variant="soft" color={TONE_MAU[toneOf(cpr, benchmark)]} className="tabular-nums">
      {money(cpr)}
    </Badge>
  );
}

/** Đề xuất = CHỮ (khuôn 08/12 A6: nhãn màu duy nhất của hàng là `CprPill`): nên tắt đỏ, tăng budget xanh, theo dõi / thiếu số vàng. */
const MAU_DE_XUAT: Partial<Record<Decision, string>> = {
  off: "text-(--color-text-danger)",
  scale: "text-(--color-text-success)",
  watch: "text-(--color-text-warning)",
  stale: "text-(--color-text-warning)",
};

export function DeXuat({ decision }: { decision: Decision | null }) {
  if (!decision) return <span className="text-(--color-text-tertiary)">Đã tắt</span>;
  return <span className={MAU_DE_XUAT[decision]}>{TEN_DE_XUAT[decision]}</span>;
}

/** Mũi tên so với kỳ trước. `goodWhenUp` = tăng là tốt; `neutral` = chỉ báo hướng, không tô màu. */
export function Delta({
  cur,
  prev,
  goodWhenUp,
  neutral = false,
}: {
  cur: number | null;
  prev: number | null | undefined;
  goodWhenUp: boolean;
  neutral?: boolean;
}) {
  if (cur == null || prev == null || prev === 0) return null;
  const p = (cur - prev) / prev;
  if (Math.abs(p) < 0.05) return <span className="ads-delta ads-muted"> →</span>;
  const up = p > 0;
  const cls = neutral ? "ads-muted" : up === goodWhenUp ? "ads-delta-good" : "ads-delta-bad";
  return (
    <span className={`ads-delta ${cls}`} title={`${up ? "+" : "−"}${pct(Math.abs(p))} so với kỳ trước`}>
      {up ? " ↑" : " ↓"}
    </span>
  );
}
