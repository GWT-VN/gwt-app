'use client'

import { useEffect, useId, useState, type ReactNode } from 'react'
import { User } from '@phosphor-icons/react/ssr'
import { createTicket, khachKemMay, ticketTypes, type KhachTom } from '@/app/actions'
import { DuongVe } from '@/components/khung/DuongVe'
import { diaChiKhach, KhachPicker } from '@/components/KhachPicker'
import { SerialTraCuu } from '@/components/loi/SerialTraCuu'
import { ChonLoaiTicket } from '@/components/ticket/ChonLoaiTicket'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { recordPickerDong2 } from '@/components/ui/inline-edit-styles'
import { Item, ItemContent, ItemMedia, ItemTitle } from '@/components/ui/item'
import { PageHeader } from '@/components/ui/page-header'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { chuanHoaSerial } from '@/lib/loi/serial'
import { BH, dongDuDieuKien, dongLechKhach, tenMayNgan } from '@/lib/loi/traCuuForm'
import type { KetQuaTraSerial } from '@/lib/loi/kieu'
import { cn } from '@/lib/utils'

/** Ngữ cảnh mở panel: trang khách → điền sẵn khách (+ serial nếu đứng ở một máy); bảng ticket → để trống. */
export type NguCanhTao = { khach?: { id: string; ten: string } | null; serial?: string | null }

/**
 * Panel "Tạo ticket" (CEO 09/12 "nhiều nội dung… cho hành vi giống chỉnh sửa thông tin KH"): khuôn panel Chỉnh sửa khách —
 * XemNhanh `phu` bám phải, ⤢ mở toàn trang. Bên gọi đưa kết quả hook này vào `the` của XemNhanh `coDinh phu`.
 * Chọn khách → máy của khách hiện thành thẻ bên dưới để chọn (CEO 22/12) · Loại · Khách báo. Ngày (hôm nay), trạng thái (mặc định), CS (người tạo — server tự gán),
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

const KHAC = 'khac'
/**
 * Thẻ khách / thẻ máy = khuôn thẻ ticket ở trang khách (`TheTicket`, CEO 22/12): Item outline nền trắng bóng nhẹ · tên · một dòng
 * phụ 12 mờ nối "·" · tối đa MỘT nhãn màu bên phải; đang chọn = nền xám nhạt. Đệm ngang = ô nhập (12) trừ viền 1 → thẳng cột.
 */
const THE = 'flex-nowrap bg-(--card) px-[calc(var(--control-gutter-md)-1px)] [box-shadow:var(--shadow-100)]'

function NoiDungThe({ ten, phu }: { ten: string; phu?: string }) {
  return (
    <ItemContent className="min-w-0 gap-0.5">
      <ItemTitle>{ten}</ItemTitle>
      {phu && <span className={cn(recordPickerDong2, 'border-none border-current break-words tabular-nums')}>{phu}</span>}
    </ItemContent>
  )
}

