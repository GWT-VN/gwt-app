'use client'

// Điều phối tuần (/ky-thuat/lich, dạng mặc định — CEO chốt 16/12 theo nghiên cứu docs/rework/2026-12-16-research-lich-dieu-phoi.md):
// lưới KTV × 7 ngày (DS LichNguonLuc) + panel "Chưa xếp" lượt bảo trì. Kéo chuyến sang ô khác = dời người/ngày (có Hoàn
// tác); kéo / bấm "Xếp" lượt bảo trì = hộp tạo chuyến điền sẵn. Bấm chuyến = hộp chi tiết (đường không kéo).
import { useEffect, useId, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  boiCanhKhach,
  datTrangThaiLichKT,
  doiLichKyThuat,
  taoLichKyThuat,
  type KyThuat,
  type LichKyThuatRow,
  type LuotChuaXep,
} from '@/app/actions'
import { ChonTinh } from '@/components/ChonTinh'
import { Button } from '@/components/ui/button'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { LichNguonLuc, type HangLich, type KhoiLich } from '@/components/ui/lich-nguon-luc'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { thongBao } from '@/components/ui/sonner'
import { NHAN_LOAI_VIEC } from '@/lib/danhSach'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { linkNgayDanhSach, NHAN_TT_LICH } from './truong-lich-kt'

const CHUA_GIAO = '_'
const tenChuyen = (r: LichKyThuatRow) => r.ten_khach ?? r.dia_chi ?? 'Chuyến chưa gắn khách'
const nhanViec = (r: LichKyThuatRow) => [...new Set(r.viec.map((v) => NHAN_LOAI_VIEC[v.loai_viec] ?? v.loai_viec))].join(', ')

/** Dòng 2 khối: tỉnh · loại việc (gọn — chi tiết ở hộp). */
export function dong2Chuyen(r: LichKyThuatRow) {
  return [r.tinh?.trim(), nhanViec(r)].filter(Boolean).join(' · ') || undefined
}

/** Màu khối: hẹn mà đã qua ngày chưa xong = cảnh báo. */
export function mauChuyen(r: LichKyThuatRow, homNay: string): KhoiLich['mau'] {
  if (r.trang_thai === 'xong') return 'xong'
  if (r.trang_thai === 'huy') return 'huy'
  return r.ngay < homNay ? 'canhBao' : 'hen'
}

type Dich = { hang: string; ngay: string }

