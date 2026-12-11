import type { Nhom } from "./phan-loai.ts";
import { tachDoan } from "./dung-tin.ts";
import { MUA_O_DAU, type KetQuaTra } from "./tu-tra.ts";
import { mangQuangCao, type QuangCao } from "./quang-cao.ts";

/** R3: chỉ ba nhóm này được tự gửi. */
export const NHOM_DUOC_GUI: ReadonlySet<string> = new Set(["tu_van", "loi_loc", "hoi_gia"]);

// Bot được báo giá bán trực tiếp + khuyến mãi + quà đúng như Masterdata (anh Dũng chốt 2026-11-27: "báo giá bán trực tiếp và
// kèm quà"). Còn chuyển người: khách mặc cả / trả góp / voucher, và mọi tin khách nhắc Shopee (giá Shopee dao động theo voucher).
// "rẻ hơn" chỉ chặn khi là MẶC CẢ ("rẻ hơn chút được không"); "có loại nào rẻ hơn không" là hỏi phương án → bot trả lời (lọc tổng: bot báo giá).
const KHACH_HOI_GIAM = /trả góp|giảm thêm|bớt|rẻ hơn (?:chút|tí|xíu|nữa|được|đc|dc)|giá tốt|voucher/i;
const TRA_LOI_TRA_GOP = /trả góp/i;
// Khách hay gõ không dấu → so thêm trên bản bỏ dấu, chỉ cụm cụ thể.
const KHACH_HOI_GIAM_KHONG_DAU = /\b(?:tra gop|giam them|bot (?:cho|gia|duoc)|re hon (?:chut|ti|xiu|nua|duoc|dc)|gia tot|voucher)\b/;
const KHACH_NHAC_SHOPEE = /\b(?:s+h?o+p+e+|sp shopee)\b/; // shopee, sopee, shoppe, shope — so trên bản bỏ dấu
// Câu "mua ở đâu" đã duyệt (anh Dũng 2026-12-07) là chỗ DUY NHẤT bot được nhắc Shopee: bỏ đúng câu đó (xưng anh/chị/anh/chị) trước khi soi.
const MUA_O_DAU_RE = new RegExp(MUA_O_DAU.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll("anh/chị", "(?:anh/chị|anh|chị)"), "gi");
const boDau = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

/** Lý do phải chuyển người TRƯỚC khi soạn; null = được soạn. */
export function chanTruocSoan(o: {
  nhom: Nhom | null; gap: boolean; coAnh: boolean; nvTrong24h: boolean;
  botLuotHomNay: number; daGuiHomNay: number; tranNgay: number; tinKhach: string; tranLuot?: number;
}): string | null {
  if (!o.nhom || !NHOM_DUOC_GUI.has(o.nhom)) return `nhom_${o.nhom ?? "chua_phan_loai"}`;
  if (o.gap) return "gap";
  if (o.coAnh) return "khach_gui_anh";
  if (o.nvTrong24h) return "nv_dang_xu_ly";
  if (o.botLuotHomNay >= (o.tranLuot ?? 3)) return "qua_3_luot"; // tranLuot: chỉ đợt thử (PANCAKE_TRAN_LUOT + PANCAKE_CHI_KHACH)
  if (o.daGuiHomNay >= o.tranNgay) return "qua_tran_ngay";
  if (KHACH_NHAC_SHOPEE.test(boDau(o.tinKhach))) return "hoi_shopee";
  if (/chiet khau/.test(boDau(o.tinKhach))) return "hoi_tra_gop_giam_gia"; // anh Dũng 2026-12-08: hỏi chiết khấu → NV, mọi nhóm
  if (o.nhom === "hoi_gia" && (KHACH_HOI_GIAM.test(o.tinKhach.normalize("NFC")) || KHACH_HOI_GIAM_KHONG_DAU.test(boDau(o.tinKhach)))) return "hoi_tra_gop_giam_gia";
  return null;
}

// anh Dũng chốt 2026-11-30: khách xin TƯ VẤN lọc tổng (chọn bộ, nhà mình dùng bộ nào…) → bot không tự tư vấn, chỉ xin SĐT rồi
// báo NV. Hỏi GIÁ lọc tổng vẫn để bot báo giá + quà. Nhận lọc tổng: tin khách nhắc lọc tổng / WH.. / đầu nguồn, hoặc khách
// vừa bấm quảng cáo mảng lọc tổng (quảng cáo nhắc cả máy lọc uống — "ca_hai" — không tính).
const KHACH_NHAC_LOC_TONG = /loc ?tong|(?<![a-z])wh ?\d|wholehouse|dau nguon/;
export const laTuVanLocTong = (o: { nhom: Nhom | null; tinKhach: string; quangCao?: QuangCao | null }): boolean =>
  o.nhom === "tu_van" && (KHACH_NHAC_LOC_TONG.test(boDau(o.tinKhach)) || (o.quangCao ? mangQuangCao(o.quangCao)?.mang === "loc_tong" : false));
