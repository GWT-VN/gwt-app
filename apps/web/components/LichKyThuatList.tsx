'use client'

// Danh sách chuyến kỹ thuật (/ky-thuat/lich, dạng Danh sách) — khuôn bảng + panel Xem nhanh 08/12
// (docs/rework/2026-12-08-khuon-bang-panel.md). Vỏ `BangDanhSachF`: cột chính = Khách; bấm tên → panel (thuộc tính = cột,
// tab Việc); ⤢ = hồ sơ khách (chuyến không có trang riêng). Trạng thái sửa tại ô; Xong / Huỷ / Mở lại / Xoá nhiều chuyến
// ở thanh hàng loạt (tick dòng).
import { useRef, useState, type ReactNode } from 'react'
import { Trash } from '@phosphor-icons/react/ssr'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { datTrangThaiLichKT, xoaLichKyThuat, type LichKyThuatRow, type TabView } from '@/app/actions'
import { MAU_TT_LICH, NHAN_TT_LICH, TAB_LICH_KT, TRUONG_LICH_KT } from '@/app/ky-thuat/lich/truong-lich-kt'
import { useDaChon, type SapXep } from '@/bang'
import { tabXemNhanhKhach } from '@/components/khach/TabXemNhanhKhach'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ContextMenuItem } from '@/components/ui/context-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { OSuaTrangThai, type MucTrangThai } from '@/components/ui/inline-edit'
import { Item, ItemContent, ItemGroup, ItemTitle } from '@/components/ui/item'
import type { CotDanhSach } from '@/components/ui/list-view'
import { thongBao } from '@/components/ui/sonner'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { NHAN_LOAI_VIEC } from '@/lib/danhSach'

type Chuyen = LichKyThuatRow
type TT = 'hen' | 'xong' | 'huy'

const hrefKhach = (r: Chuyen) => (r.customer_id ? `/khach/${r.customer_id}` : null)
const tenChuyen = (r: Chuyen) => r.ten_khach ?? r.dia_chi ?? 'Chuyến chưa gắn khách'
const nhanViec = (v: Chuyen['viec'][number]) => NHAN_LOAI_VIEC[v.loai_viec] ?? v.loai_viec

/** Trạng thái chuyến: Badge soft có chấm — một nhãn màu mỗi hàng (A6). */
const MUC_TT: MucTrangThai[] = Object.entries(NHAN_TT_LICH).map(([gt, nhan]) => ({ gt, nhan, color: MAU_TT_LICH[gt] }))

/**
 * Ô trạng thái sửa tại chỗ (A5) — thay nút ✓ xong / huỷ / mở lại của thẻ cũ. Toast "đã lưu" + Hoàn tác do ô DS lo.
 * Xong → server tự cập nhật việc ăn theo (bảo trì / thay lõi / ticket): báo thêm số việc. Server KHÔNG lùi các việc đó, nên
 * như thẻ cũ: chuyến đã Xong chỉ Huỷ được, không về "Đã hẹn" — kể cả bấm Hoàn tác ngay sau khi đặt Xong.
 */
const LOI_MO_LAI = 'Chuyến đã xong không mở lại được — các việc theo chuyến đã cập nhật. Chỉ huỷ được.'
function OTrangThaiChuyen({ r }: { r: Chuyen }) {
  const router = useRouter()
  const vuaLuu = useRef<string | null>(null)
  return (
    <OSuaTrangThai
      ma={tenChuyen(r)}
      value={{ tt: r.trang_thai }}
      muc={MUC_TT}
      onLuu={async (v, hoanTac) => {
        const daXong = hoanTac ? vuaLuu.current === 'xong' : r.trang_thai === 'xong'
        if (daXong && v.tt === 'hen') throw new Error(LOI_MO_LAI)
        const kq = await datTrangThaiLichKT(r.id, v.tt as TT)
        if (!kq.ok) throw new Error(kq.error)
        vuaLuu.current = hoanTac ? null : v.tt
        if (kq.cap_nhat > 0) thongBao.xong(`Đã cập nhật ${kq.cap_nhat} việc theo chuyến (bảo trì / thay lõi / ticket).`)
        router.refresh()
      }}
    />
  )
}

