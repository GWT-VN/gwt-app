'use client'

import { useId, useMemo } from 'react'
import type { Kenh } from '@/app/actions'
import { Field, FieldLabel } from '@/components/ui/field'
import { FormGrid } from '@/components/ui/form-layout'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'

/**
 * Chọn kênh/đối tác bằng HAI ô phụ thuộc nhau, thay cho một danh sách phẳng 26 mục.
 *
 * CEO 20/08/2026: "tách 2 ô được ko, nếu key cấp 2 thì tự điền cấp 1 tương ứng,
 * nếu key cấp 1 thì chỉ cho chọn cấp 2 tương ứng".
 *
 * Cố ý KHÔNG cho gõ tự do: `dim_channel` là danh mục của Sales, cả hai module đọc
 * chung. Cho gõ tay là mỗi người đẻ một cách viết ("Đại lý CWS" / "CWS" / "cws"),
 * hỏng luôn việc gom doanh số theo kênh. Ô `<select>` gõ chữ vẫn nhảy tới đúng
 * mục, nên vẫn nhanh như gõ.
 */
export function ChonKenh({
  kenh, value, onChange,
}: {
  kenh: Kenh[]
  /** id trong dim_channel, rỗng = không qua kênh nào */
  value: string
  onChange: (id: string) => void
}) {
  const dangChon = useMemo(() => kenh.find((k) => String(k.id) === value) ?? null, [kenh, value])

  const capMot = useMemo(
    () => [...new Set(kenh.map((k) => k.channel_l1).filter(Boolean))].sort(),
    [kenh],
  )
  const capHai = useMemo(
    () => (dangChon ? kenh.filter((k) => k.channel_l1 === dangChon.channel_l1) : []),
    [kenh, dangChon],
  )

  /** Đổi cấp 1: nhảy sang mục ĐẦU TIÊN của cấp 1 đó, để không bao giờ có trạng thái nửa vời. */
  function datCapMot(l1: string) {
    if (!l1) { onChange(''); return }
    const dau = kenh.find((k) => k.channel_l1 === l1)
    onChange(dau ? String(dau.id) : '')
  }

  const id = useId()
  return (
    <FormGrid>
      <Field>
        <FieldLabel htmlFor={`${id}-1`}>Kênh — cấp 1</FieldLabel>
        <NativeSelect id={`${id}-1`} value={dangChon?.channel_l1 ?? ''} onChange={(e) => datCapMot(e.target.value)}>
          <NativeSelectOption value="">— Không qua kênh nào —</NativeSelectOption>
          {capMot.map((l1) => <NativeSelectOption key={l1} value={l1}>{l1}</NativeSelectOption>)}
        </NativeSelect>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-2`}>Kênh — cấp 2</FieldLabel>
        <NativeSelect id={`${id}-2`} value={value} onChange={(e) => onChange(e.target.value)} disabled={!dangChon}>
          {!dangChon && <NativeSelectOption value="">— Chọn cấp 1 trước —</NativeSelectOption>}
          {capHai.map((k) => (
            <NativeSelectOption key={k.id} value={k.id}>{k.channel_l2 || '(không chia cấp 2)'}</NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>
    </FormGrid>
  )
}
