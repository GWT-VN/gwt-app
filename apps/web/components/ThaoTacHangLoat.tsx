'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useDaChon } from '@/bang'
import { capNhatHangLoat, xoaHangLoat } from '@/app/actions'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DatePicker } from '@/components/ui/date-picker'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { CotSuaHL } from '@/lib/danhSach'

/**
 * Thao tác HÀNG LOẠT — cắm vào <ThanhDaChon> (thanh BulkActionBar của DS). Cập nhật 1 trường (chọn trường + giá trị)
 * cho cấp QUẢN LÝ; nút XOÁ hàng loạt chỉ hiện khi choPhepXoa=true (CHỈ ADMIN — xoá thông tin khách). Luôn hỏi xác nhận
 * (ConfirmDialog) kèm SỐ DÒNG. Server vẫn chặn thật.
 * Giao diện chỉ từ DS (CEO 30/11 "dạng flat button"): nút = Button ghost sm như preview BulkActionBar; Xoá = ghost chữ
 * danger (token `--color-text-danger-ghost`; DS chưa có biến thể ghost-destructive; chọn `[data-variant][data-size]`
 * + `!` để thắng luật thanh `[&_[data-variant=ghost]]:text-inherit!`). Ô trường / giá trị chọn = Select sm (≤ 10 mục —
 * CHUAN-FILTER cho phép không gõ tìm), chữ = Input, ngày = DatePicker.
 */
export function ThaoTacHangLoat({ bang, truong, choPhepXoa = false }: { bang: string; truong: readonly CotSuaHL[]; choPhepXoa?: boolean }) {
  const { daChon, soDong, boChonHet } = useDaChon()
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [field, setField] = useState(truong[0]?.key ?? '')
  const [val, setVal] = useState('')
  const [hoi, setHoi] = useState<'sua' | 'xoa' | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const fdef = truong.find((f) => f.key === field)
  const nhanTruong = fdef?.nhan ?? field
  const nhanGT = fdef?.kieu === 'enum' ? (fdef.chonLua?.find((o) => o.gt === val)?.nhan ?? val) : val || '(để trống)'

  // Lỗi server → ném để ConfirmDialog giữ hộp mở + hiện `loi`.
  const chay = async (lam: () => Promise<{ ok: true } | { ok: false; error: string }>, xong: () => void) => {
    setErr(null)
    const r = await lam()
    if (!r.ok) {
      setErr(r.error)
      throw new Error(r.error)
    }
    boChonHet()
    xong()
    router.refresh()
  }

  return (
    <>
      {mo ? (
        <>
          <Select
            value={field}
            onValueChange={(v) => {
              setField(v)
              setVal('')
            }}
          >
            <SelectTrigger size="sm" aria-label="Trường cần cập nhật">
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top">
              {truong.map((f) => (
                <SelectItem key={f.key} value={f.key}>
                  {f.nhan}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fdef?.kieu === 'enum' ? (
            <Select value={val} onValueChange={setVal}>
              <SelectTrigger size="sm" aria-label={`Giá trị ${nhanTruong}`}>
                <SelectValue placeholder="Chọn giá trị" />
              </SelectTrigger>
              <SelectContent side="top">
                {fdef.chonLua?.map((o) => (
                  <SelectItem key={o.gt} value={o.gt}>
                    {o.nhan}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : fdef?.kieu === 'date' ? (
            <DatePicker value={val || null} onValueChange={(v) => setVal(v ?? '')} aria-label={`Giá trị ${nhanTruong}`} />
          ) : (
            <Input
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder="Giá trị mới…"
              aria-label={`Giá trị ${nhanTruong}`}
              className="h-(--control-size-sm) w-48"
            />
          )}
          <Button size="sm" onClick={() => setHoi('sua')}>
            Áp cho {soDong}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setMo(false)}>
            Huỷ
          </Button>
        </>
      ) : (
        <>
          <Button variant="ghost" size="sm" onClick={() => setMo(true)}>
            Cập nhật hàng loạt
          </Button>
          {choPhepXoa && (
            <Button variant="ghost" size="sm" className="[&[data-variant=ghost][data-size]]:text-(--color-text-danger-ghost)!" onClick={() => setHoi('xoa')}>
              Xoá hàng loạt
            </Button>
          )}
        </>
      )}
      <ConfirmDialog
        open={hoi === 'sua'}
        onOpenChange={(o) => !o && setHoi(null)}
        tieuDe={`Cập nhật "${nhanTruong}" cho ${soDong} dòng đã chọn?`}
        moTa={`Giá trị mới: "${nhanGT}".`}
        nutXacNhan={`Áp cho ${soDong}`}
        loi={err}
        onXacNhan={() =>
          chay(
            () => capNhatHangLoat(bang, daChon, field, val),
            () => {
              setMo(false)
              setVal('')
            },
          )
        }
      />
      <ConfirmDialog
        open={hoi === 'xoa'}
        onOpenChange={(o) => !o && setHoi(null)}
        tieuDe={`Xoá ${soDong} dòng đã chọn?`}
        hauQua={['Khách bị ẩn mềm khỏi danh sách.', 'Máy và ticket của khách vẫn giữ nguyên.']}
        color="danger"
        pha
        nutXacNhan={`Xoá ${soDong} dòng`}
        loi={err}
        onXacNhan={() => chay(() => xoaHangLoat(bang, daChon), () => {})}
      />
    </>
  )
}
