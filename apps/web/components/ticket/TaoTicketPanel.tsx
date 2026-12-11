'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createTicket, machinesOfCustomer, ticketTypes, type Machine } from '@/app/actions'
import { danhMucLoi } from '@/app/ticket/loi-actions'
import { DuongVe } from '@/components/khung/DuongVe'
import { KhachPicker } from '@/components/KhachPicker'
import { DongMayNhap } from '@/components/loi/DongMayNhap'
import { ChonLoaiTicket } from '@/components/ticket/ChonLoaiTicket'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Textarea } from '@/components/ui/textarea'
import { chuanHoaSerial } from '@/lib/loi/serial'
import { dongDuDieuKien, dongLechKhach } from '@/lib/loi/traCuuForm'
import type { DongMayInput, KetQuaTraSerial, LoiDanhMuc } from '@/lib/loi/kieu'

/** Ngữ cảnh mở panel: trang khách → điền sẵn khách (+ serial nếu đứng ở một máy); bảng ticket → để trống. */
export type NguCanhTao = { khach?: { id: string; ten: string } | null; serial?: string | null }

/**
 * Panel "Tạo ticket" (CEO 09/12 "nhiều nội dung… cho hành vi giống chỉnh sửa thông tin KH"): khuôn panel Chỉnh sửa khách —
 * XemNhanh `phu` bám phải, ⤢ mở toàn trang. Bên gọi đưa kết quả hook này vào `the` của XemNhanh `coDinh phu`.
 * Chỉ 4 ô: Khách · Loại · Khách báo · Máy báo lỗi. Ngày (hôm nay), trạng thái (mặc định), CS (người tạo — server tự gán),
 * khẩn, kỹ thuật, ghi chú → sửa ở chi tiết ticket sau khi tạo (luật "chi tiết ít chữ").
 */
