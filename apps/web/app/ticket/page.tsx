import { danhMucLoi, mayCuaCacKhach } from '@/app/ticket/loi-actions'
import { dsTrangThai } from '@/app/ticket/trang-thai-actions'
import { trangThaiHieuLuc } from '@/lib/tuy-bien/trang-thai'
import { cskhNguon } from '@/lib/cskh/nguon'
import { docAnToan } from '@/lib/loi/anToan'
import { searchTickets, listTabView, type Ticket } from '@/app/actions'
import { currentStaff, listStaff } from '@/lib/nen-tang/nhan-su'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { redirect } from 'next/navigation'
import { ManV2 } from '@/components/khung/ManV2'
import { cotLocTicket } from '@/app/actions'
import { locDemo, MAY_KHACH_DEMO, TICKET_DEMO, TOI_DEMO } from '@/lib/ticket/demo'
import { TicketF } from './_danh-sach/ds-f'
import type { DuLieuTicket } from './_danh-sach/chung'
import { queryTab, VIEW_F, TRUONG_F, tuyChonF } from './_danh-sach/truong-f'
import { apLoc, docTatCa } from '@/bang/locTruong'

type SP = Record<string, string | string[] | undefined>
const mot = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

/**
 * Dữ liệu danh sách F (/ticket): lọc theo trường + tìm + sắp + trang ở DB (searchTickets); tab = bộ lọc chọn sẵn (VIEW_F
 * `loc`), số mỗi tab = đếm ở DB với đúng bộ lọc của tab. Giá trị ô lọc chọn = distinct trên mọi ticket xem được
 * (cotLocTicket). Dev + DB < 5 ticket → nối ticket Demo trong bộ nhớ (lọc bằng cùng TRUONG_F); production không có Demo.
 */
