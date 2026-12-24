'use client'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, X } from '@phosphor-icons/react/ssr'
import {
  addContact,
  deleteContact,
  suaDiaChiKhachAction,
  suaLienHe,
  themDiaChiKhach,
  updateCustomer,
  xoaDiaChiKhach,
} from '@/app/actions'
import { datDiaChiMacDinh, datSdtMacDinh } from '@/app/khach/[id]/sdt-actions'
import { ChonTinh } from '@/components/ChonTinh'
import { DuongVe, MaBanGhi, MucGiua } from '@/components/khung/DuongVe'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox, ChoiceLabel } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { FormGrid, FormSection } from '@/components/ui/form-layout'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { thongBao } from '@/components/ui/sonner'
import { NHAN_LOAI_DIA_CHI } from '@/lib/danhSach'
import { canhBaoSdt } from '@/lib/sdt'
import { XoaKhach } from './XoaKhach'
import { luuThongTinKhac, type ThongTinKhac } from '@/app/khach/[id]/thong-tin-khac-actions'
import type { DiaChiHoSo, KhachHoSo, LienHeHoSo } from './HoSoKhach'

/** Tab con Cá nhân · Công ty (DS Tabs `rect`, chia đều, chữ 12) — dùng chung thẻ Thông tin và panel Chỉnh sửa. */
export const TAB_PHU = 'flex-1 justify-center whitespace-nowrap px-2.5 text-[12px]'
/** Bộ khoảng cách + kiểu nhãn của form sửa khách (giải thích ở `FormSua`) — dùng chung với form khách Sales (`SuaKhachSales`). */
export const THE_SUA = 'relative flex flex-col gap-3 rounded-(--radius-md)'
export const NHOM_SUA = 'gap-3 [&>[data-slot=form-title]]:-mb-1'
export const LUOI_SUA = 'gap-y-3'
export const FORM_SUA =
  '[&_[data-slot=field-label]]:text-[12px] [&_[data-slot=field-label]]:leading-[18px] [&_[data-slot=field-label]]:text-muted-foreground [&_[data-slot=field]]:gap-1'
/** Nhãn vai trò SĐT phụ — y app cũ (`CustomerEditor` ROLES). */
export const VAI_TRO: Record<string, string> = { owner: 'Chủ nhà', family: 'Người nhà', helper: 'Giúp việc', manager: 'Quản lý', other: 'Khác' }
/** Loại địa chỉ phụ cho ô chọn — y `DiaChiKhachList`: không "Công ty" (địa chỉ công ty có ô riêng ở khối Công ty). */
const LOAI_DC = ['nha', 'lap_dat', 'khac'] as const

type Sdt = { k: string; id?: string; goc?: true; phone: string; contact_name: string; role: string; zalo_ok: boolean; ghi_chu: string }
type Dc = { k: string; id?: string; goc?: true; dia_chi: string; loai: string; tinh: string; ghi_chu: string }
type Them = { k: string; id?: string; nhan: string; gt: string }
let dem = 0
const khoaMoi = () => `moi-${++dem}`

const sdtTu = (c: LienHeHoSo): Sdt => ({
  k: c.id,
  id: c.id,
  phone: c.sdt ?? '',
  contact_name: c.ten ?? '',
  role: c.vaiTro ?? 'other',
  zalo_ok: c.zalo ?? false,
  ghi_chu: c.ghiChu ?? '',
})
const dcTu = (d: DiaChiHoSo): Dc => ({ k: d.id, id: d.id, dia_chi: d.diaChi, loai: d.loai, tinh: d.tinh ?? '', ghi_chu: d.ghiChu ?? '' })
const khacSdt = (a: Sdt, b: Sdt) =>
  a.phone !== b.phone || a.contact_name !== b.contact_name || a.role !== b.role || a.zalo_ok !== b.zalo_ok || a.ghi_chu !== b.ghi_chu
const khacDc = (a: Dc, b: Dc) => a.dia_chi !== b.dia_chi || a.loai !== b.loai || a.tinh !== b.tinh || a.ghi_chu !== b.ghi_chu
/** Bỏ khoá nội bộ của form trước khi gửi action. */
const sdtGui = (x: Sdt) => ({ phone: x.phone, contact_name: x.contact_name, role: x.role, zalo_ok: x.zalo_ok, ghi_chu: x.ghi_chu })
const dcGui = (x: Dc) => ({ dia_chi: x.dia_chi, loai: x.loai, tinh: x.tinh, ghi_chu: x.ghi_chu })

