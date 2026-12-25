'use client'

import { useState } from 'react'
import { ganDaiLyChoMay, type DonDaiLy, type DoiTac } from '@/app/actions'
import { Combobox } from '@/components/ui/combobox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { thongBao } from '@/components/ui/sonner'

/**
 * Hộp nối một máy với ĐỐI TÁC đã bán ra nó (đại lý · KTS · KOL), và nếu biết thì cả đơn của họ.
 *
 * CEO 22/08/2026: khách kích hoạt bảo hành trên CS thường không có bên Sales vì người mua là đại lý — cần biết để tính hoa hồng
 * và biết gọi ai khi máy có vấn đề. ĐƠN LÀ TUỲ CHỌN (CEO sửa bản đầu): POU thường chỉ biết khách của đại lý nào chứ không biết
 * đơn nào; bắt chọn đơn là ép CS bỏ trống hoặc chọn bừa. Đặt ở MÁY chứ không ở khách: một khách có thể mua qua hai đại lý.
 */
export function HopGanDaiLy({
  serial, goi, daiLyTen, daiLyDon, doiTacList, donList, dong, onXong,
}: {
  serial: string
  /** Tên máy ngắn trên tiêu đề hộp ("CTS20"). */
  goi: string
  daiLyTen: string | null
  daiLyDon: string | null
  doiTacList: DoiTac[]
  donList: DonDaiLy[]
  dong: () => void
  onXong: () => void
}) {
  const [doiTac, setDoiTac] = useState(daiLyTen)
  const [don, setDon] = useState(daiLyDon)
  const [loi, setLoi] = useState<string | null>(null)
  // Bấm ✕ ở ô đại lý rồi lưu = gỡ.
  const luu = async () => {
    setLoi(null)
    const r = await ganDaiLyChoMay(serial, doiTac, don)
    if (!r.ok) { setLoi(r.error); throw new Error(r.error) }
    thongBao.xong(doiTac ? `${goi}: đã gắn đại lý ${doiTac}` : `${goi}: đã gỡ đại lý`)
    onXong()
  }
  // Chỉ hiện đơn của ĐÚNG đối tác đang chọn — hơn trăm đơn mà không lọc thì CS phải tự dò.
  const donCua = doiTac ? donList.filter((d) => d.dai_ly.toLowerCase().includes(doiTac.toLowerCase())) : []
  return (
    <ConfirmDialog open onOpenChange={(m) => !m && dong()} tieuDe={`Đại lý của ${goi}`} moTa={`Serial ${serial}. Người bán máy này cho khách.`}
      nutXacNhan={daiLyTen && !doiTac ? 'Gỡ đại lý' : 'Lưu'} khoaXacNhan={!doiTac && !daiLyTen} loi={loi} onXacNhan={luu}>
      <FieldGroup>
        <Field>
          <FieldLabel id="dai-ly" required>Đại lý / KTS / KOL</FieldLabel>
          <Combobox aria-labelledby="dai-ly" value={doiTac} onValueChange={(v) => { setDoiTac(v); setDon(null) }}
            options={doiTacList.map((d) => ({ gt: d.ten, nhan: d.ten, phu: d.loai }))} placeholder="Chọn đại lý…" searchPlaceholder="Gõ tên đại lý…" />
        </Field>
        <Field>
          <FieldLabel id="don-dai-ly">Đơn của đại lý</FieldLabel>
          {/* Gõ tên khách trên đơn cũng ra — CS thường nhớ tên khách hơn mã đơn. */}
          <Combobox aria-labelledby="don-dai-ly" value={don} onValueChange={setDon} disabled={!doiTac}
            options={donCua.map((d) => ({ gt: d.order_code, nhan: d.order_code, phu: [d.ngay, d.khach_tren_don, d.mat_hang].filter(Boolean).join(' · ') }))}
            placeholder={doiTac ? 'Chọn đơn…' : 'Chọn đại lý trước'} searchPlaceholder="Gõ mã đơn hoặc tên khách trên đơn…" />
          <FieldDescription>Không bắt buộc, chưa biết thì bỏ trống.</FieldDescription>
        </Field>
      </FieldGroup>
    </ConfirmDialog>
  )
}
