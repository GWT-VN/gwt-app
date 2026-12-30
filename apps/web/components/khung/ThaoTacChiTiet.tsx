'use client'

import { Copy, DotsThree, LinkSimple } from '@phosphor-icons/react/ssr'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { saoChep } from '@/lib/sao-chep'

/**
 * Thao tác thanh trên của trang chi tiết (`KhungTrangChiTiet thaoTac`) cho trang server component: ĐÚNG cụm của trang khách —
 * chip "Sao chép đường dẫn" · ⋯ (Sao chép mã … · Sao chép đường dẫn). `them` = nút riêng của trang, đứng trước.
 */
export function ThaoTacChiTiet({ ma, nhanMa, them, menu }: {
  ma?: string | null; nhanMa?: string; them?: React.ReactNode
  /** Mục riêng của trang (`DropdownMenuItem`), đầu menu ⋯. */
  menu?: React.ReactNode
}) {
  const chepDuong = () => void saoChep(location.href)
  return (
    <>
      {them}
      <TooltipNhanh content="Sao chép đường dẫn">
        <Button variant="chip" size="icon-sm" aria-label="Sao chép đường dẫn" onClick={chepDuong}>
          <LinkSimple aria-hidden="true" />
        </Button>
      </TooltipNhanh>
      <DropdownMenu>
        <TooltipNhanh content="Thêm thao tác">
          <DropdownMenuTrigger asChild>
            <Button variant="chip" size="icon-sm" aria-label="Thêm thao tác">
              <DotsThree aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipNhanh>
        <DropdownMenuContent align="end">
          {menu}
          {ma && (
            <DropdownMenuItem onSelect={() => void saoChep(ma)}>
              <Copy aria-hidden="true" />
              Sao chép {nhanMa ?? 'mã'}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={chepDuong}>
            <LinkSimple aria-hidden="true" />
            Sao chép đường dẫn
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
