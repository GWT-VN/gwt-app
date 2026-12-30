import { notFound } from 'next/navigation'
import { getTicket, listCatalogItems, listTicketItems, ticketTypes } from '@/app/actions'
import { danhMucLoi, dongMayTheoTickets, mayCuaCacKhach, type MayKhach } from '@/app/ticket/loi-actions'
import { dsTrangThai } from '@/app/ticket/trang-thai-actions'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { listStaff } from '@/lib/nen-tang/nhan-su'
import { cskhNguon } from '@/lib/cskh/nguon'
import { canhBaoTuQuery } from '@/lib/loi/canhBao'
import { docAnToan, kemDongMayAnToan } from '@/lib/loi/anToan'
import { ManV2 } from '@/components/khung/ManV2'
import { TrangTicket } from './trang-ticket'
import { docThemTicket } from '@/app/ticket/dau-ticket-actions'
import { docNguoiTicket } from '@/app/ticket/nguoi-actions'

/**
 * /ticket/[mã] = TRANG CHI TIẾT ticket (CEO 09/12 "bấm ticket thì vào trang chi tiết của ticket luôn thay vì sideview" — chọn
 * "dựng theo panel"): cùng nội dung panel Xem nhanh ticket, khung trang chi tiết như trang khách. Mọi link /ticket/[mã] (bảng
 * ticket khi công tắc Xem nhanh tắt, ⤢ của panel, nhóm lỗi, tìm, lịch KT, sau khi tạo ticket…) vào đây. Panel chỉ còn khi
 * đang ở trang khách bấm ticket. (Thay cho chuyển sang trang khách ?tab=ticket của CEO 30/11; `ChiTietTicket` cũ không còn route.)
 */
export default async function TicketPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>
  searchParams: Promise<{ xem_tab?: string | string[]; canhBao?: string | string[] }>
}) {
  const { code } = await params
  const sp = await searchParams
  const ma = decodeURIComponent(code)
  const md = cskhNguon() === 'md'
  const [t0, quyen, nhanVien, { data: dsLoi }, { data: trangThai }, { data: loaiList }] = await Promise.all([
    getTicket(ma),
    hoiQuyen({ sua: ['cs.ticket.tao_sua', 'NHANVIEN'], chiPhi: ['cs.ticket.chi_phi', 'QUANLY'] }),
    listStaff(),
    docAnToan('danhMucLoi', () => danhMucLoi(), []),
    // CSKH_NGUON=md: option trạng thái kiểu Notion (như /ticket). Đọc lỗi → 3 trạng thái cũ.
    md ? docAnToan('dsTrangThai', () => dsTrangThai().then((ds) => ({ ds })), undefined) : Promise.resolve({ data: undefined }),
    // Loại ticket sửa tại chỗ (CEO 18/12 "sao ko cho phép chỉnh sửa") — cùng danh sách form Tạo ticket.
    docAnToan('ticketTypes', ticketTypes, [] as string[]),
  ])
  if (!t0) notFound()
  // Dòng máy (tên lỗi ở tiêu đề, máy ở nhãn) như hàng của bảng /ticket; máy của khách cho ô đổi máy.
  const khachId = t0.customer_id
  const [[t], { data: mayKhach }, { data: vatTu }, { data: them }, { data: nguoi }] = await Promise.all([
    kemDongMayAnToan([t0], dongMayTheoTickets),
    khachId ? docAnToan('mayCuaCacKhach', () => mayCuaCacKhach([khachId]), {}) : Promise.resolve({ data: {} as Record<string, MayKhach[]> }),
    // Tab Vật tư ghi được vật tư / chi phí (khối của trang chi tiết cũ) — chỉ người có quyền chi phí; đọc lỗi → tab như panel.
    quyen.chiPhi
      ? docAnToan('vatTuTicket', () => Promise.all([listTicketItems(ma), listCatalogItems()]).then(([items, catalog]) => ({ items, catalog })), null)
      : Promise.resolve({ data: null }),
    // Ngày khách báo lần 1 (cột ngay_bao 17/11) — DB chưa có cột → null, dòng vẫn hiện ngày tạo.
    docAnToan('docThemTicket', () => docThemTicket(ma), null),
    docAnToan('docNguoiTicket', () => docNguoiTicket(ma), null),
  ])
  return (
    <ManV2>
      <TrangTicket
        t={t}
        nhanVien={nhanVien.map((n) => ({ gt: n.id, nhan: n.ten, anMa: true }))}
        loaiList={loaiList}
        ngayBao={them?.ngay_bao ?? null}
        coNgayBao={!!them}
        ghiChu={them?.note ?? null}
        csTheoDoi={them && nguoi && { ten: them.cs_theo_doi, ds: nguoi.cs }}
        quyenSua={quyen.sua}
        ttDs={trangThai?.ds}
        dsLoi={dsLoi.map((d) => ({ code: d.code, ten: d.ten, ma_may: d.ma_may, ngung: d.trang_thai === 'ngung', choDuyet: d.trang_thai === 'cho_duyet' }))}
        mayKhach={(khachId && mayKhach[khachId]) || []}
        tabDau={Array.isArray(sp.xem_tab) ? sp.xem_tab[0] : sp.xem_tab}
        canhBao={canhBaoTuQuery(sp.canhBao)}
        vatTu={vatTu}
      />
    </ManV2>
  )
}
