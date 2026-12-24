'use client'

// Đối tác đại lý — khuôn bảng F (components/BangDanhSachF). Chỉ đối tác có bậc nằm ở đây; không gán = khách lẻ.
// Gán bậc: nút chính → hộp ghép ô sửa DS ở chế độ nháp (OSuaNhap, như hàng nháp — chọn chưa lưu); gỡ: menu chuột phải.
// Lịch sử bậc đã kết thúc (CEO 22/08 "gỡ rồi vẫn phải tra được") ở nút icon cạnh Lọc.
import { useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ClockCounterClockwise, UserMinus } from '@phosphor-icons/react/ssr'
import type { TabView } from '@/app/actions'
import type { SapXep } from '@/bang'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ContextMenuItem } from '@/components/ui/context-menu'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { OSuaChon, OSuaChu, OSuaHan, OSuaNhap } from '@/components/ui/inline-edit'
import type { CotDanhSach } from '@/components/ui/list-view'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { thongBao } from '@/components/ui/sonner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { TAB_GIA, TRUONG_DOI_TAC } from '../../truong-sales'
import type { Bac } from '../../_ctkm'
import { ganBac, goBac, timKhachChoBac, type DoiTac, type LichSuBac } from '../actions'

const NHAN_BAC: Record<Bac, string> = { NPP: 'Cấp 1 · NPP', DAI_LY: 'Cấp 2 · Đại lý', GIOI_THIEU: 'Cấp 3 · Giới thiệu' }
const BAC_CHON = (Object.keys(NHAN_BAC) as Bac[]).map((b) => ({ gt: b, nhan: NHAN_BAC[b] }))
const href = (d: { customer_code: string }) => `/sales/khach/${encodeURIComponent(d.customer_code)}`
const ngay = (v: string) => hienNgay(v.slice(0, 10))

const COT: CotF<DoiTac>[] = [
  {
    id: 'ten', ten: 'Đối tác', kieu: 'sap', khoa: true, chinh: true, rongToiDa: 280,
    nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' }, title: (d) => d.ten ?? d.customer_code, o: (d) => d.ten ?? d.customer_code,
  },
  { id: 'ma', ten: 'Mã KH', kieu: 'sap', nghia: { tang: 'Mã nhỏ trước', giam: 'Mã lớn trước' }, o: (d) => d.customer_code },
  {
    id: 'bac', ten: 'Bậc', kieu: 'sap', nghia: { tang: 'Cấp 1 trước', giam: 'Cấp 3 trước' },
    o: (d) => <Badge variant="soft" color="info">{NHAN_BAC[d.bac]}</Badge>,
  },
  { id: 'tu', ten: 'Hiệu lực từ', kieu: 'sap', nghia: { tang: 'Cũ nhất trước', giam: 'Mới nhất trước' }, o: (d) => ngay(d.hieu_luc_tu) },
  { id: 'ghi_chu', ten: 'Ghi chú', kieu: 'thuong', rongToiDa: 280, title: (d) => d.ghi_chu ?? undefined, o: (d) => d.ghi_chu },
]
const COT_DS: CotDanhSach<DoiTac>[] = [
  { id: 'ten', ten: 'Đối tác', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: (d) => d.ten ?? d.customer_code },
  { id: 'bac', ten: 'Bậc', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (d) => <Badge variant="soft" color="info">{NHAN_BAC[d.bac]}</Badge> },
  { id: 'ma', ten: 'Mã KH', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (d) => d.customer_code },
  { id: 'tu', ten: 'Hiệu lực từ', rong: 'minmax(0,1fr)', dienThoai: 'duoiPhai', o: (d) => ngay(d.hieu_luc_tu) },
]

