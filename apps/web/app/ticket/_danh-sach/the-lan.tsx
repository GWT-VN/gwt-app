'use client'

/**
 * Các lần lỗi = THẺ gập/mở (`TheGap`, CEO 27/11): đầu thẻ MỘT dòng căn giữa `Lần N · khách báo dd/MM` + mũi tên (không chip
 * trạng thái — CEO 07/12, trạng thái là của ticket); gập chỉ còn đầu thẻ (bỏ dòng tóm tắt). Trong thẻ: Khách báo +
 * Xử lý là ô chữ TRƠN gõ thẳng (như Mô tả bên Work — không nút "+ Ghi xử lý", không hộp), dưới Xử lý là "ai · lúc".
 * Thứ tự CŨ → MỚI, "+ Thêm lần lỗi" ngay DƯỚI thẻ cuối (CEO 27/11) → thẻ mới mở sẵn ở cuối, con trỏ ở ô Khách báo; lần
 * mới nhất mở sẵn.
 *
 * Chỉ còn cho nguồn ST và ticket Demo — sửa chỉ giữ trên màn như cũ. Nguồn MD dùng dòng thời gian mốc
 * (components/ticket/DongThoiGianLoi, Task 12 30/11) nên đường ghi MD của thẻ (`luu`) đã bỏ.
 */
import { useState } from 'react'
import { Plus } from '@phosphor-icons/react/ssr'
import { Button } from '@/components/ui/button'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { Textarea } from '@/components/ui/textarea'
import { TheGap } from '@/components/ui/the-gap'
import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { hienNgay } from '@/lib/dinh-dang-ngay'

/** Một lần trên thẻ. */
export type LanThe = {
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

const homNay = () => ngayVNHomNay()
/** Ô gõ trong PropertyRow: đệm 6 trên/dưới = dòng chữ 20 nằm giữa hàng 32 như nhãn → chữ ô thẳng chữ nhãn. */
const O_GO = 'py-1.5'

/**
 * `ds` cũ → mới. `nguoi` = người xử lý hiện dưới ô Xử lý.
 * KHÔNG chip trạng thái từng lần (CEO 07/12 "các lần chỉ báo các hướng xử lý chứ vẫn chung 1 lỗi"): trạng thái là của TICKET,
 * hiện ở thẻ/đầu chi tiết — như dòng thời gian MD (DongThoiGianLoi) vốn không có chip từng lần.
 */
export function DsTheLan({ ds: goc, nguoi }: { ds: LanThe[]; nguoi: string }) {
  const [moi, setMoi] = useState<LanThe[]>([])
  const ds = [...goc, ...moi]
  const them = () => {
    const so = Math.max(0, ...ds.map((l) => l.so)) + 1
    setMoi((x) => [...x, { so, ngay: homNay(), khach: null, xuLy: null, vatTu: [] }])
  }
  return (
    <div className="flex flex-col gap-3 border-none border-current">
      {ds.map((lan, i) => (
        <TheLan key={lan.so} lan={lan} nguoi={nguoi} moSan={i === ds.length - 1} vuaThem={moi.some((m) => m.so === lan.so)} />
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

function TheLan({ lan, nguoi, moSan, vuaThem }: { lan: LanThe; nguoi: string; moSan: boolean; vuaThem: boolean }) {
  const [khach, setKhach] = useState(lan.khach ?? '')
  const [xuLy, setXuLy] = useState(lan.xuLy ?? '')
  const so = lan.so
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
            />
            {xuLy && <span className="-mt-1 pb-1.5 ds-text-xs text-muted-foreground">{nguoi}</span>}
          </span>
        </PropertyRow>
        {lan.thaoTu && <PropertyRow nhan="Tháo từ máy khác">{lan.thaoTu}</PropertyRow>}
      </PropertyList>
    </TheGap>
  )
}
