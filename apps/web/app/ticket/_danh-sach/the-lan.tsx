'use client'

/**
 * Các lần lỗi = THẺ gập/mở (`TheGap`, CEO 27/11): đầu thẻ MỘT dòng căn giữa `Lần N · khách báo dd/MM` + mũi tên (không chip
 * trạng thái — CEO 07/12, trạng thái là của ticket); gập chỉ còn đầu thẻ (bỏ dòng tóm tắt). Trong thẻ: Khách báo +
 * Xử lý là ô chữ TRƠN gõ thẳng (như Mô tả bên Work — không nút "+ Ghi xử lý", không hộp), dưới Xử lý là "ai · lúc".
 * Thứ tự CŨ → MỚI, "+ Thêm lần lỗi" ngay DƯỚI thẻ cuối (CEO 27/11) → thẻ mới mở sẵn ở cuối, con trỏ ở ô Khách báo; lần
 * mới nhất mở sẵn.
 *
 * MỌI nguồn dùng thẻ này (CEO 24/12 "nó phải như này chứ" — dòng thời gian mốc của nguồn MD đã bỏ). `luu` có (nguồn MD) → rời
 * ô là lưu; không có (ST, ticket Demo) → sửa chỉ giữ trên màn như cũ.
 */
import { useRef, useState } from 'react'
import { Plus } from '@phosphor-icons/react/ssr'
import { Button } from '@/components/ui/button'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { thongBao } from '@/components/ui/sonner'
import { Textarea } from '@/components/ui/textarea'
import { TheGap } from '@/components/ui/the-gap'
import type { KQ } from '@/lib/loi/ganDongMayServer'
import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { hienNgay } from '@/lib/dinh-dang-ngay'

/** Một lần trên thẻ. */
export type LanThe = {
  /** Dòng ở MD; không có = lần chưa lưu (tạo khi rời ô đầu tiên). */
  id?: string
  so: number
  ngay: string | null
  khach: string | null
  xuLy: string | null
  demo?: boolean
  vatTu: string[]
  /** Linh kiện tháo từ máy khác (CSKH 25/11): serial máy bị tháo + tên vật tư. Chưa có trong DB → chỉ Demo. */
  thaoTu?: string
  ketQua?: { nhan: string; color: 'warning' | 'success' | 'secondary' }
}

type SuaThe = { customer_said?: string; handling?: string }
/** Ghi thật (đã gắn mã ticket ở bên gọi). */
export type LuuLan = {
  them: (input: { customer_said: string; reported_on?: string | null }) => Promise<KQ<{ id: string; report_no: number }>>
  sua: (id: string, patch: SuaThe) => Promise<KQ>
}

const homNay = () => ngayVNHomNay()
/** Ô gõ trong PropertyRow: đệm 6 trên/dưới = dòng chữ 20 nằm giữa hàng 32 như nhãn → chữ ô thẳng chữ nhãn. */
const O_GO = 'py-1.5'

/**
 * `ds` cũ → mới. `nguoi` = người xử lý hiện dưới ô Xử lý.
 * KHÔNG chip trạng thái từng lần (CEO 07/12 "các lần chỉ báo các hướng xử lý chứ vẫn chung 1 lỗi"): trạng thái là của TICKET,
 * hiện ở thẻ/đầu chi tiết.
 */
export function DsTheLan({ ds: goc, nguoi, luu }: { ds: LanThe[]; nguoi: string; luu?: LuuLan }) {
  const [moi, setMoi] = useState<LanThe[]>([])
  const ds = [...goc, ...moi]
  const them = () => {
    const so = Math.max(0, ...ds.map((l) => l.so)) + 1
    setMoi((x) => [...x, { so, ngay: homNay(), khach: null, xuLy: null, vatTu: [] }])
  }
  return (
    <div className="flex flex-col gap-3 border-none border-current">
      {ds.map((lan, i) => (
        <TheLan key={lan.so} lan={lan} nguoi={nguoi} luu={luu} moSan={i === ds.length - 1} vuaThem={moi.some((m) => m.so === lan.so)} />
      ))}
      <div className="border-none border-current">
        {/* Cùng khuôn nút "+ Ticket mới" ở thẻ Ticket gần đây (CEO 07/12 "nút vuông… giống ở ngoài"): viền, bo 8, cao 32. */}
        <Button variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md)" onClick={them}>
          <Plus aria-hidden="true" />
          Thêm lần lỗi
        </Button>
      </div>
    </div>
  )
}

