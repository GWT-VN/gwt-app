// Bắp TỰ đề xuất chuẩn bị đơn mới để duyệt (Dũng 2026-10-10). Cách giao mặc định là CÀI ĐẶT đổi qua Discord
// (cach_giao_mac_dinh) — chưa đặt / "tat" → không đề xuất, bản tin như cũ. Bản tin (ban-tin.mjs) gọi taoDeXuatDon cho mỗi
// đơn MỚI đang "Chờ lấy hàng"; ai trong danh sách người sửa Reply "xác nhận" thì Bắp mới chuẩn bị (luồng duyet.mjs).
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { caiDat, thaoTacCaiDat } from './cai-dat.mjs'

export const CACH = { lay_tai_shop: 'lấy tại shop', mang_ra_buu_cuc: 'mang ra bưu cục', tat: 'tắt (không tự đề xuất)' }
// Đề xuất tự động chờ 12 giờ (đơn đêm, sáng mới có người duyệt). Lúc thực hiện vẫn đọc lại trạng thái đơn + khung giờ/bưu cục.
export const HAN_TU_DONG_MS = 12 * 3600e3
export const cachGiaoFile = caiDat(join(dirname(fileURLToPath(import.meta.url)), '.cach-giao.json'), null, (v) => Object.hasOwn(CACH, v))

export const thaoTacCachGiao = (cd = cachGiaoFile) => thaoTacCaiDat({ loai: 'cach_giao_mac_dinh', cd,
  tieuDe: 'Cách giao khi Bắp tự đề xuất chuẩn bị đơn mới', ten: (v) => (v ? CACH[v] : 'chưa đặt'),
  doi: (t) => (Object.hasOwn(CACH, t.cach_mac_dinh ?? '') ? { gia_tri: t.cach_mac_dinh } : { loi: 'cach_mac_dinh phải là "lay_tai_shop", "mang_ra_buu_cuc" hoặc "tat".' }) })

// null khi chưa bật. duyet: taoDuyet có thao tác chuan_bi_don (sua.mjs).
export function taoDeXuatDon({ duyet, kenh, cd = cachGiaoFile }) {
  const cach = cd.doc()
  if (!cach || cach === 'tat') return null
  return (order_sn) => duyet.deXuatTuDong({ chat_id: kenh, thao_tac: { loai: 'chuan_bi_don', order_sn, cach }, han: HAN_TU_DONG_MS })
}

// Router mcp.mjs gọi: không có lệnh đọc riêng, chỉ góp cài đặt.
export const dangKy = () => ({ thaoTac: thaoTacCachGiao(),
  moTa: 'cach_giao_mac_dinh{cach_mac_dinh:"lay_tai_shop"|"mang_ra_buu_cuc"|"tat"} (Bắp tự đề xuất chuẩn bị mỗi đơn mới theo cách này; tat = thôi)',
  truong: { cach_mac_dinh: z.enum(Object.keys(CACH)).optional() } })
