'use client'

import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { ChonLoaiTicket } from '@/components/ticket/ChonLoaiTicket'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox, ChoiceLabel } from '@/components/ui/checkbox'
import { Combobox } from '@/components/ui/combobox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { CaretDown } from '@phosphor-icons/react/ssr'
import { Field, FieldDescription, FieldLabel, FieldSet, FieldLegend } from '@/components/ui/field'
import { FormFooter, FormGrid, FormLayout, FormRequiredNote, FormSection } from '@/components/ui/form-layout'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { OSuaNhap, OSuaTrangThai } from '@/components/ui/inline-edit'
import { ghiTrangThaiSauTao } from '@/app/ticket/_danh-sach/luu-ticket'
import { macDinhTao, mucTaoTicket, NHOM_TT, TEN_NHOM, trangThaiKhiTao, type OptionTT } from '@/lib/tuy-bien/trang-thai'
import { Textarea } from '@/components/ui/textarea'
import { useId, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createTicket, machinesOfCustomer, type Machine } from '@/app/actions'
import { ganKyThuat } from '@/app/ticket/nguoi-actions'
import type { NguoiDs } from '@/lib/loi/nguoiTicket'
import type { Staff } from '@/lib/nen-tang/nhan-su-luat'
import { KhachPicker } from '@/components/KhachPicker'
import { KhachMayTraCuu } from '@/components/loi/KhachMayTraCuu'
import { DongMayNhap } from '@/components/loi/DongMayNhap'
import { dongDuDieuKien, duongDanSauTao, dongLechKhach } from '@/lib/loi/traCuuForm'
import { chuanHoaSerial } from '@/lib/loi/serial'
import type { DongMayInput, KetQuaTraSerial, LoiDanhMuc } from '@/lib/loi/kieu'

const HOM_NAY = ngayVNHomNay

function ChonNguoiPhuTrach({ id, moTa, value, options, onChange }: {
  id: string
  moTa?: string
  value: string
  options: { gt: string; nhan: string; anMa: true }[]
  onChange: (value: string) => void
}) {
  if (options.length > 10) {
    return (
      <Combobox id={id} aria-describedby={moTa} placeholder="Chưa gán"
        value={value || null} options={options} onValueChange={(v) => onChange(v ?? '')} />
    )
  }

  return (
    <NativeSelect id={id} aria-describedby={moTa} value={value} onChange={(e) => onChange(e.target.value)}>
      <NativeSelectOption value="">— Chưa gán —</NativeSelectOption>
      {options.map(({ gt, nhan }) => <NativeSelectOption key={gt} value={gt}>{nhan}</NativeSelectOption>)}
    </NativeSelect>
  )
}

