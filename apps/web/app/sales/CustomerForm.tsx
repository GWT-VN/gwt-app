'use client'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { FieldLabel } from '@/components/ui/field'
import { FormFooter, FormLayout, FormGrid } from '@/components/ui/form-layout'
import { Input } from '@/components/ui/input'
import { thongBao } from '@/components/ui/sonner'
import { Textarea } from '@/components/ui/textarea'

import Link from 'next/link'
import { CaretDown } from '@phosphor-icons/react/ssr'
import { useState, useId } from 'react'
import { useRouter } from 'next/navigation'
import { ChonTinh } from '@/components/ChonTinh'
import { ChonKenh } from '@/components/ChonKenh'
import { canhBaoSdt, chanSdt } from '@/lib/sdt'
import { nhanKetQuaTra, type KetQuaTraKhach } from '@/lib/tra-khach-chung'
import type { Kenh } from '@/app/actions'
import { Combobox } from '@/components/ui/combobox'
import { taoKhach, traSdtSales, type NhanVienChon } from './actions'
import type { CustomerInput } from './_types'


/**
 * Form TẠO khách Sales (hộp thoại + trang /sales/khach/moi) — cùng bố cục với form tạo khách CSKH (`TaoKhachForm`): SĐT →
 * Tên → Địa chỉ + Tỉnh → "Thông tin nâng cao" (CEO 23/12 "cùng format KH"). SỬA khách: `FormSuaKhachSales`.
 *
 * Thứ tự ô có chủ đích: **SĐT lên đầu tiên**, tra ngay khi rời ô. Gõ tên/địa chỉ xong
 * mới biết khách đã có thì công gõ đổ đi — nên hỏi cái nhận diện được người trước.
 *
 * `onXong` có = đang trong hộp thoại (đóng lại, tải lại danh sách);
 * không có = đang ở trang riêng (nhảy vào hồ sơ khách vừa tạo).
 */