async function duLieuF(sp: SP): Promise<DuLieuTicket> {
  const trang = Math.max(1, Number(mot(sp.trang)) || 1)
  const [me, tabRieng, { viewChung, sua }, nhanVien, trangThai] = await Promise.all([
    currentStaff(),
    // Tab tự tạo (bang_view 'ticket_tab'). Đọc lỗi → chỉ 4 tab cố định, không vỡ trang.
    docAnToan('listTabView', () => listTabView('ticket_tab'), []).then((r) => r.data),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'], sua: ['cs.ticket.tao_sua', 'NHANVIEN'] }),
    // Người phụ trách chọn được ở ô bảng / Xem nhanh (như form Tạo ticket).
    listStaff(),
    // CSKH_NGUON=md: option trạng thái kiểu Notion (ô, lọc, kanban). Đọc lỗi → 3 trạng thái cũ, không vỡ trang.
    cskhNguon() === 'md'
      ? docAnToan('dsTrangThai', () => dsTrangThai().then((ds) => ({ ds })), undefined).then((r) => r.data)
      : Promise.resolve(undefined),
  ])
  const dev = process.env.NODE_ENV !== 'production'
  // Một bộ lọc (query) → điều kiện DB. Cột "Ngày tạo" (`cot=tao`) = created_at; chọn cột sắp → Khẩn không chen lên đầu.
  const dieuKien = (p: URLSearchParams) => {
    const cot = p.get('cot') === 'tao' ? 'created_at' : undefined
    return { q: p.get('q') ?? '', dk: docTatCa(p, TRUONG_F), cot, chieu: p.get('chieu') ?? undefined }
  }
  const hien = dieuKien(new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : []))))
  // Không đếm từng tab nữa: bộ đếm duy nhất là phân trang dưới bảng (CEO 27/11 "bỏ hết bộ đếm… cho hiển thị bằng pagination").
  const [ketQua, cotDb, { data: dsLoi }, tongDb] = await Promise.all([
    searchTickets(hien.q, undefined, false, undefined, {
      locTruong: hien.dk, toiId: me?.id, khanTruoc: !hien.cot, trang, cot: hien.cot, chieu: hien.chieu,
    }),
    cotLocTicket(),
    docAnToan('danhMucLoi', () => danhMucLoi(), []),
    dev ? searchTickets('', undefined, false, undefined, { chiDem: true }).then((r) => r.tong) : Promise.resolve(Infinity),
  ])
  const demo = tongDb < 5
  // Máy của các khách trên trang (pop chọn ô Máy) — một truy vấn; lỗi đọc → ô Máy chỉ đọc.
  const { data: mayKhach } = await docAnToan(
    'mayCuaCacKhach',
    () => mayCuaCacKhach(ketQua.rows.flatMap((r) => (r.customer_id ? [r.customer_id] : []))),
    {},
  )
  // Demo: cùng tìm kiếm (locDemo) + bộ lọc trường (apLoc, "Tôi" = TOI_DEMO). md: ticket Demo không có ở MD → trạng thái
  // = mặc định của nhóm (Ruling 2), gắn trước khi lọc để lọc theo option khớp như ticket thật.
  const ganTT = (t: Ticket): Ticket => (trangThai ? { ...t, trang_thai: trangThaiHieuLuc(t.state, null, trangThai.ds) } : t)
  const locDemoTheo = (d: ReturnType<typeof dieuKien>) =>
    demo ? apLoc(locDemo({ q: d.q }).map(ganTT), d.dk, TRUONG_F, { toi: TOI_DEMO }) : []
  const demoHien = locDemoTheo(hien)
  let rows = [...ketQua.rows, ...demoHien]
  if (demo && hien.cot) {
    const tang = hien.chieu !== 'desc'
    rows = rows.sort((a, b) => (Date.parse(a.created_at) - Date.parse(b.created_at)) * (tang ? 1 : -1) || a.ticket_code.localeCompare(b.ticket_code))
  }
  return {
    rows,
    tong: ketQua.tong + demoHien.length,
    trang,
    soTrang: demo ? 1 : ketQua.soTrang,
    loaiList: [],
    dsLoi: dsLoi.map((d) => ({ code: d.code, ten: d.ten, ma_may: d.ma_may, ngung: d.trang_thai === 'ngung', choDuyet: d.trang_thai === 'cho_duyet' })),
    demo,
    quyenSua: sua,
    mayKhach: demo ? { ...MAY_KHACH_DEMO, ...mayKhach } : mayKhach,
    nhanVien: nhanVien.map((n) => ({ gt: n.id, nhan: n.ten, anMa: true })),
    tuyChonLoc: tuyChonF(demo ? [...cotDb, ...TICKET_DEMO] : cotDb),
    tabRieng,
    quyenTabChung: viewChung,
    trangThai,
  }
}

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  // Link cũ (màn khác: Tổng quan ?state=Open, /tim, Tần suất lỗi ?loi=…; tab cũ ?view=cua-toi|chua-giao|mo|hen-nay) → tab
  // F (CEO 26/11 còn 4 tab): khan=1 → Khẩn, state=Done|Cancel → Đã xong|Đã huỷ (áp bộ lọc của tab), còn lại → Tất cả.
  // Giữ q/loi/lọc khác. `khan` cũ = "1"; `khan` của F là trường lọc (co/khong) — không nhầm.
  const viewCu = mot(sp.view)
  const tabCu = ['cua-toi', 'chua-giao', 'mo', 'hen-nay'].includes(viewCu ?? '')
  if (sp.state || sp.khan === '1' || sp.mine || tabCu) {
    const giu = Object.entries(sp).flatMap(([k, v]) => (typeof v === 'string' && !['state', 'khan', 'mine', 'view'].includes(k) ? [[k, v]] : []))
    const tab = VIEW_F.find((x) => x.v === (sp.khan === '1' ? 'khan' : sp.state === 'Done' ? 'xong' : sp.state === 'Cancel' ? 'huy' : ''))
    const p = new URLSearchParams(tab ? queryTab(new URLSearchParams(giu), tab.loc, tab.v, ['tt', 'khan']) : new URLSearchParams(giu).toString())
    redirect(`/ticket?${p}`)
  }
  // Tham số của màn đã xoá 08/12: `?bang=luoi` (bảng lưới) → Bố cục `bo_cuc=bang`; `?cu=1` (màn cũ), `?variant=` (prototype) → bỏ.
  if (sp.bang !== undefined || sp.cu !== undefined || sp.variant !== undefined) {
    const p = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === 'string' && !['bang', 'cu', 'variant'].includes(k) ? [[k, v]] : [])))
    if (sp.bang === 'luoi') p.set('bo_cuc', 'bang')
    redirect(p.size ? `/ticket?${p}` : '/ticket')
  }
  return (
    <ManV2>
      <TicketF {...(await duLieuF(sp))} />
    </ManV2>
  )
}
