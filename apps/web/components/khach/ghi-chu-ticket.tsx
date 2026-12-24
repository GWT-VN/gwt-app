'use client'

// Ghi chú ticket có tệp: thẻ tệp, form sửa tại chỗ, tải tệp lên. Dùng trong tab Nhật ký của ticket (NhatKyKhach.tsx).
import { useState } from 'react'
import { FileText, VideoCamera, X } from '@phosphor-icons/react/ssr'
import { addTicketNote, updateTicketNote } from '@/app/actions'
import { capLinkTaiLen, themNhatKyKemTep, type TepDaTai } from '@/app/ticket/tep-actions'
import { isoNgay } from '@/bang/ngay'
import {
  Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle, AttachmentTrigger,
} from '@/components/ui/attachment'
import { Button } from '@/components/ui/button'
import { Composer } from '@/components/ui/composer'
import { DatePicker } from '@/components/ui/date-picker'
import { FileViewer, type TepXem } from '@/components/ui/file-viewer'
import { TimeInput } from '@/components/ui/time-input'
import { ghepIso, tachIso } from '@/lib/gio'
import { docKichThuoc, kieuTep, type TepNhatKy } from '@/lib/loi/tepNhatKy'
import type { GhiChuTicket } from './ho-so-nguon'

/** Ghi một dòng nhật ký; có tệp → trình duyệt tải thẳng lên kho (link ký sẵn) rồi mới ghi. Lỗi → câu lỗi, null = xong. */
export async function ghiNhatKy(ma: string, noiDung: string, khi: string, teps: File[], bao: (tienDo: string) => void): Promise<string | null> {
  if (!teps.length) {
    const r = await addTicketNote(ma, noiDung, khi)
    return r.ok ? null : r.error
  }
  const vao = teps.map((f) => ({ ten: f.name, loai: f.type, kich_thuoc: f.size }))
  const cap = await capLinkTaiLen(ma, vao)
  if (!cap.ok) return cap.error
  const xong: TepDaTai[] = []
  for (const [i, { duong_dan, url }] of cap.links.entries()) {
    bao(`Đang tải tệp ${i + 1}/${teps.length}…`)
    const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': teps[i].type }, body: teps[i] }).catch(() => null)
    if (!r?.ok) return `Tải "${teps[i].name}" chưa xong. Kiểm tra mạng rồi gửi lại.`
    xong.push({ ...vao[i], duong_dan })
  }
  bao('Đang lưu…')
  const r = await themNhatKyKemTep(ma, noiDung, khi, xong)
  return r.ok ? null : r.error
}

/** Ngày + giờ của ghi chú (không quá hôm nay). */
export function ThoiDiem({ ngay, gio, onNgay, onGio }: {
  ngay: string | null; gio: string | null; onNgay: (v: string | null) => void; onGio: (v: string | null) => void
}) {
  return (
    <div className="flex items-center gap-2 border-none border-current">
      <div className="min-w-0 flex-1 border-none border-current">
        <DatePicker value={ngay} onValueChange={onNgay} max={isoNgay(new Date())} placeholder="dd/mm/yyyy" aria-label="Ngày của ghi chú" />
      </div>
      <div className="w-28 shrink-0 border-none border-current">
        <TimeInput value={gio} onValueChange={onGio} aria-label="Giờ của ghi chú" />
      </div>
    </div>
  )
}

/** Tệp của một ghi chú: ảnh = ô xem trước, video / PDF = thẻ tên + cỡ; bấm mở khung xem trong app, chuyển qua lại giữa các tệp của ghi chú. `onXoa` → nút bỏ từng tệp. */
export function DsTep({ ds, onXoa }: { ds: TepNhatKy[]; onXoa?: (t: TepNhatKy) => void }) {
  const [mo, setMo] = useState<string | null>(null)
  return (
    <div className="flex flex-wrap items-start gap-2 border-none border-current">
      {ds.map((t) => {
        const kieu = kieuTep(t.loai)
        const anh = kieu === 'anh' && t.url
        return (
          <Attachment key={t.id} size={anh ? 'default' : 'sm'} orientation={anh ? 'vertical' : 'horizontal'}>
            <AttachmentMedia variant={anh ? 'image' : 'icon'}>
              {anh ? (
                // eslint-disable-next-line @next/next/no-img-element -- link ký sẵn của kho, hết hạn sau 1 giờ: không qua next/image
                <img src={anh} alt={t.ten} loading="lazy" />
              ) : kieu === 'video' ? <VideoCamera aria-hidden="true" /> : <FileText aria-hidden="true" />}
            </AttachmentMedia>
            {!anh && (
              <AttachmentContent>
                <AttachmentTitle>{t.ten}</AttachmentTitle>
                <AttachmentDescription>{t.url ? docKichThuoc(t.kich_thuoc) : 'Không mở được tệp'}</AttachmentDescription>
              </AttachmentContent>
            )}
            {t.url && (
              <AttachmentTrigger aria-haspopup="dialog" aria-label={`Xem ${t.ten}`} title={t.ten} onClick={() => setMo(t.id)} />
            )}
            {onXoa && (
              <AttachmentActions>
                <AttachmentAction variant={anh ? 'secondary' : 'ghost'} aria-label={`Xoá tệp ${t.ten}`} onClick={() => onXoa(t)}>
                  <X aria-hidden="true" />
                </AttachmentAction>
              </AttachmentActions>
            )}
          </Attachment>
        )
      })}
      <FileViewer teps={ds.filter((t): t is TepNhatKy & TepXem => !!t.url)} mo={mo} onMo={setMo} />
    </div>
  )
}

/** Sửa nội dung + thời điểm của ghi chú ngay tại dòng; tệp chỉ bỏ được (thêm tệp = ghi chú mới). */
export function SuaGhiChu({ g, onXong, onHuy, onXoaTep }: {
  g: GhiChuTicket; onXong: () => Promise<void>; onHuy: () => void; onXoaTep: (t: TepNhatKy) => void
}) {
  const cu = tachIso(g.luc)
  const [ngay, setNgay] = useState<string | null>(cu.ngay)
  const [gio, setGio] = useState<string | null>(cu.gio)
  const [loi, setLoi] = useState<string>()
  const gui = async (noi_dung: string) => {
    const doiGio = !!ngay && (ngay !== cu.ngay || gio !== cu.gio)
    const r = await updateTicketNote(g.id, g.ticketCode, { noi_dung, ...(doiGio ? { khi: ghepIso(ngay, gio) } : {}) })
    if (!r.ok) {
      setLoi(r.error)
      throw new Error(r.error)
    }
    await onXong()
  }
  return (
    <div className="flex flex-col gap-2 border-none border-current whitespace-normal">
      <Composer tep={false} autoFocus aria-label="Sửa ghi chú" defaultValue={g.noiDung} loi={loi} onGui={gui} />
      <ThoiDiem ngay={ngay} gio={gio} onNgay={setNgay} onGio={setGio} />
      {!!g.tep?.length && <DsTep ds={g.tep} onXoa={onXoaTep} />}
      <Button variant="ghost" size="sm" className="-ml-(--control-gutter-sm) self-start" onClick={onHuy}>Huỷ sửa</Button>
    </div>
  )
}
