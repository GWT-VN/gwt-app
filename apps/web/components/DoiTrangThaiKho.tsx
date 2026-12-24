'use client'

import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { datTrangThaiSerial, type TrangThai } from '@/app/actions'
import { MAU_BADGE_TRANG_THAI } from '@/lib/danhSach'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { DatePicker } from '@/components/ui/date-picker'
import { Textarea } from '@/components/ui/textarea'
import { ChipTrangThai, OSuaNhap, OSuaTrangThai, type MucTrangThai } from '@/components/ui/inline-edit'

const huy = () => new DOMException('Huỷ đổi trạng thái', 'AbortError')

/**
 * Ô trạng thái kho của MỘT serial (CEO 15/12: chip DS như bảng Ticket, bỏ ô chọn "đổi…" trần).
 *  - Đã lắp (khách) / không quyền: chip chỉ đọc (máy ở khách phải thu hồi trước khi đổi; khách ở cột Khách).
 *  - Có quyền: bấm chip → menu trạng thái → hộp hỏi mô tả hiện trạng (bắt buộc) + ngày → Lưu (datTrangThaiSerial).
 *    Huỷ hộp = ô về trạng thái cũ (AbortError — OSuaTrangThai không báo lỗi).
 */
export function DoiTrangThaiKho({
  serial, trangThai, choDoiTrangThai, ds,
}: {
  serial: string; trangThai: string | null
  /** Đổi trạng thái serial trong kho — cs.serial.kho (đúng quyền datTrangThaiSerial đòi) */
  choDoiTrangThai: boolean
  ds: TrangThai[]
}) {
  const router = useRouter()
  const tt = trangThai ?? 'ton_kho'
  const muc: MucTrangThai[] = ds
    .filter((t) => t.code === tt || (t.cho_dat_tay && t.hoat_dong))
    .map((t) => ({ gt: t.code, nhan: t.nhan, color: MAU_BADGE_TRANG_THAI[t.mau ?? 'slate'] ?? 'gray' }))
  const mucCua = (code: string) => muc.find((m) => m.gt === code) ?? { gt: code, nhan: ds.find((t) => t.code === code)?.nhan ?? code }
  const [hoi, setHoi] = useState<{ den: string; xong: () => void; bo: (e: unknown) => void } | null>(null)
  const [moTa, setMoTa] = useState('')
  const [ngay, setNgay] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [daLuu, setDaLuu] = useState(false)

  if (tt === 'da_lap' || !choDoiTrangThai) return <ChipTrangThai muc={mucCua(tt)} value={{ tt }} />

  const moHoi = (den: string) =>
    new Promise<void>((xong, bo) => {
      setMoTa(''); setNgay(''); setLoi(null); setDaLuu(false)
      setHoi({ den, xong, bo })
    })
  const luu = async () => {
    if (!hoi) return
    setLoi(null)
    const r = await datTrangThaiSerial(serial, hoi.den, moTa, ngay || undefined)
    if (!r.ok) { setLoi(r.error); throw new Error(r.error) }
    setDaLuu(true)
  }

  return (
    <>
      {/* OSuaNhap: chọn là mở hộp ngay (hộp = bước xác nhận) — không qua nháp [Huỷ][Lưu] của dòng bảng, không toast. */}
      <OSuaNhap>
        <OSuaTrangThai ma={serial} value={{ tt }} muc={muc} onLuu={(v) => moHoi(v.tt)} />
      </OSuaNhap>
      {hoi && (
        <span className="contents" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <ConfirmDialog
            open
            onOpenChange={(mo) => {
              if (mo) return
              if (daLuu) { hoi.xong(); router.refresh() } else hoi.bo(huy())
              setHoi(null)
            }}
            tieuDe={`${serial} → ${mucCua(hoi.den).nhan}`}
            moTa="Ghi hiện trạng máy để người sau biết máy đang ở đâu, ra sao."
            nutXacNhan="Lưu"
            khoaXacNhan={!moTa.trim()}
            loi={loi}
            onXacNhan={luu}
          >
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor={`mo-ta-${serial}`} required>Mô tả hiện trạng</FieldLabel>
                <Textarea id={`mo-ta-${serial}`} rows={2} required value={moTa} onChange={(e) => setMoTa(e.target.value)}
                  placeholder="vd: Trưng bày showroom Vạn Bảo, còn nguyên hộp" />
              </Field>
              <Field>
                <FieldLabel id={`ngay-${serial}`}>Ngày</FieldLabel>
                <DatePicker aria-labelledby={`ngay-${serial}`} value={ngay || null} onValueChange={(v) => setNgay(v ?? '')}
                  max={ngayVNHomNay()} />
                <FieldDescription>Bỏ trống = hôm nay.</FieldDescription>
              </Field>
            </FieldGroup>
          </ConfirmDialog>
        </span>
      )}
    </>
  )
}
