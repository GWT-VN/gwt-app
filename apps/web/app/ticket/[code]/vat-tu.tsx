'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus, Trash } from '@phosphor-icons/react/ssr'
import { addTicketItem, deleteTicketItem, searchSerials, type CatalogItem, type TicketMuc } from '@/app/actions'
import type { MayKhach } from '@/app/ticket/loi-actions'
import { Button } from '@/components/ui/button'
import { ChoiceLabel, Checkbox } from '@/components/ui/checkbox'
import { Combobox } from '@/components/ui/combobox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DatePicker } from '@/components/ui/date-picker'
import { EmptyState } from '@/components/ui/empty-state'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { FormGrid } from '@/components/ui/form-layout'
import { Input } from '@/components/ui/input'
import { OTien } from '@/components/ui/input-group'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@/components/ui/item'
import { thongBao } from '@/components/ui/sonner'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { ngayVNHomNay } from '@/lib/loi/ngayTicket'

type Loai = TicketMuc['loai']
type KQ = { ok: true } | { ok: false; error: string }
const tien = (n: number) => `${n.toLocaleString('vi-VN')} ₫`

/**
 * Tab Vật tư của TRANG CHI TIẾT ticket (CEO 09/12 "dựng lại theo DS", thay form `TicketItems` cũ): danh sách = DS `Item outline sm`
 * như tab Vật tư của panel (tên hạng mục · mã · SL · tiền · thu phí/miễn phí); thêm / xoá qua `ConfirmDialog` DS. Chỉ dựng khi
 * người xem có quyền chi phí (server vẫn rào ở addTicketItem / deleteTicketItem).
 */
