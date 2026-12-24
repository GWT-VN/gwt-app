'use client'

import Link from 'next/link'
import { ArrowSquareOut, ClockCounterClockwise, DotsThree } from '@phosphor-icons/react/ssr'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { TuLamMoi } from './_tu-lam-moi'

/** ⋯ ở cụm công cụ của mọi màn Kho (khuôn Kho serial `MenuKhoSerial`): việc phụ không chiếm chỗ nút chính. Mang luôn bộ tự làm mới. */
export function MenuKho({ sheet }: { sheet: string }) {
  return (
    <>
      <TuLamMoi />
      <DropdownMenu>
        <TooltipNhanh content="Thêm thao tác">
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Thêm thao tác kho" className="[&_svg]:size-[18px]">
              <DotsThree aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipNhanh>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <a href={sheet} target="_blank" rel="noreferrer"><ArrowSquareOut aria-hidden="true" />Mở Google Sheet</a>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
            <Link href="/kho/lich-su-sua"><ClockCounterClockwise aria-hidden="true" />Lịch sử sửa</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  )
}
