'use client'

import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { Fragment, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, DotsThree } from '@phosphor-icons/react/ssr'
import {
  doiMayChoKhach, doiKhachMay, doiSerialMay, xoaMayDaLap,
  lapMayChoKhach, suaSuKien, xoaSuKien, serialsTheoMay, type SuDungSerial, type TrangThai,
} from '@/app/actions'
import { DoiTrangThaiKho } from '@/components/DoiTrangThaiKho'
import { KhachPicker } from '@/components/KhachPicker'
import { Button } from '@/components/ui/button'
import { Checkbox, ChoiceLabel } from '@/components/ui/checkbox'
import { Combobox } from '@/components/ui/combobox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DatePicker } from '@/components/ui/date-picker'
import { timelineList } from '@/components/ui/detail-styles'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { thongBao } from '@/components/ui/sonner'
import { Textarea } from '@/components/ui/textarea'
import { TimelineDay, TimelineItem } from '@/components/ui/timeline'
import type { MucChon } from '@/bang/OChonGoiY'

/** Sự kiện do bot kho (Bắp, kênh Discord kho) ghi — không đổi trạng thái máy, chỉ là lịch sử. */
const SU_KIEN_BOT_KHO: Record<string, string> = { kho_nhap: 'Nhập kho (bot kho)', kho_xuat: 'Xuất kho (bot kho)', tinh_trang: 'Ghi tình trạng (bot kho)' }

