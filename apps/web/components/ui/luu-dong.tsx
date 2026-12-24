'use client'

import { createContext, useState, type ReactNode } from 'react'
import { Button } from './button'

/**
 * Lưu theo DÒNG (CEO 09/12 "chọn ở đây thì nên có action bấm lưu + huỷ ở bên phải để phòng trường hợp chọn nhầm", chọn A =
 * mọi ô sửa tại chỗ trong bảng / danh sách): ô `InlineEdit` trong một dòng chọn xong CHƯA lưu — hiện giá trị mới và đăng ký
 * vào nháp của dòng; dòng có nháp → mép phải hiện [Huỷ] [Lưu]. Lưu = ghi lần lượt từng ô; Huỷ = các ô về giá trị cũ.
 * Panel Xem nhanh cũng là một "dòng" (CEO 09/12): [Huỷ] [Lưu] ở đáy panel trên lớp gradient nền 100% → 0%. Ô ngoài cả hai
 * (trang chi tiết) không có ngữ cảnh này → giữ kiểu cũ: lưu ngay + toast Hoàn tác.
 */
export type MucCho = { luu: () => Promise<void>; huy: () => void }
export type LuuDong = { dat: (id: string, m: MucCho | null) => void }

export const LuuDongCtx = createContext<LuuDong | null>(null)

/**
 * Vỏ một dòng: giữ nháp + cấp ngữ cảnh cho các ô. `children(nut)` — `nut` = cụm [Huỷ] [Lưu] khi dòng có nháp (null khi
 * không); dòng tự đặt nó ở mép phải (TableRow: `<td>` tuyệt đối; ListView: ô tuyệt đối trong hàng `relative`).
 */
export function KhungLuuDong({ children, lon }: { children: (nut: ReactNode) => ReactNode; /** Chân panel: nút lg, tràn bề ngang. */ lon?: boolean }) {
  const [cho, setCho] = useState<Record<string, MucCho>>({})
  const [dangLuu, setDangLuu] = useState(false)
  const [ctx] = useState<LuuDong>(() => ({
    dat: (id, m) =>
      setCho((x) => {
        const con = { ...x }
        delete con[id]
        return m ? { ...con, [id]: m } : con
      }),
  }))
  const ds = Object.values(cho)
  const huy = () => {
    ds.forEach((m) => m.huy())
    setCho({})
  }
  const luu = async () => {
    setDangLuu(true)
    setCho({})
    // Lần lượt (không song song): hai ô cùng ghi một bản ghi không giẫm nhau; ô lỗi tự về giá trị cũ + báo Thử lại.
    for (const m of ds) await m.luu()
    setDangLuu(false)
  }
  const nut =
    ds.length > 0 || dangLuu ? (
      <span
        data-slot="luu-dong"
        // Panel (`lon`, CEO 09/12 "action cho to ra tràn fill container"): hai nút cỡ lg chia đôi bề ngang panel.
        className={lon ? 'flex w-full items-center gap-2 border-none border-current [&>*]:flex-1' : cumNut}
        // Như ô sửa: bấm / Enter không nổi lên dòng (không mở bản ghi).
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
        }}
      >
        <Button variant={lon ? 'outline' : 'ghost'} size={lon ? 'lg' : 'xs'} onClick={huy} disabled={dangLuu}>
          Huỷ
        </Button>
        <Button size={lon ? 'lg' : 'xs'} onClick={() => void luu()} loading={dangLuu} disabled={dangLuu}>
          Lưu
        </Button>
      </span>
    ) : null
  return <LuuDongCtx value={ctx}>{children(nut)}</LuuDongCtx>
}

/**
 * Cụm nút: dính mép phải KHUNG CUỘN (không phải mép phải dòng — bảng rộng hơn khung thì nút nằm ngoài vùng thấy, 24/12), giữa
 * theo chiều dọc, nền đục theo màu dòng (rê / chọn — `--nen-dong` của `tr`).
 */
const cumNut =
  'sticky right-0 pointer-events-auto flex h-full items-center gap-1 px-2 bg-(--nen-mat,var(--background)) bg-[image:linear-gradient(var(--nen-dong,transparent),var(--nen-dong,transparent))] border-none border-current'

/** Lớp phủ kín dòng chứa cụm nút (để `sticky` có chỗ trượt) — không bắt chuột, ô bên dưới bấm như thường; không
 * ăn nền rê / chọn của `tr` (`[&>td]:bg-…`) kẻo cả dòng nhuộm hai lớp. */
export const viTriLuuDong = 'absolute inset-0 z-[3] flex justify-end p-0 pointer-events-none bg-transparent! border-none border-current'
