'use client'

// Chính sách giá đại lý — khuôn bảng F (components/BangDanhSachF, như Nhân viên): mỗi mã một dòng, 3 bậc × (% giảm · Giá bán)
// là 6 cột sửa tại chỗ (OSuaChu). CEO chốt: điền một ô, ô kia tự tính (server lưu cả hai — app/sales/_ctkm capGiaVaPct);
// xoá trắng = bỏ chính sách; tick nhiều mã → thanh hàng loạt đặt cùng một % (22/08); lịch sử thay đổi xem được (22/08).
import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ClockCounterClockwise } from '@phosphor-icons/react/ssr'
import type { TabView } from '@/app/actions'
import { ThanhDaChon, useDaChon, type SapXep } from '@/bang'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { OSuaChu } from '@/components/ui/inline-edit'
import { Input } from '@/components/ui/input'
import type { CotDanhSach } from '@/components/ui/list-view'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { thongBao } from '@/components/ui/sonner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { dinhDangSo, docSo } from '@/lib/dinh-dang-so'
import { TAB_GIA } from '../truong-sales'
import type { Bac } from '../_ctkm'
import { luuHangLoat, luuOChinhSach, type DongChinhSach, type DongLichSuGia } from './actions'

const BAC: { ma: Bac; nhan: string }[] = [
  { ma: 'NPP', nhan: 'NPP' },
  { ma: 'DAI_LY', nhan: 'Đại lý' },
  { ma: 'GIOI_THIEU', nhan: 'Giới thiệu' },
]
const nhanBac = (b: Bac) => BAC.find((x) => x.ma === b)?.nhan ?? b

/** Chữ người gõ → số; trống = null (bỏ chính sách). Gõ sai → ném lỗi, ô sửa báo + giữ giá trị cũ. */
export function docO(v: string, kieu: 'pct' | 'gia'): number | null {
  const t = v.trim()
  if (!t) return null
  const so = kieu === 'gia' ? docSo(t) : Number(t.replace('%', '').replace(',', '.'))
  if (so == null || !Number.isFinite(so)) throw new Error('Không phải số.')
  return so
}

function OGia({ d, bac, kieu, sua }: { d: DongChinhSach; bac: Bac; kieu: 'pct' | 'gia'; sua: boolean }) {
  const router = useRouter()
  const c = d.bac[bac]
  const v = kieu === 'pct' ? c?.giam_pct : c?.gia_ban
  const value = v == null ? '' : kieu === 'pct' ? String(v) : dinhDangSo(v)
  if (!sua) return value || null
  return (
    <OSuaChu
      ma={d.ma}
      truong={`${nhanBac(bac)} · ${kieu === 'pct' ? '% giảm' : 'giá bán'}`}
      value={value}
      them={kieu === 'pct' ? '%' : 'giá'}
      choXoa
      onLuu={async (moi) => {
        const r = await luuOChinhSach(bac, d.ma, kieu === 'pct' ? 'PCT' : 'GIA', docO(moi, kieu), d.niem_yet)
        if (!r.ok) throw new Error(r.error)
        router.refresh()
      }}
    />
  )
}

function cotCua(sua: boolean): CotF<DongChinhSach>[] {
  return [
    {
      id: 'ten', ten: 'Sản phẩm', kieu: 'sap', khoa: true, chinh: true, rongToiDa: 280,
      nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' }, title: (d) => d.ten, o: (d) => d.ten,
    },
    { id: 'ma', ten: 'Mã', kieu: 'sap', nghia: { tang: 'Mã từ A đến Z', giam: 'Mã từ Z đến A' }, o: (d) => d.ma },
    {
      id: 'niem_yet', ten: 'Niêm yết', kieu: 'sap', phai: true, nghia: { tang: 'Rẻ trước', giam: 'Đắt trước' },
      o: (d) => `${dinhDangSo(d.niem_yet)} ₫`,
    },
    ...BAC.flatMap((b): CotF<DongChinhSach>[] => [
      { id: `${b.ma}_pct`, ten: `${b.nhan} · % giảm`, kieu: 'thuong', phai: true, o: (d) => <OGia d={d} bac={b.ma} kieu="pct" sua={sua} /> },
      { id: `${b.ma}_gia`, ten: `${b.nhan} · Giá bán`, kieu: 'thuong', phai: true, o: (d) => <OGia d={d} bac={b.ma} kieu="gia" sua={sua} /> },
    ]),
  ]
}

