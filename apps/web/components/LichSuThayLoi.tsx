'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { DotsThree } from '@phosphor-icons/react/ssr'
import { suaReplacement, deleteReplacement } from '@/app/actions'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DatePicker } from '@/components/ui/date-picker'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'
import { thongBao } from '@/components/ui/sonner'
import { TheGap } from '@/components/ui/the-gap'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { ngayVNHomNay } from '@/lib/loi/ngayTicket'

export type LanThay = { id: string; filter_code: string; replaced_at: string; note: string | null }

/** Lịch sử thay lõi — sửa/xoá đều qua admin duyệt (admin áp ngay). */
export function LichSuThayLoi({ serial, items }: { serial: string; items: LanThay[] }) {
  const router = useRouter()
  const [hop, setHop] = useState<{ viec: 'sua' | 'xoa'; r: LanThay } | null>(null)
  const [f, setF] = useState({ filter_code: '', replaced_at: '', note: '' })
  const [loi, setLoi] = useState<string | null>(null)
  const mo = (viec: 'sua' | 'xoa', r: LanThay) => {
    setLoi(null)
    setF({ filter_code: r.filter_code, replaced_at: r.replaced_at, note: r.note ?? '' })
    setHop({ viec, r })
  }
  const luu = async () => {
    const r = hop!.viec === 'xoa'
      ? await deleteReplacement(hop!.r.id, serial)
      : await suaReplacement(hop!.r.id, { filter_code: f.filter_code.trim(), replaced_at: f.replaced_at, note: f.note.trim() || undefined })
    if (!r.ok) { setLoi(r.error); throw new Error(r.error) }
    thongBao.xong(!r.applied ? 'Đã gửi chờ quản lý duyệt' : hop!.viec === 'xoa' ? 'Đã xoá lần thay lõi' : 'Đã sửa lần thay lõi')
    router.refresh()
  }
  return (
    <TheGap coDinh ke tieuDe="Lịch sử thay lõi">
      <ItemGroup className="gap-2">
        {items.map((r) => (
          <Item key={r.id} size="sm" variant="outline">
            <ItemContent className="min-w-0">
              <ItemTitle>{r.filter_code}</ItemTitle>
              <ItemDescription className="tabular-nums">{hienNgay(r.replaced_at)}{r.note && ` · ${r.note}`}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon-xs" aria-label={`Thao tác lần thay ${r.filter_code}`}><DotsThree aria-hidden="true" /></Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => mo('sua', r)}>Sửa</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onSelect={() => mo('xoa', r)}>Xoá</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
      {hop && (
        <ConfirmDialog
          open
          onOpenChange={(m) => !m && setHop(null)}
          tieuDe={hop.viec === 'sua' ? 'Sửa lần thay lõi' : `Xoá lần thay ${hop.r.filter_code}?`}
          moTa={hop.viec === 'xoa' ? 'Hạn thay kế tiếp tính lại theo lần thay còn lại.' : undefined}
          nutXacNhan={hop.viec === 'sua' ? 'Lưu' : 'Xoá'}
          pha={hop.viec === 'xoa'}
          color={hop.viec === 'xoa' ? 'danger' : undefined}
          khoaXacNhan={hop.viec === 'sua' && (!f.filter_code.trim() || !f.replaced_at)}
          loi={loi}
          onXacNhan={luu}
        >
          {hop.viec === 'sua' && (
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="ma-loi-thay" required>Mã lõi</FieldLabel>
                <Input id="ma-loi-thay" value={f.filter_code} onChange={(e) => setF({ ...f, filter_code: e.target.value })} />
              </Field>
              <Field>
                <FieldLabel id="ngay-loi-thay" required>Ngày thay</FieldLabel>
                <DatePicker aria-labelledby="ngay-loi-thay" value={f.replaced_at} onValueChange={(v) => setF({ ...f, replaced_at: v ?? '' })} max={ngayVNHomNay()} />
              </Field>
              <Field>
                <FieldLabel htmlFor="gc-loi-thay">Ghi chú</FieldLabel>
                <Input id="gc-loi-thay" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
              </Field>
            </FieldGroup>
          )}
        </ConfirmDialog>
      )}
    </TheGap>
  )
}