const Khach = ({ r }: { r: Chuyen }) => {
  const h = hrefKhach(r)
  return h ? (
    <Link href={h} prefetch={false} className="min-w-0 truncate font-medium hover:underline">{tenChuyen(r)}</Link>
  ) : (
    <span className="min-w-0 truncate">{tenChuyen(r)}</span>
  )
}

const COT: CotF<Chuyen>[] = [
  {
    id: 'khach', ten: 'Khách', kieu: 'sap', khoa: true, chinh: true, toiThieu: 140, rongToiDa: 260, nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' },
    title: tenChuyen, o: (r) => <Khach r={r} />,
  },
  {
    id: 'ngay', ten: 'Ngày', kieu: 'sap', ngay: true, nghia: { tang: 'Sớm nhất trước', giam: 'Muộn nhất trước' },
    o: (r, kieu) => <span className="tabular-nums">{hienNgay(r.ngay, kieu)}</span>,
  },
  {
    // Chưa gán người = trạng thái điều phối cần thấy (hàng "Chưa gán KT" của lịch tuần) → chữ mờ, không để trống.
    id: 'kt', ten: 'Kỹ thuật', kieu: 'thuong', rongToiDa: 200, title: (r) => r.ten_ky_thuat,
    o: (r) => r.ten_ky_thuat ?? <span className="text-muted-foreground">Chưa gán</span>,
  },
  { id: 'tt', ten: 'Trạng thái', kieu: 'thuong', batBuoc: true, o: (r) => <OTrangThaiChuyen r={r} /> },
  // Nhiều việc → ô hiện việc đầu (A7), đủ danh sách ở `title` + tab Việc của panel.
  {
    id: 'loai', ten: 'Việc', kieu: 'thuong', rongToiDa: 220,
    title: (r) => r.viec.map(nhanViec).join(', '),
    o: (r) => (r.viec[0] ? nhanViec(r.viec[0]) : null),
  },
  { id: 'tinh', ten: 'Tỉnh/TP', kieu: 'sap', nghia: { tang: 'Tỉnh/TP từ A đến Z', giam: 'Tỉnh/TP từ Z đến A' }, o: (r) => r.tinh },
  { id: 'dia_chi', ten: 'Địa chỉ', kieu: 'thuong', rongToiDa: 320, title: (r) => r.dia_chi, o: (r) => r.dia_chi },
  { id: 'ghi_chu', ten: 'Ghi chú', kieu: 'thuong', anMacDinh: true, rongToiDa: 320, title: (r) => r.ghi_chu, o: (r) => r.ghi_chu },
]

const COT_DS: CotDanhSach<Chuyen>[] = [
  { id: 'khach', ten: 'Khách', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: (r) => <Khach r={r} /> },
  { id: 'ngay', ten: 'Ngày', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (r) => hienNgay(r.ngay) },
  { id: 'kt', ten: 'Kỹ thuật', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (r) => r.ten_ky_thuat ?? 'Chưa gán' },
  { id: 'tt', ten: 'Trạng thái', rong: 'minmax(0,1fr)', dienThoai: 'duoiPhai', o: (r) => <OTrangThaiChuyen r={r} /> },
]

/** Tab Việc của panel: mỗi việc một dòng (loại · mô tả · số tiền · máy/ticket liên quan). */
export function ViecChuyen({ r }: { r: Chuyen }) {
  if (!r.viec.length) return <EmptyState size="sm" tieuDe="Chuyến chưa gán việc cụ thể" />
  return (
    <ItemGroup aria-label="Việc trong chuyến">
      {r.viec.map((v, i) => (
        <Item key={i} size="sm" className="px-0">
          <ItemContent>
            <ItemTitle className="flex-wrap font-normal">
              <span className="font-medium">{nhanViec(v)}</span>
              {/* mo_ta lưu sẵn kiểu "WH15A · lần 2 · 2026-08-05" (form gán lịch) → ngày hiện dd/MM như mọi ô (A7). */}
              {v.mo_ta && <span>{v.mo_ta.replace(/\d{4}-\d{2}-\d{2}/g, (d) => hienNgay(d))}</span>}
              {v.so_tien ? <span className="tabular-nums">{v.so_tien.toLocaleString('vi-VN')}đ</span> : null}
              {v.loai_viec === 'thay_loi' && v.ref && (
                <Link href={`/may/${encodeURIComponent(v.ref)}`} prefetch={false} className="hover:underline">Máy {v.ref}</Link>
              )}
              {v.loai_viec === 'ticket' && v.ref && (
                <Link href={`/ticket/${encodeURIComponent(v.ref)}`} prefetch={false} className="hover:underline">Ticket {v.ref}</Link>
              )}
            </ItemTitle>
          </ItemContent>
        </Item>
      ))}
    </ItemGroup>
  )
}

