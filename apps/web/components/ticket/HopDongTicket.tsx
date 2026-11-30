'use client'

// Đóng ticket (spec quyết định 8–9, CSKH_NGUON=md): vào nhóm Done mà còn lần lỗi chưa ghi "Cách xử lý" → hộp hỏi xử lý
// từng lần (ghi vào ô xử lý của lần lỗi — một chỗ sự thật) + tick "Đóng luôn các lần lỗi còn mở". Ticket KHÔNG tự đóng:
// mọi lần đã xử lý → dải gợi ý đóng (GoiYDongTicket). Mọi đường đổi trạng thái gọi luuTrangThai(…, moHop) của useHopDong.
import { useRef, useState } from 'react'
import { suaLanLoiMd } from '@/app/ticket/lan-loi-md-actions'
import { doiTrangThai, type LanThieu } from '@/app/ticket/trang-thai-actions'
import { luuTrangThai, type MoHopDong } from '@/app/ticket/_danh-sach/luu-ticket'
import { Alert, AlertActions, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox, ChoiceLabel } from '@/components/ui/checkbox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { thongBao } from '@/components/ui/sonner'
import { Textarea } from '@/components/ui/textarea'
import { GIOI_HAN_LAN_LOI } from '@/lib/loi/lanLoi'
import { trangThaiHieuLuc, type OptionTT } from '@/lib/tuy-bien/trang-thai'

const chuLoi = (e: unknown) => (e instanceof Error && e.message ? e.message : 'Không thực hiện được — thử lại.')
export const laHuy = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'

/**
 * Hộp đóng ticket — ConfirmDialog DS (việc không lùi: ghi xử lý + đóng). "Đóng ticket" khoá tới khi mọi ô có chữ; bấm →
 * ghi xử lý từng lần (suaLanLoiMd) rồi doiTrangThai(…, { dongLan }); lỗi → hộp ở lại, hiện câu lỗi. Huỷ / Esc → onHuy,
 * không gọi gì. Bọc span chặn click / phím nổi bọt theo cây React (hộp portal nhưng nằm trong dòng bảng / thẻ kanban).
 */
export function HopDongTicket({
  ma,
  option,
  lanThieu,
  onXong,
  onHuy,
}: {
  ma: string
  option: OptionTT
  lanThieu: LanThieu[]
  onXong(): void
  onHuy(): void
}) {
  const [xuLy, setXuLy] = useState<Record<string, string>>({})
  const [dongLan, setDongLan] = useState(true)
  const [loi, setLoi] = useState<string | null>(null)
  const xong = useRef(false)
  const du = lanThieu.every((l) => xuLy[l.id]?.trim())
  const dong = async () => {
    setLoi(null)
    try {
      for (const l of lanThieu) {
        const r = await suaLanLoiMd(l.id, ma, { handling: xuLy[l.id].trim() })
        if (!r.ok) throw new Error(`Lần ${l.lan}: ${r.error}`)
      }
      const r = await doiTrangThai(ma, option.id, { dongLan })
      if (!r.ok) throw new Error(r.error)
    } catch (e) {
      setLoi(chuLoi(e))
      throw e
    }
    xong.current = true
  }
  return (
    <span className="contents" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <ConfirmDialog
        open
        onOpenChange={(mo) => {
          if (!mo) (xong.current ? onXong : onHuy)()
        }}
        tieuDe={`Đóng ticket ${ma} — ${option.nhan}?`}
        moTa="Ghi cách xử lý cho các lần lỗi còn trống trước khi đóng."
        nutXacNhan="Đóng ticket"
        khoaXacNhan={!du}
        loi={loi}
        onXacNhan={dong}
      >
        <FieldGroup>
          {lanThieu.map((l, i) => (
            <Field key={l.id}>
              <FieldLabel htmlFor={`xu-ly-${l.id}`} required>
                Cách xử lý lần {l.lan}
              </FieldLabel>
              {l.khachBao && <FieldDescription id={`khach-${l.id}`}>Khách báo: {l.khachBao}</FieldDescription>}
              <Textarea
                id={`xu-ly-${l.id}`}
                rows={2}
                required
                maxLength={GIOI_HAN_LAN_LOI}
                value={xuLy[l.id] ?? ''}
                onChange={(e) => setXuLy((m) => ({ ...m, [l.id]: e.target.value }))}
                aria-describedby={l.khachBao ? `khach-${l.id}` : undefined}
                data-autofocus={i === 0 ? true : undefined}
              />
            </Field>
          ))}
          <ChoiceLabel>
            <Checkbox checked={dongLan} onCheckedChange={(v) => setDongLan(v === true)} />
            Đóng luôn các lần lỗi còn mở
          </ChoiceLabel>
        </FieldGroup>
      </ConfirmDialog>
    </span>
  )
}

/** `moHop` cho luuTrangThai + phần tử hộp để render (null khi đóng). Promise của moHop xong khi hộp đóng: true = đã đóng. */
export function useHopDong() {
  const [hoi, setHoi] = useState<{ ma: string; o: OptionTT; lanThieu: LanThieu[]; tra(v: boolean): void } | null>(null)
  const moHop: MoHopDong = (ma, o, lanThieu) => new Promise((tra) => setHoi({ ma, o, lanThieu, tra }))
  const ket = (v: boolean) => {
    hoi?.tra(v)
    setHoi(null)
  }
  const hop = hoi && (
    <HopDongTicket ma={hoi.ma} option={hoi.o} lanThieu={hoi.lanThieu} onXong={() => ket(true)} onHuy={() => ket(false)} />
  )
  return { moHop, hop }
}

/** Dải gợi ý đóng ở trang chi tiết (bên gọi đã kiểm goiYDong): "Đóng ticket" = mặc định nhóm Done, qua cùng kiểm xử lý. */
export function GoiYDongTicket({ ma, ds }: { ma: string; ds: readonly OptionTT[] }) {
  const { moHop, hop } = useHopDong()
  const [dang, setDang] = useState(false)
  const o = trangThaiHieuLuc('Done', null, ds)
  const dong = async () => {
    setDang(true)
    try {
      await luuTrangThai(ma, o, moHop)
      thongBao.xong(`${ma} → ${o.nhan}`)
    } catch (e) {
      if (!laHuy(e)) thongBao.loi(`${ma}: chưa đóng được — ${chuLoi(e)}`)
    } finally {
      setDang(false)
    }
  }
  return (
    <Alert color="success">
      <AlertTitle>Mọi lần lỗi đã xử lý — đóng ticket?</AlertTitle>
      <AlertDescription>Ticket không tự đóng. Kiểm lại với khách rồi bấm đóng.</AlertDescription>
      <AlertActions>
        <Button variant="outline" size="sm" loading={dang} onClick={dong}>
          Đóng ticket
        </Button>
      </AlertActions>
      {hop}
    </Alert>
  )
}