/**
 * Panel "Chỉnh sửa" thông tin khách (CEO 03/12): sửa nhanh ở thẻ chỉ cho giá trị đang có; THÊM mới, đổi nhãn (tên / vai trò
 * SĐT phụ, loại địa chỉ, Chính ↔ Phụ) và sửa sâu đi qua đây. Bộ ô = màn sửa của app cũ (`CustomerEditor` + `DiaChiKhachList`,
 * cùng bộ với form tạo khách — trừ Kênh: đã có chip Kênh dưới tên; trừ Ghi chú: `updateCustomer` dùng `notes` làm ghi chú lỗi
 * SĐT).
 * Mở bằng khuôn DS XemNhanh như xem nhanh ticket (CEO 03/12 "mở side giống khi preview ticket… cho phép mở full ra toàn màn
 * hình"): panel bám phải, trang nhường chỗ, nút ⤢ mở toàn màn; bên gọi đưa kết quả hook này vào `the` của XemNhanh `coDinh`.
 *
 * Lưu = so với giá trị lúc mở, chỉ gọi action cho phần ĐỔI, đúng các action màn cũ đang dùng (đi hàng chờ duyệt như mọi lần sửa
 * khách; quản lý áp ngay). "Đặt làm chính" ở một dòng phụ → `datSdtMacDinh` / `datDiaChiMacDinh` (giá trị chính cũ ở lại thành
 * dòng phụ), gọi TRƯỚC `updateCustomer` để hàm đó đọc đúng giá trị cũ.
 */
export function useTheSuaKhach({
  mo,
  dong,
  khach,
  lienHe,
  diaChiPhu,
  thongTinKhac,
  demo,
  duocXoa = false,
}: {
  mo: boolean
  dong: () => void
  khach: KhachHoSo
  lienHe: LienHeHoSo[]
  diaChiPhu: DiaChiHoSo[]
  thongTinKhac: ThongTinKhac[]
  demo: boolean
  /** Có quyền xin xoá khách (cs.khach.xin_xoa) → nút Xoá khách ở mép trái chân form. */
  duocXoa?: boolean
}) {
  const [busy, setBusy] = useState(false)
  if (!mo) return null
  return {
    ma: 'Chỉnh sửa thông tin',
    nhan: 'Chỉnh sửa thông tin',
    khongLuot: true,
    // Mở toàn trang: "← Khách hàng / tên khách / Chỉnh sửa thông tin" chữ trơn + "/" (Notion, CEO 03/12); tên khách bấm = đóng về hồ sơ.
    dauTrang: (
      <DuongVe phang macDinh={{ nhan: 'Khách hàng', href: '/khach-hang' }} hienTai="Chỉnh sửa thông tin">
        <MucGiua href={`/khach/${khach.id}`} onClick={dong}>
          {khach.ten}
        </MucGiua>
      </DuongVe>
    ),
    // Chỉ mount khi mở → mỗi lần mở dựng lại form từ dữ liệu mới nhất; đóng mà chưa lưu thì bỏ phần đã gõ.
    noiDung: <FormSua khach={khach} lienHe={lienHe} diaChiPhu={diaChiPhu} thongTinKhac={thongTinKhac} demo={demo} dong={dong} setBusy={setBusy} />,
    chan: (
      <>
        {duocXoa && !demo && (
          <div className="mr-auto border-none border-current">
            <XoaKhach id={khach.id} ten={khach.ten} dong={dong} />
          </div>
        )}
        <Button type="button" variant="outline" disabled={busy} onClick={dong}>
          Huỷ
        </Button>
        <Button type="submit" form="sua-khach" loading={busy}>
          Lưu
        </Button>
      </>
    ),
  }
}

