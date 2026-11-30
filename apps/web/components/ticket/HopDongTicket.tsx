'use client'

// Đóng ticket (spec quyết định 8–9, CSKH_NGUON=md). Vào nhóm Done mà còn lần lỗi CHƯA XỬ LÝ (không handling, không mốc
// xu_ly / Việc tiếp đã xong — luật MD 20261130115846; hoặc ticket CHƯA có lần lỗi nào → tạo lần 1) → hộp hỏi xử lý từng lần;
// chữ gõ ghi thành MỐC xu_ly của lần đó (dòng thời gian lần lỗi, Task 12) — không ghi đè ô handling cũ.
// Lần chờ / đang xử lý: UI không còn trạng thái từng lần → đóng ticket luôn gửi `dongLan` (RPC chuyển "đã xử lý", Hoàn tác
// trả lại); không hỏi riêng. Không thiếu gì → đóng thẳng (luuTrangThai). Ticket KHÔNG tự đóng: dải gợi ý (GoiYDongTicket).
// Mọi đường đổi trạng thái gọi luuTrangThai(…, dong) với `dong` của useHopDong.
import { useRef, useState } from 'react'
import { themLanLoiMd, themMoc } from '@/app/ticket/lan-loi-md-actions'
import { doiTrangThai, lanKhiDong, type KhiDong, type LanDong, type LanThieu } from '@/app/ticket/trang-thai-actions'
import { luuTrangThai, moLaiTrongPhien, type DongTicket } from '@/app/ticket/_danh-sach/luu-ticket'
import { Alert, AlertActions, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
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
 * ("Đóng ticket" khoá tới khi đủ). Bấm → mỗi lần: (lần chưa có dòng → tạo lần 1) + mốc xu_ly · CSKH · người đang đăng nhập ·
 * lúc bấm; rồi doiTrangThai(…, { dongLan: true }). Bấm lại sau lỗi không tạo trùng lần / mốc. RPC báo thiếu (lần mới chen
 * vào) → đọc lại danh sách ô, hộp ở lại; lỗi khác → câu lỗi trong hộp. Huỷ / Esc → onHuy, không gọi gì. Bọc span chặn
 * click / phím nổi bọt theo cây React (hộp portal nhưng nằm trong dòng bảng / thẻ kanban).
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
  const [xuLy, setXuLy] = useState<Record<string, string>>({})
  const [loi, setLoi] = useState<string | null>(null)
  const xong = useRef<LanDong[] | null>(null)
  // Lượt bấm trước đã tạo lần 1 / đã ghi mốc (lỗi ở bước sau) → bấm lại không tạo trùng; sửa chữ thì ghi mốc mới.
  const daTao = useRef<Record<number, string>>({})
  const daGhi = useRef<Record<string, string>>({})
  const du = lan.every((l) => xuLy[khoa(l)]?.trim())
  const chuaCoLan = lan.some((l) => !l.id)

  const ghiXuLy = async (l: LanThieu) => {
    const noiDung = xuLy[khoa(l)].trim()
    if (daGhi.current[khoa(l)] === noiDung) return { ok: true as const }
    let id = l.id ?? daTao.current[l.lan]
    if (!id) {
      const t = await themLanLoiMd(ma, { customer_said: l.khachBao ?? '', reported_on: l.ngay ?? null, serial: l.serial ?? null })
      if (!t.ok) return t
      id = daTao.current[l.lan] = t.id
    }
    const r = await themMoc({ ma, reportId: id, kieu: 'xu_ly', vai: 'cskh', noiDung, luc: new Date().toISOString() })
    if (r.ok) daGhi.current[khoa(l)] = noiDung
    return r
  }
  const dong = async () => {
    setLoi(null)
    try {
      for (const l of lan) {
        const r = await ghiXuLy(l)
        if (!r.ok) throw new Error(`Lần ${l.lan}: ${r.error}`)
      }
      const r = await doiTrangThai(ma, option.id, { dongLan: true })
      if (!r.ok) {
        if (!laThieuXuLy(r.error)) throw new Error(r.error)
        setLan((await lanKhiDong(ma)).thieu)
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
            : 'Ghi cách xử lý cho các lần lỗi chưa có mốc xử lý trước khi đóng.'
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
