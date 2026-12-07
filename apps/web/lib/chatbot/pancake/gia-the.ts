// chép từ GWT-ERP lib/chatbot/kenh/pancake/gia-the.ts @4996009 (+ giá niêm yết lõi vào tập giá)
/**
 * Kiểm giá trong chữ thẻ trả lời nhanh (đã chốt 2026-10-26, spec gửi thẻ §4.1): tin thẻ có số tiền chỉ được bot gửi khi MỌI số
 * tiền bằng ĐÚNG một giá Masterdata hiện tại — chữ thẻ là bản xuất một ngày, giá / khuyến mãi đổi theo tháng. Hàm thuần.
 */
import { NGUNG_BAN } from "./cong-cu/danh-muc.ts";
import type { SoLieuMay } from "./cong-cu/masterdata.ts";
import { tinCuaThe } from "./the-tra-loi.ts";

// Số có nhóm nghìn (39.950.000 / 39,950,000 / 30 950 000 — một kiểu dấu trong một số) hoặc số thường / thập phân, kèm đơn vị tiền
// nếu có; "1tr2" = 1,2 triệu. Không bắt đầu giữa một số (SĐT 0912.345.678 không thành 912.345.678). Đơn vị phải đứng riêng
// (không dính chữ sau: "500 đã", "5km", "5 trong 1" không phải tiền).
const SO = /(?<![\d.,])(\d{1,3}(?:([., ])\d{3})(?:\2\d{3})*|\d+(?:[.,]\d+)?)\s*(triệu|tr|nghìn|ngàn|k|vnđ|vnd|đồng|đ|₫)?(\d{1,2})?(?!\p{L})/giu;
const NHOM_NGHIN = /^\d{1,3}(?:[., ]\d{3})+$/;
const NHIEU_NHOM = /^\d{1,3}(?:([.,])\d{3})(?:\1\d{3})+$/;
const SAU_84 = /\(?\+?84\)?\s*$/; // "+84 912.345.678" / "(+84) 912…" là SĐT
const TIEN_TOI_THIEU = 1000; // "2 đồng hồ" không phải tiền

/**
 * Số tiền trong chữ: số có ≥ 2 nhóm nghìn (dấu . hoặc ,), hoặc số kèm đơn vị đ / ₫ / đồng / vnđ / k / nghìn / ngàn / triệu / tr, hoặc
 * một nhóm nghìn ngay trước "/<chữ>" (850.000/lõi). Nhóm cách bằng khoảng trắng chỉ nhận khi có đơn vị. Dưới 1.000 đ bỏ.
 */
export function soTienTrong(chu: string): Array<{ chu: string; dong: number }> {
  const ra: Array<{ chu: string; dong: number }> = [];
  const s = chu.normalize("NFKC");
  for (const m of s.matchAll(SO)) {
    const [khop, so, tach, donVi, le] = m;
    const dv = donVi?.toLowerCase();
    const sau = s.slice((m.index ?? 0) + khop.length);
    if (!dv && !(NHIEU_NHOM.test(so) || (NHOM_NGHIN.test(so) && tach !== " " && /^\/\p{L}/u.test(sau)))) continue;
    if (SAU_84.test(s.slice(0, m.index))) continue;
    const trieu = dv === "triệu" || dv === "tr";
    const nghin = dv === "nghìn" || dv === "ngàn" || dv === "k";
    // "2,4 triệu" / "1tr2" là thập phân; "39.950.000" / "500.000 đ" là nhóm nghìn.
    const goc = NHOM_NGHIN.test(so) ? Number(so.replace(/[., ]/g, ""))
      : Number(`${so.replace(",", ".")}${trieu && le && !/[.,]/.test(so) ? `.${le}` : ""}`);
    const dong = Math.round(goc * (trieu ? 1_000_000 : nghin ? 1000 : 1));
    if (Number.isFinite(dong) && dong >= TIEN_TOI_THIEU) ra.push({ chu: khop.trim(), dong });
  }
  return ra;
}

