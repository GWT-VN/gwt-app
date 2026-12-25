'use server'

import { listKhachChoDuyet, listToFix, maintenanceCounts, searchTickets } from '@/app/actions'
import { requireStaff } from '@/lib/nen-tang/phien'
import { coQuyenHienNut } from '@/lib/nen-tang/kiem-quyen'
import { danhMucLoi, duLieuTanSuat } from '@/app/ticket/loi-actions'
import { dataClient } from '@/lib/nen-tang/db'
import { docHetTruyVan, docHetView } from '@/lib/nen-tang/doc-het'
import { bangCskh } from '@/lib/cskh/bang'
import type { LoiDanhMuc } from '@/lib/loi/kieu'
import type { CaDash, GhiChuXuLy, LuotBaoTri } from '@/lib/tong-quan/dashboard'
export type SoLieuTongQuan = {
  /** null = người này không có quyền duyệt khách chờ, nên KHÔNG hiện ô đó. */
  bhChoDuyet: number | null
  ticketMo: number
  baoTriCanLam: number
  canDon: number
}

/**
 * Bốn con số của màn Tổng quan. Gọi lại các hàm đếm sẵn có thay vì viết truy vấn
 * mới — số ở đây phải KHỚP số người dùng thấy khi bấm vào từng trang, lệch số là
 * mất tin ngay.
 *
 * "Bảo trì cần làm" = quá hạn + sắp đến hạn, đúng hai tab đầu của /bao-tri.
 */
export async function soLieuTongQuan(): Promise<SoLieuTongQuan> {
  await requireStaff()
  // Hỏi quyền TRƯỚC rồi mới đọc: listKhachChoDuyet() tự gác bằng cs.khach.duyet_cho
  // và ĐÁ VỀ TRANG CHỦ nếu thiếu. Gọi vô điều kiện là nhân viên thường mở Tổng quan
  // liền bị văng — đã xảy ra THẬT trên production với tài khoản NV CSKH ngay hôm
  // bật ma trận (mục Lệch ghi đúng 2 lần, khớp 2 chỗ gọi trong một lượt vẽ trang).
  const duocDuyet = await coQuyenHienNut('cs.khach.duyet_cho', 'QUANLY')
  const [choDuyet, dem, ticket, canDon] = await Promise.all([
    duocDuyet ? listKhachChoDuyet() : Promise.resolve(null),
    maintenanceCounts(),
    // Chỉ cần đếm: không đọc dòng máy (khỏi phụ thuộc ticket_may / quyền cs.ticket.xem).
    searchTickets('', 'Open', undefined, undefined, { trang: 1, kemDongMay: false }),
    listToFix('', { trang: 1 }),
  ])
  return {
    bhChoDuyet: choDuyet?.length ?? null,
    ticketMo: ticket.tong,
    baoTriCanLam: (dem['QUÁ HẠN'] ?? 0) + (dem['sắp đến hạn (≤30 ngày)'] ?? 0),
    canDon: canDon.tong,
  }
}

export type DuLieuDashboard = {
  /** null = thiếu quyền `cs.ticket.xem` → ẩn khối lỗi + máy lắp. */
  loi: { ca: CaDash[]; danhMuc: LoiDanhMuc[]; ghiChu: GhiChuXuLy[]; may: { install_date: string | null }[] } | null
  /** null = thiếu quyền `cs.bao_tri.xem` → ẩn biểu đồ bảo trì. */
  baoTri: LuotBaoTri[] | null
}

/**
 * Dữ liệu biểu đồ + bảng của dashboard. Khối lỗi đọc ĐÚNG hàm Báo cáo lỗi (`duLieuTanSuat`) và danh mục lỗi ST
 * (`chiSt` — cùng nguồn mã lỗi với `v_loi_ca`). Hỏi quyền trước rồi mới đọc: các hàm đọc tự gác bằng `doQuyen`,
 * gọi khi thiếu quyền là bị đá khỏi trang (bẫy đã gặp với `listKhachChoDuyet`).
 */
export async function duLieuDashboard(): Promise<DuLieuDashboard> {
  await requireStaff()
  const [xemLoi, xemBaoTri] = await Promise.all([
    coQuyenHienNut('cs.ticket.xem', 'NHANVIEN'),
    coQuyenHienNut('cs.bao_tri.xem', 'NHANVIEN'),
  ])
  const db = dataClient()
  const [loi, baoTri] = await Promise.all([
    xemLoi
      ? Promise.all([
          duLieuTanSuat(),
          danhMucLoi(false, true),
          docHetView(db, 'ticket_lan_loi', ['id'], 'ticket_code, xu_ly, ngay'),
          docHetView(db, 'installed_base', ['serial'], 'install_date'),
        ]).then(([ts, danhMuc, ghiChu, may]) => ({
          ca: ts.ca as CaDash[], danhMuc,
          ghiChu: ghiChu as GhiChuXuLy[], may: may as { install_date: string | null }[],
        }))
      : Promise.resolve(null),
    xemBaoTri
      ? docHetTruyVan<LuotBaoTri>(bangCskh('v_maintenance_due').select('due_date, completed_at, tinh_trang').order('visit_id'))
      : Promise.resolve(null),
  ])
  return { loi, baoTri }
}