// Thẻ lọc tổng cố định (thẻ 4 bộ + câu chốt, không đọc câu hỏi) CHỈ cho câu hỏi mẫu của quảng cáo (khách bấm nút có sẵn);
// khách tự gõ — kể cả có nhắc lọc tổng — thì bot soạn theo nội dung khách hỏi (anh Dũng 11/12). Câu mẫu đo từ log 11/12:
// "Tư vấn tôi hệ thống lọc tổng?" (5 hội thoại); "Liên hệ hotline" đi kèm được. "Giá hệ thống lọc tổng…" vẫn để bot báo giá.
const chuanCau = (s: string) => boDau(s).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const CAU_MAU_LOC_TONG = new Set(["tu van toi he thong loc tong"]);
const CAU_MAU_DI_KEM = new Set(["lien he hotline"]);
export const laCauMauLocTong = (tinKhach: string): boolean => {
  const dong = tinKhach.split("\n").map(chuanCau).filter(Boolean);
  return dong.some((d) => CAU_MAU_LOC_TONG.has(d)) && dong.every((d) => CAU_MAU_LOC_TONG.has(d) || CAU_MAU_DI_KEM.has(d));
};
// Tag gợi ý (demo 2026-12-08, chưa gắn thật): theo cách NV gắn trên page Lọc tổng (audit 90 ngày) — POE = lọc tổng, POU = máy lọc
// uống. Tiềm năng / Không tiềm năng / Chưa gọi được NV gắn sau khi gọi → bot không đoán.
const MAY_UONG = /(?<![a-z])(?:cts|ctd|gn|ush|dn|gpun|gtun) ?-?\d/;
export function goiYTag(o: { maMay: string | null; tinKhach: string; quangCao?: QuangCao | null }): string | null {
  const may = boDau(o.maMay ?? ""), tin = boDau(o.tinKhach), mang = o.quangCao ? mangQuangCao(o.quangCao)?.mang : undefined;
  if (/^wh/.test(may) || KHACH_NHAC_LOC_TONG.test(tin) || mang === "loc_tong") return "POE - Tư vấn";
  if (MAY_UONG.test(may) || MAY_UONG.test(tin) || mang === "loc_uong") return "POU - Tư vấn";
  return null;
}
// anh Dũng chốt 2026-12-03 ("không phải cứ mặc định là xin số"): gửi thẻ THE_LOC_TONG (4 bộ, ảnh có giá) TRƯỚC, câu chốt SAU.
export const THE_LOC_TONG = "sosanhwh2";
// Câu chốt học từ chị Trang 2026-12-08: hỏi ngân sách, xin bản vẽ điện nước + SĐT, hoặc hotline. Khách đã để số → chỉ xin bản vẽ.
export const xinSoLocTong = (hotline: string, daCoSo: boolean): string => daCoSo
  ? "Không biết các mẫu trên có phù hợp với ngân sách của nhà mình không ạ? Nếu được, anh/chị gửi giúp em bản vẽ điện nước để chuyên gia lọc tổng bên em tư vấn chi tiết ạ."
  : "Không biết các mẫu trên có phù hợp với ngân sách của nhà mình không ạ? Nếu được, anh/chị cho em xin thêm bản vẽ điện nước và số điện thoại "
    + `để chuyên gia lọc tổng bên em tư vấn chi tiết, hoặc anh/chị có thể liên hệ chuyên gia của hãng qua hotline ${hotline} ạ.`;

/** Lý do chuyển người SAU khi soạn; null = được tự gửi. */
export function chanSauSoan(k: KetQuaTra): string | null {
  if (k.khongTraLoi) return "khong_tra_loi";
  if (k.canNv) return "can_nv";
  if (k.chanTuGui[0]) return k.chanTuGui[0];
  if (!k.traLoi.trim() && !k.the) return "rong"; // có thẻ thì tra_loi rỗng là đúng (khách nhận y hệt tin thẻ)
  if (tachDoan(k.traLoi).length > 6) return "qua_6_doan";
  if (TRA_LOI_TRA_GOP.test(k.traLoi.normalize("NFC"))) return "tra_loi_nhac_tra_gop";
  if (KHACH_NHAC_SHOPEE.test(boDau(k.traLoi.normalize("NFC").replace(MUA_O_DAU_RE, "")))) return "tra_loi_nhac_shopee"; // lưới sau lời dặn: khách không nhắc Shopee (nhắc thì đã chuyển NV) → bot không được nói
  return null;
}