export function DieuPhoiKT({
  kts,
  rows,
  days,
  homNay,
  chuaXep,
}: {
  kts: KyThuat[]
  rows: LichKyThuatRow[]
  days: string[]
  homNay: string
  /** `undefined` = không có panel (bộ lọc đang loại lượt bảo trì). */
  chuaXep?: LuotChuaXep[]
}) {
  const router = useRouter()
  // Dời lạc quan: id → chỗ mới; gắn với `rows` lúc ghi — server trả dữ liệu mới (rows khác) thì tự bỏ.
  const [lacQuan, setLacQuan] = useState<{ goc: LichKyThuatRow[]; m: Record<string, Dich> }>({ goc: rows, m: {} })
  const doi = lacQuan.goc === rows ? lacQuan.m : {}
  const datDoi = (f: (m: Record<string, Dich>) => Record<string, Dich>) =>
    setLacQuan((x) => ({ goc: rows, m: f(x.goc === rows ? x.m : {}) }))
  const [xep, setXep] = useState<{ l: LuotChuaXep; dich?: Dich } | null>(null)
  const [mo, setMo] = useState<LichKyThuatRow | null>(null)

  const dem = new Map<string, number>()
  for (const r of rows) if (r.trang_thai !== 'huy') dem.set(r.ky_thuat_id ?? CHUA_GIAO, (dem.get(r.ky_thuat_id ?? CHUA_GIAO) ?? 0) + 1)
  const phu = (id: string) => (dem.get(id) ? `${dem.get(id)} chuyến` : 'Trống')
  const hang: HangLich[] = [
    ...kts.map((k) => ({ id: k.id, ten: k.ten, phu: [phu(k.id), k.tinh].filter(Boolean).join(' · ') })),
    ...(rows.some((r) => !r.ky_thuat_id) ? [{ id: CHUA_GIAO, ten: 'Chưa giao KTV', phu: phu(CHUA_GIAO), thaDuoc: false, mo: true }] : []),
  ]
  const khoi: KhoiLich[] = rows.map((r) => ({
    id: r.id,
    hang: doi[r.id]?.hang ?? r.ky_thuat_id ?? CHUA_GIAO,
    ngay: doi[r.id]?.ngay ?? r.ngay,
    ten: tenChuyen(r),
    dong1: tenChuyen(r),
    dong2: dong2Chuyen(r),
    mau: mauChuyen(r, homNay),
    keoDuoc: r.trang_thai === 'hen',
  }))

  const tenKt = (id: string) => kts.find((k) => k.id === id)?.ten ?? 'kỹ thuật'

  async function doiCho(r: LichKyThuatRow, dich: Dich, hoanTac = false) {
    const cu = { hang: r.ky_thuat_id ?? CHUA_GIAO, ngay: r.ngay }
    datDoi((x) => ({ ...x, [r.id]: dich }))
    const kq = await doiLichKyThuat(r.id, dich.hang, dich.ngay)
    if (!kq.ok) {
      datDoi((x) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== r.id)))
      thongBao.loi(`${tenChuyen(r)}: chưa dời được — ${kq.error}`)
      return
    }
    router.refresh()
    if (!hoanTac && cu.hang !== CHUA_GIAO)
      thongBao.xong(`${tenChuyen(r)} → ${tenKt(dich.hang)}, ${hienNgay(dich.ngay)}`, {
        hoanTac: () => void doiCho({ ...r, ky_thuat_id: dich.hang, ngay: dich.ngay }, cu, true),
      })
  }

  return (
    <>
      <LichNguonLuc
        hang={hang}
        ngay={days}
        homNay={homNay}
        khoi={khoi}
        nhanHang="Kỹ thuật"
        onDoi={(id, dich) => {
          const r = rows.find((x) => x.id === id)
          if (r && dich.hang !== CHUA_GIAO) void doiCho(r, dich)
        }}
        onMo={(id) => setMo(rows.find((x) => x.id === id) ?? null)}
        choXep={chuaXep?.map((l) => ({
          id: l.visit_id,
          ten: `bảo trì lượt ${l.lan_thu ?? '?'} của ${l.ten_khach ?? 'khách'}`,
          dong1: l.ten_khach ?? 'Khách',
          dong2: [`Bảo trì lượt ${l.lan_thu ?? '?'}`, l.bo_may, `${l.ngay < homNay ? 'quá hạn ' : 'hạn '}${hienNgay(l.ngay)}`]
            .filter(Boolean)
            .join(' · '),
        }))}
        tieuDeCho="Chưa xếp"
        moTaCho="Lượt bảo trì tới hạn chưa có chuyến. Kéo vào ô kỹ thuật × ngày, hoặc bấm Xếp."
        rongCho="Mọi lượt bảo trì tới hạn đã có chuyến."
        onXep={(id, dich) => {
          const l = chuaXep?.find((x) => x.visit_id === id)
          if (l) setXep({ l, dich: dich?.hang === CHUA_GIAO ? undefined : dich })
        }}
      />
      <HopXep
        xep={xep}
        kts={kts}
        onDong={() => setXep(null)}
        onXong={() => {
          setXep(null)
          router.refresh()
        }}
      />
      <HopChuyen
        r={mo}
        kts={kts}
        onDong={() => setMo(null)}
        onDoi={(r, dich) => {
          setMo(null)
          void doiCho(r, dich)
        }}
        onXong={() => {
          setMo(null)
          router.refresh()
        }}
      />
    </>
  )
}

function ChonKt({ id, kts, value, onChange, loi }: { id: string; kts: KyThuat[]; value: string; onChange: (v: string) => void; loi?: string }) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>Kỹ thuật</FieldLabel>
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