export function useTheTaoTicket({
  mo,
  dong,
  nguCanh,
  ve,
  giua,
  onTao,
}: {
  mo: boolean
  dong: () => void
  nguCanh?: NguCanhTao
  /** Mục đầu đường dẫn khi mở toàn trang (bảng ticket → Ticket; trang khách → Khách hàng). */
  ve: { nhan: string; href: string }
  giua?: ReactNode
  /** Tạo xong → mã ticket mới (bên gọi mở nó ở panel Xem nhanh + làm mới dữ liệu). */
  onTao: (ma: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [du, setDu] = useState(false)
  if (!mo) return null
  return {
    ma: 'Tạo ticket',
    nhan: 'Tạo ticket',
    khongLuot: true,
    dauTrang: (
      <DuongVe phang macDinh={ve} hienTai="Tạo ticket">
        {giua}
      </DuongVe>
    ),
    // Chỉ mount khi mở → mỗi lần mở là form mới; đóng chưa tạo thì bỏ phần đã gõ (như panel Chỉnh sửa).
    noiDung: <FormTao nguCanh={nguCanh} setBusy={setBusy} setDu={setDu} onTao={onTao} />,
    chan: (
      <>
        <Button type="button" variant="outline" disabled={busy} onClick={dong}>
          Huỷ
        </Button>
        <Button type="submit" form="tao-ticket" loading={busy} disabled={busy || !du}>
          Tạo ticket
        </Button>
      </>
    ),
  }
}

function FormTao({
  nguCanh,
  setBusy,
  setDu,
  onTao,
}: {
  nguCanh?: NguCanhTao
  setBusy: (b: boolean) => void
  setDu: (b: boolean) => void
  onTao: (ma: string) => void
}) {
  const id = useId()
  const [loaiList, setLoaiList] = useState<string[]>([])
  const [dsLoi, setDsLoi] = useState<LoiDanhMuc[]>([])
  const [khach, setKhach] = useState(nguCanh?.khach ?? null)
  const [may, setMay] = useState<Machine[] | null>(null)
  const [dong, setDong] = useState<DongMayInput[]>([{ serial: nguCanh?.serial ?? undefined }])
  const [ketQua, setKetQua] = useState<Record<string, KetQuaTraSerial>>({})
  const [loai, setLoai] = useState('')
  const [moTa, setMoTa] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const luot = useRef(0)

  // Danh mục loại + lỗi: đọc khi mở panel (bảng / trang khách không sẵn bản đủ của DongMayNhap).
  useEffect(() => {
    void ticketTypes().then(setLoaiList).catch(() => setLoaiList([]))
    void danhMucLoi(true, true).then(setDsLoi).catch(() => setDsLoi([]))
  }, [])
  // Máy của khách đã chọn → chip chọn nhanh serial.
  useEffect(() => {
    const l = ++luot.current
    if (!khach) return
    void machinesOfCustomer(khach.id)
      .then((ds) => l === luot.current && setMay(ds))
      .catch(() => l === luot.current && setMay([]))
  }, [khach])

  const duDieuKien =
    !!khach && !!loai.trim() && !!moTa.trim() &&
    dongDuDieuKien(dong, Object.fromEntries(Object.entries(ketQua).map(([k, v]) => [k, v.loai])))
  useEffect(() => setDu(duDieuKien), [duDieuKien, setDu])
  const lech = dongLechKhach(dong, ketQua, khach?.id ?? '')

  async function tao() {
    if (!duDieuKien || !khach) return
    setBusy(true)
    setErr(null)
    const r = await createTicket({
      customer_id: khach.id,
      dong_may: dong
        .filter((d) => chuanHoaSerial(d.serial ?? '') || d.mo_ta?.trim())
        .map((d) => ({ ...d, serial: chuanHoaSerial(d.serial ?? '') || undefined, mo_ta: d.mo_ta?.trim() || undefined })),
      ticket_type: loai.trim(),
      description: moTa.trim(),
    })
    setBusy(false)
    if (!r.ok) return setErr(r.error)
    onTao(r.code)
  }

  return (
    <form
      id="tao-ticket"
      // Nhãn ô 12/18 mờ, nhãn→ô 4 — cùng kiểu panel Chỉnh sửa khách.
      className="[&_[data-slot=field-label]]:text-[12px] [&_[data-slot=field-label]]:leading-[18px] [&_[data-slot=field-label]]:text-muted-foreground [&_[data-slot=field]]:gap-1"
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void tao()
      }}
    >
      <div className="mb-4 border-none border-current [&_[data-slot=page-header-top]]:min-h-0">
        <PageHeader tieuDe="Ticket mới" />
      </div>
      <FieldGroup>
        {err && (
          <Alert color="danger">
            <AlertDescription>{err}</AlertDescription>
          </Alert>
        )}
        <Field>
          <FieldLabel required>Khách hàng</FieldLabel>
          <KhachPicker
            nhanDaChon={khach?.ten ?? null}
            onPick={(kid, nhan, k) => setKhach({ id: kid, ten: k?.full_name ?? nhan })}
            onClear={() => {
              setKhach(null)
              setMay(null)
            }}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-loai`} required>
            Loại ticket
          </FieldLabel>
          <ChonLoaiTicket id={`${id}-loai`} required value={loai} onChange={setLoai} loaiList={loaiList} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-mo-ta`} required>
            Khách báo
          </FieldLabel>
          <Textarea id={`${id}-mo-ta`} required rows={3} value={moTa} onChange={(e) => setMoTa(e.target.value)} placeholder="Khách báo lỗi gì…" />
        </Field>
        <Field>
          <FieldLabel>Máy báo lỗi</FieldLabel>
          {khach && may && may.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-none border-current">
              {may.map((m) => (
                <Button
                  key={m.serial}
                  type="button"
                  size="xs"
                  variant="outline"
                  aria-pressed={dong[0]?.serial === m.serial}
                  onClick={() => setDong((d) => d.map((x, i) => (i === 0 ? { ...x, serial: m.serial } : x)))}
                >
                  {m.product_name ?? m.internal_code} · {m.serial}
                </Button>
              ))}
            </div>
          )}
          <DongMayNhap dong={dong} onChange={setDong} dsLoi={dsLoi} onKetQua={(_, k) => k && setKetQua((o) => ({ ...o, [k.serial]: k }))} />
          <FieldDescription>Chưa có serial thì bỏ trống — bổ sung ở chi tiết ticket sau.</FieldDescription>
          {lech.map((l) => (
            <Alert key={l.serial} color="warning">
              <AlertDescription>
                Serial {l.serial} đang gắn với khách <strong>{l.khach}</strong>, không phải khách đã chọn.
              </AlertDescription>
            </Alert>
          ))}
        </Field>
      </FieldGroup>
    </form>
  )
}
