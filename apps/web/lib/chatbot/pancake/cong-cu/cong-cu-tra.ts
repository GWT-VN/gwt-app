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
import { khoiBaiNap, khoiSoLieu, khoiThongSo, traLoiGiaDanhMuc, type BaiNap, type DoanThongSo } from "./so-lieu-chu.ts";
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
// chị Trang 2026-12-08 (tag «Chị Trang»): mỗi cỡ đưa 2 phương án — bản thường và bản ECO rẻ hơn; cỡ theo loại nhà, số phòng tắm, số người.
// chị Trang 2026-12-11: luật chọn cỡ mới (thay "nhà đất từ 3 phòng tắm và trên 4 người"); nhà mặt đất đúng 4 người → 15A (anh Dũng hỏi lại).
export const PHU_HOP_LOC_TONG = "CHỌN CỠ (ghi kèm mỗi bộ khi báo giá lọc tổng; áp cho cả bản thường và bản ECO):\n"
  + "• Nhà mặt đất (nhà phố, nhà đất, biệt thự): từ 4 người trở xuống → WH15A, WH15A ECO; từ 5 người trở lên → WH30A, WH30A ECO. "
  + "Khách nói khoảng (vd 4–5 người) → lấy số lớn (không giải thích cách chọn này với khách).\n"
  + "• Chung cư: 2 phòng vệ sinh trở xuống → WH15A, WH15A ECO; từ 3 phòng vệ sinh → báo khách nên dùng WH30A, WH30A ECO nếu nhiều người, "
  + "còn ít người hoặc không dùng cả 3 phòng vệ sinh cùng lúc thì WH15A, WH15A ECO.\n"
  + "Luôn giới thiệu kèm bản ECO, không chỉ bản thường.\n"
  + "Mỗi cỡ có 2 bản: bản thường xử lý cặn canxi/magie và thêm clo dư, mùi/màu lạ, chất hữu cơ, kim loại nặng; "
  + "bản ECO chi phí thấp hơn, tập trung xử lý cặn canxi/magie, hỗ trợ xử lý clo dư và cặn.";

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
  // Bài đã duyệt ở kênh nạp Discord (anh Dũng 2026-12-22: khách cũng được trả lời theo thông số mới). Hỏng → không có bài, số liệu vẫn trả.
  // ponytail: đọc hết bài rồi khớp mã máy trong code — bảng mới có vài bài; tới hàng trăm bài thì thêm cột mã máy để lọc ở DB.
  const docBaiNap = async (): Promise<BaiNap[]> => {
    try {
      const { data, error } = await sb.from("knowledge_docs").select("title,doc_type,content_md")
        .eq("source", "discord_nap").is("thay_boi", null).neq("doc_type", "noi_bo").order("updated_at", { ascending: false });
      return error ? [] : ((data ?? []) as BaiNap[]);
    } catch { return []; }
  };
  let gia: Promise<ReadonlySet<number>> | undefined; // một lần mỗi bộ công cụ (mỗi lượt chạy)
  return {
    giaDanhMuc: () => (gia ??= Promise.all([...MA_MAY].map(async (m) => [m, await docMay(m).catch(() => null)] as const)).then(tapGiaDayDu)),
    timTaiLieu: async (cau) => (await retrieveChunks(cau.slice(0, 300), CONFIG.TOP_K, rpc)).chunks.slice(0, 6)
      .map((c) => ({ tieuDe: c.documentTitle, noiDung: c.content })),
    traMay: async (ma) => {
      const sl = await docMay(ma);
      const [ts, nap] = sl ? await Promise.all([docThongSo(sl.maNoiBo).then(khoiThongSo), docBaiNap().then((b) => khoiBaiNap(b, [...sl.maNoiBo, ma]))]) : ["", ""];
      const khoi = [khoiSoLieu(sl), ts, nap].filter(Boolean).join("\n");
      // Máy ngừng bán: số liệu vẫn trả (lõi, bảo hành cho khách cũ), kèm một dòng để model không báo giá máy như còn bán.
      return khoi && NGUNG_BAN.has(ma.trim().toUpperCase()) ? `LƯU Ý: máy ${ma.trim().toUpperCase()} đã NGỪNG BÁN — vẫn bán lõi, vẫn bảo hành; không báo giá máy.\n${khoi}` : khoi;
    },
    bangGia: async (nhom) => {
      const ds = await Promise.all(nhomBaoGia(CAU_NHOM[nhom] ?? "").map(async (n) => ({
        // chị Trang 2026-12-08: bảng giá lọc tổng đủ 4 bộ, cả bản ECO (thay luật 2026-11-27 giấu ECO).
        ten: n.ten, ds: await Promise.all(n.dsMay.map((m) => docMay(m).catch(() => null))),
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
