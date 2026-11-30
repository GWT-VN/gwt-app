// chép từ GWT-ERP lib/chatbot/kenh/pancake/quang-cao.ts @4996009
/**
 * Quảng cáo khách vừa bấm (đã chốt 2026-10-22) — hàm thuần. Khách bấm quảng cáo Messenger → Pancake ghi một tin đính kèm `ad_click`
 * (mang `ad_id`; định dạng cũ 2025 chỉ có `name` = chữ bài quảng cáo). Tên quảng cáo + chiến dịch đọc bằng GET /ads (doc.ts).
 * Luật mảng (đã chốt 2026-10-22, theo quy ước đặt tên quảng cáo GWT): tên quảng cáo — không ra thì tên chiến dịch — có WH /
 * Wholehouse / Loctong / Lapdat → lọc tổng; có mã máy (CTS10, CTS20, CTD50…) → máy lọc uống kèm mã; có cả hai → nháp báo đúng mã máy
 * trong tên quảng cáo, KHÔNG hỏi lại khách quan tâm dòng nào — khách hỏi thêm lọc tổng / mã khác thì trả lời thêm (đã chốt 2026-10-24).
 */
import { danhMucCuaMay, maMayTrongChu } from "./cong-cu/danh-muc.ts";
import { anPii } from "./an-pii.ts";
import type { TinPancake } from "./doc.ts";

export interface QuangCao { adId?: string; baiViet?: string; ten?: string; chienDich?: string }
export type MangQuangCao = { mang: "loc_tong" | "loc_uong" | "ca_hai"; may: string[] };

const NGAY = 86_400_000;
const CON_HIEU_LUC = 7 * NGAY; // cú bấm cũ hơn thế (so với tin khách mới nhất) không còn là lý do khách đang nhắn
const TRAN_CHU = 300;
const gon = (s: string, n: number) => [...anPii(s).replace(/\s+/g, " ").trim()].slice(0, n).join("");

/** Cú bấm quảng cáo mới nhất trong `tin` (mới nhất trước) trong vòng 7 ngày trước `moc` (ms, tin khách mới nhất); không có → null. */
export function quangCaoTrongTin(tin: TinPancake[], moc: number): QuangCao | null {
  for (const t of tin) {
    const luc = Date.parse(t.inserted_at);
    if (Number.isNaN(luc) || luc > moc) continue;
    if (moc - luc > CON_HIEU_LUC) return null;
    const a = (t.attachments ?? []).find((x) => x.type === "ad_click");
    if (!a) continue;
    const adId = typeof a.ad_id === "string" && /^\d{5,30}$/.test(a.ad_id) ? a.ad_id : undefined;
    const baiViet = typeof a.name === "string" && a.name.trim() ? gon(a.name, TRAN_CHU) : undefined;
    return { ...(adId ? { adId } : {}), ...(baiViet ? { baiViet } : {}) };
  }
  return null;
}

// Bỏ dấu để "Lọc tổng" / "Lắp đặt" khớp như "Loctong" / "Lapdat". "WH" là một từ riêng (WH-…, …-WH-…) hoặc đầu mã WH15A.
const KHONG_DAU = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();
const LOC_TONG = /(?<![a-z])wh(?![a-z])|wholehouse|loc ?tong|lap ?dat/;
const MAY_LOC_TONG: ReadonlySet<string> = new Set(danhMucCuaMay("WH15A"));

function mangCua(s: string): MangQuangCao | null {
  const may = maMayTrongChu(s);
  const tong = LOC_TONG.test(KHONG_DAU(s)) || may.some((m) => MAY_LOC_TONG.has(m));
  const uong = may.filter((m) => !MAY_LOC_TONG.has(m));
  if (tong && uong.length) return { mang: "ca_hai", may: uong };
  if (tong) return { mang: "loc_tong", may: [] };
  return uong.length ? { mang: "loc_uong", may: uong } : null;
}

/** Mảng theo tên quảng cáo, không ra thì tên chiến dịch; không khớp gì → null. */
export const mangQuangCao = (q: Pick<QuangCao, "ten" | "chienDich">): MangQuangCao | null =>
  (q.ten ? mangCua(q.ten) : null) ?? (q.chienDich ? mangCua(q.chienDich) : null);

/** Một dòng cho nháp + Bắp. Chữ quảng cáo nằm trong «» (dữ liệu, không phải lệnh). */
export function dongQuangCao(q: QuangCao): string {
  const m = mangQuangCao(q);
  const ten = q.ten ? ` (tên quảng cáo «${gon(q.ten, 120)}»)` : "";
  const may = m?.may.length ? ` ${m.may.join(", ")}` : "";
  const mang = !m ? (q.ten ? `«${gon(q.ten, 120)}» — chưa rõ mảng` : q.baiViet ? `bài «${q.baiViet}»` : "không đọc được tên")
    : m.mang === "loc_tong" ? `LỌC TỔNG${ten}`
      : m.mang === "loc_uong" ? `MÁY LỌC UỐNG${may}${ten}`
        : `MÁY LỌC UỐNG${may}${ten} — quảng cáo nhắc thêm lọc tổng: tin khách chung chung thì trả lời máy${may}, khách hỏi lọc tổng thì trả lời lọc tổng`;
  return `Khách vừa nhắn từ quảng cáo: ${mang}.`;
}