/** Hộp tạo chuyến từ một lượt bảo trì chưa xếp — KTV + ngày điền theo ô vừa thả (hoặc hạn lượt), địa chỉ theo khách. */
function HopXep({
  xep,
  kts,
  onDong,
  onXong,
}: {
  xep: { l: LuotChuaXep; dich?: Dich } | null
  kts: KyThuat[]
  onDong: () => void
  onXong: () => void
}) {
  return (
    <Dialog open={!!xep} onOpenChange={(m) => !m && onDong()}>
      {xep && <NoiDungXep key={`${xep.l.visit_id}|${xep.dich?.hang}|${xep.dich?.ngay}`} xep={xep} kts={kts} onDong={onDong} onXong={onXong} />}
    </Dialog>
  )
}

function NoiDungXep({
  xep,
  kts,
  onDong,
  onXong,
}: {
  xep: { l: LuotChuaXep; dich?: Dich }
  kts: KyThuat[]
  onDong: () => void
  onXong: () => void
}) {
  const id = useId()
  const [kt, setKt] = useState(xep.dich?.hang ?? '')
  const [ngay, setNgay] = useState<string | null>(xep.dich?.ngay ?? xep.l.ngay)
  const [diaChi, setDiaChi] = useState('')
  const [tinh, setTinh] = useState('')
  const [loi, setLoi] = useState('')
  const [dang, setDang] = useState(false)

  // Địa chỉ + tỉnh theo khách (máy → khách) — điền khi chưa gõ.
  useEffect(() => {
    let bo = false
    void boiCanhKhach(xep.l.customer_id).then((c) => {
      if (bo) return
      setDiaChi((x) => x || c.dia_chi || '')
      setTinh((x) => x || c.tinh || '')
    })
    return () => {
      bo = true
    }
  }, [xep.l.customer_id])

  async function luu() {
    if (!kt) return setLoi('Chọn kỹ thuật.')
    if (!ngay) return setLoi('Chọn ngày.')
    setDang(true)
    const kq = await taoLichKyThuat({
      kyThuatId: kt,
      ngay,
      customerId: xep.l.customer_id,
      diaChi,
      tinh,
      viec: [{ loai_viec: 'bao_tri', ref: xep.l.visit_id, mo_ta: `Lượt ${xep.l.lan_thu ?? '?'}` }],
    })
    setDang(false)
    if (!kq.ok) return setLoi(kq.error)
    thongBao.xong(`Đã xếp chuyến ${xep.l.ten_khach ?? ''} — ${hienNgay(ngay)}`)
    onXong()
  }

  return (
        <DialogContent>
          <DialogTitle>Xếp chuyến bảo trì</DialogTitle>
          <DialogDescription>
            {xep.l.ten_khach ?? 'Khách'} · Bảo trì lượt {xep.l.lan_thu ?? '?'}
            {xep.l.bo_may ? ` · ${xep.l.bo_may}` : ''} · hạn {hienNgay(xep.l.ngay)}
          </DialogDescription>
          <form
            id={`${id}-form`}
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              void luu()
            }}
          >
            <DialogBody className="flex flex-col gap-4">
              <ChonKt id={`${id}-kt`} kts={kts} value={kt} onChange={(v) => (setKt(v), setLoi(''))} />
              <Field>
                <FieldLabel htmlFor={`${id}-ngay`}>Ngày</FieldLabel>
                <DatePicker id={`${id}-ngay`} value={ngay} onValueChange={(v) => (setNgay(v), setLoi(''))} />
              </Field>
              <Field>
                <FieldLabel htmlFor={`${id}-dc`}>Địa chỉ</FieldLabel>
                <Input id={`${id}-dc`} value={diaChi} onChange={(e) => setDiaChi(e.target.value)} placeholder="Theo địa chỉ khách" />
              </Field>
              <Field>
                <FieldLabel>Tỉnh/TP</FieldLabel>
                <ChonTinh value={tinh || null} onChange={setTinh} />
              </Field>
              {loi && <FieldError>{loi}</FieldError>}
            </DialogBody>
          </form>
          <DialogFooter>
            <Button variant="outline" data-autofocus="" onClick={onDong}>
              Huỷ
            </Button>
            <Button type="submit" form={`${id}-form`} disabled={dang}>
              Tạo chuyến
            </Button>
          </DialogFooter>
        </DialogContent>
  )
}

