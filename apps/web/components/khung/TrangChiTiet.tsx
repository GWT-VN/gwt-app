'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { ListDashes } from '@phosphor-icons/react/ssr'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { DsVuaMo, DuongVe, useSoDsVuaMo } from './DuongVe'

/**
 * Khung TRANG CHI TIẾT một bản ghi (trang khách 02/12 → dùng chung trang ticket 09/12, CEO "dựng theo panel"): thanh trên dính
 * đỉnh (trái "← Danh sách" + nút bật/tắt cột danh sách; phải `thaoTac`) · cột "danh sách vừa mở" ở lề trái · cột nội dung giữa
 * rộng tối đa 896, đệm ngang 32; hàng đầu nội dung cách đỉnh khung nội dung 120 (thanh trên 50 + 1 viền + đệm 69 — CEO 09/12
 * "160px từ đỉnh container content" rồi "gần lại 40px nữa", đồng bộ panel toàn trang). `children` = đầu trang (PageHeader) + thuộc tính + tab của bản ghi.
 */
export function KhungTrangChiTiet({
  ve,
  nhanDs,
  tenDs,
  giua,
  hienTai,
  thaoTac,
  children,
}: {
  /** Danh sách mặc định của "← …" khi không có trang trước (vd Khách hàng · /khach-hang). Nhãn cũng là tiêu đề cột danh sách. */
  ve: { nhan: string; href: string }
  /** Tên bản ghi trong nhãn nút bật/tắt cột ("khách" → "Hiện danh sách khách") + khoá nhớ lựa chọn. */
  nhanDs: string
  /** Tiêu đề cột danh sách vừa mở — mặc định `ve.nhan` (trang ticket: về "Khách hàng" nhưng cột là danh sách ticket). */
  tenDs?: string
  /** Mục giữa đường dẫn (`MucGiua`, vd tên khách của ticket). */
  giua?: ReactNode
  /** Mục cuối = bản ghi đang xem (chữ mờ). */
  hienTai?: ReactNode
  thaoTac?: ReactNode
  children: ReactNode
}) {
  const soDs = useSoDsVuaMo()
  const khoa = `gwt:hien-ds-${nhanDs === 'khách' ? 'khach' : nhanDs}`
  // Cột danh sách: nhớ lựa chọn bật/tắt (localStorage); chưa chọn → bật khi màn đủ rộng cho lề (≥ 1680).
  const [hienDs, setHienDs] = useState(false)
  useEffect(() => {
    let v: string | null = null
    try { v = localStorage.getItem(khoa) } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc lựa chọn sau hydrate (server không biết localStorage)
    setHienDs(v ? v === '1' : typeof matchMedia === 'function' && matchMedia('(min-width: 1680px)').matches)
  }, [khoa])
  const doiHienDs = (v: boolean) => {
    setHienDs(v)
    try { localStorage.setItem(khoa, v ? '1' : '0') } catch {}
  }
  return (
    <>
      {/* Thanh trên của trang (CEO 02/12, tham chiếu ChatGPT "các action ở trên góc trái phải"): rộng hết vùng nội dung, dính
          đỉnh khi cuộn. Trái = đường dẫn (chip), phải = thao tác. Đệm ĐỀU 11 bốn phía (CEO 02/12 "đều spacing trái và bên
          trên") + hàng cao 28 → cao 50 → tâm 9 (đỉnh tấm nội dung 8 + viền 1) + 25 = 34 = tâm tiêu đề khu "CSKH" của panel
          trái (luật căn hàng ngang). */}
      <div
        data-slot="thanh-tren"
        className="sticky top-0 z-10 flex items-center justify-between gap-3 border-none border-current bg-(--nen-mat) p-2.75"
      >
        {/* min-h-7 = cao nút thao tác: trang KHÔNG có `thaoTac` (vd so sánh hồ sơ) thanh vẫn cao 50 như trang có — đỉnh nội
            dung không xê dịch 4px giữa các màn (đo 14/12). */}
        <div className="flex min-h-7 min-w-0 items-center gap-2 border-none border-current">
          {/* Đường dẫn phẳng "‹ Danh sách / cha / bản ghi" — MỘT kiểu cho mọi trang chi tiết + panel toàn màn (CEO 09/12 "quy về
              dạng này hết cho thống nhất"). */}
          <DuongVe phang macDinh={ve} hienTai={hienTai}>
            {giua}
          </DuongVe>
          {/* Màn đủ rộng: nút thu gọn nằm ở dòng đầu cột danh sách; chỉ màn hẹp (cột không vừa lề) mới về đây (CEO 02/12). */}
          {soDs > 1 && (
            <TooltipNhanh content={hienDs ? `Ẩn danh sách ${nhanDs}` : `Hiện danh sách ${nhanDs}`}>
              <Button
                variant="chip"
                size="icon-sm"
                aria-label={`Danh sách ${nhanDs}`}
                aria-pressed={hienDs}
                onClick={() => doiHienDs(!hienDs)}
                className="shrink-0 min-[1680px]:hidden"
              >
                <ListDashes aria-hidden="true" />
              </Button>
            </TooltipNhanh>
          )}
        </div>
        {thaoTac && <div className="flex shrink-0 items-center gap-2 border-none border-current">{thaoTac}</div>}
      </div>
      {/* CEO 02/12 (tham chiếu danh sách tab Claude Docs): cột nhỏ liệt kê bản ghi của danh sách vừa mở, nằm ở LỀ TRÁI của
          cột nội dung — nội dung vẫn căn giữa, cột bám theo nó: mép phải cột cách mép chữ nội dung 48 (50% − 416 − 48 − 208 =
          50% − 672), đỉnh ngang đỉnh nội dung (pt-12). Màn hẹp không đủ lề → cột đè lên nội dung, nền mặt trang che. */}
      <div className="relative border-none border-current">
        {/* ≥ 1680 cột luôn có (dòng đầu thu gọn / mở rộng); hẹp hơn chỉ hiện khi bật bằng nút ở thanh trên. */}
        <div
          className={cn(
            'absolute inset-y-0 left-[max(11px,round(down,calc(50%-672px),1px))] z-[5] w-52 border-none border-current pt-[65px]', // tâm dòng đầu (nút 28) = tâm hàng mã (cao 20, đỉnh 69): 65 + 14 = 69 + 10
            !hienDs && 'hidden min-[1680px]:block',
          )}
        >
          <DsVuaMo tieuDe={tenDs ?? ve.nhan} mo={hienDs} onDoi={doiHienDs} className="sticky top-15.5 max-h-[calc(100dvh-80px)] bg-(--nen-mat)" />
        </div>
        <TrangDuLieu className="max-w-4xl px-8 pt-[69px]">{children}</TrangDuLieu>
      </div>
    </>
  )
}
