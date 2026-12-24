'use client'

import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { thongBao } from '@/components/ui/sonner'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { PencilSimple, Trash } from '@phosphor-icons/react/ssr'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { xoaDon } from './actions'

export function OrderActions({ orderCode }: { orderCode: string }) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function onDelete() {
    setErr(null)
    const res = await xoaDon(orderCode)
    if (!res.ok) {
      setErr(res.error)
      throw new Error(res.error)
    }
    thongBao.xong(`Đã xoá đơn ${orderCode}`)
    router.push('/sales')
    router.refresh()
  }

  return (
    <>
      <Button variant="chip" size="sm" asChild>
        <Link href={`/sales/don/${encodeURIComponent(orderCode)}/sua`}>
          <PencilSimple aria-hidden="true" />
          <span className="max-sm:sr-only">Sửa</span>
        </Link>
      </Button>
      <TooltipNhanh content="Xoá đơn">
        <Button variant="chip" size="icon-sm" aria-label="Xoá" onClick={() => { setErr(null); setMo(true) }}>
          <Trash aria-hidden="true" />
        </Button>
      </TooltipNhanh>
      <ConfirmDialog
        open={mo}
        onOpenChange={setMo}
        color="danger"
        pha
        tieuDe={`Xoá đơn ${orderCode}?`}
        moTa="Không hoàn tác được. Google Sheet Sales giữ dòng đơn và đánh dấu Tình trạng hàng là Huỷ."
        nutXacNhan="Xoá đơn"
        goDeXacNhan={orderCode}
        loi={err}
        onXacNhan={onDelete}
      />
    </>
  )
}