function TheLan({ lan, nguoi, luu, moSan, vuaThem }: { lan: LanThe; nguoi: string; luu?: LuuLan; moSan: boolean; vuaThem: boolean }) {
  const [khach, setKhach] = useState(lan.khach ?? '')
  const [xuLy, setXuLy] = useState(lan.xuLy ?? '')
  const [so, setSo] = useState(lan.so)
  const id = useRef(lan.id)
  // Mọi lần ghi của MỘT thẻ xếp hàng nối đuôi: lần sau luôn tới DB sau, và lần tạo xong mới tới lần sửa.
  const hang = useRef<Promise<unknown>>(Promise.resolve())
  const daLuu = useRef<Required<SuaThe>>({ customer_said: lan.id ? (lan.khach ?? '') : '', handling: lan.id ? (lan.xuLy ?? '') : '' })
  /** Rời ô: thẻ chưa có dòng ở MD → tạo trước (mang khách báo), rồi gửi nốt phần xử lý. */
  const luuThe = async (hien: Required<SuaThe>) => {
    if (!luu) return
    if (!id.current) {
      const r = await luu.them({ customer_said: hien.customer_said, reported_on: lan.ngay })
      if (!r.ok) throw new Error(r.error)
      id.current = r.id
      daLuu.current.customer_said = hien.customer_said
      setSo(r.report_no)
    }
    const patch: SuaThe = {}
    for (const k of ['customer_said', 'handling'] as const) if (hien[k].trim() !== daLuu.current[k].trim()) patch[k] = hien[k]
    if (!Object.keys(patch).length) return
    const r = await luu.sua(id.current, patch)
    if (!r.ok) throw new Error(r.error)
    Object.assign(daLuu.current, patch)
  }
  const roi = () => {
    // Không đổi gì so với lúc mở → không ghi (lần 1 ảo / thẻ mới để trống không đẻ dòng ở MD).
    if (!luu || (khach.trim() === (id.current ? daLuu.current.customer_said : (lan.khach ?? '')).trim() && xuLy.trim() === (id.current ? daLuu.current.handling : (lan.xuLy ?? '')).trim())) return
    const hien = { customer_said: khach, handling: xuLy }
    hang.current = hang.current
      .then(() => luuThe(hien))
      .catch((e: unknown) => thongBao.loi(`Lần ${so}: chưa lưu được — ${e instanceof Error ? e.message : 'lỗi không rõ'}`))
  }
  return (
    <TheGap
      data-lan={lan.so}
      moSan={moSan}
      tieuDe={
        <>
          Lần {so}
          <span className="font-normal tabular-nums text-muted-foreground">· khách báo {hienNgay(lan.ngay)}</span>
        </>
      }
    >
      {/* Dòng cách dòng ~40 (CEO 27/11, nhãn→nhãn): hàng 32 + khe 8; khách báo nhiều dòng thì khoảng trắng chữ→chữ = 20. */}
      <PropertyList className="gap-y-2">
        <PropertyRow nhan="Khách báo">
          <Textarea
            variant="tran"
            className={O_GO}
            aria-label={`Khách báo lần ${so}`}
            placeholder="Khách báo gì…"
            value={khach}
            autoFocus={vuaThem}
            onChange={(e) => setKhach(e.target.value)}
            onBlur={roi}
          />
        </PropertyRow>
        <PropertyRow nhan="Xử lý">
          <span className="flex w-full flex-col border-none border-current">
            <Textarea
              variant="tran"
              className={O_GO}
              aria-label={`Xử lý lần ${so}`}
              placeholder="Ghi cách xử lý…"
              value={xuLy}
              onChange={(e) => setXuLy(e.target.value)}
              onBlur={roi}
            />
            {xuLy && <span className="-mt-1 pb-1.5 ds-text-xs text-muted-foreground">{nguoi}</span>}
          </span>
        </PropertyRow>
        {lan.thaoTu && <PropertyRow nhan="Tháo từ máy khác">{lan.thaoTu}</PropertyRow>}
      </PropertyList>
    </TheGap>
  )
}