/** Nút chính "Gán bậc" → hộp: khách (tìm từ server) · bậc · hiệu lực từ (mặc định hôm nay) · ghi chú. */
function NutGanBac() {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [khach, setKhach] = useState<{ gt: string; nhan: string } | null>(null)
  const [bac, setBac] = useState<Bac>('DAI_LY')
  const [tu, setTu] = useState(ngayVNHomNay())
  const [ghiChu, setGhiChu] = useState('')
  const [dang, setDang] = useState(false)
  // OSuaChon `tim` chỉ trả mã khi chọn — nhớ kết quả tìm để có tên khách cho thẻ chọn + toast.
  const daTim = useRef(new Map<string, { gt: string; nhan: string }>())
  const tim = async (q: string) => {
    const r = await timKhachChoBac(q)
    r.forEach((m) => daTim.current.set(m.gt, m))
    return r
  }
  const moHop = () => {
    setKhach(null); setBac('DAI_LY'); setTu(ngayVNHomNay()); setGhiChu(''); setMo(true)
  }
  const gan = async () => {
    if (!khach) return
    setDang(true)
    const r = await ganBac(khach.gt, bac, ghiChu.trim() || null, tu.slice(0, 10))
    setDang(false)
    if (!r.ok) return thongBao.loi(r.error ?? 'Không gán được bậc.')
    thongBao.xong(`Đã gán ${khach.nhan} bậc ${NHAN_BAC[bac]}.`)
    setMo(false)
    router.refresh()
  }
  return (
    <>
      <Button onClick={moHop}>Gán bậc</Button>
      <Dialog open={mo} onOpenChange={setMo}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Gán bậc cho đối tác</DialogTitle>
          </DialogHeader>
          <OSuaNhap>
            <PropertyList>
              <PropertyRow nhan="Khách">
                <OSuaChon
                  ma="đối tác mới" truong="khách" value={khach?.gt ?? null} mucDangChon={khach ?? undefined} chuaGiao="Chọn khách"
                  tim={tim} onLuu={(gt) => setKhach(gt ? (daTim.current.get(gt) ?? { gt, nhan: gt }) : null)}
                />
              </PropertyRow>
              <PropertyRow nhan="Bậc">
                <OSuaChon ma="đối tác mới" truong="bậc" value={bac} options={BAC_CHON} onLuu={(v) => v && setBac(v as Bac)} />
              </PropertyRow>
              <PropertyRow nhan="Hiệu lực từ">
                <OSuaHan ma="đối tác mới" truong="hiệu lực từ" value={tu} hien={ngay} onLuu={(v) => v && setTu(v)} />
              </PropertyRow>
              <PropertyRow nhan="Ghi chú">
                <OSuaChu ma="đối tác mới" truong="ghi chú" value={ghiChu} placeholder="Tuỳ chọn" choXoa onLuu={setGhiChu} />
              </PropertyRow>
            </PropertyList>
          </OSuaNhap>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMo(false)}>Huỷ</Button>
            <Button disabled={!khach || dang} onClick={() => void gan()}>{dang ? 'Đang gán…' : 'Gán bậc'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function LichSuBacNut({ lichSu }: { lichSu: LichSuBac[] }) {
  const [mo, setMo] = useState(false)
  return (
    <>
      <TooltipNhanh content="Lịch sử bậc đã kết thúc">
        <Button variant="ghost" size="icon" aria-label="Lịch sử bậc đã kết thúc" onClick={() => setMo(true)}>
          <ClockCounterClockwise aria-hidden="true" />
        </Button>
      </TooltipNhanh>
      <Dialog open={mo} onOpenChange={setMo}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Lịch sử bậc đã kết thúc ({lichSu.length})</DialogTitle>
          </DialogHeader>
          <TableWrap tabIndex={0} aria-label="Lịch sử bậc đối tác">
            <Table variant="thuong">
              <TableHeader>
                <TableRow>
                  <TableHead>Đối tác</TableHead>
                  <TableHead>Từng là bậc</TableHead>
                  <TableHead>Từ ngày</TableHead>
                  <TableHead>Đến ngày</TableHead>
                  <TableHead>Ghi chú</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lichSu.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Chưa có bậc nào bị gỡ hay đổi.</TableCell></TableRow>
                ) : lichSu.map((h, i) => (
                  <TableRow key={i}>
                    <TableCell title={h.customer_code}>{h.ten ?? h.customer_code}</TableCell>
                    <TableCell>{NHAN_BAC[h.bac]}</TableCell>
                    <TableCell className="tabular-nums">{ngay(h.hieu_luc_tu)}</TableCell>
                    <TableCell className="tabular-nums">{h.hieu_luc_den ? ngay(h.hieu_luc_den) : null}</TableCell>
                    <TableCell>{h.ghi_chu}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        </DialogContent>
      </Dialog>
    </>
  )
}

export function BangDoiTac(p: {
  rows: DoiTac[]
  tong: number
  trang: number
  soTrang: number
  sapXep: SapXep
  tabRieng: TabView[]
  quyenTabChung: boolean
  lichSu: LichSuBac[]
  coQuyenSoan: boolean
  lienKet: ReactNode
}) {
  const router = useRouter()
  const [hoiGo, setHoiGo] = useState<DoiTac | null>(null)
  return (
    <>
      <BangDanhSachF<DoiTac>
        tieuDe="Đối tác đại lý"
        nhan="đối tác"
        timKiem={{ placeholder: 'Tên, mã KH…', nhan: 'Tìm đối tác' }}
        rows={p.rows}
        khoa={(d) => d.id}
        moTa={(d) => d.ten ?? d.customer_code}
        maDong={(d) => d.customer_code}
        tenMa="mã KH"
        hrefDong={href}
        tenMo="Mở hồ sơ khách"
        cot={COT}
        cotDs={COT_DS}
        tong={p.tong}
        trang={p.trang}
        soTrang={p.soTrang}
        sapXep={p.sapXep}
        tab={{ bang: 'sales_doi_tac_tab', coDinh: TAB_GIA, rieng: p.tabRieng, quyenChung: p.quyenTabChung, khu: 'sales', viDuTen: 'VD: Đại lý miền Bắc' }}
        truong={TRUONG_DOI_TAC}
        tuyChonLoc={{ bac: BAC_CHON.map((b) => ({ giaTri: b.gt, nhan: b.nhan })) }}
        nutChinh={<>{p.lienKet}{p.coQuyenSoan && <NutGanBac />}</>}
        congCu={<LichSuBacNut lichSu={p.lichSu} />}
        menuThem={
          p.coQuyenSoan
            ? (d) => (
                <ContextMenuItem variant="destructive" onSelect={() => setHoiGo(d)}>
                  <UserMinus aria-hidden="true" />
                  Gỡ bậc…
                </ContextMenuItem>
              )
            : undefined
        }
        ghiChuLoc="Khách không gán bậc là khách lẻ — hưởng khuyến mãi theo kênh của đơn. Đổi bậc: gán lại, bậc cũ vào lịch sử."
        rong={{ tieuDe: 'Chưa gán bậc cho đối tác nào', moTa: 'Mọi khách đang là khách lẻ. Bấm "Gán bậc" để thêm đối tác.' }}
      />
      <ConfirmDialog
        open={!!hoiGo}
        onOpenChange={(o) => !o && setHoiGo(null)}
        tieuDe={`Gỡ bậc của ${hoiGo?.ten ?? hoiGo?.customer_code ?? ''}?`}
        moTa="Khách quay về khách lẻ từ hôm nay. Bậc cũ vẫn tra được ở Lịch sử."
        nutXacNhan="Gỡ bậc"
        onXacNhan={async () => {
          if (!hoiGo) return
          const r = await goBac(hoiGo.customer_code)
          if (!r.ok) throw new Error(r.error)
          thongBao.xong(`Đã gỡ bậc của ${hoiGo.ten ?? hoiGo.customer_code}.`)
          router.refresh()
        }}
      />
    </>
  )
}