export function VatTuTicket({
  ma,
  serial,
  items,
  catalog,
  mayKhach,
}: {
  ma: string
  /** Serial máy của ticket — mặc định "máy cũ" khi đổi máy. */
  serial: string | null
  items: TicketMuc[]
  catalog: CatalogItem[]
  mayKhach: MayKhach[]
}) {
  const router = useRouter()
  const ten = useMemo(() => new Map(catalog.map((c) => [c.code, c.ten ?? c.code])), [catalog])
  const tuyChon = useMemo(() => catalog.map((c) => ({ gt: c.code, nhan: c.ten ?? c.code, phu: c.danh_muc === 'Services' ? 'DV' : undefined })), [catalog])
  const mayCu = useMemo(() => {
    const ds = mayKhach.map((m) => ({ gt: m.serial, nhan: m.serial, phu: m.internal_code ?? m.product_name ?? undefined }))
    return serial && !ds.some((m) => m.gt === serial) ? [{ gt: serial, nhan: serial }, ...ds] : ds
  }, [mayKhach, serial])

  // Hộp Thêm
  const [mo, setMo] = useState(false)
  const [loai, setLoai] = useState<Loai>('hang_muc')
  const [hangMuc, setHangMuc] = useState<string | null>(null)
  const [soLuong, setSoLuong] = useState('1')
  const [soTien, setSoTien] = useState<number | null>(null)
  const [thuPhi, setThuPhi] = useState(true)
  const [ngayThu, setNgayThu] = useState<string | null>(ngayVNHomNay())
  const [cu, setCu] = useState<string | null>(serial)
  const [moi, setMoi] = useState<string | null>(null)
  const [ghiChu, setGhiChu] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  // Hộp Xoá
  const [xoa, setXoa] = useState<TicketMuc | null>(null)

  const moThem = () => {
    setLoai('hang_muc')
    setHangMuc(null)
    setSoLuong('1')
    setSoTien(null)
    setThuPhi(true)
    setNgayThu(ngayVNHomNay())
    setCu(serial)
    setMoi(null)
    setGhiChu('')
    setLoi(null)
    setMo(true)
  }
  const sl = Number(soLuong)
  const thieu = loai === 'hang_muc' ? !hangMuc || !(sl >= 1) || (soTien != null && soTien <= 0) || (thuPhi && !ngayThu) : !cu || !moi
  const chay = async (p: Promise<KQ>, xong: string) => {
    const r = await p
    if (!r.ok) {
      setLoi(r.error)
      throw new Error(r.error)
    }
    thongBao.xong(xong)
    router.refresh()
  }
  const tenMuc = (x: TicketMuc) =>
    x.loai === 'doi_may' ? `Đổi máy ${x.serial_cu ?? '?'} → ${x.serial_moi ?? '?'}` : (ten.get(x.catalog_code ?? '') ?? x.catalog_code ?? 'Hạng mục')

  const nutThem = (
    // Cùng khuôn "+ Thêm lần lỗi" / "+ Ticket mới": viền, bo 8, cao 32.
    <Button variant="outline" shape="rounded" size="xs" className="rounded-(--radius-md)" onClick={moThem}>
      <Plus aria-hidden="true" />
      Thêm vật tư
    </Button>
  )

  return (
    <>
      {items.length ? (
        <div className="flex flex-col items-start gap-3 border-none border-current">
          <ItemGroup className="gap-2 self-stretch">
            {items.map((x) => (
              <Item key={x.id} size="sm" variant="outline">
                <ItemContent>
                  <ItemTitle>{tenMuc(x)}</ItemTitle>
                  <ItemDescription>
                    <span className="tabular-nums">
                      {[
                        x.loai === 'hang_muc' && x.catalog_code,
                        x.loai === 'hang_muc' && x.so_luong != null && `SL ${x.so_luong}`,
                        x.so_tien != null && tien(x.so_tien),
                        x.loai === 'hang_muc' && (x.tinh_phi ? `Thu phí${x.ngay_thu_phi ? ` ${hienNgay(x.ngay_thu_phi)}` : ''}` : 'Miễn phí'),
                        x.mo_ta,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <TooltipNhanh content="Xoá">
                    <Button variant="ghost" size="icon-sm" aria-label={`Xoá ${tenMuc(x)}`} onClick={() => (setLoi(null), setXoa(x))}>
                      <Trash aria-hidden="true" />
                    </Button>
                  </TooltipNhanh>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
          {nutThem}
        </div>
      ) : (
        <EmptyState size="sm" tieuDe="Chưa ghi vật tư" moTa="Linh kiện, chi phí, đổi máy của ticket này.">
          {nutThem}
        </EmptyState>
      )}

      <ConfirmDialog
        open={mo}
        onOpenChange={setMo}
        tieuDe="Thêm vật tư"
        moTa={`Ticket ${ma}.`}
        nutXacNhan="Thêm"
        khoaXacNhan={thieu}
        loi={loi}
        onXacNhan={() =>
          chay(
            addTicketItem(ma, {
              loai,
              catalog_code: loai === 'hang_muc' ? hangMuc! : undefined,
              so_luong: loai === 'hang_muc' ? sl : 1,
              mo_ta: ghiChu,
              so_tien: soTien,
              tinh_phi: loai === 'hang_muc' && thuPhi,
              serial_cu: loai === 'doi_may' ? cu! : undefined,
              serial_moi: loai === 'doi_may' ? moi! : undefined,
              ngay_thu_phi: loai === 'hang_muc' && thuPhi ? ngayThu : null,
            }),
            'Đã thêm vật tư',
          )
        }
      >
        <FieldGroup>
          {/* Tab segment rect full ngang — cùng khuôn "Cá nhân · Công ty" ở panel Sửa khách (CEO 09/12 "dùng tab segment"). */}
          <Tabs value={loai} onValueChange={(v) => setLoai(v as Loai)}>
            <TabsList variant="rect" aria-label="Loại mục" className="flex w-full">
              <TabsTrigger value="hang_muc" className="flex-1 justify-center">
                Hạng mục
              </TabsTrigger>
              <TabsTrigger value="doi_may" className="flex-1 justify-center">
                Đổi máy
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {loai === 'hang_muc' ? (
            <>
              <Field>
                <FieldLabel>Hạng mục</FieldLabel>
                <Combobox aria-label="Hạng mục" options={tuyChon} value={hangMuc} onValueChange={setHangMuc} placeholder="Chọn mã hoặc tên…" />
              </Field>
              <FormGrid>
                <Field>
                  <FieldLabel htmlFor="vt-sl">Số lượng</FieldLabel>
                  <Input id="vt-sl" inputMode="numeric" value={soLuong} onChange={(e) => setSoLuong(e.target.value.replace(/\D/g, ''))} aria-invalid={!(sl >= 1)} />
                </Field>
                <Field>
                  <FieldLabel htmlFor="vt-tien">Thành tiền</FieldLabel>
                  <OTien id="vt-tien" value={soTien} onValueChange={setSoTien} placeholder="Không thu" />
                </Field>
              </FormGrid>
              <ChoiceLabel>
                <Checkbox checked={thuPhi} onCheckedChange={(v) => setThuPhi(v === true)} /> Thu phí khách
              </ChoiceLabel>
              {thuPhi && (
                <Field>
                  <FieldLabel>Ngày thu</FieldLabel>
                  <DatePicker value={ngayThu} onValueChange={setNgayThu} max={ngayVNHomNay()} aria-label="Ngày thu" />
                </Field>
              )}
            </>
          ) : (
            // Một cột: serial 20 ký tự không bị cắt (chia đôi hàng chỉ còn ~120px chữ).
            <>
              <Field>
                <FieldLabel>Máy cũ (thu hồi)</FieldLabel>
                <Combobox aria-label="Máy cũ (thu hồi)" options={mayCu} value={cu} onValueChange={setCu} placeholder="Chọn serial…" />
              </Field>
              <Field>
                <FieldLabel>Máy mới (đổi cho khách)</FieldLabel>
                <Combobox
                  aria-label="Máy mới (đổi cho khách)"
                  tim={timSerial}
                  value={moi}
                  onValueChange={setMoi}
                  mucDangChon={moi ? { gt: moi, nhan: moi } : undefined}
                  placeholder="Tìm serial trong kho…"
                />
              </Field>
            </>
          )}
          <Field>
            <FieldLabel htmlFor="vt-ghi-chu">Ghi chú</FieldLabel>
            <Input id="vt-ghi-chu" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="Tuỳ chọn" />
          </Field>
        </FieldGroup>
      </ConfirmDialog>

      <ConfirmDialog
        open={!!xoa}
        onOpenChange={(o) => !o && setXoa(null)}
        color="danger"
        icon={<Trash aria-hidden="true" />}
        tieuDe={`Xoá "${xoa ? tenMuc(xoa) : ''}"?`}
        moTa="Mục này bị xoá khỏi ticket, không lấy lại được."
        nutXacNhan="Xoá"
        pha
        loi={loi}
        onXacNhan={() => chay(deleteTicketItem(xoa!.id, ma), 'Đã xoá vật tư')}
      />
    </>
  )
}

/** Serial trong kho (serial_registry) — giữ tham chiếu cố định cho Combobox `tim`. */
const timSerial = (q: string) => searchSerials(q, 20).then((ds) => ds.map((s) => ({ gt: s.serial, nhan: s.serial, phu: s.internal_code ?? s.model ?? undefined })))