function TheChon({ value, ten, phu, children }: { value: string; ten: string; phu: string; children?: ReactNode }) {
  return (
    <Item asChild variant="outline" size="sm" className={cn(THE, 'cursor-pointer hover:bg-(--alpha-05) has-data-[state=checked]:bg-(--alpha-06)')}>
      <label>
        <RadioGroupItem value={value} className="top-0" />
        <NoiDungThe ten={ten} phu={phu} />
        {children}
      </label>
    </Item>
  )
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
  // Từ trang khách: biết khách rồi, máy của họ nạp sau (khachKemMay).
  const [khach, setKhach] = useState<KhachTom | null>(
    nguCanh?.khach ? { id: nguCanh.khach.id, full_name: nguCanh.khach.ten, primary_phone: null, trang_thai: '' } : null,
  )
  const [serial, setSerial] = useState(nguCanh?.serial ?? '')
  const [goTay, setGoTay] = useState(false)
  const [ketQua, setKetQua] = useState<KetQuaTraSerial | null>(null)
  const [loai, setLoai] = useState('')
  const [moTa, setMoTa] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const idSan = nguCanh?.khach?.id

  useEffect(() => {
    void ticketTypes().then(setLoaiList).catch(() => setLoaiList([]))
  }, [])
  useEffect(() => {
    if (!idSan) return
    let huy = false
    void khachKemMay(idSan)
      .then((k) => {
        if (huy || !k) return
        setKhach((cu) => (cu?.id === k.id ? k : cu))
        if (k.may?.length === 1) setSerial((cu) => cu || k.may![0].serial)
      })
      .catch(() => {})
    return () => {
      huy = true
    }
  }, [idSan])

  const dsMay = khach?.may ?? []
  const may = goTay ? undefined : dsMay.find((m) => m.serial === serial)
  // Gõ serial tay: khách chưa có máy nào trong hệ thống, hoặc máy hỏng không nằm trong danh sách.
  const nhapTay = goTay || (!!khach?.may && !dsMay.length)
  const chuan = chuanHoaSerial(serial)
  const dong = chuan ? [{ serial: chuan }] : []
  const kq = ketQua && ketQua.serial === chuan ? { [chuan]: ketQua } : {}

  const duDieuKien =
    !!khach && !!loai.trim() && !!moTa.trim() && (!!may || nhapTay || !dsMay.length) &&
    dongDuDieuKien(may ? [] : dong, Object.fromEntries(Object.entries(kq).map(([k, v]) => [k, v.loai])))
  useEffect(() => setDu(duDieuKien), [duDieuKien, setDu])
  const lech = nhapTay ? dongLechKhach(dong, kq, khach?.id ?? '') : []

  function chonKhach(k: KhachTom | null, serialSan = '') {
    setKhach(k)
    setGoTay(false)
    // Khách chỉ có một máy → chọn sẵn.
    setSerial(serialSan || (k?.may?.length === 1 ? k.may[0].serial : ''))
  }

  async function tao() {
    if (!duDieuKien || !khach) return
    setBusy(true)
    setErr(null)
    const r = await createTicket({
      customer_id: khach.id,
      dong_may: dong,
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
          {!khach ? (
            <KhachPicker
              onPick={(kid, nhan, k, m) => chonKhach(k ?? { id: kid, full_name: nhan, primary_phone: null, trang_thai: '' }, m?.serial)}
            />
          ) : (
            <Item variant="outline" size="sm" className={THE}>
              {/* 18 = vòng radio của thẻ máy → chữ hai loại thẻ thẳng một cột. */}
              <ItemMedia className="text-muted-foreground">
                <User aria-hidden="true" className="size-4.5" />
              </ItemMedia>
              <NoiDungThe
                ten={khach.full_name}
                phu={khach.may && [khach.primary_phone ?? 'Chưa có SĐT', diaChiKhach(khach)].filter(Boolean).join(' · ')}
              />
              <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => chonKhach(null)}>
                Đổi khách
              </Button>
            </Item>
          )}
        </Field>
        {khach?.may && (
          <Field>
            <FieldLabel id={`${id}-may`} required={dsMay.length > 0}>
              Máy báo lỗi
            </FieldLabel>
            {dsMay.length > 0 && (
              <RadioGroup
                aria-labelledby={`${id}-may`}
                aria-required
                value={goTay ? KHAC : serial}
                onValueChange={(v) => {
                  setGoTay(v === KHAC)
                  setSerial(v === KHAC ? '' : v)
                }}
              >
                {dsMay.map((m) => {
                  const he = m.cha && dsMay.find((x) => x.serial === m.cha)
                  return (
                    <TheChon
                      key={m.serial}
                      value={m.serial}
                      ten={tenMayNgan(m.ten)}
                      phu={[m.serial, he && `thuộc\u00a0${tenMayNgan(he.ten)}`, !!m.ticket_mo && `${m.ticket_mo}\u00a0ticket\u00a0mở`].filter(Boolean).join(' · ')}
                    >
                      {m.bh && (
                        <Badge variant="soft" color={BH[m.bh].color}>
                          {BH[m.bh].nhan}
                        </Badge>
                      )}
                    </TheChon>
                  )
                })}
                <TheChon value={KHAC} ten="Máy khác hoặc chưa rõ máy" phu="Gõ serial nếu có, hoặc bỏ trống" />
              </RadioGroup>
            )}
            {nhapTay && (
              <>
                {/* Cùng font với cả form (ô dùng chung để font đơn cách). */}
                <div className="[&_input]:font-sans">
                  <SerialTraCuu nhan="Serial máy" value={serial} onChange={setSerial} onKetQua={setKetQua} />
                </div>
                {!dsMay.length && (
                  <FieldDescription>Khách chưa có máy trong hệ thống. Chưa có serial thì bỏ trống; khi máy được đăng ký bảo hành cho khách, chọn máy ở đầu ticket.</FieldDescription>
                )}
              </>
            )}
            {lech.map((l) => (
              <Alert key={l.serial} color="warning">
                <AlertDescription>
                  Serial {l.serial} đang gắn với khách <strong>{l.khach}</strong>, không phải khách đã chọn.
                </AlertDescription>
              </Alert>
            ))}
          </Field>
        )}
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
      </FieldGroup>
    </form>
  )
}