/** Các số tiền trong chữ KHÔNG có trong tập giá (nguyên văn, để báo NV). Rỗng = mọi số khớp (hoặc không có số tiền). */
export const giaLech = (chu: string, gia: ReadonlySet<number>): string[] =>
  soTienTrong(chu).filter((x) => !gia.has(x.dong)).map((x) => x.chu);

/** Có tin nào trong các tin đã chọn cần đọc giá Masterdata không (tin không chỉ-NV mà có số tiền) — tránh đọc khi không cần. */
export const canDocGia = (ten: string, tin: readonly number[]): boolean =>
  tinCuaThe(ten, tin).some((t) => !t.chiNv && soTienTrong(t.chu).length > 0);

/** Lý do các tin đã chọn là chỉ-NV: cờ tĩnh; số tiền lệch tập giá; `gia` null (đọc hỏng) mà tin có số tiền. Dùng chung nháp + gửi thử. */
export function lyDoChiNv(ten: string, tin: readonly number[], gia: ReadonlySet<number> | null): string[] {
  return tinCuaThe(ten, tin).flatMap((t) => {
    if (t.chiNv) return [`tin ${t.so}: ${t.chiNv}`];
    if (!soTienTrong(t.chu).length) return [];
    if (!gia) return [`tin ${t.so}: không đọc được giá Masterdata`];
    const lech = giaLech(t.chu, gia);
    return lech.length ? [`tin ${t.so}: giá lệch Masterdata: ${lech.join(", ")}`] : [];
  });
}

/**
 * Tập giá từ số liệu từng máy (`[mã, số liệu]`). Máy đang bán nào không đọc được giá (null / không có giá máy) → ném
 * GIA_DANH_MUC_THIEU: tập thiếu sẽ làm giá đúng thành "lệch", nơi gọi coi là đọc hỏng ("không đọc được giá Masterdata").
 */
export function tapGiaDayDu(ds: readonly (readonly [string, SoLieuMay | null])[]): Set<number> {
  if (ds.some(([ma, m]) => !NGUNG_BAN.has(ma.toUpperCase()) && !m?.gia.length)) throw new Error("GIA_DANH_MUC_THIEU");
  return tapGia(ds.map(([, m]) => m));
}

/** Tập giá Masterdata: giá máy, giá lõi, giá sau KM, trị giá quà, số tiền trong mô tả quà. */
export function tapGia(ds: readonly (SoLieuMay | null)[]): Set<number> {
  const gia = new Set<number>();
  const them = (x: number | null | undefined) => { if (typeof x === "number" && Number.isFinite(x) && x > 0) gia.add(x); };
  for (const m of ds) {
    if (!m) continue;
    m.gia.forEach((g) => them(g.dong));
    m.loi.forEach((l) => { them(l.gia); them(l.giaNiemYet); }); // giá lõi bán trực tiếp + niêm yết (2026-11-30)
    const km = m.khuyenMai;
    if (!km) continue;
    [km.giaSauKm, km.quaGiaTri, km.tongGiaTri].forEach(them);
    soTienTrong(km.quaMoTa).forEach((x) => them(x.dong));
  }
  return gia;
}

/**
 * Bỏ đoạn tra_loi nhắc lại số tiền tin thẻ đã có (đo 2026-12-07: thẻ CTD50KM báo giá xong, tra_loi lại «giảm 15%, còn 16.957.500 đ»
 * dù lời dặn cấm). Đoạn quà / phần mới mang số khác nên được giữ.
 * ponytail: bỏ cả đoạn có số trùng — đoạn trộn ý mới với giá cũ mất luôn ý mới; tách theo câu nếu gặp thật.
 */
export function boGiaLapThe(traLoi: string, ten: string, tin: readonly number[]): string {
  const daCo = new Set(tinCuaThe(ten, tin).flatMap((t) => soTienTrong(t.chu).map((x) => x.dong)));
  if (!daCo.size) return traLoi;
  return traLoi.split(/\n\s*\n/).filter((d) => !soTienTrong(d).some((x) => daCo.has(x.dong))).join("\n\n");
}
