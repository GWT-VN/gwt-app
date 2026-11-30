'use client'

// Đóng ticket (spec quyết định 8–9, CSKH_NGUON=md). Vào nhóm Done mà:
// - còn lần lỗi chưa ghi "Cách xử lý" (hoặc ticket CHƯA có lần lỗi nào → tạo lần 1) → hộp hỏi xử lý từng lần (ghi vào ô xử
//   lý của lần lỗi — một chỗ sự thật);
// - còn lần chờ / đang xử lý → hỏi "Đóng luôn N lần lỗi còn mở" (chỉ xác nhận khi không thiếu xử lý).
// Không có gì phải hỏi → đóng thẳng. Ticket KHÔNG tự đóng: mọi lần đã xử lý → dải gợi ý đóng (GoiYDongTicket).
// Mọi đường đổi trạng thái gọi luuTrangThai(…, dong) với `dong` của useHopDong.
import { useRef, useState } from 'react'
import { suaLanLoiMd, themLanLoiMd } from '@/app/ticket/lan-loi-md-actions'
import { doiTrangThai, lanKhiDong, type KhiDong, type LanDong, type LanThieu } from '@/app/ticket/trang-thai-actions'
import { luuTrangThai, moLaiTrongPhien, type DongTicket } from '@/app/ticket/_danh-sach/luu-ticket'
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
/** Câu P0001 của RPC khi thiếu xử lý — gặp lúc bấm Đóng nghĩa là có lần lỗi mới chen vào: đọc lại danh sách ô. */
const laThieuXuLy = (chu: string) => chu.startsWith('Còn lần lỗi chưa ghi xử lý') || chu.startsWith('Chưa có lần lỗi nào')
const khoa = (l: LanThieu) => l.id ?? `moi-${l.lan}`

/**
 * Hộp đóng ticket — ConfirmDialog DS (việc không lùi: ghi xử lý + đóng). Ô "Cách xử lý" bắt buộc cho mỗi lần thiếu
 * ("Đóng ticket" khoá tới khi đủ); ô tick "Đóng luôn N lần lỗi còn mở" chỉ khi còn lần chờ / đang xử lý. Bấm → ghi xử lý
 * (lần chưa có dòng → tạo lần 1 trạng thái "đã xử lý") rồi doiTrangThai(…, { dongLan }); RPC báo thiếu (lần mới chen vào)
 * → đọc lại danh sách ô, hộp ở lại; lỗi khác → câu lỗi trong hộp. Huỷ / Esc → onHuy, không gọi gì. Bọc span chặn click /
 * phím nổi bọt theo cây React (hộp portal nhưng nằm trong dòng bảng / thẻ kanban).
 */
