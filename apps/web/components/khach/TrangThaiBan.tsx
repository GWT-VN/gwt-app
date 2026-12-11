'use client'

import { useState, type ReactElement } from 'react'
import { ChipTrangThai } from '@/components/ui/inline-edit'
import { oSuaNhan } from '@/components/ui/inline-edit-styles'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { TT_BAN } from '@/lib/khach/trang-thai-ban'

/**
 * Ô Trạng thái bán hàng dùng chung (chip dưới tên khách + cột bảng khách — CEO 02/12): đã chọn → NHÃN MÀU (DS ChipTrangThai)
 * bấm được (`chipClass` = cỡ của hàng chứa nó, vd `coChipThuocTinh`); chưa chọn → `trong` (bên gọi đưa: chip mờ "Trạng thái" hoặc ô trống bảng). Bấm → menu nhãn màu chọn một.
 * ponytail: chưa có cột lưu — chỉ giữ trên trang; nối cùng bảng khách tổng (Masterdata, đợt gộp khách).
 */
export function TrangThaiBan({ value = null, trong, chipClass }: { value?: string | null; trong: ReactElement; chipClass?: string }) {
  const [v, setV] = useState(value ?? '')
  const m = TT_BAN.find((x) => x.gt === v)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {m ? (
          <button type="button" className={oSuaNhan} aria-label={`Trạng thái: ${m.nhan}`}>
            {/* `oSuaNhan` vẽ viền rê lên CHÁU của nút → bọc `contents` như OSuaNhan; thiếu lớp này viền rê rơi vào từng con
                của nhãn (vòng tròn quanh ▾ — CEO 02/12 "hover buồn cười"). */}
            <span className="contents">
              <ChipTrangThai muc={m} value={{ tt: m.gt }} caret className={chipClass} />
            </span>
          </button>
        ) : (
          trong
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" aria-label="Chọn trạng thái bán hàng">
        <DropdownMenuRadioGroup value={v} onValueChange={setV}>
          {TT_BAN.map((x) => (
            <DropdownMenuRadioItem key={x.gt} value={x.gt}>
              <ChipTrangThai muc={x} value={{ tt: x.gt }} />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
