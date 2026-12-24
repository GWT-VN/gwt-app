'use client'

import { useId, useMemo, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle, PencilSimple, Prohibit, Toolbox } from '@phosphor-icons/react/ssr'
import type { TabView } from '@/app/actions'
import { TAB_DANH_MUC_LOI, TRUONG_DANH_MUC_LOI, TT_LOI } from '@/app/danh-muc-loi/truong-danh-muc-loi'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { NhapDanhMuc } from '@/components/loi/NhapDanhMuc'
import { NutXuatChuyenGia } from '@/components/loi/NutXuatChuyenGia'
import { PhanLoaiLai } from '@/components/loi/PhanLoaiLai'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { ContextMenuItem } from '@/components/ui/context-menu'
import {
  Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { CotDanhSach } from '@/components/ui/list-view'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { thongBao } from '@/components/ui/sonner'
import { Textarea } from '@/components/ui/textarea'
import { TooltipNhanh } from '@/components/ui/tooltip'
import type { MucChon, SapXep } from '@/bang'
import { luuLoi, datTrangThaiLoi } from '@/app/ticket/loi-actions'
import { CHUA_PHAN_LOAI } from '@/lib/loi/dongMay'
import type { LoiDanhMuc, TrangThaiLoi } from '@/lib/loi/kieu'
import { catNgan, formTuLoi, loiTuForm, NHAN_TRANG_THAI, type FormLoi } from '@/lib/loi/giaoDienDanhMuc'

const MAU: Record<TrangThaiLoi, 'warning' | 'success' | 'secondary'> = {
  cho_duyet: 'warning',
  da_duyet: 'success',
  ngung: 'secondary',
}

type ThaoTac = { ban: boolean; sua: (d: LoiDanhMuc) => void; doi: (code: string, tt: TrangThaiLoi) => void }

/** Ô nhiều giá trị: CHỈ giá trị đầu (cắt "…"), không "+N" (CEO 30/11 — mọi bảng); đủ danh sách ở title ô + sr-only. */
function ChiDau({ ds }: { ds: string[] }) {
  if (!ds.length) return null
  return (
    <span className="block truncate">
      {ds[0]}
      {ds.length > 1 && <span className="sr-only">, thêm {ds.slice(1).join(', ')}</span>}
    </span>
  )
}

const TrangThai = ({ d }: { d: LoiDanhMuc }) => <Badge variant="soft" color={MAU[d.trang_thai]}>{NHAN_TRANG_THAI[d.trang_thai]}</Badge>

function cotLoi(choSua: boolean, x: ThaoTac): CotF<LoiDanhMuc>[] {
  const cot: CotF<LoiDanhMuc>[] = [
    // CEO 30/11: cột chính (đầu, ghim, chữ chính) = Tên chuẩn của lỗi; Mã thành cột phụ (chữ phụ).
    {
      id: 'ten', ten: 'Tên chuẩn', kieu: 'sap', khoa: true, chinh: true, rongToiDa: 280, nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' },
      o: (d) => <span className="font-medium">{d.ten}</span>, title: (d) => d.ten,
    },
    {
      id: 'code', ten: 'Mã', kieu: 'sap', nghia: { tang: 'Mã từ A đến Z', giam: 'Mã từ Z đến A' },
      o: (d) => (
        <span className="tabular-nums">
          {d.code}{d.code === CHUA_PHAN_LOAI && <span className="ml-1">(hệ thống)</span>}
        </span>
      ),
    },
    { id: 'nhom', ten: 'Nhóm', kieu: 'thuong', o: (d) => d.nhom },
    { id: 'ma_may', ten: 'Mã máy', kieu: 'thuong', rongToiDa: 240, o: (d) => d.ma_may.join(', '), title: (d) => d.ma_may.join(', ') },
    { id: 'aliases', ten: 'Các cách ghi', kieu: 'thuong', rongToiDa: 280, o: (d) => <ChiDau ds={d.aliases} />, title: (d) => d.aliases.join(', ') },
    {
      id: 'huong_xu_ly', ten: 'Phương án xử lý', kieu: 'thuong', rongToiDa: 420, title: (d) => d.huong_xu_ly,
      o: (d) => (
        <span className="inline-flex items-center gap-1">
          {catNgan(d.huong_xu_ly)}
          {d.huong_xu_ly?.trim() && (d.huong_duyet
            ? <Badge variant="soft" color="success" title={d.huong_duyet_boi ? `Duyệt bởi ${d.huong_duyet_boi}` : undefined}>✓ đã duyệt</Badge>
            : <Badge variant="soft" color="warning" title="Chưa hiện trên ticket — chờ chuyên gia duyệt">chờ duyệt</Badge>)}
        </span>
      ),
    },
    { id: 'trang_thai', ten: 'Trạng thái', kieu: 'thuong', o: (d) => <TrangThai d={d} /> },
    // Thứ tự mặc định của danh mục (server: thu_tu rồi mã) — ẩn sẵn, có để ⇅ nói được nghĩa của thứ tự gốc.
    {
      id: 'thu_tu', ten: 'Thứ tự', kieu: 'sap', anMacDinh: true, nghia: { tang: 'Thứ tự nhỏ trước', giam: 'Thứ tự lớn trước' },
      o: (d) => <span className="tabular-nums">{d.thu_tu}</span>,
    },
  ]
  if (!choSua) return cot
  return [
    ...cot,
    {
      id: 'thao_tac', ten: 'Thao tác', kieu: 'thuong', batBuoc: true,
      o: (d) => d.code === CHUA_PHAN_LOAI ? null : (
        <span className="inline-flex gap-1">
          <Button type="button" variant="ghost" size="sm" disabled={x.ban} onClick={() => x.sua(d)}>Sửa</Button>
          {d.trang_thai !== 'da_duyet' && <Button type="button" variant="ghost" size="sm" disabled={x.ban} onClick={() => x.doi(d.code, 'da_duyet')}>Duyệt</Button>}
          {d.trang_thai !== 'ngung' && <Button type="button" variant="ghost" size="sm" disabled={x.ban} onClick={() => x.doi(d.code, 'ngung')}>Ngừng dùng</Button>}
        </span>
      ),
    },
  ]
}

/** Bộ cột gọn (Gọn / Trơn / khung hẹp) — thao tác ghi nằm ở menu chuột phải. */
const COT_DS: CotDanhSach<LoiDanhMuc>[] = [
  { id: 'ten', ten: 'Tên chuẩn', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: (d) => <span className="font-medium">{d.ten}</span> },
  { id: 'code', ten: 'Mã', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (d) => <span className="tabular-nums">{d.code}</span> },
  { id: 'trang_thai', ten: 'Trạng thái', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (d) => <TrangThai d={d} /> },
]

/**
 * Công cụ quản trị danh mục (nhập Sheet, xuất / nhập phương án chuyên gia, chạy thử phân loại lại) — MỘT nút icon ở cụm
 * công cụ của thanh (khe `congCu`, như Xuất Excel ở Khách hàng), mở hộp thoại; xem trước / kết quả hiện ngay trong hộp.
 */
export function CongCuDanhMuc() {
  return (
    <Dialog>
      <TooltipNhanh content="Công cụ danh mục">
        <DialogTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Công cụ danh mục" className="[&_svg]:size-[18px]">
            <Toolbox aria-hidden="true" />
          </Button>
        </DialogTrigger>
      </TooltipNhanh>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Công cụ danh mục lỗi</DialogTitle>
          <DialogDescription>Nhập danh mục từ Sheet đã duyệt, xuất cho chuyên gia duyệt phương án, chạy thử phân loại lại ticket.</DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col items-start gap-4">
          <NhapDanhMuc />
          <NutXuatChuyenGia />
          <PhanLoaiLai />
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Danh mục lỗi — khuôn bảng Ticket F. Sửa một mã = hộp thoại (bỏ dòng phụ dưới bảng → có đủ dạng xem Danh sách / Gọn /
 * Trơn / Bảng); Duyệt / Ngừng dùng ở cột Thao tác + menu chuột phải; lỗi đổi trạng thái báo bằng toast.
 */
export function DanhMucLoiBang({
  rows, tong = rows.length, sapXep, choSua, nhomTuyChon = [], dsNhom = [], tabRieng = [], quyenTabChung = false, nutChinh, congCu,
}: {
  rows: LoiDanhMuc[]
  tong?: number
  /** Thứ tự page THẬT SỰ dùng (sắp trong bộ nhớ) — không truyền = không có ⇅. */
  sapXep?: SapXep
  choSua: boolean
  nhomTuyChon?: MucChon[]
  /** Nhóm có trong danh mục, cho Lọc ▸ Nhóm. */
  dsNhom?: string[]
  tabRieng?: TabView[]
  quyenTabChung?: boolean
  nutChinh?: ReactNode
  /** Nút icon ở cụm phải của thanh, trước Lọc (CongCuDanhMuc). */
  congCu?: ReactNode
}) {
  const router = useRouter()
  const id = useId()
  const [dangSua, setDangSua] = useState<LoiDanhMuc | null>(null)
  const [form, setForm] = useState<FormLoi | null>(null)
  const [loiForm, setLoiForm] = useState('')
  const [ban, chay] = useTransition()

  const luu = () => form && chay(async () => {
    const r = await luuLoi(loiTuForm(form))
    if (!r.ok) return setLoiForm(r.error)
    setDangSua(null); router.refresh()
  })
  const f = (k: keyof FormLoi) => (e: { target: { value: string } }) => setForm((x) => x && { ...x, [k]: e.target.value })
  const thaoTac = useMemo<ThaoTac>(() => ({
    ban,
    sua: (d) => { setDangSua(d); setForm(formTuLoi(d)); setLoiForm('') },
    doi: (code, tt) => chay(async () => {
      const r = await datTrangThaiLoi(code, tt)
      if (!r.ok) return void thongBao.loi(`Mã ${code}: ${r.error}`)
      router.refresh()
    }),
  }), [ban, router])
  const cot = useMemo(() => cotLoi(choSua, thaoTac), [choSua, thaoTac])

  return (
    <>
      <BangDanhSachF
        tieuDe="Danh mục lỗi"
        nhan="mã lỗi"
        timKiem={{ placeholder: 'Mã, tên lỗi, cách ghi, mã máy…', nhan: 'Tìm mã lỗi' }}
        rows={rows}
        khoa={(d) => d.code}
        moTa={(d) => `mã lỗi ${d.code}`}
        cot={cot}
        cotDs={COT_DS}
        // Danh mục không có trang chi tiết từng mã — menu dòng: Xem nhanh · Sao chép mã (· Sửa / Duyệt / Ngừng dùng).
        maDong={(d) => d.code}
        tenMa="mã lỗi"
        tong={tong}
        sapXep={sapXep}
        tab={{
          bang: 'danh_muc_loi_tab', coDinh: TAB_DANH_MUC_LOI, rieng: tabRieng, quyenChung: quyenTabChung,
          khu: 'CSKH', viDuTen: 'VD: Lỗi chờ duyệt máy RO',
        }}
        truong={TRUONG_DANH_MUC_LOI}
        locCot={{ trang_thai: 'tt' }}
        tuyChonLoc={{ tt: TT_LOI, nhom: dsNhom.map((g) => ({ giaTri: g, nhan: g })) }}
        nutChinh={nutChinh}
        congCu={congCu}
        menuThem={choSua ? (d) => d.code === CHUA_PHAN_LOAI ? null : (
          <>
            <ContextMenuItem disabled={ban} onSelect={() => thaoTac.sua(d)}><PencilSimple aria-hidden="true" />Sửa…</ContextMenuItem>
            {d.trang_thai !== 'da_duyet' && (
              <ContextMenuItem disabled={ban} onSelect={() => thaoTac.doi(d.code, 'da_duyet')}><CheckCircle aria-hidden="true" />Duyệt</ContextMenuItem>
            )}
            {d.trang_thai !== 'ngung' && (
              <ContextMenuItem disabled={ban} onSelect={() => thaoTac.doi(d.code, 'ngung')}><Prohibit aria-hidden="true" />Ngừng dùng</ContextMenuItem>
            )}
          </>
        ) : undefined}
        lopDong={(d) => (d.code === CHUA_PHAN_LOAI ? 'bg-muted' : undefined)}
        rong={{ tieuDe: 'Chưa có mã lỗi nào', moTa: 'Nhập danh mục từ Sheet đã duyệt để bắt đầu.' }}
        rongLoc={{ tieuDe: 'Không có mã lỗi nào khớp.', moTa: 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' }}
      />
      <Dialog open={!!dangSua} onOpenChange={(m) => !m && setDangSua(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Sửa mã lỗi {dangSua?.code}</DialogTitle></DialogHeader>
          {form && (
            <DialogBody className="grid gap-3 sm:grid-cols-2">
              <Field><FieldLabel htmlFor={`${id}-ten`}>Tên chuẩn</FieldLabel><Input id={`${id}-ten`} value={form.ten} onChange={f('ten')} /></Field>
              <Field>
                <FieldLabel id={`${id}-nhom`}>Nhóm lỗi</FieldLabel>
                <Combobox aria-labelledby={`${id}-nhom`} value={form.nhom || null} options={nhomTuyChon}
                  placeholder="Chọn nhóm lỗi…" searchPlaceholder="Gõ để tìm nhóm lỗi…"
                  onValueChange={(gt) => setForm((x) => x && { ...x, nhom: gt ?? '' })} />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-alias`}>Các cách ghi (mỗi dòng một cách)</FieldLabel>
                <Textarea id={`${id}-alias`} rows={3} value={form.aliases} onChange={f('aliases')} />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-may`}>Mã máy áp dụng (mỗi dòng một mã)</FieldLabel>
                <Textarea id={`${id}-may`} rows={3} value={form.ma_may} onChange={f('ma_may')} />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-dh`}>Dấu hiệu</FieldLabel>
                <Textarea id={`${id}-dh`} rows={2} value={form.dau_hieu} onChange={f('dau_hieu')} />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-pa`}>Phương án xử lý chuẩn</FieldLabel>
                <Textarea id={`${id}-pa`} rows={2} value={form.huong_xu_ly} onChange={f('huong_xu_ly')} />
                <FieldDescription>Sửa nội dung → phương án về &quot;chờ duyệt&quot;, chỉ hiện trên ticket sau khi chuyên gia duyệt lại (Xuất / Nhập phương án).</FieldDescription>
              </Field>
              <Field><FieldLabel htmlFor={`${id}-nguon`}>Nguồn</FieldLabel><Input id={`${id}-nguon`} value={form.nguon} onChange={f('nguon')} /></Field>
              <Field><FieldLabel htmlFor={`${id}-thu-tu`}>Thứ tự</FieldLabel><Input id={`${id}-thu-tu`} value={form.thu_tu} onChange={f('thu_tu')} /></Field>
              <Field>
                <FieldLabel htmlFor={`${id}-trang-thai`}>Trạng thái</FieldLabel>
                <NativeSelect id={`${id}-trang-thai`} className="w-full" value={form.trang_thai} onChange={f('trang_thai')}>
                  {(Object.keys(NHAN_TRANG_THAI) as TrangThaiLoi[]).map((k) => <NativeSelectOption key={k} value={k}>{NHAN_TRANG_THAI[k]}</NativeSelectOption>)}
                </NativeSelect>
              </Field>
              {loiForm && <Alert color="danger" className="sm:col-span-2"><AlertDescription>{loiForm}</AlertDescription></Alert>}
            </DialogBody>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDangSua(null)}>Huỷ</Button>
            <Button type="button" disabled={ban} onClick={luu}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