type KetQua = { ok: true; cap_nhat?: number } | { ok: false; error: string }

/**
 * Thao tác trên các chuyến đã tick (thay nút ✓ xong / huỷ / mở lại / xoá ở từng thẻ cũ). Chuyến nào đã đúng trạng thái
 * vẫn gọi lại — server ghi cùng giá trị, không hại. Lỗi không bị nuốt: báo số chuyến hỏng + lỗi đầu.
 */
export function ThaoTacLichKT() {
  const router = useRouter()
  const { daChon, boChonHet } = useDaChon()
  const [dang, setDang] = useState(false)
  const [hoiXoa, setHoiXoa] = useState(false)
  const [loiXoa, setLoiXoa] = useState<string | null>(null)

  async function chay(lam: (id: string) => Promise<KetQua>, xong: (n: number, capNhat: number) => string) {
    setDang(true)
    const ids = [...daChon]
    const loi: string[] = []
    let capNhat = 0
    for (const id of ids) {
      const r = await lam(id)
      if (!r.ok) loi.push(r.error)
      else capNhat += r.cap_nhat ?? 0
    }
    setDang(false)
    router.refresh()
    if (loi.length) {
      thongBao.loi(`${loi.length}/${ids.length} chuyến không cập nhật được: ${loi[0]}`)
      return loi[0]
    }
    boChonHet()
    thongBao.xong(xong(ids.length, capNhat))
    return null
  }
  const dat = (tt: TT, chu: string) =>
    chay((id) => datTrangThaiLichKT(id, tt), (n, c) => `${chu} ${n} chuyến${c ? ` · cập nhật ${c} việc (bảo trì / thay lõi / ticket)` : ''}.`)

  return (
    <>
      <Button variant="ghost" size="sm" disabled={dang} onClick={() => dat('xong', 'Đã hoàn thành')}>Đánh dấu xong</Button>
      <Button variant="ghost" size="sm" disabled={dang} onClick={() => dat('hen', 'Đã mở lại')}>Mở lại</Button>
      <Button variant="ghost" size="sm" disabled={dang} onClick={() => dat('huy', 'Đã huỷ')}>Huỷ chuyến</Button>
      <Button variant="ghost" size="sm" disabled={dang} onClick={() => { setLoiXoa(null); setHoiXoa(true) }}>Xoá</Button>
      <ConfirmDialog
        open={hoiXoa}
        onOpenChange={setHoiXoa}
        tieuDe={`Xoá ${daChon.length} chuyến?`}
        moTa="Chuyến và các việc trong chuyến bị xoá hẳn, không khôi phục được. Muốn giữ dấu vết thì chọn Huỷ chuyến."
        nutXacNhan="Xoá chuyến"
        color="danger"
        pha
        loi={loiXoa}
        onXacNhan={async () => {
          const loi = await chay((id) => xoaLichKyThuat(id), (n) => `Đã xoá ${n} chuyến.`)
          if (loi) {
            setLoiXoa(loi)
            throw new Error(loi)
          }
        }}
      />
    </>
  )
}

