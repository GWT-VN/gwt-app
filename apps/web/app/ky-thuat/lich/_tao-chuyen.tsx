'use client'

// Panel "Xếp chuyến" của Lịch (CEO 16/12 "phần add thêm việc thì phải mở panel chứ"): nút "+ Thêm" cuối cột ngày không sang
// trang Gán lịch nữa mà mở panel bám phải — khuôn panel Tạo ticket (XemNhanh `coDinh phu`, ⤢ toàn trang), ngày điền theo cột.
import { useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { boiCanhKhach, taoLichKyThuat, type BoiCanhKhach, type KyThuat, type ViecInput } from '@/app/actions'
import { ChonTinh } from '@/components/ChonTinh'
import { DuongVe } from '@/components/khung/DuongVe'
import { KhachPicker } from '@/components/KhachPicker'
import { ViecChuyenNhap } from '@/components/KyThuatBang'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { thongBao } from '@/components/ui/sonner'
import { XemNhanh } from '@/components/ui/xem-nhanh'

export function ChonKt({ id, kts, value, onChange, loi }: { id: string; kts: KyThuat[]; value: string; onChange: (v: string) => void; loi?: string }) {
  return (
    <Field>
      <FieldLabel htmlFor={id} required>
        Kỹ thuật
      </FieldLabel>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} aria-invalid={!!loi || undefined}>
          <SelectValue placeholder="Chọn kỹ thuật" />
        </SelectTrigger>
        <SelectContent>
          {kts.map((k) => (
            <SelectItem key={k.id} value={k.id}>
              {k.ten}
              {k.tinh ? ` · ${k.tinh}` : ''}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {loi && <FieldError>{loi}</FieldError>}
    </Field>
  )
}

/** Nút chính "Gán lịch kỹ thuật" trên thanh công cụ Lịch (mọi dạng xem): mở panel Xếp chuyến, ngày = hôm nay (CEO 16/12). */
export function NutTaoChuyen({ kts, ngay }: { kts: KyThuat[]; ngay: string }) {
  const router = useRouter()
  const [mo, setMo] = useState<string | null>(null)
  const the = useTheTaoChuyen({
    ngay: mo,
    kts,
    dong: () => setMo(null),
    onTao: () => {
      setMo(null)
      thongBao.xong('Đã tạo chuyến')
      router.refresh()
    },
  })
  return (
    <XemNhanh coDinh phu the={the} onDong={() => setMo(null)}>
      <Button onClick={() => setMo(ngay)}>Gán lịch kỹ thuật</Button>
    </XemNhanh>
  )
}

/** `ngay` = null → panel đóng. Kết quả đưa vào `the` của XemNhanh `coDinh phu`. */
export function useTheTaoChuyen({ ngay, kts, dong, onTao }: { ngay: string | null; kts: KyThuat[]; dong: () => void; onTao: () => void }) {
  const [busy, setBusy] = useState(false)
  if (!ngay) return null
  return {
    ma: 'Xếp chuyến',
    nhan: 'Xếp chuyến',
    khongLuot: true,
    dauTrang: <DuongVe phang macDinh={{ nhan: 'Lịch', href: '/ky-thuat/lich' }} hienTai="Xếp chuyến" />,
    // Chỉ mount khi mở (key theo ngày) → mỗi lần mở là form mới.
    noiDung: <FormTao key={ngay} ngayDau={ngay} kts={kts} setBusy={setBusy} onTao={onTao} />,
    chan: (
      <>
        <Button type="button" variant="outline" disabled={busy} onClick={dong}>
          Huỷ
        </Button>
        <Button type="submit" form="tao-chuyen" loading={busy} disabled={busy}>
          Tạo chuyến
        </Button>
      </>
    ),
  }
}

function FormTao({ ngayDau, kts, setBusy, onTao }: { ngayDau: string; kts: KyThuat[]; setBusy: (b: boolean) => void; onTao: () => void }) {
  const id = useId()
  const [kt, setKt] = useState('')
  const [ngay, setNgay] = useState<string | null>(ngayDau)
  const [khach, setKhach] = useState<{ id: string; ten: string } | null>(null)
  const [ctx, setCtx] = useState<BoiCanhKhach | null>(null)
  const [diaChi, setDiaChi] = useState('')
  const [tinh, setTinh] = useState('')
  const [ghiChu, setGhiChu] = useState('')
  const [viec, setViec] = useState<ViecInput[]>([{ loai_viec: 'bao_tri', mo_ta: '', ref: '' }])
  const [loi, setLoi] = useState<{ kt?: string; ngay?: string; chung?: string }>({})

  // Chọn khách → địa chỉ + tỉnh (máy → khách) + danh sách lượt / máy / ticket cho ô việc. Chọn lại nhanh → bỏ kết quả cũ.
  const luot = useRef(0)
  async function chonKhach(k: { id: string; ten: string } | null) {
    const l = ++luot.current
    setKhach(k)
    setCtx(null)
    if (!k) return
    const c = await boiCanhKhach(k.id)
    if (l !== luot.current) return
    setCtx(c)
    if (c.dia_chi) setDiaChi(c.dia_chi)
    if (c.tinh) setTinh(c.tinh)
  }

  async function tao() {
    const l = { kt: kt ? undefined : 'Chọn kỹ thuật.', ngay: ngay ? undefined : 'Chọn ngày.' }
    if (l.kt || l.ngay) return setLoi(l)
    setBusy(true)
    setLoi({})
    const r = await taoLichKyThuat({
      kyThuatId: kt,
      ngay: ngay!,
      customerId: khach?.id,
      diaChi: diaChi.trim() || undefined,
      tinh: tinh || undefined,
      ghiChu: ghiChu.trim() || undefined,
      viec,
    })
    setBusy(false)
    if (!r.ok) return setLoi({ chung: r.error })
    onTao()
  }

  return (
    <form
      id="tao-chuyen"
      // Nhãn ô 12/18 mờ, nhãn→ô 4 — cùng kiểu panel Tạo ticket / Chỉnh sửa khách.
      className="[&_[data-slot=field-label]]:text-[12px] [&_[data-slot=field-label]]:leading-[18px] [&_[data-slot=field-label]]:text-muted-foreground [&_[data-slot=field]]:gap-1"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void tao()
      }}
    >
      <div className="mb-4 border-none border-current [&_[data-slot=page-header-top]]:min-h-0">
        <PageHeader tieuDe="Chuyến mới" />
      </div>
      <FieldGroup>
        {loi.chung && (
          <Alert color="danger">
            <AlertDescription>{loi.chung}</AlertDescription>
          </Alert>
        )}
        <ChonKt id={`${id}-kt`} kts={kts} value={kt} onChange={(v) => (setKt(v), setLoi((x) => ({ ...x, kt: undefined })))} loi={loi.kt} />
        <Field>
          <FieldLabel htmlFor={`${id}-ngay`} required>
            Ngày
          </FieldLabel>
          <DatePicker id={`${id}-ngay`} value={ngay} onValueChange={(v) => (setNgay(v), setLoi((x) => ({ ...x, ngay: undefined })))} />
          {loi.ngay && <FieldError>{loi.ngay}</FieldError>}
        </Field>
        <Field>
          <FieldLabel>Khách hàng</FieldLabel>
          <KhachPicker
            nhanDaChon={khach?.ten ?? null}
            onPick={(kid, nhan, k) => void chonKhach({ id: kid, ten: k?.full_name ?? nhan })}
            onClear={() => void chonKhach(null)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-dc`}>Địa chỉ</FieldLabel>
          <Input id={`${id}-dc`} value={diaChi} onChange={(e) => setDiaChi(e.target.value)} placeholder="Theo địa chỉ khách" />
        </Field>
        <Field>
          <FieldLabel>Tỉnh/TP</FieldLabel>
          <ChonTinh value={tinh || null} onChange={setTinh} />
        </Field>
        <Field>
          <FieldLabel>Việc trong chuyến</FieldLabel>
          <ViecChuyenNhap viec={viec} setViec={setViec} ctx={ctx} />
          <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setViec((vs) => [...vs, { loai_viec: 'khac', mo_ta: '', ref: '' }])}>
            + Thêm việc
          </Button>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-gc`}>Ghi chú</FieldLabel>
          <Input id={`${id}-gc`} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="Tuỳ chọn" />
        </Field>
      </FieldGroup>
    </form>
  )
}
