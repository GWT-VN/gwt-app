import type { ReactNode } from 'react'

// Siết 03/12 (CEO "siết spacing lại"): dòng↔dòng 10 = khe chữ thấy (ô sửa đầu dòng toả dọc ra ngoài, dòng cao đúng 20 —
// xem DongIcon), icon→chữ 8, nhóm↔nhóm 20 (khe thấy ~22 ≈ 2× khe dòng — nhịp phân cấp).
const dsIcon = 'm-0 flex list-none flex-col gap-2.5 p-0'

/** Nhóm dòng có nhãn nhỏ 12/18 mờ (như nhãn nhóm của menu DS — `menuLabel`). */
export function NhomNho({ nhan, children }: { nhan: string; children: ReactNode }) {
  return (
    <section aria-label={nhan} className="flex flex-col gap-2">
      <h3 className="m-0 text-[12px] leading-[18px] font-medium text-muted-foreground">{nhan}</h3>
      <ul className={dsIcon}>{children}</ul>
    </section>
  )
}

/**
 * Một dòng hồ sơ: icon 16 mờ + giá trị (nhãn chỉ cho trình đọc màn hình). Trống → tên trường chữ tertiary (học Twenty:
 * trường trống hiện chính tên trường, mờ). Icon thẳng tâm dòng chữ đầu (dòng 20 → lùi 2).
 */
export function DongIcon({ icon, nhan, children }: { icon: ReactNode; nhan: string; children?: ReactNode }) {
  const rong = children === null || children === undefined || children === false || children === ''
  return (
    <li className="flex min-w-0 items-start gap-2">
      <span aria-hidden="true" className="mt-0.5 flex shrink-0 text-muted-foreground [&_svg]:size-4">
        {icon}
      </span>
      {/* Giá trị (SĐT, email, địa chỉ…) đậm 500 = chữ "Lỗi · Máy" của thẻ ticket (CEO 03/12 "cho giống font mã lỗi để không bị
          thô quá" — trước 550, 02/12 600 "đậm quá"); nhãn mờ đi kèm (tên người, Chính / Lắp đặt, chức vụ) giữ 400. */}
      {/* Ô sửa (OSuaChu) ĐỨNG ĐẦU dòng toả dọc 2px ra ngoài như đã toả ngang (-mx) — không thì nó cao 24 (đệm 2·2), chữ tụt 2px
          dưới icon (CEO 03/12 khoanh dòng "Số điện thoại": icon cao hơn tâm chữ 1,5px). */}
      {/* Đang sửa: ô nhập (đệm trên 2) cũng kéo lên 2 như nút — không thì bấm vào chữ tụt 2px (CEO 03/12 "click vào bị lệch"). */}
      <span className="min-w-0 flex-1 break-words font-medium [&_.text-muted-foreground]:font-normal [&>.sr-only+span>button]:-my-0.5 [&>.sr-only+span>div>textarea]:-mt-0.5">
        <span className="sr-only">{nhan}: </span>
        {rong ? <span className="font-normal text-(--color-text-tertiary)">{nhan}</span> : children}
      </span>
    </li>
  )
}