/** Danh sách chuyến (bảng khuôn). Lọc / tìm / sắp / tab chạy ở server (page) — bảng chỉ hiện. */
export function LichKyThuatList({
  rows, sapXep, tabRieng, quyenTabChung, tuyChonLoc, nutChinh, ghiChuLoc, thanhDaChon,
}: {
  rows: Chuyen[]
  /** Thứ tự page THẬT SỰ dùng (`sapXepHopLe`) — dựng nút ⇅. */
  sapXep?: SapXep
  tabRieng: TabView[]
  quyenTabChung: boolean
  tuyChonLoc: Record<string, { giaTri: string; nhan: string }[]>
  nutChinh?: ReactNode
  ghiChuLoc?: ReactNode
  /** Có → bật ô tick dòng + thanh hàng loạt (`ThanhDaChon` bọc `ThaoTacLichKT`). */
  thanhDaChon?: ReactNode
}) {
  const router = useRouter()
  // Xoá MỘT chuyến từ menu chuột phải (như nút Xoá ở thẻ cũ) — có quyền sửa (= có thanh hàng loạt) mới có mục này.
  const [xoaMot, setXoaMot] = useState<Chuyen | null>(null)
  const [loiXoa, setLoiXoa] = useState<string | null>(null)
  return (
    <>
    <BangDanhSachF
      tieuDe="Lịch kỹ thuật"
      nhan="chuyến"
      timKiem={{ placeholder: 'Khách, kỹ thuật, địa chỉ, ghi chú…', nhan: 'Tìm chuyến kỹ thuật' }}
      rows={rows}
      khoa={(r) => r.id}
      moTa={(r) => `chuyến ${tenChuyen(r)} ngày ${hienNgay(r.ngay)}`}
      cot={COT}
      cotDs={COT_DS}
      hrefDong={hrefKhach}
      tenMo="Mở hồ sơ khách"
      tong={rows.length}
      sapXep={sapXep}
      choChon={!!thanhDaChon}
      menuThem={thanhDaChon ? (r) => (
        <ContextMenuItem variant="destructive" onSelect={() => { setLoiXoa(null); setXoaMot(r) }}>
          <Trash aria-hidden="true" />
          Xoá chuyến…
        </ContextMenuItem>
      ) : undefined}
      tab={{
        bang: 'lich_kt_tab', coDinh: TAB_LICH_KT, rieng: tabRieng, quyenChung: quyenTabChung,
        khu: 'CSKH', viDuTen: 'VD: Chuyến Hà Nội tuần này',
      }}
      truong={TRUONG_LICH_KT}
      tuyChonLoc={tuyChonLoc}
      nutChinh={nutChinh}
      ghiChuLoc={ghiChuLoc}
      thanhDaChon={thanhDaChon}
      xemNhanh={{
        // Việc của chuyến + đủ tab trang khách (⤢ về /khach/[id] — CEO 08/12 "panel chứa đủ trang chi tiết").
        tab: (r) => ({
          macDinh: 'viec',
          ds: [{ gt: 'viec', nhan: `Việc (${r.viec.length})`, noiDung: <ViecChuyen r={r} /> }, ...(r.customer_id ? tabXemNhanhKhach(r.customer_id) : [])],
        }),
      }}
      rong={{ tieuDe: 'Chưa có chuyến nào trong khoảng này', moTa: 'Gán chuyến mới ở nút Gán lịch kỹ thuật.' }}
      rongLoc={{ tieuDe: 'Không có chuyến nào khớp bộ lọc', moTa: 'Thử đổi từ khoá, khoảng ngày hoặc bỏ bớt bộ lọc.' }}
    />
    <ConfirmDialog
      open={!!xoaMot}
      onOpenChange={(m) => !m && setXoaMot(null)}
      tieuDe={`Xoá chuyến ${xoaMot ? tenChuyen(xoaMot) : ''}?`}
      moTa="Chuyến và các việc trong chuyến bị xoá hẳn, không khôi phục được. Muốn giữ dấu vết thì chọn Huỷ chuyến."
      nutXacNhan="Xoá chuyến"
      color="danger"
      pha
      loi={loiXoa}
      onXacNhan={async () => {
        if (!xoaMot) return
        const r = await xoaLichKyThuat(xoaMot.id)
        if (!r.ok) {
          setLoiXoa(r.error)
          throw new Error(r.error)
        }
        router.refresh()
        thongBao.xong('Đã xoá 1 chuyến.')
      }}
    />
    </>
  )
}
