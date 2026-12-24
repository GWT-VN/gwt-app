import { Badge } from '@/components/ui/badge'
import { Suspense } from 'react'
import { ManV2 } from '@/components/khung/ManV2'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import type { CotBang } from '@/components/ui/use-cot-bang'
import { BangDungSan } from '@/components/BangDungSan'
import { chanNeuThieuQuyen, hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { listNhatKyThaoTac, listTabView, tuyChonNhatKy } from '@/app/actions'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { KET_QUA_AUDIT, TAB_AUDIT, TRUONG_AUDIT } from './truong-audit'

const NHAN_BANG: Record<string, string> = {
  cs_customers: 'khách', customer_contacts: 'SĐT phụ',
  filter_replacement: 'lịch thay lõi', installed_base: 'máy đã lắp',
}
const NHAN: Record<string, string> = {
  duyet_serial: 'Duyệt serial', tu_choi_serial: 'Từ chối serial', xoa_serial_pending: 'Xoá serial chờ',
  duyet_khach: 'Duyệt khách', kich_hoat_bh: 'Kích hoạt BH', sua_nv: 'Sửa nhân viên',
  gui_yeu_cau: 'Gửi yêu cầu (chờ duyệt)', duyet_yeu_cau: 'Duyệt yêu cầu', tu_choi_yeu_cau: 'Từ chối yêu cầu',
}

/** Nhãn hành động: ưu tiên map, còn lại suy từ mẫu <loai>_<bảng>. */
function nhanHanhDong(hd: string): string {
  if (NHAN[hd]) return NHAN[hd]
  const m = hd.match(/^(sua|xoa|doi_serial)_(.+)$/)
  if (m) {
    const loai = m[1] === 'sua' ? 'Sửa' : m[1] === 'xoa' ? 'Xoá' : 'Đổi serial'
    return `${loai} ${NHAN_BANG[m[2]] ?? m[2]}`
  }
  return hd
}

function chiTiet(o: Record<string, unknown> | null): string {
  if (!o) return '' // ô trống không "—" (luật bảng Ticket/KH)
  // Giá trị null trong chi tiết (vd xoá một trường) ghi rõ "trống" — không "—" (luật ô bảng Ticket/KH).
  return Object.entries(o).map(([k, v]) => `${k}=${v ?? 'trống'}`).join(' · ')
}

const COT: CotBang[] = [
  // CEO 30/11: cột chính (đầu, ghim, chữ chính) = Hành động (bản ghi nhật ký); Lúc thành cột phụ (chữ phụ).
  { id: 'hanh_dong', ten: 'Hành động', kieu: 'thuong', khoa: true, chinh: true, rongToiDa: 240 },
  // ⇅ Lúc · Người · Đối tượng — sắp ở DB (listNhatKyThaoTac, whitelist SAP_AUDIT). Hành động không sắp: mã thô ≠ nhãn.
  { id: 'luc', ten: 'Lúc', kieu: 'sap', nghia: { tang: 'Cũ nhất trước', giam: 'Mới nhất trước' } },
  { id: 'actor', ten: 'Người', kieu: 'sap', rongToiDa: 240, nghia: { tang: 'Người từ A đến Z', giam: 'Người từ Z đến A' } },
  { id: 'doi_tuong', ten: 'Đối tượng', kieu: 'sap', rongToiDa: 280, nghia: { tang: 'Đối tượng từ A đến Z', giam: 'Đối tượng từ Z đến A' } },
  { id: 'chi_tiet', ten: 'Chi tiết', kieu: 'thuong', rongToiDa: 420 },
  { id: 'ket_qua', ten: 'Kết quả', kieu: 'thuong' },
]

// Nhật ký thao tác — khuôn bảng Ticket F (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md).
export default async function AuditPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await chanNeuThieuQuyen('he_thong.nhat_ky', 'ADMIN')
  const sp = await searchParams
  const trang = Math.max(1, Number(sp.trang) || 1)
  const loc = Object.fromEntries(TRUONG_AUDIT.map((x) => [x.id, sp[x.id]]))
  const [{ rows, tong, soTrang, sapXep }, tabRieng, quyen, gan] = await Promise.all([
    listNhatKyThaoTac(sp.q ?? '', { trang, loc, cot: sp.cot, chieu: sp.chieu }),
    listTabView('audit_tab'),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
    tuyChonNhatKy(),
  ])
  const tuyChon: Record<string, { giaTri: string; nhan: string }[] | undefined> = {
    kq: KET_QUA_AUDIT,
    nguoi: gan.nguoi.map((g) => ({ giaTri: g, nhan: g })),
    hd: gan.hd.map((g) => ({ giaTri: g, nhan: nhanHanhDong(g) })).sort((a, b) => a.nhan.localeCompare(b.nhan, 'vi')),
  }

  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <Suspense>
            <BangDungSan
              tieuDe="Nhật ký thao tác"
              nhan="thao tác"
              bang="audit_tab"
              tabCoDinh={TAB_AUDIT}
              tabRieng={tabRieng}
              quyenTabChung={quyen.viewChung}
              viDuTen="VD: Xoá khách tuần này"
              khu="Hệ thống"
              timKiem="Người, hành động, đối tượng…"
              truong={TRUONG_AUDIT.map((x) => ({ id: x.id, ten: x.ten, kieu: x.kieu, tuyChon: tuyChon[x.id] }))}
              locCot={{ ket_qua: 'kq', actor: 'nguoi', hanh_dong: 'hd' }}
              cot={COT}
              dienThoai={{ tren: 'hanh_dong', duoi: 'actor', duoiPhai: 'luc' }}
              tong={tong}
              trang={trang}
              soTrang={soTrang}
              sapXep={sapXep}
              dong={rows.map((r) => ({
                khoa: String(r.id),
                o: {
                  luc: <span className="text-muted-foreground">{hienNgay(r.luc, 'gio')}</span>,
                  actor: r.actor ?? null,
                  hanh_dong: nhanHanhDong(r.hanh_dong),
                  doi_tuong: <span className="tabular-nums">{r.doi_tuong}</span>,
                  chi_tiet: <span className="tabular-nums" title={chiTiet(r.chi_tiet)}>{chiTiet(r.chi_tiet)}</span>,
                  ket_qua: <Badge variant="soft" color={r.ket_qua === 'ok' ? 'success' : 'danger'}>{r.ket_qua}</Badge>,
                },
              }))}
              ghiChu={<p className="text-sm text-muted-foreground">Vết mọi thao tác nhạy cảm: duyệt / kích hoạt / sửa / xoá + chi tiết, mới nhất trước.</p>}
            />
          </Suspense>
        </CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}