export function CustomerForm({
  kenh,
  nhanVien,
  onXong,
}: {
  kenh: Kenh[]
  nhanVien: NhanVienChon[]
  onXong?: () => void
}) {
  const router = useRouter()
  const fieldId = useId()

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [province, setProvince] = useState('')
  const [kenhId, setKenhId] = useState('')
  const [company, setCompany] = useState('')
  const [taxCode, setTaxCode] = useState('')
  const [note, setNote] = useState('')
  const [email, setEmail] = useState('')
  const [ngaySinh, setNgaySinh] = useState('')
  const [diaChiCty, setDiaChiCty] = useState('')
  const [sdtCty, setSdtCty] = useState('')
  const [emailCty, setEmailCty] = useState('')
  const [salesOwner, setSalesOwner] = useState('')
  const [daiDien, setDaiDien] = useState('')
  const [chucVu, setChucVu] = useState('')

  const [khop, setKhop] = useState<KetQuaTraKhach | null>(null)
  const [dangTra, setDangTra] = useState(false)
  const [nangCao, setNangCao] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** Tra khi rời ô SĐT — cả hai bảng, khớp bên nào cũng là khách CŨ. */
  async function traSdt() {
    setKhop(null)
    if (phone.replace(/\D/g, '').length < 9) return
    setDangTra(true)
    try {
      const r = await traSdtSales(phone)
      setKhop(r)
      // Khớp bên CSKH thì điền hộ cho khỏi gõ lại — nhưng CHỈ lấp ô đang trống,
      // người dùng đã gõ gì thì không được đè lên.
      if (r.cs) {
        setName((cu) => cu || r.cs?.full_name || '')
        setAddress((cu) => cu || r.cs?.address || '')
        setProvince((cu) => cu || r.cs?.province || '')
        setCompany((cu) => cu || r.cs?.ten_cty || '')
        setTaxCode((cu) => cu || r.cs?.mst || '')
        if (r.cs.channel_id) setKenhId((cu) => cu || String(r.cs?.channel_id))
      }
    } finally {
      setDangTra(false)
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    const input: CustomerInput = {
      name: name.trim() || null,
      phone: phone.trim() || null,
      address: address.trim() || null,
      province: province.trim() || null,
      company_invoice: company.trim() || null,
      tax_code: taxCode.trim() || null,
      note: note.trim() || null,
      channel_id: kenhId ? Number(kenhId) : null,
      email: email.trim() || null,
      ngay_sinh: ngaySinh.trim() || null,
      dia_chi_cty: diaChiCty.trim() || null,
      sdt_cty: sdtCty.trim() || null,
      email_cty: emailCty.trim() || null,
      nguoi_dai_dien: daiDien.trim() || null,
      chuc_vu_dai_dien: chucVu.trim() || null,
      sales_owner: salesOwner.trim() || null,
    }
    const res = await taoKhach(input)
    if (!res.ok) {
      setError(res.error)
      setSubmitting(false)
      return
    }
    thongBao.xong(`Đã tạo khách ${input.name ?? res.customer_code}`)
    if (onXong) onXong()
    else {
      router.push(`/sales/khach/${encodeURIComponent(res.customer_code)}`)
      router.refresh()
    }
  }

  // Số không lưu được → nói luật; lưu được nhưng lệch chuẩn (11 số, 84…) → câu nhắc như form khách CSKH.
  const nhacSdt = chanSdt(phone) ?? canhBaoSdt(phone)
  const cauNhac = khop ? nhanKetQuaTra(khop) : null

  return (
    <FormLayout onSubmit={submit} noValidate={false}>
      <Card className="space-y-3">
        {/* SĐT ĐẦU TIÊN — nhận diện người trước khi bắt gõ gì khác. */}
        <div>
          <FieldLabel htmlFor={fieldId + '-phone'} className="mb-1">SĐT</FieldLabel>
          <Input id={fieldId + '-phone'}
            className="font-mono" value={phone}
            inputMode="tel" placeholder="09xxxxxxxx"
            onChange={(e) => { setPhone(e.target.value); setKhop(null) }}
            onBlur={traSdt}
          />
          {dangTra && <p className="mt-1 text-xs text-muted-foreground">Đang tra SĐT…</p>}
          {nhacSdt && <p className="mt-1 text-xs text-(--color-text-warning)">{nhacSdt}</p>}
          {!dangTra && !khop && (
            <p className="mt-1 text-xs text-muted-foreground">Gõ SĐT trước — app tra xem đã có khách này chưa, khỏi tạo trùng.</p>
          )}
        </div>

        {/* Câu nhắc lấy từ hàm DÙNG CHUNG với CSKH: cùng tình huống, hai khu nói cùng một câu. */}
        {cauNhac && (
          <div className={`space-y-1.5 rounded-lg px-3 py-2 text-sm ${
            khop?.nhieuHoSo ? 'bg-(--color-background-danger-surface) text-(--color-text-danger)' : 'bg-(--color-background-warning-surface) text-(--color-text-warning)'}`}>
            <p>{cauNhac}</p>
            {khop?.sales?.customer_code && (
              <Link href={`/sales/khach/${encodeURIComponent(khop.sales.customer_code)}`}
                className="inline-block font-medium underline">
                Mở hồ sơ Sales: {khop.sales.name || khop.sales.customer_code}
              </Link>
            )}
            {khop?.cs && (
              <p className="text-xs">
                Bên CSKH: <b>{khop.cs.full_name}</b>
                {khop.cs.ma_kh && <span className="ml-1 font-mono text-[11px] opacity-70">{khop.cs.ma_kh}</span>}
                {' '}— thông tin đã điền sẵn xuống dưới, sửa được.
              </p>
            )}
          </div>
        )}

        <div>
          <FieldLabel htmlFor={fieldId + '-name'} className="mb-1">Tên khách</FieldLabel>
          <Input id={fieldId + '-name'} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid gap-3 border-none border-current sm:grid-cols-3">
          <div className="border-none border-current sm:col-span-2">
            <FieldLabel htmlFor={fieldId + '-address'} className="mb-1">Địa chỉ</FieldLabel>
            <Input id={fieldId + '-address'} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Số nhà, đường, phường/xã, quận/huyện" />
          </div>
          <div className="border-none border-current">
            <FieldLabel className="mb-1">Tỉnh / TP</FieldLabel>
            <ChonTinh value={province} onChange={setProvince} />
          </div>
        </div>
      </Card>

      {/* BUNG TẠI CHỖ — không rời màn, không mất chữ đã gõ. */}
      <Card className="p-0">
        <Collapsible open={nangCao} onOpenChange={setNangCao}>
          <CollapsibleTrigger asChild>
            <Button type="button" variant="ghost" className="h-auto w-full justify-between rounded-(--radius-xl) px-4 py-3">
              Thông tin nâng cao
              <CaretDown aria-hidden="true" className={nangCao ? 'rotate-180' : undefined} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-3 border-t border-border p-4">
          <div>
            <ChonKenh kenh={kenh} value={kenhId} onChange={setKenhId} />
            <p className="mt-1 text-xs text-muted-foreground">
              Khách lẻ hưởng khuyến mãi theo kênh này. Đại lý thì gán bậc ở <b>Đối tác đại lý</b>, không đặt ở đây.
            </p>
          </div>

          <FormGrid>
            <div>
              <FieldLabel htmlFor={fieldId + '-email'} className="mb-1">Email</FieldLabel>
              <Input id={fieldId + '-email'} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <FieldLabel htmlFor={fieldId + '-ngaySinh'} className="mb-1">Ngày sinh</FieldLabel>
              <Input id={fieldId + '-ngaySinh'} className="tabular-nums" type="date" value={ngaySinh} onChange={(e) => setNgaySinh(e.target.value)} />
            </div>
          </FormGrid>

          <div>
            <FieldLabel htmlFor={fieldId + '-sales-owner'} className="mb-1">Sales phụ trách</FieldLabel>
            <Combobox
              id={fieldId + '-sales-owner'}
              value={salesOwner || null}
              onValueChange={(v) => setSalesOwner(v ?? '')}
              options={nhanVien.map((n) => ({ gt: n.email, nhan: n.ten, phu: n.vai_tro.join(', ') }))}
              placeholder="Chưa giao"
              searchPlaceholder="Tìm nhân viên phụ trách…"
            />
          </div>

          <div className="border-t border-border pt-3">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Thông tin công ty</h4>
            <FormGrid>
              <div>
                <FieldLabel htmlFor={fieldId + '-company'} className="mb-1">Công ty xuất hoá đơn</FieldLabel>
                <Input id={fieldId + '-company'} value={company} onChange={(e) => setCompany(e.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor={fieldId + '-taxCode'} className="mb-1">Mã số thuế</FieldLabel>
                <Input id={fieldId + '-taxCode'} className="font-mono" value={taxCode} onChange={(e) => setTaxCode(e.target.value)} />
              </div>
              <div data-span="full">
                <FieldLabel htmlFor={fieldId + '-diaChiCty'} className="mb-1">Địa chỉ công ty</FieldLabel>
                <Input id={fieldId + '-diaChiCty'} value={diaChiCty} onChange={(e) => setDiaChiCty(e.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor={fieldId + '-sdtCty'} className="mb-1">SĐT công ty</FieldLabel>
                <Input id={fieldId + '-sdtCty'} className="font-mono" value={sdtCty} onChange={(e) => setSdtCty(e.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor={fieldId + '-emailCty'} className="mb-1">Email công ty</FieldLabel>
                <Input id={fieldId + '-emailCty'} type="email" value={emailCty} onChange={(e) => setEmailCty(e.target.value)} />
              </div>
              <div>
                <FieldLabel htmlFor={fieldId + '-daiDien'} className="mb-1">Người đại diện</FieldLabel>
                <Input id={fieldId + '-daiDien'} value={daiDien} onChange={(e) => setDaiDien(e.target.value)} placeholder="Người ký hợp đồng / hoá đơn" />
              </div>
              <div>
                <FieldLabel htmlFor={fieldId + '-chucVu'} className="mb-1">Chức danh</FieldLabel>
                <Input id={fieldId + '-chucVu'} value={chucVu} onChange={(e) => setChucVu(e.target.value)} placeholder="Giám đốc, Kế toán trưởng…" />
              </div>
            </FormGrid>
          </div>

          <div>
            <FieldLabel htmlFor={fieldId + '-note'} className="mb-1">Ghi chú</FieldLabel>
            <Textarea id={fieldId + '-note'} className="min-h-[72px]" value={note}
              onChange={(e) => setNote(e.target.value)} placeholder="Lưu ý khi chăm sóc khách này…" />
          </div>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* Lỗi NGAY TRÊN nút gửi (như OrderForm) — để ở đầu form là người bấm "Tạo khách" ở cuối trang không thấy. */}
      {error && <Alert color="danger"><AlertDescription>{error}</AlertDescription></Alert>}
      <FormFooter>
        <Button type="submit" loading={submitting} disabled={submitting}>
          {submitting ? 'Đang lưu…' : 'Tạo khách'}
        </Button>
        {onXong && (
          <Button variant="outline" disabled={submitting} onClick={onXong}>Huỷ</Button>
        )}
      </FormFooter>
    </FormLayout>
  )
}
