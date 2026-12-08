'use client'

import { useState } from 'react'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { TagInput } from '@/components/ui/tag-input'
import { BienThe, KhoiHang } from '../_khung/tam'

/* Demo dùng chung cho KhoiTagInput (/ds/tron) và KhoiTagInputHang (/ds) — dữ liệu giả, không PII. Cột tối đa 480 như ô form. */

/** Mặc định: chưa có giá trị, Enter / phẩy / Tab / rời ô để chốt, dán "a, b, c" tách chip. */
function MauTrong() {
  const [v, setV] = useState<string[]>([])
  return (
    <Field className="max-w-[480px]">
      <FieldLabel htmlFor="ti-nhan">Nhãn</FieldLabel>
      <TagInput id="ti-nhan" value={v} onValueChange={setV} placeholder="Gõ nhãn rồi Enter — dán nhiều nhãn cách dấu phẩy" />
    </Field>
  )
}

/** Có giá trị + `kiemTra` (email) + `toiDa` 4: sai thì chữ ở lại ô, câu lỗi dưới khung. */
function MauKiemTra() {
  const [v, setV] = useState(['kho@vi-du.vn', 'ke-toan@vi-du.vn'])
  return (
    <Field className="max-w-[480px]">
      <FieldLabel htmlFor="ti-email">Email nhận báo cáo</FieldLabel>
      <TagInput
        id="ti-email"
        value={v}
        onValueChange={setV}
        toiDa={4}
        kiemTra={(x) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x) ? null : `“${x}” không phải email.`)}
      />
      <FieldDescription>Tối đa 4 email. Backspace ở ô trống bỏ email cuối.</FieldDescription>
    </Field>
  )
}

/** `chiDoc`: chip không ×, không gõ. */
function MauChiDoc() {
  return (
    <Field className="max-w-[480px]">
      <FieldLabel htmlFor="ti-doc">Khu được xem</FieldLabel>
      <TagInput id="ti-doc" value={['CSKH', 'Sales', 'Việc']} onValueChange={() => {}} chiDoc />
    </Field>
  )
}

/** #tag-input — ba mẫu xếp dọc cách 24. */
export function KhoiTagInput() {
  return (
    <section id="tag-input" className="scroll-mt-6">
      <h2 className="mb-4 [font:var(--text-heading-xs)]">
        <a href="#tag-input">TagInput</a>
      </h2>
      <div className="flex flex-col gap-6">
        <MauTrong />
        <MauKiemTra />
        <MauChiDoc />
      </div>
    </section>
  )
}

/** #tag-input dạng hàng cho /ds. */
export function KhoiTagInputHang() {
  return (
    <KhoiHang neo="tag-input">
      <BienThe ten="Mặc định" moTa="Enter, dấu phẩy, Tab hoặc rời ô để chốt. Dán chuỗi cách phẩy / xuống dòng tách nhiều chip; trùng bỏ qua.">
        <MauTrong />
      </BienThe>
      <BienThe ten="Kiểm tra + tối đa" moTa="kiemTra trả câu lỗi: giá trị sai ở lại ô để sửa. toiDa chặn khi đủ số.">
        <MauKiemTra />
      </BienThe>
      <BienThe ten="Chỉ đọc" moTa="chiDoc: chip không ×, không gõ thêm.">
        <MauChiDoc />
      </BienThe>
    </KhoiHang>
  )
}
