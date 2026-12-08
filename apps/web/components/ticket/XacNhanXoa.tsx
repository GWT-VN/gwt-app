'use client'

import { useState, type ReactNode } from 'react'
import { Combobox } from '@/components/ui/combobox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import type { NguoiDs } from '@/lib/loi/nguoiTicket'

/**
 * Hộp hỏi lại khi xoá người khỏi danh sách CS theo dõi / kỹ thuật (Hiệp 19/11/2026) — DS `ConfirmDialog`. Xoá = ngừng dùng:
 * ticket đã xong giữ tên; ticket ĐANG MỞ chuyển sang người được chọn (mặc định "chưa gán") — như Freshdesk / Jobber khuyên
 * chuyển việc trước khi cho một người nghỉ. Ô chọn người nhận gõ-để-tìm (danh sách có thể > 10 — CHUAN-FILTER).
 * `onXoa` trả Promise: reject → hộp ở lại + `loi`; resolve → hộp tự đóng. Bên gọi đặt `key` theo người để mỗi lần mở chọn lại.
 */
export function XacNhanXoa({ open, onOpenChange, ten, soTicket, soLichHen = 0, coTaiKhoan = false, nguoiNhan, loi, onXoa }: {
  open: boolean
  onOpenChange: (mo: boolean) => void
  ten: string
  soTicket: number
  soLichHen?: number
  coTaiKhoan?: boolean
  /** người còn trong danh sách (trừ người đang xoá) để nhận ticket đang mở */
  nguoiNhan: NguoiDs[]
  loi?: ReactNode
  onXoa: (chuyenSang: string | null) => Promise<unknown>
}) {
  const [nhan, setNhan] = useState<string | null>(null)
  const nhac = [
    soLichHen > 0 && `Còn ${soLichHen} chuyến hẹn sắp tới của ${ten}: đổi thợ ở Gán lịch kỹ thuật.`,
    coTaiKhoan && `${ten} vẫn còn tài khoản đăng nhập: bấm "Thu quyền" nếu đã nghỉ.`,
  ].filter((x): x is string => !!x)
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      tieuDe={`Xoá ${ten} khỏi danh sách?`}
      moTa={`Ticket đã xong vẫn giữ tên ${ten}. Gõ lại đúng tên để khôi phục.`}
      hauQua={nhac.length ? nhac : undefined}
      color="danger"
      pha
      nutXacNhan="Xoá"
      loi={loi}
      onXacNhan={() => onXoa(nhan)}
    >
      {soTicket > 0 && (
        <Field>
          <FieldLabel>Chuyển {soTicket} ticket đang mở sang</FieldLabel>
          <Combobox
            value={nhan}
            onValueChange={setNhan}
            options={nguoiNhan.map((x) => ({ gt: x.id, nhan: `${x.ten}${x.la_ctv ? ' (CTV)' : ''}` }))}
            aria-label="Chuyển ticket đang mở sang"
            placeholder="Chưa gán"
            searchPlaceholder="Gõ tên người nhận…"
          />
        </Field>
      )}
    </ConfirmDialog>
  )
}