/** Khung hẹp (< 640): ListView chỉ đọc — tên · niêm yết · giá bán các bậc đã đặt; sửa ở khổ rộng. */
const giaBac = (d: DongChinhSach) =>
  BAC.flatMap((b) => (d.bac[b.ma]?.gia_ban == null ? [] : [`${b.nhan} ${dinhDangSo(d.bac[b.ma]!.gia_ban!)}`])).join(' · ') || null
const COT_DS: CotDanhSach<DongChinhSach>[] = [
  { id: 'ten', ten: 'Sản phẩm', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: (d) => d.ten },
  { id: 'niem_yet', ten: 'Niêm yết', rong: 'minmax(0,1fr)', phai: true, dienThoai: 'trenPhai', o: (d) => `${dinhDangSo(d.niem_yet)} ₫` },
  { id: 'gia', ten: 'Giá theo bậc', rong: 'minmax(0,2fr)', dienThoai: 'duoi', o: giaBac },
]

/** Nút trong thanh hàng loạt: đặt cùng một % giảm ở một bậc cho các mã đang chọn. */
function DatHangLoat() {
  const { daChon, soDong, boChonHet } = useDaChon()
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [bac, setBac] = useState<Bac>('DAI_LY')
  const [pct, setPct] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => { setLoi(null); setMo(true) }}>Đặt % giảm cho {soDong} mã</Button>
      <ConfirmDialog
        open={mo}
        onOpenChange={setMo}
        tieuDe={`Đặt % giảm cho ${soDong} mã`}
        nutXacNhan={pct.trim() ? 'Áp' : 'Bỏ chính sách'}
        loi={loi}
        onXacNhan={async () => {
          let so: number | null
          try { so = docO(pct, 'pct') } catch (e) { setLoi((e as Error).message); throw e }
          const r = await luuHangLoat(bac, [...daChon], 'PCT', so)
          if (!r.ok) { setLoi(r.error); throw new Error(r.error) }
          thongBao.xong(so == null ? `Đã bỏ chính sách ${nhanBac(bac)} của ${soDong} mã.` : `Đã đặt ${nhanBac(bac)} giảm ${so}% cho ${soDong} mã.`)
          boChonHet()
          setPct('')
          router.refresh()
        }}
      >
        <FieldGroup>
        <Field>
          <FieldLabel htmlFor="hl-bac">Bậc</FieldLabel>
          <NativeSelect id="hl-bac" value={bac} onChange={(e) => setBac(e.target.value as Bac)}>
            {BAC.map((b) => <NativeSelectOption key={b.ma} value={b.ma}>{b.nhan}</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="hl-pct">% giảm</FieldLabel>
          <Input id="hl-pct" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} placeholder="VD: 15" />
          <FieldDescription>Để trống = bỏ chính sách của các mã này ở bậc trên. Bản cũ vẫn nằm trong lịch sử.</FieldDescription>
        </Field>
        </FieldGroup>
      </ConfirmDialog>
    </>
  )
}

