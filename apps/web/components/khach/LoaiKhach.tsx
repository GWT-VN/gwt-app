'use client'

import { useEffect, useState } from 'react'
import { Plus } from '@phosphor-icons/react/ssr'
import { Badge, BadgeDot } from '@/components/ui/badge'
import { ChipThuocTinh } from '@/components/ui/chip-thuoc-tinh'
import { ChipTrangThai, type MucTrangThai } from '@/components/ui/inline-edit'
import { oSuaNhan } from '@/components/ui/inline-edit-styles'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { TT_BAN } from '@/lib/khach/trang-thai-ban'

/**
 * Lượt bán (CEO 02/12 "mua lại lần 2 thì để thế nào"): MỘT hồ sơ khách, mỗi lần bán là một dòng có trạng thái riêng — như
 * deal của HubSpot / Pipedrive. Trang khách chỉ hiện lượt ĐANG MỞ; chốt mua / không mua thì lượt đóng (lịch sử ở tab Đơn hàng).
 * ponytail: demo, giữ trên trang — bảng `luot_ban` đi cùng đợt gộp khách về Masterdata.
 */
export type LuotBan = { lan: number; tt: string }

/** Trạng thái còn mở (bỏ "Không mua" — đó là hành động ĐÓNG lượt). */
const TT_MO = TT_BAN.filter((x) => x.gt !== 'khong-mua')

/** Nhãn loại khách tự suy (có máy / đã mua → CSKH): chỉ để đọc, không chọn tay. */
export function NhanCskh({ className }: { className?: string }) {
  return (
    <Badge variant="soft" color="gray" className={className} aria-label="Loại khách: CSKH (đã mua)">
      <BadgeDot />
      CSKH
    </Badge>
  )
}

/** Đã nhận máy nhưng chưa máy nào kích hoạt bảo hành (chưa có serial) — kích hoạt xong tự về "CSKH" (CEO 23/12). */
export function NhanChoKichHoat({ className }: { className?: string }) {
  return (
    <Badge variant="soft" color="warning" className={className} aria-label="Loại khách: đã nhận máy, chờ kích hoạt bảo hành">
      <BadgeDot />
      Chờ kích hoạt
    </Badge>
  )
}

/** Khách mới có bên Sales (chưa nối hồ sơ CSKH) — trang khách + cột Trạng thái của danh sách khách Sales. */
export function NhanChuaCskh({ className }: { className?: string }) {
  return (
    <Badge variant="soft" color="gray" className={className}>
      <BadgeDot />
      Chưa có hồ sơ CSKH
    </Badge>
  )
}

/**
 * Chip lượt bán đang mở: khách chưa mua lần nào → "Sales: <trạng thái>"; đã mua → "Bán lần n: <trạng thái>". Tím (Sales).
 * Menu: đổi trạng thái · chốt "Đã mua" · "Không mua". Không có lượt mở + `choBanThem` → chip "＋ Bán thêm" mở lượt mới.
 */