/** Hộp chi tiết chuyến: xem việc + dời người/ngày (đường không kéo) + đánh dấu xong. */
function HopChuyen({
  r,
  kts,
  onDong,
  onDoi,
  onXong,
}: {
  r: LichKyThuatRow | null
  kts: KyThuat[]
  onDong: () => void
  onDoi: (r: LichKyThuatRow, dich: Dich) => void
  onXong: () => void
}) {
  return (
    <Dialog open={!!r} onOpenChange={(m) => !m && onDong()}>
      {r && <NoiDungChuyen key={r.id} r={r} kts={kts} onDong={onDong} onDoi={onDoi} onXong={onXong} />}
    </Dialog>
  )
}

function NoiDungChuyen({
  r,
  kts,
  onDong,
  onDoi,
  onXong,
}: {
  r: LichKyThuatRow
  kts: KyThuat[]
  onDong: () => void
  onDoi: (r: LichKyThuatRow, dich: Dich) => void
  onXong: () => void
}) {
  const id = useId()
  const [kt, setKt] = useState(r.ky_thuat_id ?? '')
  const [ngay, setNgay] = useState<string | null>(r.ngay)
  const [loi, setLoi] = useState('')
  const hen = r.trang_thai === 'hen'

  async function xong() {
    const kq = await datTrangThaiLichKT(r.id, 'xong')
    if (!kq.ok) return setLoi(kq.error)
    thongBao.xong(
      `${tenChuyen(r)}: đã xong${kq.cap_nhat > 0 ? ` · cập nhật ${kq.cap_nhat} việc theo chuyến` : ''}`,
    )
    onXong()
  }

  return (
        <DialogContent>
          <DialogTitle>{tenChuyen(r)}</DialogTitle>
          <DialogDescription>
            {NHAN_TT_LICH[r.trang_thai] ?? r.trang_thai} · {hienNgay(r.ngay)}
            {r.ten_ky_thuat ? ` · ${r.ten_ky_thuat}` : ''}
          </DialogDescription>
          <form
            id={`${id}-form`}
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              if (!kt) return setLoi('Chọn kỹ thuật.')
              if (!ngay) return setLoi('Chọn ngày.')
              if (kt === r.ky_thuat_id && ngay === r.ngay) return onDong()
              onDoi(r, { hang: kt, ngay })
            }}
          >
            <DialogBody className="flex flex-col gap-4">
              <PropertyList layout="stack">
                {r.dia_chi && <PropertyRow nhan="Địa chỉ">{r.tinh && !r.dia_chi.includes(r.tinh) ? `${r.dia_chi}, ${r.tinh}` : r.dia_chi}</PropertyRow>}
                <PropertyRow nhan="Việc">
                  {r.viec.map((v) => [NHAN_LOAI_VIEC[v.loai_viec] ?? v.loai_viec, v.mo_ta].filter(Boolean).join(' · ')).join('; ')}
                </PropertyRow>
                {r.ghi_chu && <PropertyRow nhan="Ghi chú">{r.ghi_chu}</PropertyRow>}
              </PropertyList>
              {hen && (
                <>
                  <ChonKt id={`${id}-kt`} kts={kts} value={kt} onChange={(v) => (setKt(v), setLoi(''))} />
                  <Field>
                    <FieldLabel htmlFor={`${id}-ngay`}>Ngày</FieldLabel>
                    <DatePicker id={`${id}-ngay`} value={ngay} onValueChange={(v) => (setNgay(v), setLoi(''))} />
                  </Field>
                </>
              )}
              {loi && <FieldError>{loi}</FieldError>}
            </DialogBody>
          </form>
          <DialogFooter>
            <Button variant="ghost" asChild className="mr-auto">
              <Link href={r.customer_id ? `/khach/${r.customer_id}` : linkNgayDanhSach(r.ngay)}>
                {r.customer_id ? 'Hồ sơ khách' : 'Xem trong danh sách'}
              </Link>
            </Button>
            {hen && (
              <Button variant="outline" onClick={() => void xong()}>
                Đánh dấu xong
              </Button>
            )}
            {hen ? (
              <Button type="submit" form={`${id}-form`}>
                Lưu
              </Button>
            ) : (
              <Button variant="outline" data-autofocus="" onClick={onDong}>
                Đóng
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
  )
}
