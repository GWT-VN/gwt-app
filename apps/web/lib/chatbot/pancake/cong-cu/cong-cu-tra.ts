// chép từ GWT-ERP lib/chatbot/db/cong-cu-tra.ts @c2f3719 (bỏ giaDanhMuc — chỉ cho thẻ; một client Masterdata cho mọi nguồn)
/**
 * Công cụ CHỈ ĐỌC cho model tự tra khi soạn nháp: truy hồi kho tài liệu, số liệu máy Masterdata (khối chữ như lõi),
 * bảng giá các dòng, tồn Shopee. Không ghi gì.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { CONFIG } from "./config.ts";
import { MA_MAY, NGUNG_BAN, nhomBaoGia } from "./danh-muc.ts";
import { tapGiaDayDu } from "../gia-the.ts";
import { docSoLieuMay } from "./masterdata.ts";
import { retrieveChunks, type RpcFn } from "./retrieve.ts";
import { khoiSoLieu, khoiThongSo, traLoiGiaDanhMuc, type DoanThongSo } from "./so-lieu-chu.ts";
import { tomTatTon, type DongTon } from "./ton-kho.ts";

export type NhomGia = "de_ban" | "am_tu" | "loc_tong" | "tat_ca";

export interface CongCuTra {
  timTaiLieu(cau: string): Promise<{ tieuDe: string; noiDung: string }[]>;
  traMay(ma: string): Promise<string>;
  bangGia(nhom: NhomGia): Promise<string>;
  tonKho(ma: string): Promise<string>;
  /** Tập giá Masterdata (máy, lõi, KM, quà) để kiểm số tiền trong chữ thẻ (gia-the.ts). Ném = đọc hỏng → tin thẻ có tiền không gửi. */
  giaDanhMuc?(): Promise<ReadonlySet<number>>;
}

const CAU_NHOM: Record<NhomGia, string> = { de_ban: "máy để bàn", am_tu: "âm tủ", loc_tong: "lọc tổng", tat_ca: "" };
// anh Dũng 2026-12-03: báo giá lọc tổng phải nói bộ nào hợp nhà nào (cùng ý chữ thẻ sosanhwh2).
export const PHU_HOP_LOC_TONG = "PHÙ HỢP (ghi kèm mỗi bộ khi báo giá lọc tổng):\n"
  + "• WH15A: căn hộ chung cư hoặc gia đình ít người.\n• WH30A: nhà biệt thự hoặc gia đình nhiều người.";

/** `sb`: client Masterdata (schema mặc định chatbot) — RPC truy hồi; `.schema("api"|"public"|"sales")` cho số liệu máy và tồn. */
export function taoCongCuTra(sb: SupabaseClient): CongCuTra {
  const rpc: RpcFn = (name, args) => sb.rpc(name, args) as never;
  const docMay = (ma: string) => docSoLieuMay(ma.trim().slice(0, 40) || null, sb as never);
  // Thông số đọc từ tài liệu masterdata_sync của đúng mã (tiêu đề kết thúc "(MÃ)"). Hỏng → không có thông số, số liệu máy vẫn trả.
  const docThongSo = async (ma: string[]): Promise<DoanThongSo[]> => {
    try {
      const { data: docs, error } = await sb.from("documents").select("id,title").eq("source", "masterdata_sync").eq("status", "da_xu_ly");
      if (error) return [];
      const maCua = new Map<string, string>();
      for (const d of (docs ?? []) as { id: string; title: string }[]) {
        const m = ma.find((c) => d.title.trim().endsWith(`(${c})`));
        if (m) maCua.set(d.id, m);
      }
      if (!maCua.size) return [];
      const { data: ch, error: e2 } = await sb.from("chunks").select("document_id,content,metadata").in("document_id", [...maCua.keys()]);
      if (e2) return [];
      return ((ch ?? []) as { document_id: string; content: string; metadata?: { headingPath?: string[]; elementIds?: string[] } }[]).map((c) => ({
        ma: maCua.get(c.document_id) ?? "", muc: c.metadata?.headingPath?.[1] ?? "", noiDung: c.content ?? "",
        thuTu: Number(/e(\d+)/.exec(c.metadata?.elementIds?.[0] ?? "")?.[1] ?? 0),
      }));
    } catch { return []; }
  };
  let gia: Promise<ReadonlySet<number>> | undefined; // một lần mỗi bộ công cụ (mỗi lượt chạy)
  return {
    giaDanhMuc: () => (gia ??= Promise.all([...MA_MAY].map(async (m) => [m, await docMay(m).catch(() => null)] as const)).then(tapGiaDayDu)),
    timTaiLieu: async (cau) => (await retrieveChunks(cau.slice(0, 300), CONFIG.TOP_K, rpc)).chunks.slice(0, 6)
      .map((c) => ({ tieuDe: c.documentTitle, noiDung: c.content })),
    traMay: async (ma) => {
      const sl = await docMay(ma);
      const ts = sl ? khoiThongSo(await docThongSo(sl.maNoiBo)) : "";
      const khoi = [khoiSoLieu(sl), ts].filter(Boolean).join("\n");
      // Máy ngừng bán: số liệu vẫn trả (lõi, bảo hành cho khách cũ), kèm một dòng để model không báo giá máy như còn bán.
      return khoi && NGUNG_BAN.has(ma.trim().toUpperCase()) ? `LƯU Ý: máy ${ma.trim().toUpperCase()} đã NGỪNG BÁN — vẫn bán lõi, vẫn bảo hành; không báo giá máy.\n${khoi}` : khoi;
    },
    bangGia: async (nhom) => {
      const ds = await Promise.all(nhomBaoGia(CAU_NHOM[nhom] ?? "").map(async (n) => ({
        // anh Dũng chốt 2026-11-27: bảng giá lọc tổng chỉ WH30A, WH15A; bản ECO chỉ giới thiệu khi khách hỏi phương án rẻ hơn (tra_may).
        ten: n.ten, ds: await Promise.all(n.dsMay.filter((m) => !/^WH\d+AECO$/.test(m)).map((m) => docMay(m).catch(() => null))),
      })));
      const soLieu = traLoiGiaDanhMuc(ds, { xinSo: false, daCoSo: false })?.soLieu ?? "";
      return soLieu && /\bWH15A\b|\bWH30A\b/.test(soLieu) ? `${soLieu}\n${PHU_HOP_LOC_TONG}` : soLieu;
    },
    // Tồn Shopee tạm: Bắp ghi sales.shopee_stocks 15 phút/lần; chỉ service_role đọc được. Đọc hỏng → nơi gọi báo lỗi tra.
    tonKho: async (ma) => {
      const { data, error } = await sb.schema("sales").from("shopee_stocks")
        .select("item_name,model_name,item_sku,model_sku,item_status,stock,synced_at").limit(5000);
      if (error) throw new Error("TON_KHO_DOC");
      return tomTatTon(ma, (data ?? []) as DongTon[], new Date());
    },
  };
}