/** Nút icon "Lịch sử thay đổi" (CEO 22/08: phải biết đã đổi gì, khi nào) → hộp thoại bảng phiên bản. */
function LichSuGia({ lichSu }: { lichSu: DongLichSuGia[] }) {
  const [mo, setMo] = useState(false)
  return (
    <>
      <TooltipNhanh content="Lịch sử thay đổi">
        <Button variant="ghost" size="icon" aria-label="Lịch sử thay đổi" onClick={() => setMo(true)}>
          <ClockCounterClockwise aria-hidden="true" />
        </Button>
      </TooltipNhanh>
      <Dialog open={mo} onOpenChange={setMo}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Lịch sử thay đổi ({lichSu.length})</DialogTitle>
          </DialogHeader>
          <TableWrap tabIndex={0} aria-label="Lịch sử chính sách giá">
            <Table variant="thuong">
              <TableHeader>
                <TableRow>
                  <TableHead>Sản phẩm</TableHead>
                  <TableHead>Bậc</TableHead>
                  <TableHead phai>% giảm</TableHead>
                  <TableHead phai>Giá bán</TableHead>
                  <TableHead>Áp từ</TableHead>
                  <TableHead>Đến</TableHead>
                  <TableHead>Ai đặt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lichSu.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground">Chưa có thay đổi nào.</TableCell></TableRow>
                ) : lichSu.map((h, i) => (
                  <TableRow key={i} className={h.trang_thai === 'thay_the' ? 'text-muted-foreground' : undefined}>
                    <TableCell title={h.ma}>{h.ten}</TableCell>
                    <TableCell>{nhanBac(h.bac)}</TableCell>
                    <TableCell phai className="tabular-nums">{h.giam_pct == null ? null : `${h.giam_pct}%`}</TableCell>
                    <TableCell phai className="tabular-nums">{h.gia_ban == null ? null : `${dinhDangSo(h.gia_ban)} ₫`}</TableCell>
                    <TableCell className="tabular-nums">{h.hieu_luc_tu}</TableCell>
                    <TableCell className="tabular-nums">
                      {h.trang_thai === 'thay_the' ? h.hieu_luc_den : <Badge variant="soft" color="success">đang áp</Badge>}
                    </TableCell>
                    <TableCell>{h.boi}</TableCell>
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

export function BangChinhSach(p: {
  rows: DongChinhSach[]
  tong: number
  trang: number
  soTrang: number
  sapXep: SapXep
  tabRieng: TabView[]
  quyenTabChung: boolean
  lichSu: DongLichSuGia[]
  coQuyenSoan: boolean
  lienKet: ReactNode
}) {
  return (
    <BangDanhSachF<DongChinhSach>
      tieuDe="Chính sách giá đại lý"
      nhan="mã"
      timKiem={{ placeholder: 'Tên, mã sản phẩm…', nhan: 'Tìm sản phẩm' }}
      rows={p.rows}
      khoa={(d) => d.ma}
      moTa={(d) => `${d.ten} (${d.ma})`}
      maDong={(d) => d.ma}
      cot={cotCua(p.coQuyenSoan)}
      cotDs={COT_DS}
      tong={p.tong}
      trang={p.trang}
      soTrang={p.soTrang}
      sapXep={p.sapXep}
      choChon={p.coQuyenSoan}
      tab={{ bang: 'sales_chinh_sach_tab', coDinh: TAB_GIA, rieng: p.tabRieng, quyenChung: p.quyenTabChung, khu: 'sales', viDuTen: 'VD: Máy lọc tổng' }}
      nutChinh={p.lienKet}
      congCu={<LichSuGia lichSu={p.lichSu} />}
      thanhDaChon={p.coQuyenSoan ? <ThanhDaChon nhan="mã"><DatHangLoat /></ThanhDaChon> : undefined}
      xemNhanh={false}
      ghiChuLoc="Điền % giảm hoặc giá bán, ô kia tự tính khi lưu · xoá trắng = bỏ chính sách · khách không gán bậc là khách lẻ · rebate 5% cuối quý không trừ vào đơn."
      rong={{ tieuDe: 'Chưa có sản phẩm', moTa: 'Sản phẩm có giá niêm yết sẽ hiện ở đây.' }}
    />
  )
}