/** Form tạo ticket đầy đủ: khách -> máy của khách + ngày/trạng thái/khẩn/ghi chú/người xử lý. */
export function TaoTicketForm({ loaiList, staff, meId, dsLoi, dsKt = null, dsTT = null }: {
  loaiList: string[]; staff: Staff[]; meId?: string; dsLoi: LoiDanhMuc[]
  // CSKH_NGUON=md: option trạng thái kiểu Notion; null → 3 trạng thái cũ (nhóm).
  dsTT?: OptionTT[] | null
  // Hồ sơ thợ (18/11): có → Kỹ thuật chọn theo thợ (gồm CTV); null → theo tài khoản nhân viên như cũ.
  dsKt?: NguoiDs[] | null
}) {
  const [khachId, setKhachId] = useState('')
  const [may, setMay] = useState<Machine[] | null>(null)   // null = chưa chọn khách
  const [dangTaiMay, setDangTaiMay] = useState(false)
  const [dong, setDong] = useState<DongMayInput[]>([{}])
  const [ketQua, setKetQua] = useState<Record<string, KetQuaTraSerial>>({})   // theo serial đã chuẩn hoá
  const [khachNhan, setKhachNhan] = useState<string | null>(null)
  const luotChonKhach = useRef(0)
  const [loai, setLoai] = useState('')
  const [moTa, setMoTa] = useState('')
  const [ngay, setNgay] = useState(HOM_NAY())
  // md: id option (mặc định "Mới tiếp nhận" = mặc định nhóm Open); st: nhóm Open|Done|Cancel.
  const [state, setState] = useState(() => (dsTT ? macDinhTao(dsTT).id : 'Open'))
  const [khan, setKhan] = useState(false)
  const [note, setNote] = useState('')
  const [cs, setCs] = useState(meId ?? '')   // mặc định người tạo; bỏ trống server vẫn auto gán mình
  const [kt, setKt] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const router = useRouter()
  const id = useId()

  async function chonKhach(id: string, nhan: string) {
    const luot = ++luotChonKhach.current
    setKhachId(id); setKhachNhan(nhan); setMay(null); setDangTaiMay(true); setErr(null)
    try {
      const ds = await machinesOfCustomer(id)
      if (luot === luotChonKhach.current) setMay(ds)
    } catch {
      if (luot === luotChonKhach.current) setErr('Chưa tải được máy của khách. Bạn vẫn có thể nhập serial nếu đã có.')
    } finally {
      if (luot === luotChonKhach.current) setDangTaiMay(false)
    }
  }

  function boChonKhach() {
    luotChonKhach.current++
    setKhachId(''); setKhachNhan(null); setMay(null); setDangTaiMay(false); setErr(null)
  }

  function datSerialDong1(serial: string) {
    setDong((d) => d.map((x, i) => (i === 0 ? { ...x, serial } : x)))
  }

  function chonTuTraNhanh(m: { customer_id: string; serial: string; nhan: string }) {
    if (m.serial) datSerialDong1(m.serial)
    void chonKhach(m.customer_id, m.nhan)
  }

  const lechKhach = dongLechKhach(dong, ketQua, khachId)

  async function luu() {
    setBusy(true); setErr(null)
    const r = await createTicket({
      customer_id: khachId || undefined,
      // Serial do server giải từ dòng máy (có trong installed_base mới ghi vào tickets.serial).
      dong_may: dong.filter((d) => chuanHoaSerial(d.serial ?? '') || d.mo_ta?.trim())
        .map((d) => ({ ...d, serial: chuanHoaSerial(d.serial ?? '') || undefined, mo_ta: d.mo_ta?.trim() || undefined })),
      ticket_type: loai.trim(),
      description: moTa.trim(),
      created_at: ngay,
      state: dsTT ? trangThaiKhiTao(state, dsTT).state : state, khan,
      last_note: note.trim() || undefined,
      cs_phu_trach: cs || null,
      ky_thuat: dsKt ? null : kt || null,
    })
    if (!r.ok) { setBusy(false); setErr(r.error); return }
    // Kỹ thuật theo hồ sơ thợ: gán sau khi tạo (ghi kt_ho_so + tài khoản của thợ nếu có). Lỗi thì vẫn sang trang
    // ticket — ô Kỹ thuật ở đó hiện "chưa gán", chọn lại được; không để form gửi lại sinh ticket trùng.
    if (dsKt && kt) await ganKyThuat(r.code, kt)
    // md: option không phải mặc định của nhóm → ghi ticket_extras qua set_ticket_status (ghiTrangThaiSauTao). Lỗi thì vẫn
    // sang trang ticket kèm cảnh báo (không mất lựa chọn im lặng). ⚠ createTicket còn ghi ST (đợt 2 mới về MD) → RPC MD
    // báo "Không thấy ticket" tới khi ticket được chép sang MD.
    // báo (ticket ở mặc định của nhóm, chọn lại được) — không để form gửi lại sinh ticket trùng.
    const ttLoi = dsTT ? !(await ghiTrangThaiSauTao(r.code, state, dsTT)) : false
    // Ticket đã tồn tại: luôn sang trang ticket (không để form gửi lại → trùng ticket); busy giữ nguyên.
    router.push(duongDanSauTao(r.code, 'canhBao' in r ? r.canhBao : ttLoi ? 'trang_thai_chua_luu' : undefined))
  }

  const nhanVien = staff.map(({ id, ten }) => ({ gt: id, nhan: ten, anMa: true as const }))
  const kyThuat = dsKt?.filter((nguoi) => nguoi.hoat_dong)
    .map(({ id, ten, la_ctv }) => ({ gt: id, nhan: ten + (la_ctv ? ' (CTV)' : ''), anMa: true as const }))
  const chuaDuDieuKien = !khachId || !loai.trim() || !moTa.trim()
    || !dongDuDieuKien(dong, Object.fromEntries(Object.entries(ketQua).map(([k, v]) => [k, v.loai])))

  return (
    <FormLayout onSubmit={(e) => e.preventDefault()}>
      {err && <Alert color="danger"><AlertDescription>{err}</AlertDescription></Alert>}
      <FormSection tieuDe="Thông tin sự cố">
        <FormRequiredNote />
        <FieldSet>
          <FieldLegend required>Khách hàng</FieldLegend>
          <KhachPicker nhanDaChon={khachNhan} onPick={chonKhach} onClear={boChonKhach} />
        </FieldSet>
        <Collapsible>
          <CollapsibleTrigger asChild>
            <Button variant="outline" size="sm">Tra khách kèm máy <CaretDown aria-hidden /></Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="mt-2">
            <KhachMayTraCuu onChonMay={chonTuTraNhanh} />
          </CollapsibleContent>
        </Collapsible>
        <Field>
          <FieldLabel htmlFor={`${id}-loai`} required>Loại ticket</FieldLabel>
          <ChonLoaiTicket id={`${id}-loai`} required value={loai} onChange={setLoai} loaiList={loaiList} />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-mo-ta`} required>Mô tả sự cố</FieldLabel>
          <Textarea id={`${id}-mo-ta`} required value={moTa} onChange={(e) => setMoTa(e.target.value)} rows={3}
            placeholder="Khách báo lỗi gì…" />
        </Field>
      </FormSection>

      <FormSection tieuDe="Máy báo lỗi">
        <FieldDescription>Chưa có serial thì bỏ trống — thợ kiểm tra xong, vào ticket bấm <strong>Sửa dòng</strong> ở Máy &amp; lỗi để bổ sung.</FieldDescription>
        {may !== null && may.length === 0 && (
          <Alert color="warning">
            <AlertDescription>
              Khách này <strong>chưa có máy nào được kích hoạt</strong>. Vẫn lưu được với serial chưa đăng ký; hoặc{' '}
              <Link href="/dang-ky-bh" className="font-medium underline">Đăng ký bảo hành</Link>{' '}cho máy.
            </AlertDescription>
          </Alert>
        )}
        {may !== null && may.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {may.map((m) => (
              <Button key={m.serial} size="sm" variant="outline" onClick={() => datSerialDong1(m.serial)}>
                {m.product_name ?? m.internal_code} · {m.serial}{m.warranty_activated ? '' : ' (chưa kích hoạt)'}
              </Button>
            ))}
          </div>
        )}
        {lechKhach.map((l) => (
          <Alert key={l.serial} color="warning">
            <AlertDescription>
              Serial <span className="font-mono">{l.serial}</span> đang gắn với khách <strong>{l.khach}</strong>, không phải khách đã chọn. Kiểm tra lại trước khi tạo.
            </AlertDescription>
          </Alert>
        ))}
        {dangTaiMay && <FieldDescription role="status">Đang tải máy của khách…</FieldDescription>}
        <DongMayNhap dong={dong} onChange={setDong} dsLoi={dsLoi}
          onKetQua={(_, k) => { if (k) setKetQua((o) => ({ ...o, [k.serial]: k })) }} />
      </FormSection>

      <FormSection tieuDe="Phân công và xử lý">
        <FormGrid>
          <Field>
            <FieldLabel htmlFor={`${id}-ngay`}>Ngày tạo</FieldLabel>
            <Input id={`${id}-ngay`} type="date" value={ngay} max={HOM_NAY()} onChange={(e) => setNgay(e.target.value)} />
          </Field>
          {dsTT ? (
            // md: chỉ option nhóm Open (mucTaoTicket — tạo thẳng vào Done là đóng không qua kiểm xử lý) nên danh sách phẳng,
            // không 2 tầng; chọn = đổi giá trị cục bộ (OSuaNhap — chưa lưu gì nên không toast), lưu lúc bấm Tạo.
            <Field>
              <FieldLabel id={`${id}-trang-thai`}>Trạng thái</FieldLabel>
              <div className="flex min-h-(--control-size-md) items-center">
                <OSuaNhap>
                  <OSuaTrangThai
                    nhanId={`${id}-trang-thai`}
                    ma="ticket mới"
                    value={{ tt: state }}
                    muc={mucTaoTicket(dsTT)}
                    onLuu={(v) => setState(v.tt)}
                  />
                </OSuaNhap>
              </div>
            </Field>
          ) : (
            <Field>
              <FieldLabel htmlFor={`${id}-trang-thai`}>Trạng thái</FieldLabel>
              <NativeSelect id={`${id}-trang-thai`} value={state} onChange={(e) => setState(e.target.value)}>
                {NHOM_TT.map((g) => <NativeSelectOption key={g} value={g}>{TEN_NHOM[g]}</NativeSelectOption>)}
              </NativeSelect>
            </Field>
          )}
          <ChoiceLabel nhan="Khẩn" className="self-end pb-1.5">
            <Checkbox checked={khan} onCheckedChange={(value) => setKhan(value === true)} />
          </ChoiceLabel>
          <Field>
            <FieldLabel htmlFor={`${id}-cs`}>CS phụ trách</FieldLabel>
            <ChonNguoiPhuTrach id={id + '-cs'} value={cs} onChange={setCs} options={nhanVien} />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-kt`}>Kỹ thuật phụ trách</FieldLabel>
            <ChonNguoiPhuTrach id={id + '-kt'} value={kt} onChange={setKt} options={kyThuat ?? nhanVien}
              moTa={dsKt ? id + '-kt-mo-ta' : undefined} />
            {dsKt && <FieldDescription id={`${id}-kt-mo-ta`}>Thiếu thợ? Thêm ở ô Kỹ thuật trên trang ticket sau khi tạo.</FieldDescription>}
          </Field>
          <Field data-span="full">
            <FieldLabel htmlFor={`${id}-ghi-chu`}>Ghi chú xử lý (tuỳ chọn)</FieldLabel>
            <Textarea id={`${id}-ghi-chu`} value={note} onChange={(e) => setNote(e.target.value)} rows={2}
              placeholder="Đã xử lý gì, kết quả…" />
          </Field>
        </FormGrid>
      </FormSection>

      <FormFooter trangThai={busy ? 'Đang tạo…' : undefined}>
        <Button onClick={luu} loading={busy} disabled={busy || chuaDuDieuKien}>
          Tạo ticket
        </Button>
      </FormFooter>
    </FormLayout>
  )
}