type KetQua = { ok: true; applied?: boolean; ma_moi?: string } | { ok: false; error: string }
type Hop = 'lap' | 'doi_may' | 'doi_serial' | 'doi_khach' | 'go' | { sua: SuDungSerial } | { xoa: SuDungSerial }
const homNay = ngayVNHomNay
/** dd/mm/yyyy theo giờ VN của một mốc ISO — nhãn ngày của nhật ký (TimelineItem chỉ hiện giờ). */
const ngayVN = (iso: string) => {
  const d = new Date(Date.parse(iso) + 7 * 3600_000).toISOString()
  return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`
}

/**
 * MỘT chỗ quản lý máy (CEO 15/12: dựng lại bằng component DS — chip trạng thái + nút + hộp thoại, bỏ panel/ô trần):
 *  · Hàng đầu: chip trạng thái kho (máy ở kho + quyền kho → bấm chip đổi, hộp hỏi mô tả — DoiTrangThaiKho) + nút thao tác.
 *  · Máy ở khách: Đổi máy / Sửa serial / Đổi khách / Gỡ khỏi khách — tách theo ĐÚNG quyền phía sau
 *    (doiMayChoKhach: cs.may.lap_thu_doi; doiSerialMay/doiKhachMay/xoaMayDaLap: cs.khach.xin_xoa).
 *  · Máy ở kho: Lắp cho khách (tuỳ chọn kích BH).
 *  · Nhật ký vòng đời = Timeline DS (nhãn ngày + mục); quyền kho sửa / xoá từng dòng qua menu ⋯.
 */
export function QuanLyMay({
  trangThai, dangLap, choLapThuDoi, choSuaKhach, ...p
}: ThamSo & {
  trangThai: string | null; dangLap: boolean
  /** Đổi máy cho khách (thu hồi/lắp thay) — cs.may.lap_thu_doi */
  choLapThuDoi: boolean
  /** Sửa serial gõ nhầm · đổi khách · gỡ khỏi khách — cs.khach.xin_xoa */
  choSuaKhach: boolean
}) {
  const { mo, hop, nhatKy } = useQuanLyMay(p)
  const nut = (h: 'lap' | 'doi_may' | 'doi_serial' | 'doi_khach' | 'go', chu: string, bien: 'secondary' | 'ghost' = 'secondary') => (
    <Button size="sm" variant={bien} onClick={() => mo(h)}>{chu}</Button>
  )
  return (
    <div className="flex flex-col gap-4 border-none border-current">
      <div className="flex flex-wrap items-center gap-2 border-none border-current">
        <DoiTrangThaiKho serial={p.serial} trangThai={trangThai} choDoiTrangThai={p.choKhoSerial && !dangLap} ds={p.ds} />
        {!dangLap && p.choKhoSerial && nut('lap', 'Lắp cho khách')}
        {dangLap && choLapThuDoi && nut('doi_may', 'Đổi máy (máy lỗi)')}
        {dangLap && choSuaKhach && (
          <>
            {nut('doi_serial', 'Sửa serial gõ nhầm')}
            {nut('doi_khach', 'Đổi khách')}
            {nut('go', 'Gỡ khỏi khách', 'ghost')}
          </>
        )}
      </div>
      {hop}
      {nhatKy}
    </div>
  )
}

type ThamSo = {
  serial: string; internalCode: string | null; suKien: SuDungSerial[]
  /** Đổi trạng thái kho + sửa ngày sự kiện vòng đời — cs.serial.kho */
  choKhoSerial: boolean
  ds: TrangThai[]
}

/** Hộp thoại + nhật ký vòng đời của MỘT máy, bên gọi tự đặt chỗ (trang máy: nút ở thẻ Thông tin, nhật ký ở cột trái — CEO 25/12). */
export function useQuanLyMay({ serial, internalCode, suKien, choKhoSerial, ds }: ThamSo) {
  const router = useRouter()
  const [hop, setHop] = useState<Hop | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [dsSerial, setDsSerial] = useState<MucChon[]>([])
  const [serialMoi, setSerialMoi] = useState<string | null>(null)
  const [khachId, setKhachId] = useState<string | null>(null)
  const [ngay, setNgay] = useState<string | null>(null)
  const [ghiChu, setGhiChu] = useState('')
  const [kichBH, setKichBH] = useState(false)
  const [den, setDen] = useState<string | null>(null)

  const mapTT = new Map(ds.map((t) => [t.code, t]))
  const nhan = (code: string | null | undefined) => (code ? mapTT.get(code)?.nhan ?? code : null)

  function mo(h: Hop) {
    setLoi(null); setSerialMoi(null); setKhachId(null); setGhiChu(''); setKichBH(false)
    setNgay(h === 'lap' ? homNay() : typeof h === 'object' && 'sua' in h ? h.sua.luc.slice(0, 10) : null)
    setDen(typeof h === 'object' && 'sua' in h ? h.sua.den_trang_thai : null)
    if (typeof h === 'object' && 'sua' in h) setGhiChu(h.sua.ghi_chu ?? '')
    if ((h === 'doi_may' || h === 'doi_serial') && internalCode)
      serialsTheoMay(internalCode).then((r) => setDsSerial(r.filter((s) => s.serial !== serial).map((s) => ({ gt: s.serial, nhan: s.serial }))))
    setHop(h)
  }
  /** Chạy thao tác của hộp: lỗi → câu lỗi trong hộp, hộp ở lại (ném); xong → toast + làm mới trang. */
  const chay = (okChu: string, fn: () => Promise<KetQua>) => async () => {
    setLoi(null)
    const r = await fn()
    if (!r.ok) { setLoi(r.error); throw new Error(r.error) }
    thongBao.xong('applied' in r && r.applied === false ? `${serial}: đã gửi chờ quản lý duyệt.` : `${serial}: ${okChu}`)
    router.refresh()
  }

  const oSerial = (id: string) => (
    <Field>
      <FieldLabel id={id} required>Serial mới</FieldLabel>
      <Combobox aria-labelledby={id} value={serialMoi} onValueChange={setSerialMoi} options={dsSerial}
        placeholder="Chọn serial…" searchPlaceholder="Gõ serial để tìm (tồn kho, cùng loại)…" />
    </Field>
  )
  const hopChung = (p: { tieuDe: string; moTa?: ReactNode; nutXacNhan: string; khoa?: boolean; pha?: boolean; onXacNhan: () => Promise<void>; children?: ReactNode }) => (
    <ConfirmDialog open onOpenChange={(m) => !m && setHop(null)} tieuDe={p.tieuDe} moTa={p.moTa} nutXacNhan={p.nutXacNhan}
      khoaXacNhan={p.khoa} pha={p.pha} color={p.pha ? 'danger' : undefined} loi={loi} onXacNhan={p.onXacNhan}>
      {p.children && <FieldGroup>{p.children}</FieldGroup>}
    </ConfirmDialog>
  )

  const hopThoai = (
    <>
      {hop === 'lap' && hopChung({
        tieuDe: `Lắp ${serial} cho khách`,
        moTa: 'Máy thành Đã lắp, hiện ở Máy đã lắp. Bỏ tick bảo hành cho ca lắp nội bộ.',
        nutXacNhan: 'Lắp', khoa: !khachId || !ngay,
        onXacNhan: chay(kichBH ? 'đã lắp + kích hoạt bảo hành.' : 'đã lắp (không bảo hành).', () => lapMayChoKhach(serial, khachId!, ngay!, kichBH, ghiChu || undefined)),
        children: (
          <>
            <Field>
              <FieldLabel required>Khách</FieldLabel>
              <KhachPicker onPick={(id) => setKhachId(id)} onClear={() => setKhachId(null)} />
            </Field>
            <Field>
              <FieldLabel id={`ngay-lap-${serial}`} required>Ngày lắp</FieldLabel>
              <DatePicker aria-labelledby={`ngay-lap-${serial}`} value={ngay} onValueChange={setNgay} max={homNay()} />
            </Field>
            <ChoiceLabel>
              <Checkbox checked={kichBH} onCheckedChange={(v) => setKichBH(v === true)} />
              Kích hoạt bảo hành
            </ChoiceLabel>
            <Field>
              <FieldLabel htmlFor={`gc-lap-${serial}`}>Ghi chú</FieldLabel>
              <Textarea id={`gc-lap-${serial}`} rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />
            </Field>
          </>
        ),
      })}
      {hop === 'doi_may' && hopChung({
        tieuDe: `Đổi máy ${serial} cho khách`,
        moTa: 'Máy này về Thu hồi bảo hành; máy mới nối tiếp bảo hành + khách cũ.',
        nutXacNhan: 'Đổi máy', khoa: !serialMoi,
        onXacNhan: chay(`đã đổi sang ${serialMoi}.`, () => doiMayChoKhach(serial, serialMoi!, ghiChu || undefined)),
        children: (
          <>
            {oSerial(`sr-doi-${serial}`)}
            <Field>
              <FieldLabel htmlFor={`ld-doi-${serial}`}>Lý do</FieldLabel>
              <Textarea id={`ld-doi-${serial}`} rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />
            </Field>
          </>
        ),
      })}
      {hop === 'doi_serial' && hopChung({
        tieuDe: `Sửa serial ${serial}`,
        moTa: 'Chỉ sửa serial gõ sai, giữ khách + bảo hành: serial cũ về Tồn kho, serial đúng thành Đã lắp.',
        nutXacNhan: 'Sửa serial', khoa: !serialMoi,
        onXacNhan: chay(`đã sửa thành ${serialMoi}.`, () => doiSerialMay(serial, serialMoi!)),
        children: oSerial(`sr-sua-${serial}`),
      })}
      {hop === 'doi_khach' && hopChung({
        tieuDe: `Đổi khách của ${serial}`,
        moTa: 'Cùng serial, gắn sang khách khác. Gửi quản lý duyệt.',
        nutXacNhan: 'Gửi đổi khách', khoa: !khachId,
        onXacNhan: chay('đã đổi khách.', () => doiKhachMay(serial, khachId!)),
        children: (
          <Field>
            <FieldLabel required>Khách mới</FieldLabel>
            <KhachPicker onPick={(id) => setKhachId(id)} onClear={() => setKhachId(null)} />
          </Field>
        ),
      })}
      {hop === 'go' && hopChung({
        tieuDe: `Gỡ ${serial} khỏi khách?`,
        moTa: 'Chỉ bỏ gán khách (không xoá khách): serial về Tồn kho, gỡ bảo hành + lịch lõi của máy này.',
        nutXacNhan: 'Gỡ về kho', pha: true,
        onXacNhan: chay('đã gỡ về kho.', () => xoaMayDaLap(serial)),
      })}
      {typeof hop === 'object' && hop && 'sua' in hop && hopChung({
        tieuDe: 'Sửa dòng nhật ký',
        nutXacNhan: 'Lưu', khoa: !ngay,
        onXacNhan: chay('đã sửa nhật ký.', () => suaSuKien(hop.sua.id, ngay!, ghiChu, den || undefined)),
        children: (
          <>
            <Field>
              <FieldLabel id={`tt-sua-${hop.sua.id}`}>Trạng thái</FieldLabel>
              <Combobox aria-labelledby={`tt-sua-${hop.sua.id}`} value={den} onValueChange={setDen}
                options={ds.filter((t) => t.hoat_dong).map((t) => ({ gt: t.code, nhan: t.nhan }))} placeholder="Giữ trạng thái" />
            </Field>
            <Field>
              <FieldLabel id={`ngay-sua-${hop.sua.id}`} required>Ngày</FieldLabel>
              <DatePicker aria-labelledby={`ngay-sua-${hop.sua.id}`} value={ngay} onValueChange={setNgay} max={homNay()} />
            </Field>
            <Field>
              <FieldLabel htmlFor={`gc-sua-${hop.sua.id}`}>Mô tả</FieldLabel>
              <Textarea id={`gc-sua-${hop.sua.id}`} rows={2} value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />
            </Field>
          </>
        ),
      })}
      {typeof hop === 'object' && hop && 'xoa' in hop && hopChung({
        tieuDe: 'Xoá dòng nhật ký này?',
        moTa: 'Trạng thái hiện tại của máy sẽ tính lại theo dòng mới nhất còn lại.',
        nutXacNhan: 'Xoá', pha: true,
        onXacNhan: chay('đã xoá dòng nhật ký.', () => xoaSuKien(hop.xoa.id)),
      })}

    </>
  )
  const nhatKy = suKien.length > 0 ? (
        <ol className={timelineList} aria-label={`Nhật ký vòng đời ${serial}`}>
          {suKien.map((s, i) => {
            const tieuDe = nhan(s.den_trang_thai) ?? SU_KIEN_BOT_KHO[s.su_kien] ?? s.su_kien
            // Tiêu đề đã là trạng thái mới → dòng phụ chỉ cần "từ <cũ>" (ít chữ).
            const tu = s.tu_trang_thai && s.den_trang_thai ? `từ ${nhan(s.tu_trang_thai)}` : null
            const ngayMoi = i === 0 || ngayVN(suKien[i - 1].luc) !== ngayVN(s.luc)
            return (
              <Fragment key={s.id}>
                {ngayMoi && <TimelineDay>{ngayVN(s.luc)}</TimelineDay>}
                <TimelineItem ai={tieuDe} loai={[tu, s.boi].filter(Boolean).join(' · ')} luc={s.luc} icon={<ArrowRight />}>
                  {(s.ghi_chu || choKhoSerial) && (
                    <div className="flex items-start gap-2 border-none border-current">
                      <p className="m-0 min-w-0 flex-1 whitespace-pre-line">{s.ghi_chu}</p>
                      {/* DS THIẾU khe thao tác của TimelineItem (như NhatKyKhach) → menu ⋯ trong khung, toả ra ngoài bằng âm lề. */}
                      {choKhoSerial && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-xs" className="-my-0.5 -mr-1.5" aria-label={`Thao tác dòng ${tieuDe}`}>
                              <DotsThree />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => mo({ sua: s })}>Sửa</DropdownMenuItem>
                            <DropdownMenuItem variant="destructive" onSelect={() => mo({ xoa: s })}>Xoá</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  )}
                </TimelineItem>
              </Fragment>
            )
          })}
        </ol>
      ) : (
        <EmptyState size="sm" tieuDe="Chưa có nhật ký" moTa="Lắp máy, đổi trạng thái hay thu hồi sẽ ghi vào đây." />
      )
  return { mo, hop: hopThoai, nhatKy }
}