function FormSua({
  khach,
  lienHe,
  diaChiPhu,
  thongTinKhac,
  demo,
  dong,
  setBusy,
}: {
  khach: KhachHoSo
  lienHe: LienHeHoSo[]
  diaChiPhu: DiaChiHoSo[]
  thongTinKhac: ThongTinKhac[]
  demo: boolean
  dong: () => void
  setBusy: (b: boolean) => void
}) {
  const router = useRouter()
  const cty = khach.cty
  const goc = {
    full_name: khach.ten,
    primary_phone: khach.sdt ?? '',
    address: khach.diaChi ?? '',
    province: khach.tinh ?? '',
    ten_cty: cty?.ten ?? '',
    mst: cty?.mst ?? '',
    dia_chi_cty: cty?.diaChi ?? '',
    sdt_cty: cty?.sdt ?? '',
    email_cty: cty?.email ?? '',
    nguoi_dai_dien: cty?.daiDien ?? '',
    chuc_vu_dai_dien: cty?.chucVu ?? '',
  }
  const gocSdt = lienHe.map(sdtTu)
  const gocDc = diaChiPhu.map(dcTu)
  // Một danh sách SĐT / địa chỉ, không còn ô "chính" riêng (CEO 03/12): số / địa chỉ chính của hồ sơ chưa có dòng liên hệ
  // trùng → thêm một dòng `goc` đứng đầu. Dòng chính = dòng mang khoá `kSdt` / `kDc`.
  const [sdt, setSdt] = useState<Sdt[]>(() =>
    goc.primary_phone && !gocSdt.some((x) => x.phone === goc.primary_phone)
      ? [{ k: 'goc', goc: true, phone: goc.primary_phone, contact_name: '', role: 'other', zalo_ok: false, ghi_chu: '' }, ...gocSdt]
      : gocSdt,
  )
  const [dc, setDc] = useState<Dc[]>(() =>
    goc.address && !gocDc.some((x) => x.dia_chi === goc.address)
      ? [{ k: 'goc', goc: true, dia_chi: goc.address, loai: 'nha', tinh: goc.province, ghi_chu: '' }, ...gocDc]
      : gocDc,
  )
  const [kSdtGoc] = useState(() => sdt.find((x) => x.phone === goc.primary_phone)?.k ?? null)
  const [kDcGoc] = useState(() => dc.find((x) => x.dia_chi === goc.address)?.k ?? null)
  const [kSdt, setKSdt] = useState(kSdtGoc)
  const [kDc, setKDc] = useState(kDcGoc)
  const [f, setF] = useState(goc)
  const [them, setThem] = useState<Them[]>(() => thongTinKhac.map((x) => ({ k: x.id, id: x.id, nhan: x.nhan, gt: x.noiDung })))
  const [daBam, setDaBam] = useState(false)
  const [tab, setTab] = useState('ca-nhan')
  const [loi, setLoi] = useState<string | null>(null)

  // Chưa có dòng chính (khách chưa có số / địa chỉ) → dòng đầu tiên thêm vào là chính.
  const kS = kSdt && sdt.some((x) => x.k === kSdt) ? kSdt : (sdt[0]?.k ?? null)
  const kD = kDc && dc.some((x) => x.k === kDc) ? kDc : (dc[0]?.k ?? null)
  const doiSdt = kS !== kSdtGoc
  const doiDc = kD !== kDcGoc
  const chinhDc = dc.find((x) => x.k === kD)

  const dat = (k: keyof typeof goc, v: string) => setF((x) => ({ ...x, [k]: v }))
  const suaSdt = (k: string, p: Partial<Sdt>) => setSdt((d) => d.map((y) => (y.k === k ? { ...y, ...p } : y)))
  const suaDc = (k: string, p: Partial<Dc>) => setDc((d) => d.map((y) => (y.k === k ? { ...y, ...p } : y)))
  const loiTen = daBam && !f.full_name.trim() ? 'Nhập tên khách.' : null
  const loiSdt = (x: Sdt) => (!daBam || x.phone.trim() ? null : x.k === kS ? 'Nhập số điện thoại.' : 'Nhập số, hoặc bấm ✕ để bỏ dòng này.')
  const loiNhan = (x: Them) => (daBam && x.gt.trim() && !x.nhan.trim() ? 'Nhập tên thông tin, hoặc bấm ✕ để bỏ dòng này.' : null)
  // Bộ Thông tin khác đã đổi so với lúc mở (thêm / bỏ / sửa / đổi thứ tự; dòng trống cả hai ô không tính).
  const doiThem = () => {
    const a = them.filter((x) => x.nhan.trim() || x.gt.trim())
    return (
      a.length !== thongTinKhac.length ||
      a.some((x, i) => x.id !== thongTinKhac[i].id || x.nhan.trim() !== thongTinKhac[i].nhan || x.gt.trim() !== thongTinKhac[i].noiDung)
    )
  }
  const loiDc = (x: Dc) => (!daBam || x.dia_chi.trim() ? null : x.k === kD ? 'Nhập địa chỉ.' : 'Nhập địa chỉ, hoặc bấm ✕ để bỏ dòng này.')

  async function luu() {
    setDaBam(true)
    setLoi(null)
    // Lỗi chỉ có ở tab Cá nhân (Tên, dòng trống) → về tab đó cho thấy lỗi.
    if (!f.full_name.trim() || sdt.some((x) => !x.phone.trim()) || dc.some((x) => !x.dia_chi.trim())) return setTab('ca-nhan')
    if (demo) {
      thongBao.xong('Khách demo — không lưu.')
      dong()
      return
    }
    // Thông tin khác: có nội dung mà thiếu tên → báo tại dòng, không lưu.
    if (them.some((x) => x.gt.trim() && !x.nhan.trim())) return setTab('ca-nhan')
    const moi = {
      ...f,
      primary_phone: sdt.find((x) => x.k === kS)?.phone.trim() ?? '',
      address: chinhDc?.dia_chi.trim() ?? '',
      province: chinhDc?.tinh ?? '',
    }
    setBusy(true)
    let choDuyet = false
    // Từng bước một; bước hỏng → dừng, báo đúng lỗi, giữ nguyên form (các bước trước đã lưu — báo rõ).
    const buoc = async (p: Promise<unknown>) => {
      const r = (await p) as { ok: true; applied?: boolean } | { ok: false; error: string }
      if (!r.ok) throw new Error(r.error)
      if (r.applied === false) choDuyet = true
    }
    try {
      // Đổi sang dòng khác làm chính → action "đặt mặc định" (giá trị chính cũ ở lại thành dòng phụ), TRƯỚC updateCustomer.
      if (doiSdt && goc.primary_phone && moi.primary_phone && moi.primary_phone !== goc.primary_phone)
        await buoc(datSdtMacDinh(khach.id, moi.primary_phone))
      if (doiDc && goc.address && moi.address && moi.address !== goc.address) await buoc(datDiaChiMacDinh(khach.id, moi.address))
      if ((Object.keys(goc) as (keyof typeof goc)[]).some((k) => moi[k] !== goc[k])) await buoc(updateCustomer(khach.id, moi))
      for (const g of gocSdt) if (!sdt.some((x) => x.id === g.id)) await buoc(deleteContact(g.id!, khach.id))
      for (const x of sdt) {
        const g = gocSdt.find((y) => y.id === x.id)
        // Dòng `goc` (số chính chưa có dòng liên hệ) có thêm tên / vai trò / ghi chú → lưu thành dòng liên hệ. Đã đổi số chính
        // thì `datSdtMacDinh` tự giữ số cũ thành dòng phụ — ponytail: phần ghi kèm dòng đó lúc này bỏ qua.
        if (x.goc) {
          if (!doiSdt && (x.contact_name || x.ghi_chu || x.zalo_ok || x.role !== 'other'))
            await buoc(addContact(khach.id, { ...sdtGui(x), phone: x.phone.trim(), is_primary: false }))
        } else if (!x.id) await buoc(addContact(khach.id, { ...sdtGui(x), phone: x.phone.trim(), is_primary: false }))
        else if (g && khacSdt(x, g)) await buoc(suaLienHe(x.id, khach.id, sdtGui(x)))
      }
      for (const g of gocDc) if (!dc.some((x) => x.id === g.id)) await buoc(xoaDiaChiKhach(g.id!, khach.id))
      for (const x of dc) {
        const g = gocDc.find((y) => y.id === x.id)
        if (x.goc) {
          if (!doiDc && (x.loai !== 'nha' || x.ghi_chu)) await buoc(themDiaChiKhach(khach.id, x.dia_chi.trim(), x.loai, x.ghi_chu, x.tinh))
        } else if (!x.id) await buoc(themDiaChiKhach(khach.id, x.dia_chi.trim(), x.loai, x.ghi_chu, x.tinh))
        else if (g && khacDc(x, g)) await buoc(suaDiaChiKhachAction(x.id, khach.id, dcGui(x)))
      }
      if (doiThem()) await buoc(luuThongTinKhac(khach.id, them.map((x) => ({ id: x.id, nhan: x.nhan, noiDung: x.gt }))))
    } catch (e) {
      setBusy(false)
      setLoi(`${e instanceof Error ? e.message : String(e)} — phần trước bước này đã lưu; mở lại để xem.`)
      router.refresh()
      return
    }
    setBusy(false)
    thongBao.xong(choDuyet ? `${khach.ten}: đã gửi sửa — chờ quản lý duyệt` : `${khach.ten}: đã lưu thông tin`)
    router.refresh()
    dong()
  }

  const o = (k: keyof typeof goc, nhan: string, p: { span?: boolean; mo?: ReactNode; required?: boolean; loi?: string | null; tel?: boolean } = {}) => (
    <Field data-span={p.span ? 'full' : undefined} data-invalid={p.loi ? true : undefined}>
      <FieldLabel htmlFor={`sk-${k}`} required={p.required}>
        {nhan}
      </FieldLabel>
      <Input
        id={`sk-${k}`}
        value={f[k]}
        onChange={(e) => dat(k, e.target.value)}
        inputMode={p.tel ? 'tel' : undefined}
        className={p.tel ? 'tabular-nums' : undefined}
        aria-invalid={p.loi ? true : undefined}
        aria-required={p.required || undefined}
        // Mở panel → con trỏ vào ô Tên.
        autoFocus={k === 'full_name'}
      />
      {p.mo && <FieldDescription>{p.mo}</FieldDescription>}
      {p.loi && <FieldError>{p.loi}</FieldError>}
    </Field>
  )

  // CEO 03/12 (khung chốt): tiêu đề lớn của nhóm đứng NGOÀI, mỗi mục (một liên lạc / địa chỉ / thông tin) là một card bo 8.
  // NHỊP KHOẢNG CÁCH (CEO 03/12 "siết spacing… gestalt, consistency") — một bộ số cho MỌI nhóm cả hai tab:
  //   nhãn→ô 4 · hàng ô trong card 12 · đệm card 16 · tiêu đề nhóm→card 8 · card↔card 12 · card→nút thêm 8 · nhóm↔nhóm 24+kẻ+24.
  // Gần nhau = cùng nhóm (tiêu đề dính card của nó hơn là dính nhóm trên); mỗi cấp cách cấp dưới rõ ràng.
  const the = THE_SUA
  const nhom = NHOM_SUA
  const luoi = LUOI_SUA
  // ✕ góc trên phải card, tâm ngang dòng nhãn đầu (nhãn 12/18: đỉnh 16 + 9 = 25 → nút 24 đặt top 13), mép icon thẳng mép nội dung
  // (nút 24, icon 14 lề 5 → right 11).
  const nutBo = (nhan: string, bo: () => void) => (
    <Button type="button" variant="ghost" size="icon-xs" className="absolute top-3.25 right-2.75" aria-label={nhan} onClick={bo}>
      <X aria-hidden="true" />
    </Button>
  )
  // Nút thêm dính danh sách của nó: card cuối → nút 8 (< card↔card 12; CEO 03/12 "siết spacing").
  const nutThem = (nhan: string, bam: () => void) => (
    <div className="-mt-1 border-none border-current">
      {/* Nút đứng thẳng trên nền lùi của panel (không trong card) → nền trắng như card (CEO 03/12 "nút này cũng phải có nền"). */}
      <Button type="button" variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md) bg-background" onClick={bam}>
        <Plus aria-hidden="true" />
        {nhan}
      </Button>
    </div>
  )

  return (
        <form
          id="sua-khach"
          // Nhãn ô nhỏ + mờ (CEO 03/12) = cỡ nhãn nhóm của thẻ ngoài hồ sơ ("Liên hệ", "Người đại diện": 12/18 500 muted) —
          // một kiểu nhãn cho MỌI ô của panel (consistency), chữ trong ô vẫn 14 đậm hơn nhãn. Nhãn→ô 4 (CEO 03/12 "siết 1,2px").
          className={FORM_SUA}
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            void luu()
          }}
        >
          {/* Segment Cá nhân · Công ty như thẻ ngoài (CEO 03/12 "thêm segment ngay trong phần sửa"); bỏ khối "Khách hàng" + câu
              "Trường có dấu *…" (CEO: "rất thừa") — Tên khách đứng đầu tab Cá nhân. */}
          {/* Đầu form y đầu trang hồ sơ (CEO 03/12): mã KH nhỏ trên, TÊN KH là tiêu đề lớn gõ sửa thẳng (DS PageHeader + MaBanGhi +
              Textarea `tran`, như OSuaTieuDe) — lưu cùng nút Lưu của form. */}
          {/* Tên → hàng tab cách 16 như tên → hàng chip ở trang hồ sơ. */}
          <div className="mb-4 border-none border-current [&_[data-slot=page-header-top]]:min-h-0">
            <PageHeader
              duongDan={khach.maKh ? <MaBanGhi hienTai={<span className="font-medium normal-nums">{khach.maKh}</span>} /> : undefined}
              tieuDe={
                <Textarea
                  variant="tran"
                  rows={1}
                  id="sk-full_name"
                  aria-label="Tên KH"
                  aria-required
                  aria-invalid={loiTen ? true : undefined}
                  placeholder="Tên KH"
                  spellCheck={false}
                  autoFocus
                  value={f.full_name}
                  onChange={(e) => dat('full_name', e.target.value.replace(/\n/g, ' '))}
                  onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                />
              }
            />
          </div>
          {loiTen && <FieldError className="-mt-2 mb-4">{loiTen}</FieldError>}
          <Tabs value={tab} onValueChange={setTab}>
            {/* Cỡ rect mặc định (cao 32, chữ 14) — to hơn segment 24 ở thẻ ngoài (CEO 03/12 "tab trong này cho size to hơn"). */}
            <TabsList variant="rect" aria-label="Phần thông tin" className="mb-4 flex w-full">
              <TabsTrigger value="ca-nhan" className="flex-1 justify-center">
                Cá nhân
              </TabsTrigger>
              <TabsTrigger value="cong-ty" className="flex-1 justify-center">
                Công ty
              </TabsTrigger>
            </TabsList>
            {/* CEO 03/12: chia Thông tin KH / Địa chỉ / Thông tin khác; bỏ ô "SĐT chính" riêng — số chính là một thẻ trong Thông tin KH. */}
            <TabsContent value="ca-nhan" className="flex flex-col gap-6 pt-0">
          {/* CEO 03/12 khung chốt: Thông tin KH (card mỗi liên lạc) → Địa chỉ → Thông tin khác; tên KH sửa ở tiêu đề trên. */}
          <FormSection tieuDe="Thông tin KH" className={nhom}>
            {sdt.map((x, i) => (
              <Card key={x.k} className={the} aria-label={`Liên lạc ${i + 1}`} role="group">
                {x.k !== kS && nutBo(`Bỏ liên lạc ${i + 1}`, () => setSdt((d) => d.filter((y) => y.k !== x.k)))}
                <FormGrid className={luoi}>
                  {/* Thứ tự CEO chốt: Tên / SĐT / Vai trò / Ghi chú. */}
                  <Field>
                    <FieldLabel htmlFor={`sk-ten-${x.k}`}>Tên</FieldLabel>
                    <Input id={`sk-ten-${x.k}`} value={x.contact_name} onChange={(e) => suaSdt(x.k, { contact_name: e.target.value })} />
                  </Field>
                  <Field data-invalid={loiSdt(x) ? true : undefined}>
                    <FieldLabel htmlFor={`sk-sdt-${x.k}`}>SĐT</FieldLabel>
                    <Input
                      id={`sk-sdt-${x.k}`}
                      value={x.phone}
                      inputMode="tel"
                      className="tabular-nums"
                      aria-invalid={loiSdt(x) ? true : undefined}
                      onChange={(e) => suaSdt(x.k, { phone: e.target.value })}
                    />
                    {loiSdt(x) ? (
                      <FieldError>{loiSdt(x)}</FieldError>
                    ) : x.k === kS && doiSdt && goc.primary_phone ? (
                      <FieldDescription>{`Số cũ ${goc.primary_phone} ở lại thành SĐT phụ.`}</FieldDescription>
                    ) : (
                      canhBaoSdt(x.phone) && <FieldDescription>{canhBaoSdt(x.phone)}</FieldDescription>
                    )}
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`sk-vt-${x.k}`}>Vai trò</FieldLabel>
                    <Select value={x.role} onValueChange={(v) => suaSdt(x.k, { role: v })}>
                      <SelectTrigger id={`sk-vt-${x.k}`}>
                        <SelectValue>{VAI_TRO[x.role] ?? x.role}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(VAI_TRO).map(([v, n]) => (
                          <SelectItem key={v} value={v}>
                            {n}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`sk-gc-${x.k}`}>Ghi chú</FieldLabel>
                    <Input
                      id={`sk-gc-${x.k}`}
                      value={x.ghi_chu}
                      placeholder="Giờ gọi được, số của ai…"
                      onChange={(e) => suaSdt(x.k, { ghi_chu: e.target.value })}
                    />
                  </Field>
                </FormGrid>
                <div className="flex items-center gap-2 border-none border-current">
                  <ChoiceLabel>
                    <Checkbox checked={x.zalo_ok} onCheckedChange={(v) => suaSdt(x.k, { zalo_ok: v === true })} />
                    Dùng Zalo
                  </ChoiceLabel>
                  <Button type="button" variant="ghost" size="xs" className="-my-1 ml-auto" disabled={x.k === kS} onClick={() => setKSdt(x.k)}>
                    {x.k === kS ? 'Đang là số chính' : 'Đặt làm số chính'}
                  </Button>
                </div>
              </Card>
            ))}
            {nutThem('Thêm liên lạc mới', () =>
              setSdt((d) => [...d, { k: khoaMoi(), phone: '', contact_name: '', role: 'other', zalo_ok: true, ghi_chu: '' }]),
            )}
          </FormSection>

          <FormSection tieuDe="Địa chỉ" className={nhom}>
            {dc.map((x, i) => (
              <Card key={x.k} className={the} aria-label={`Địa chỉ ${i + 1}`} role="group">
                {x.k !== kD && nutBo(`Bỏ địa chỉ ${i + 1}`, () => setDc((d) => d.filter((y) => y.k !== x.k)))}
                <FormGrid className={luoi}>
                  <Field data-span="full" data-invalid={loiDc(x) ? true : undefined}>
                    <FieldLabel htmlFor={`sk-dc-${x.k}`}>{`Địa chỉ ${i + 1}`}</FieldLabel>
                    <Input
                      id={`sk-dc-${x.k}`}
                      value={x.dia_chi}
                      aria-invalid={loiDc(x) ? true : undefined}
                      onChange={(e) => suaDc(x.k, { dia_chi: e.target.value })}
                    />
                    {loiDc(x) ? (
                      <FieldError>{loiDc(x)}</FieldError>
                    ) : (
                      x.k === kD && doiDc && goc.address && <FieldDescription>Địa chỉ cũ ở lại thành địa chỉ phụ.</FieldDescription>
                    )}
                  </Field>
                  <Field>
                    <FieldLabel>Tỉnh / TP</FieldLabel>
                    <ChonTinh value={x.tinh} onChange={(v) => suaDc(x.k, { tinh: v })} />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`sk-loai-${x.k}`}>Loại</FieldLabel>
                    <Select value={x.loai} onValueChange={(v) => suaDc(x.k, { loai: v })}>
                      <SelectTrigger id={`sk-loai-${x.k}`}>
                        <SelectValue>{NHAN_LOAI_DIA_CHI[x.loai] ?? x.loai}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {LOAI_DC.map((v) => (
                          <SelectItem key={v} value={v}>
                            {NHAN_LOAI_DIA_CHI[v]}
                          </SelectItem>
                        ))}
                        {/* Dữ liệu cũ mang loại ngoài danh sách (vd `cty`) vẫn giữ được — y DiaChiKhachList. */}
                        {!(LOAI_DC as readonly string[]).includes(x.loai) && (
                          <SelectItem value={x.loai}>{(NHAN_LOAI_DIA_CHI[x.loai] ?? x.loai) + ' (giữ nguyên)'}</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </Field>
                  <Field data-span="full">
                    <FieldLabel htmlFor={`sk-dcgc-${x.k}`}>Ghi chú</FieldLabel>
                    <Input
                      id={`sk-dcgc-${x.k}`}
                      value={x.ghi_chu}
                      placeholder="Nhà bố mẹ, kho hàng…"
                      onChange={(e) => suaDc(x.k, { ghi_chu: e.target.value })}
                    />
                  </Field>
                </FormGrid>
                <div className="flex items-center gap-2 border-none border-current">
                  <Button type="button" variant="ghost" size="xs" className="-my-1 ml-auto" disabled={x.k === kD} onClick={() => setKDc(x.k)}>
                    {x.k === kD ? 'Đang là địa chỉ chính' : 'Đặt làm địa chỉ chính'}
                  </Button>
                </div>
              </Card>
            ))}
            {nutThem('Thêm địa chỉ', () => setDc((d) => [...d, { k: khoaMoi(), dia_chi: '', loai: 'nha', tinh: '', ghi_chu: '' }]))}
          </FormSection>

          {/* Thông tin khác: cặp nhãn + nội dung tự đặt, mỗi khách một bộ (CEO 03/12, bảng `customer_thong_tin_khac`). */}
          <FormSection tieuDe="Thông tin khác" className={nhom}>
            {them.map((x, i) => (
              <Card key={x.k} className={the} aria-label={`Thông tin khác ${i + 1}`} role="group">
                {nutBo(`Bỏ thông tin khác ${i + 1}`, () => setThem((d) => d.filter((y) => y.k !== x.k)))}
                <FormGrid className={luoi}>
                  <Field data-invalid={loiNhan(x) ? true : undefined}>
                    <FieldLabel htmlFor={`sk-nhan-${x.k}`}>Tên thông tin</FieldLabel>
                    <Input
                      id={`sk-nhan-${x.k}`}
                      value={x.nhan}
                      aria-invalid={loiNhan(x) ? true : undefined}
                      placeholder="Ngày cưới, sở thích…"
                      onChange={(e) => setThem((d) => d.map((y) => (y.k === x.k ? { ...y, nhan: e.target.value } : y)))}
                    />
                    {loiNhan(x) && <FieldError>{loiNhan(x)}</FieldError>}
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`sk-gt-${x.k}`}>Nội dung</FieldLabel>
                    <Input
                      id={`sk-gt-${x.k}`}
                      value={x.gt}
                      onChange={(e) => setThem((d) => d.map((y) => (y.k === x.k ? { ...y, gt: e.target.value } : y)))}
                    />
                  </Field>
                </FormGrid>
              </Card>
            ))}
            {nutThem('Thêm thông tin', () => setThem((d) => [...d, { k: khoaMoi(), nhan: '', gt: '' }]))}
          </FormSection>
            </TabsContent>
            <TabsContent value="cong-ty" className="flex flex-col gap-6 pt-0">
            {/* CEO 03/12: chia nhóm như thẻ Công ty ngoài hồ sơ — Công ty / Người đại diện / Liên hệ, tiêu đề lớn ngoài card (thử bỏ card → CEO "không được", giữ card). */}
            <FormSection tieuDe="Công ty" className={nhom}>
              <Card className={the}>
                <FormGrid className={luoi}>
                  {o('ten_cty', 'Tên công ty', { span: true })}
                  {o('mst', 'Mã số thuế', { tel: true, span: true })}
                  {o('dia_chi_cty', 'Địa chỉ công ty (đăng ký thuế)', {
                    span: true,
                    mo: 'Viết đủ, liền một dòng, kèm tỉnh/thành — in nguyên văn lên hoá đơn.',
                  })}
                </FormGrid>
              </Card>
            </FormSection>
            <FormSection tieuDe="Người đại diện" className={nhom}>
              <Card className={the}>
                <FormGrid className={luoi}>
                  {o('nguoi_dai_dien', 'Họ tên')}
                  {o('chuc_vu_dai_dien', 'Chức danh')}
                </FormGrid>
              </Card>
            </FormSection>
            <FormSection tieuDe="Liên hệ" className={nhom}>
              <Card className={the}>
                <FormGrid className={luoi}>
                  {o('sdt_cty', 'SĐT công ty', { tel: true })}
                  {o('email_cty', 'Email công ty')}
                </FormGrid>
              </Card>
            </FormSection>
            </TabsContent>
          </Tabs>
          {loi && <FieldError>{loi}</FieldError>}
        </form>
  )
}