export function ChipLuotBan({
  luot,
  daMua,
  onDoi,
  onDong,
  onMo,
  chipClass,
}: {
  luot: LuotBan | null
  /** Khách đã mua trước đó (CSKH) → lượt đang mở là "Bán lần n". */
  daMua: boolean
  onDoi(tt: string): void
  onDong(ketQua: 'mua' | 'khong-mua'): void
  onMo(): void
  chipClass?: string
}) {
  if (!luot) {
    if (!daMua) return null
    return <ChipThuocTinh icon={<Plus aria-hidden="true" />} nhan="Bán thêm" onClick={onMo} />
  }
  const tt = TT_BAN.find((x) => x.gt === luot.tt)
  const dau = daMua ? `Bán lần ${luot.lan}` : 'Sales'
  const m: MucTrangThai = { gt: luot.tt || 'sales', nhan: tt ? `${dau}: ${tt.nhan}` : dau, color: tt?.color ?? 'discovery' }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={oSuaNhan} aria-label={`Lượt bán: ${m.nhan}`}>
          {/* Bọc `contents`: viền rê của `oSuaNhan` vẽ lên CHÁU (chip), không lên từng con của nhãn. */}
          <span className="contents">
            <ChipTrangThai muc={m} value={{ tt: m.gt }} caret className={chipClass} />
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" aria-label="Trạng thái lượt bán">
        <DropdownMenuLabel>{daMua ? `Bán lần ${luot.lan}` : 'Đang bán'}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={luot.tt} onValueChange={onDoi}>
          {TT_MO.map((x) => (
            <DropdownMenuRadioItem key={x.gt} value={x.gt}>
              <ChipTrangThai muc={x} value={{ tt: x.gt }} />
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => onDong('mua')}>Chốt: khách đã mua</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onDong('khong-mua')}>Đóng: không mua</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * Loại khách + lượt bán của MỘT khách — dùng chung trang chi tiết và cột Trạng thái của bảng khách (CEO 02/12 "ngoài bảng
 * phải lấy từ detail ra"): cùng luật suy, cùng chip. Có máy / đã có đơn → CSKH; khách demo đang có lượt "Bán lần 2".
 * Lượt bán + số đơn thêm lưu `localStorage` theo mã khách (CEO 02/12 "chỉnh ở bảng rồi vào detail lại về Đã gửi báo giá")
 * → bảng và trang chi tiết đọc cùng một chỗ.
 * ponytail: localStorage = dữ liệu mẫu, từng máy một — thay bằng bảng `luot_ban` khi gộp khách về Masterdata (spec nghiệp
 * vụ khách, mục "Đã chốt 02/12").
 */
type LuuLuot = { luot?: LuotBan | null; soDonThem?: number }
const khoaLuu = (id: string) => `gwt:luot-ban:${id}`
function docLuu(id: string): LuuLuot {
  try {
    return JSON.parse(localStorage.getItem(khoaLuu(id)) ?? '{}') as LuuLuot
  } catch {
    return {}
  }
}

export function useLuotBan(khachId: string, soMay: number, demo: boolean, daNhanMay = false) {
  const [soDonThem, setSoDonThem] = useState(0)
  const [luot, setLuot] = useState<LuotBan | null | undefined>(undefined)
  // Đọc sau khi gắn (SSR không có localStorage); ghi mỗi lần đổi.
  useEffect(() => {
    const d = docLuu(khachId)
    if (d.luot !== undefined) setLuot(d.luot)
    if (d.soDonThem) setSoDonThem(d.soDonThem)
  }, [khachId])
  const ghi = (moi: LuuLuot) => {
    try {
      localStorage.setItem(khoaLuu(khachId), JSON.stringify({ ...docLuu(khachId), ...moi }))
    } catch {}
  }
  const soDon = demo ? 1 + soDonThem : null
  const daMua = soMay > 0 || daNhanMay || (soDon ?? 0) > 0
  const luotHien: LuotBan | null = luot !== undefined ? luot : demo && daMua ? { lan: 2, tt: 'bao-gia' } : daMua ? null : { lan: 1, tt: '' }
  const chip = (chipClass?: string) => (
    <ChipLuotBan
      luot={luotHien}
      daMua={daMua}
      chipClass={chipClass}
      onDoi={(tt) => {
        if (!luotHien) return
        setLuot({ ...luotHien, tt })
        ghi({ luot: { ...luotHien, tt } })
      }}
      onDong={(kq) => {
        if (kq === 'mua') {
          setSoDonThem(soDonThem + 1)
          ghi({ luot: null, soDonThem: soDonThem + 1 })
        } else ghi({ luot: null })
        setLuot(null)
      }}
      onMo={() => {
        const moi = { lan: (soDon ?? Math.max(soMay, daNhanMay ? 1 : 0)) + 1, tt: 'moi' }
        setLuot(moi)
        ghi({ luot: moi })
      }}
    />
  )
  return { daMua, choKichHoat: daNhanMay && soMay === 0, soDon, luot: luotHien, chip }
}

/**
 * Ô Trạng thái của bảng khách: lượt bán đang mở, không có thì CSKH — cùng luật hàng chip đầu trang chi tiết. Bảng chỉ hiện TRẠNG THÁI:
 * không có lượt mở thì bỏ chip hành động "＋ Bán thêm" (nghìn dòng cùng một nút là nhiễu; mở lượt ở trang khách).
 */
export function OLoaiKhach({ khachId, soMay, demo, daNhanMay }: { khachId: string; soMay: number; demo: boolean; daNhanMay?: boolean }) {
  const { daMua, choKichHoat, luot, chip } = useLuotBan(khachId, soMay, demo, daNhanMay)
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {/* Một chip: đang có lượt bán → chỉ chip lượt ("Bán lần 2: …" đã nói là khách cũ — CEO 02/12 không cần thêm CSKH);
          không có lượt → Chờ kích hoạt / CSKH. */}
      {luot ? chip() : choKichHoat ? <NhanChoKichHoat /> : daMua && <NhanCskh />}
    </span>
  )
}
