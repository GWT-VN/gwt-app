'use client'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import type { Kenh } from '@/app/actions'
import { suaKhach, type NhanVienChon } from '@/app/sales/actions'
import type { CustomerInput } from '@/app/sales/_types'
import { CustomerActions } from '@/app/sales/CustomerActions'
import { ChonTinh } from '@/components/ChonTinh'
import { DuongVe, MaBanGhi, MucGiua } from '@/components/khung/DuongVe'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Combobox } from '@/components/ui/combobox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { FormGrid, FormSection } from '@/components/ui/form-layout'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { thongBao } from '@/components/ui/sonner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { canhBaoSdt, chanSdt } from '@/lib/sdt'
import { FORM_SUA, LUOI_SUA, NHOM_SUA, THE_SUA } from './SuaKhach'
import { lamMoiHoSo } from './use-ho-so'

export type DuLieuSuaSales = {
  initial: CustomerInput
  kenh: Kenh[]
  nhanVien: NhanVienChon[]
  /** Khách từ Google Sheet: ô Sheet dựng lại từ đơn thì khoá, sửa cũng bị đè. */
  khoaSheet: boolean
}

/** Panel "Chỉnh sửa thông tin" của khách Sales — cùng khung panel với `useTheSuaKhach` (CEO 23/12 "cùng format KH"). */
export function useTheSuaKhachSales({ mo, dong, ma, ten, maKh, sua }: {
  mo: boolean; dong: () => void; ma: string; ten: string; maKh: string | null; sua: DuLieuSuaSales | null
}) {
  const [busy, setBusy] = useState(false)
  if (!mo || !sua) return null
  return {
    ma: 'Chỉnh sửa thông tin',
    nhan: 'Chỉnh sửa thông tin',
    khongLuot: true,
    dauTrang: (
      <DuongVe phang macDinh={{ nhan: 'Khách hàng', href: '/sales/khach' }} hienTai="Chỉnh sửa thông tin">
        <MucGiua href={`/sales/khach/${encodeURIComponent(ma)}`} onClick={dong}>
          {ten}
        </MucGiua>
      </DuongVe>
    ),
    noiDung: <FormSuaKhachSales ma={ma} maKh={maKh} sua={sua} onXong={dong} setBusy={setBusy} />,
    chan: <ChanSuaKhachSales ma={ma} busy={busy} huy={dong} khoaSheet={sua.khoaSheet} />,
  }
}

/** Hàng nút: Xoá khách (chỉ khách tạo trên app) ở mép trái · Huỷ · Lưu. */
export function ChanSuaKhachSales({ ma, busy, huy, khoaSheet }: { ma: string; busy: boolean; huy: () => void; khoaSheet: boolean }) {
  return (
    <>
      {!khoaSheet && (
        <div className="mr-auto border-none border-current">
          <CustomerActions customerCode={ma} />
        </div>
      )}
      <Button type="button" variant="outline" disabled={busy} onClick={huy}>
        Huỷ
      </Button>
      <Button type="submit" form="sua-khach-sales" loading={busy}>
        Lưu
      </Button>
    </>
  )
}

