'use client'

import { useState, type ReactNode } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { FileDrop } from '@/components/ui/file-upload'

/** Nút mở hộp thả MỘT tệp Excel. Đọc xong (`onDoc` không ném lỗi) thì đóng; `children` = nội dung xem trước, có thì hộp ở lại. */
export function HopThaTep({ nut, phu = true, tieuDe, moTa, tab, onDoc, onDong, children, rong, khoa }: {
  nut: string
  /** Nút phụ (viền) — mặc định; false = nút chính của màn. */
  phu?: boolean
  tieuDe: string
  moTa: ReactNode
  /** Tên trang tính cần đọc; không có thì đọc trang đầu. */
  tab: string
  onDoc(tep: string, bang: unknown[][]): Promise<void | 'giu'>
  onDong?(): void
  children?: ReactNode
  rong?: boolean
  /** Đang ghi: không cho đóng hộp giữa chừng. */
  khoa?: boolean
}) {
  const [mo, setMo] = useState(false)
  const [ban, setBan] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)

  function doiMo(v: boolean) {
    if (!v && (khoa || ban)) return
    dat(v)
  }
  function dat(v: boolean) {
    setMo(v); setLoi(null)
    if (!v) onDong?.()
  }
  async function chon([f]: File[]) {
    if (!f) return
    setBan(true); setLoi(null)
    try {
      if (!/\.xlsx?$/i.test(f.name)) throw new Error('Cần tệp Excel (.xlsx)')
      const XLSX = await import('xlsx')
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' })
      const bang = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[tab] ?? wb.Sheets[wb.SheetNames[0]], { header: 1 })
      if ((await onDoc(f.name, bang)) !== 'giu') dat(false)
    } catch (e) {
      setLoi((e as Error).message)
    } finally { setBan(false) }
  }

  return (
    <Dialog open={mo} onOpenChange={doiMo}>
      <DialogTrigger asChild><Button type="button" variant={phu ? 'outline' : 'default'}>{nut}</Button></DialogTrigger>
      <DialogContent className={rong ? 'sm:max-w-3xl' : undefined}>
        <DialogHeader>
          <DialogTitle>{tieuDe}</DialogTitle>
          <DialogDescription>{moTa}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {!children && <FileDrop onChonTep={chon} accept=".xlsx,.xls" multiple={false} disabled={ban} goiY={ban ? 'Đang đọc tệp…' : 'Một tệp Excel (.xlsx)'} />}
          {loi && <Alert color="danger"><AlertDescription>{loi}</AlertDescription></Alert>}
          {children}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
