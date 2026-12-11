'use client'

import { khongVien } from '@/components/ui/feedback-styles'
import { InlineCopy } from '@/components/ui/inline-copy'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { CHU } from '../_khung/chu'
import { BienThe, KhoiHang } from '../_khung/tam'

/* Demo dùng chung cho KhoiInlineCopy (/ds/tron) và KhoiInlineCopyHang (/ds) — dữ liệu demo, không PII. */

const DONG = [
  { ten: 'Khách DEMO A', sdt: '0900000001', serial: 'SN-DEMO-0001' },
  { ten: 'Khách DEMO B', sdt: '0900000002', serial: 'SN-DEMO-0002' },
]

/** Bảng thật: rê một dòng → nút chép hiện ở ô SĐT + Serial; chữ ô vẫn thẳng chữ tiêu đề cột. */
const BANG = (
  <TableWrap vien>
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Khách</TableHead>
          <TableHead>SĐT</TableHead>
          <TableHead>Serial</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {DONG.map((d) => (
          <TableRow key={d.serial}>
            <TableCell>{d.ten}</TableCell>
            <TableCell>
              <InlineCopy nhan="SĐT" className="tabular-nums">
                {d.sdt}
              </InlineCopy>
            </TableCell>
            <TableCell>
              <InlineCopy nhan="serial" className="tabular-nums">
                {d.serial}
              </InlineCopy>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableWrap>
)

/** Đứng riêng (ngoài dòng): nút chỉ hiện khi rê / focus phím vào chính nó. */
const RIENG = (
  <span className={CHU.sm}>
    Mã đơn{' '}
    <InlineCopy nhan="mã đơn" className="tabular-nums">
      DH-DEMO-0001
    </InlineCopy>
  </span>
)

/** #inline-copy — chép nhanh mã ngắn trong ô bảng (học hành vi Inline Copy Text của Cloudflare Kumo). */
export function KhoiInlineCopy() {
  return (
    <section id="inline-copy" className="scroll-mt-6">
      <h2 className="mb-4 [font:var(--text-heading-xs)]">
        <a href="#inline-copy">InlineCopy</a>
      </h2>
      <div className={`${khongVien} flex max-w-[1000px] flex-col gap-3`}>
        {BANG}
        {RIENG}
      </div>
    </section>
  )
}

/** #inline-copy dạng hàng cho /ds. */
export function KhoiInlineCopyHang() {
  return (
    <KhoiHang neo="inline-copy">
      <BienThe ten="Trong bảng" moTa="Rê hoặc Tab vào dòng → nút chép hiện sau chữ. Chép xong đổi dấu ✓ 1,5 giây, đọc “Đã chép”.">
        {BANG}
      </BienThe>
      <BienThe ten="Đứng riêng" moTa="Ngoài dòng bảng: nút chỉ hiện khi rê hoặc focus phím vào chính nó.">
        {RIENG}
      </BienThe>
    </KhoiHang>
  )
}