/** Bộ ô của khách Sales trong đúng khuôn form sửa khách: tên ở tiêu đề, tab Cá nhân · Công ty, mỗi nhóm một card. */
export function FormSuaKhachSales({ ma, maKh, sua: { initial, kenh, nhanVien, khoaSheet }, onXong, setBusy }: {
  ma: string; maKh: string | null; sua: DuLieuSuaSales; onXong: () => void; setBusy: (b: boolean) => void
}) {
  const router = useRouter()
  const [f, setF] = useState(initial)
  const [loi, setLoi] = useState<string | null>(null)
  const dat = (k: keyof CustomerInput, v: string | number | null) => setF((x) => ({ ...x, [k]: v }))

  async function luu() {
    setLoi(null)
    setBusy(true)
    // Ô chữ trống → null (y form tạo khách Sales).
    const gui = Object.fromEntries(
      Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]),
    ) as CustomerInput
    const r = await suaKhach(ma, gui).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : String(e) }))
    setBusy(false)
    if (!r.ok) return setLoi(r.error)
    thongBao.xong(`${gui.name ?? ma}: đã lưu thông tin`)
    lamMoiHoSo()
    router.refresh()
    onXong()
  }

  const o = (k: Exclude<keyof CustomerInput, 'channel_id'>, nhan: string, p: { span?: boolean; type?: string; khoa?: boolean; mo?: ReactNode } = {}) => (
    <Field data-span={p.span ? 'full' : undefined}>
      <FieldLabel htmlFor={`sks-${k}`}>{nhan}</FieldLabel>
      <Input
        id={`sks-${k}`}
        type={p.type}
        value={f[k] ?? ''}
        disabled={p.khoa && khoaSheet}
        inputMode={p.type === 'tel' ? 'tel' : undefined}
        className={p.type === 'tel' || p.type === 'date' ? 'tabular-nums' : undefined}
        onChange={(e) => dat(k, e.target.value)}
      />
      {p.mo && <FieldDescription>{p.mo}</FieldDescription>}
    </Field>
  )

  return (
    <form
      id="sua-khach-sales"
      className={FORM_SUA}
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void luu()
      }}
    >
      <div className="mb-4 border-none border-current [&_[data-slot=page-header-top]]:min-h-0">
        <PageHeader
          duongDan={maKh ? <MaBanGhi hienTai={<span className="font-medium normal-nums">{maKh}</span>} /> : undefined}
          tieuDe={
            <Textarea
              variant="tran"
              rows={1}
              aria-label="Tên KH"
              placeholder="Tên KH"
              spellCheck={false}
              // Khách từ Sheet: tên do Sheet giữ → chỉ đọc (không `disabled` cho khỏi mờ tiêu đề).
              readOnly={khoaSheet}
              autoFocus={!khoaSheet}
              value={f.name ?? ''}
              onChange={(e) => dat('name', e.target.value.replace(/\n/g, ' '))}
              onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
            />
          }
        />
      </div>
      {khoaSheet && (
        <Alert className="mb-4">
          <AlertDescription>
            Khách từ Google Sheet: tên, SĐT, địa chỉ, tên công ty, MST và ghi chú sửa ở dòng đơn trên Sheet. Các ô còn lại sửa ở đây.
          </AlertDescription>
        </Alert>
      )}
      <Tabs defaultValue="ca-nhan">
        <TabsList variant="rect" aria-label="Phần thông tin" className="mb-4 flex w-full">
          <TabsTrigger value="ca-nhan" className="flex-1 justify-center">
            Cá nhân
          </TabsTrigger>
          <TabsTrigger value="cong-ty" className="flex-1 justify-center">
            Công ty
          </TabsTrigger>
        </TabsList>
        <TabsContent value="ca-nhan" className="flex flex-col gap-6 pt-0">
          <FormSection tieuDe="Thông tin KH" className={NHOM_SUA}>
            <Card className={THE_SUA}>
              <FormGrid className={LUOI_SUA}>
                {o('phone', 'SĐT', { type: 'tel', khoa: true, mo: khoaSheet ? undefined : (chanSdt(f.phone, initial.phone) ?? canhBaoSdt(f.phone)) })}
                {o('email', 'Email', { type: 'email' })}
                {o('ngay_sinh', 'Ngày sinh', { type: 'date' })}
              </FormGrid>
            </Card>
          </FormSection>
          <FormSection tieuDe="Địa chỉ" className={NHOM_SUA}>
            <Card className={THE_SUA}>
              <FormGrid className={LUOI_SUA}>
                {o('address', 'Địa chỉ', { span: true, khoa: true })}
                {khoaSheet ? (
                  o('province', 'Tỉnh / TP', { khoa: true })
                ) : (
                  <Field>
                    <FieldLabel>Tỉnh / TP</FieldLabel>
                    <ChonTinh value={f.province ?? ''} onChange={(v) => dat('province', v)} />
                  </Field>
                )}
              </FormGrid>
            </Card>
          </FormSection>
          <FormSection tieuDe="Bán hàng" className={NHOM_SUA}>
            <Card className={THE_SUA}>
              <FormGrid className={LUOI_SUA}>
                <Field>
                  <FieldLabel htmlFor="sks-owner">Sales phụ trách</FieldLabel>
                  <Combobox
                    id="sks-owner"
                    value={f.sales_owner || null}
                    onValueChange={(v) => dat('sales_owner', v ?? null)}
                    options={nhanVien.map((n) => ({ gt: n.email, nhan: n.ten }))}
                    placeholder="Chưa giao"
                    searchPlaceholder="Tìm nhân viên…"
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="sks-kenh">Kênh bán hàng</FieldLabel>
                  <Combobox
                    id="sks-kenh"
                    value={f.channel_id == null ? null : String(f.channel_id)}
                    onValueChange={(v) => dat('channel_id', v ? Number(v) : null)}
                    options={kenh.map((k) => ({ gt: String(k.id), nhan: [k.channel_l1, k.channel_l2].filter(Boolean).join(' › ') }))}
                    placeholder="Không qua kênh nào"
                    searchPlaceholder="Tìm kênh…"
                  />
                </Field>
              </FormGrid>
            </Card>
          </FormSection>
          <FormSection tieuDe="Thông tin khác" className={NHOM_SUA}>
            <Card className={THE_SUA}>
              <FormGrid className={LUOI_SUA}>{o('note', 'Ghi chú', { span: true, khoa: true })}</FormGrid>
            </Card>
          </FormSection>
        </TabsContent>
        <TabsContent value="cong-ty" className="flex flex-col gap-6 pt-0">
          <FormSection tieuDe="Công ty" className={NHOM_SUA}>
            <Card className={THE_SUA}>
              <FormGrid className={LUOI_SUA}>
                {o('company_invoice', 'Tên công ty', { span: true, khoa: true })}
                {o('tax_code', 'Mã số thuế', { span: true, khoa: true })}
                {o('dia_chi_cty', 'Địa chỉ công ty (đăng ký thuế)', { span: true })}
              </FormGrid>
            </Card>
          </FormSection>
          <FormSection tieuDe="Người đại diện" className={NHOM_SUA}>
            <Card className={THE_SUA}>
              <FormGrid className={LUOI_SUA}>
                {o('nguoi_dai_dien', 'Họ tên')}
                {o('chuc_vu_dai_dien', 'Chức danh')}
              </FormGrid>
            </Card>
          </FormSection>
          <FormSection tieuDe="Liên hệ" className={NHOM_SUA}>
            <Card className={THE_SUA}>
              <FormGrid className={LUOI_SUA}>
                {o('sdt_cty', 'SĐT công ty', { type: 'tel' })}
                {o('email_cty', 'Email công ty', { type: 'email' })}
              </FormGrid>
            </Card>
          </FormSection>
        </TabsContent>
      </Tabs>
      {loi && <FieldError className="mt-4">{loi}</FieldError>}
    </form>
  )
}

/** Form sửa trên TRANG riêng (`/sales/khach/[code]/sua`) — cho khách đã nối CSKH, nơi trang khách sửa hồ sơ CSKH. */
export function TrangSuaKhachSales({ ma, maKh, sua }: { ma: string; maKh: string | null; sua: DuLieuSuaSales }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const ve = () => router.push(`/sales/khach/${encodeURIComponent(ma)}`)
  return (
    <div className="flex flex-col gap-6 border-none border-current">
      <FormSuaKhachSales ma={ma} maKh={maKh} sua={sua} onXong={ve} setBusy={setBusy} />
      <div className="flex items-center justify-end gap-2 border-none border-current">
        <ChanSuaKhachSales ma={ma} busy={busy} huy={ve} khoaSheet={sua.khoaSheet} />
      </div>
    </div>
  )
}
