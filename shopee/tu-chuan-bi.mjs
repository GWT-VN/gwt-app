// Bắp tự xử lý đơn mới chờ lấy hàng (Dũng 2026-10-10). CÀI ĐẶT đổi qua Discord (cach_giao_mac_dinh), 2 chế độ:
//   đề xuất (mặc định): đăng "Bắp đề xuất", ai trong danh sách người sửa Reply "xác nhận" mới chuẩn bị (luồng duyet.mjs);
//   tự chuẩn bị (tu_dong): chuẩn bị NGAY, báo 1 dòng #e-com, ghi nhật ký — Dũng chọn, chấp nhận không ai xem trước.
// Chưa đặt / "tat" → không làm gì, bản tin như cũ. Bản tin (ban-tin.mjs) gọi taoXuLyDonMoi cho mỗi đơn MỚI.
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { caiDat, thaoTacCaiDat } from './cai-dat.mjs'

export const CACH = { lay_tai_shop: 'lấy tại shop', mang_ra_buu_cuc: 'mang ra bưu cục', tat: 'tắt (không tự làm gì)' }
// Đề xuất tự động chờ 12 giờ (đơn đêm, sáng mới có người duyệt). Lúc thực hiện vẫn đọc lại trạng thái đơn + khung giờ/bưu cục.
export const HAN_TU_DONG_MS = 12 * 3600e3
const che = (e) => String(e?.message ?? e).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***').slice(0, 300)
// Giá trị: { cach, tu_dong } — tu_dong (Dũng 2026-10-10, cả 3 người bật được) = chuẩn bị NGAY không chờ xác nhận.
export const cachGiaoFile = caiDat(join(dirname(fileURLToPath(import.meta.url)), '.cach-giao.json'), null,
  (v) => !!v && typeof v === 'object' && Object.hasOwn(CACH, v.cach))
const tenCach = (v) => (!v ? 'chưa đặt' : v.cach === 'tat' ? CACH.tat : `${CACH[v.cach]} · ${v.tu_dong ? 'TỰ CHUẨN BỊ LUÔN' : 'đề xuất chờ xác nhận'}`)

export const thaoTacCachGiao = (cd = cachGiaoFile) => thaoTacCaiDat({ loai: 'cach_giao_mac_dinh', cd,
  tieuDe: 'Bắp tự xử lý đơn mới chờ lấy hàng', ten: tenCach,
  doi: (t) => (Object.hasOwn(CACH, t.cach_mac_dinh ?? '')
    ? { gia_tri: { cach: t.cach_mac_dinh, tu_dong: t.cach_mac_dinh !== 'tat' && t.tu_dong === true } }
    : { loi: 'cach_mac_dinh phải là "lay_tai_shop", "mang_ra_buu_cuc" hoặc "tat".' }),
  canhBao: (v) => (v.tu_dong ? ['Tự chuẩn bị KHÔNG lùi được: mỗi đơn mới chờ lấy hàng được chuẩn bị ngay, không ai xem trước; đơn vị vận chuyển tới theo khung giờ sớm nhất. Hết hàng / đơn sai thì shop chịu giao trễ.'] : []) })

// Bản tin gọi cho mỗi đơn MỚI chờ lấy hàng. null khi chưa bật / tắt.
//   đề xuất: đăng "Bắp đề xuất" chờ xác nhận (duyet.deXuatTuDong) · tự chuẩn bị: chuanBi → chay ngay, báo 1 dòng, ghi nhật ký.
export function taoXuLyDonMoi({ duyet, chuanBi, kenh, dangTin, nhatKy, cd = cachGiaoFile, now = () => Date.now() }) {
  const v = cd.doc()
  if (!v || v.cach === 'tat') return null
  if (!v.tu_dong) return (order_sn) => duyet.deXuatTuDong({ chat_id: kenh, thao_tac: { loai: 'chuan_bi_don', order_sn, cach: v.cach }, han: HAN_TU_DONG_MS })
  return async (order_sn) => {
    const ghiNhat = (ket_qua) => { try { nhatKy({ luc: new Date(now()).toISOString(), nguoi: 'bap', ten: 'Bắp (tự chuẩn bị)', tu_dong: true, thao_tac: { loai: 'chuan_bi_don', order_sn, cach: v.cach }, ket_qua }) } catch {} }
    let k
    try { k = await chuanBi({ loai: 'chuan_bi_don', order_sn, cach: v.cach }) } catch (e) { k = { loi: `không đọc được Shopee (${che(e)})` } }
    if (k.loi) { ghiNhat(`dừng: ${k.loi}`); return dangTin(`⚠️ Bắp chưa tự chuẩn bị được đơn ${order_sn}: ${k.loi} Làm trên Seller Center hoặc nhờ Bắp "chuẩn bị đơn ${order_sn}".`) }
    try {
      await k.chay({ chat_id: kenh })
      ghiNhat('ok')
      // Nhắc đóng gói sẵn (Dũng 2026-12-15): ĐVVC tới mà hàng chưa sẵn → shop hẹn lại = lấy không thành công.
      return dangTin(`🚚 Bắp đã tự chuẩn bị đơn ${String(k.mo_ta).replace(/^Chuẩn bị đơn /, '')}\n-# Đóng gói sẵn trước giờ ĐVVC tới — shop hẹn lại là lấy không thành công, dễ thành giao trễ.`)
    } catch (e) {
      ghiNhat(`lỗi: ${che(e)}`)
      return dangTin(`⚠️ Tự chuẩn bị đơn ${order_sn} lỗi: ${che(e)}. Không chắc là chưa chuẩn bị — kiểm trên Seller Center trước khi làm lại.`)
    }
  }
}

// Router mcp.mjs gọi: không có lệnh đọc riêng, chỉ góp cài đặt.
export const dangKy = () => ({ thaoTac: thaoTacCachGiao(),
  moTa: 'cach_giao_mac_dinh{cach_mac_dinh:"lay_tai_shop"|"mang_ra_buu_cuc"|"tat",tu_dong?:true} (đơn mới chờ lấy hàng: mặc định Bắp đăng đề xuất chờ xác nhận; tu_dong=true thì Bắp TỰ chuẩn bị luôn; tat = thôi)',
  truong: { cach_mac_dinh: z.enum(Object.keys(CACH)).optional(), tu_dong: z.boolean().optional() } })