export function HopDongTicket({
  ma,
  option,
  kd,
  onXong,
  onHuy,
}: {
  ma: string
  option: OptionTT
  kd: KhiDong
  onXong(lanDong: LanDong[]): void
  onHuy(): void
}) {
  const [lan, setLan] = useState(kd.thieu)
  const [conMo, setConMo] = useState(kd.conMo)
  const [xuLy, setXuLy] = useState<Record<string, string>>({})
  const [dongLan, setDongLan] = useState(true)
  const [loi, setLoi] = useState<string | null>(null)
  const xong = useRef<LanDong[] | null>(null)
  // Lần 1 đã tạo ở lượt bấm trước (lỗi ở bước sau) → bấm lại chỉ sửa, không tạo trùng.
  const daTao = useRef<Record<number, string>>({})
  const du = lan.every((l) => xuLy[khoa(l)]?.trim())
  const chuaCoLan = lan.some((l) => !l.id)

  const ghiXuLy = async (l: LanThieu) => {
    const handling = xuLy[khoa(l)].trim()
    if (l.id) return suaLanLoiMd(l.id, ma, { handling })
    let id = daTao.current[l.lan]
    if (!id) {
      const t = await themLanLoiMd(ma, { customer_said: l.khachBao ?? '', reported_on: l.ngay ?? null, serial: l.serial ?? null })
      if (!t.ok) return t
      id = daTao.current[l.lan] = t.id
    }
    return suaLanLoiMd(id, ma, { handling, status: 'da_xu_ly' })
  }
  const dong = async () => {
    setLoi(null)
    try {
      for (const l of lan) {
        const r = await ghiXuLy(l)
        if (!r.ok) throw new Error(`Lần ${l.lan}: ${r.error}`)
      }
      const r = await doiTrangThai(ma, option.id, { dongLan: conMo > 0 && dongLan })
      if (!r.ok) {
        if (!laThieuXuLy(r.error)) throw new Error(r.error)
        const moi = await lanKhiDong(ma)
        setLan(moi.thieu)
        setConMo(moi.conMo)
        throw new Error('Vừa có lần lỗi mới chưa ghi xử lý — ghi tiếp rồi bấm Đóng ticket.')
      }
      xong.current = r.lanDong ?? []
    } catch (e) {
      setLoi(chuLoi(e))
      throw e
    }
  }
  return (
    <span className="contents" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <ConfirmDialog
        open
        onOpenChange={(mo) => {
          if (mo) return
          if (xong.current) onXong(xong.current)
          else onHuy()
        }}
        tieuDe={`Đóng ticket ${ma} — ${option.nhan}?`}
        moTa={
          chuaCoLan
            ? 'Ticket chưa có lần lỗi nào — ghi cách xử lý lần 1 trước khi đóng.'
            : lan.length
              ? 'Ghi cách xử lý cho các lần lỗi còn trống trước khi đóng.'
              : `Còn ${conMo} lần lỗi chưa chuyển "Đã xử lý".`
        }
        nutXacNhan="Đóng ticket"
        khoaXacNhan={!du}
        loi={loi}
        onXacNhan={dong}
      >
        <FieldGroup>
          {lan.map((l, i) => (
            <Field key={khoa(l)}>
              <FieldLabel htmlFor={`xu-ly-${khoa(l)}`} required>
                Cách xử lý lần {l.lan}
              </FieldLabel>
              {l.khachBao && <FieldDescription id={`khach-${khoa(l)}`}>Khách báo: {l.khachBao}</FieldDescription>}
              <Textarea
                id={`xu-ly-${khoa(l)}`}
                rows={2}
                required
                maxLength={GIOI_HAN_LAN_LOI}
                value={xuLy[khoa(l)] ?? ''}
                onChange={(e) => setXuLy((m) => ({ ...m, [khoa(l)]: e.target.value }))}
                aria-describedby={l.khachBao ? `khach-${khoa(l)}` : undefined}
                data-autofocus={i === 0 ? true : undefined}
              />
            </Field>
          ))}
          {conMo > 0 && (
            <ChoiceLabel>
              <Checkbox checked={dongLan} onCheckedChange={(v) => setDongLan(v === true)} />
              Đóng luôn {conMo} lần lỗi còn mở
            </ChoiceLabel>
          )}
        </FieldGroup>
      </ConfirmDialog>
    </span>
  )
}

/**
 * `dong` cho luuTrangThai (mở hộp + nhớ lần vừa đóng để Hoàn tác trả lại) và phần tử hộp để render (null khi đóng).
 * Promise của `dong.mo` xong khi hộp đóng: mảng lần vừa đóng = đã đóng ticket, false = huỷ.
 */
export function useHopDong() {
  const [hoi, setHoi] = useState<{ ma: string; o: OptionTT; kd: KhiDong; tra(v: LanDong[] | false): void } | null>(null)
  const [dong] = useState<DongTicket>(() => ({
    mo: (ma, o, kd) => new Promise((tra) => setHoi({ ma, o, kd, tra })),
    daDong: new Map(),
  }))
  const ket = (v: LanDong[] | false) => {
    hoi?.tra(v)
    setHoi(null)
  }
  const hop = hoi && (
    <HopDongTicket ma={hoi.ma} option={hoi.o} kd={hoi.kd} onXong={(d) => ket(d)} onHuy={() => ket(false)} />
  )
  return { dong, hop }
}

/**
 * Dải gợi ý đóng ở trang chi tiết (bên gọi đã kiểm goiYDong): "Đóng ticket" = mặc định nhóm Done, qua cùng kiểm xử lý.
 * Ticket người dùng vừa mở lại trong phiên này (moLaiTrongPhien) → không hiện tới khi tải lại trang.
 */
export function GoiYDongTicket({ ma, ds }: { ma: string; ds: readonly OptionTT[] }) {
  const { dong, hop } = useHopDong()
  const [dang, setDang] = useState(false)
  if (moLaiTrongPhien.has(ma)) return null
  const o = trangThaiHieuLuc('Done', null, ds)
  const bam = async () => {
    setDang(true)
    try {
      await luuTrangThai(ma, o, dong)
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
        <Button variant="outline" size="sm" loading={dang} onClick={bam}>
          Đóng ticket
        </Button>
      </AlertActions>
      {hop}
    </Alert>
  )
}
