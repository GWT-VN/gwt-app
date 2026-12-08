'use client'

import { useId, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Badge, BadgeX } from './badge'
import { controlOutlineWithin } from './control-styles'
import { FieldError } from './field'

/** Dấu tách khi gõ / dán: phẩy hoặc xuống dòng. */
const TACH = /[,\n\r]/

/**
 * TagInput — ô nhập NHIỀU giá trị tự do (học Cloudflare Kumo "Tag Input"): mỗi giá trị thành một chip Badge soft + BadgeX
 * (cùng kiểu token của ô lọc `bo-loc-truong.tsx`). Khung = `controlOutlineWithin` (rê 1,5px / focus 2px màu chữ chính, lỗi
 * khi ô con `aria-invalid`), cao tối thiểu 32, chip xuống dòng khi đầy.
 * - Chốt một giá trị: Enter, dấu phẩy, Tab, rời ô (blur). Dán chuỗi có phẩy / xuống dòng → tách thành nhiều chip.
 * - Bỏ khoảng trắng hai đầu; giá trị trống hoặc TRÙNG bị bỏ qua (không báo lỗi).
 * - `toiDa`: đủ số thì không nhận thêm, báo "Tối đa N giá trị.". `kiemTra(v)` trả câu lỗi (null = hợp lệ): giá trị sai
 *   ở lại trong ô để sửa, câu lỗi hiện dưới khung (FieldError, nối `aria-describedby`, ô `aria-invalid`).
 * - Bỏ chip: × trên chip, hoặc Backspace khi ô gõ trống (bỏ chip cuối). `chiDoc`: không × , không gõ.
 * - Có điều khiển: `value` + `onValueChange`. `id` rơi vào ô gõ (cho `FieldLabel htmlFor`), không có nhãn → `aria-label`.
 */
export function TagInput({
  value,
  onValueChange,
  placeholder,
  toiDa,
  kiemTra,
  chiDoc = false,
  id,
  className,
  'aria-label': ariaLabel,
}: {
  value: string[]
  onValueChange(value: string[]): void
  placeholder?: string
  toiDa?: number
  kiemTra?: (v: string) => string | null
  chiDoc?: boolean
  id?: string
  className?: string
  'aria-label'?: string
}) {
  const [nhap, setNhap] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const o = useRef<HTMLInputElement>(null)
  const idLoi = useId()

  /** Chốt các mảnh; trả phần bị từ chối (để lại trong ô). */
  const chot = (manh: string[]) => {
    const moi = [...value]
    const conLai: string[] = []
    let l: string | null = null
    for (const x of manh.map((s) => s.trim()).filter(Boolean)) {
      // Trùng không phân biệt hoa/thường + chuẩn NFC ("CSKH" = "cskh").
      const k = x.normalize('NFC').toLocaleLowerCase('vi')
      if (moi.some((y) => y.normalize('NFC').toLocaleLowerCase('vi') === k)) continue
      const e = toiDa != null && moi.length >= toiDa ? `Tối đa ${toiDa} giá trị.` : (kiemTra?.(x) ?? null)
      if (e) {
        l ??= e
        conLai.push(x)
        continue
      }
      moi.push(x)
    }
    if (moi.length !== value.length) onValueChange(moi)
    setLoi(l)
    setNhap(conLai.join(', '))
    return conLai
  }

  const bo = (v: string) => {
    onValueChange(value.filter((x) => x !== v))
    setLoi(null)
    o.current?.focus()
  }

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5 border-none border-current', className)}>
      <div
        data-slot="tag-input"
        className={cn(
          controlOutlineWithin,
          'h-auto min-h-(--control-size-md) flex-wrap gap-1 py-1.5',
          // Có chip → mép trái 6: chữ trong chip (đệm 7) thẳng chữ của ô nhập thường (12).
          'has-[[data-slot=tag-input-tag]]:pl-1.5',
        )}
        // Bấm chỗ không phải nút × / ô gõ (chữ chip, khe trống) → focus ô gõ.
        onMouseDown={(e) => {
          if ((e.target as Element).closest('button, input')) return
          e.preventDefault()
          o.current?.focus()
        }}
      >
        {value.map((v) => (
          <span key={v} data-slot="tag-input-tag" className="inline-flex min-w-0 max-w-full border-none border-current">
            <Badge variant="soft" color="default" className="min-w-0">
              <span className="min-w-0 truncate">{v}</span>
              {!chiDoc && <BadgeX aria-label={`Bỏ ${v}`} onClick={() => bo(v)} />}
            </Badge>
          </span>
        ))}
        <input
          ref={o}
          id={id}
          aria-label={ariaLabel}
          aria-invalid={loi ? true : undefined}
          aria-describedby={loi ? idLoi : undefined}
          readOnly={chiDoc}
          autoComplete="off"
          placeholder={value.length || chiDoc ? undefined : placeholder}
          value={nhap}
          className={cn(
            'h-5 min-w-16 flex-1 border-none border-current bg-transparent p-0 [outline:none]',
            'text-[14px] leading-[20px] text-(--color-text) placeholder:text-(--color-text-tertiary)',
            chiDoc && 'cursor-default',
          )}
          onChange={(e) => {
            const t = e.target.value
            if (!TACH.test(t)) {
              setLoi(null) // đang gõ sửa → bỏ báo lỗi cũ
              return setNhap(t)
            }
            // Gõ dấu phẩy (cả bàn phím ảo không bắn keydown ","): chốt mọi mảnh trước dấu tách cuối, mảnh cuối ở lại ô.
            const manh = t.split(TACH)
            const cuoi = manh.pop() ?? ''
            const conLai = chot(manh)
            setNhap([...conLai, cuoi].filter(Boolean).join(', '))
          }}
          onPaste={(e) => {
            const t = e.clipboardData.getData('text')
            if (chiDoc || !TACH.test(t)) return
            e.preventDefault()
            chot((nhap + t).split(TACH))
          }}
          onKeyDown={(e) => {
            if (chiDoc || e.nativeEvent.isComposing) return
            if (e.key === 'Backspace' && !nhap && value.length) {
              e.preventDefault()
              bo(value[value.length - 1])
            } else if ((e.key === 'Enter' || e.key === 'Tab') && nhap.trim()) {
              // Tab: chốt rồi vẫn để focus đi tiếp. Enter: không nộp form khi đang có chữ.
              if (e.key === 'Enter') e.preventDefault()
              chot([nhap])
            }
          }}
          onBlur={() => !chiDoc && nhap.trim() && chot([nhap])}
        />
      </div>
      {loi && <FieldError id={idLoi}>{loi}</FieldError>}
    </div>
  )
}
