import { Alert, AlertDescription } from '@/components/ui/alert'
import { daCauHinhKho, kho } from '@/lib/kho/doc'
import { chanKho, coTheSuaKho } from '../_gac'
import { GhiChuKho, KhungBangKho, KhungKho, LoiKho, congCuKho, khoTu, ngayVN, thu } from '../_ui'
import { BangKiemKe } from './_bang'

export const metadata = { title: 'Kiểm kê · GWT Kho' }
export const dynamic = 'force-dynamic'

export default async function KhoKiemKePage({ searchParams }: { searchParams: Promise<{ kho?: string }> }) {
  await chanKho()
  const k = khoTu((await searchParams).kho)
  if (!(await coTheSuaKho())) {
    return (
      <KhungKho tieuDe="Kiểm kê" kho={k}>
        <Alert color="info"><AlertDescription>
          Kiểm kê ghi thẳng vào sổ kho nên cần quyền <b>Sửa sổ kho</b>.
        </AlertDescription></Alert>
      </KhungKho>
    )
  }
  if (!daCauHinhKho()) return <KhungKho tieuDe="Kiểm kê" kho={k}><LoiKho /></KhungKho>
  const [r, dm] = await Promise.all([thu(() => kho().ton(k)), thu(() => kho().danhMuc())])
  if (!r.ok) return <KhungKho tieuDe="Kiểm kê" kho={k}><LoiKho loi={r.loi} /></KhungKho>

  return (
    <KhungBangKho>
      <BangKiemKe
        key={k}
        kho={k}
        dong={r.v.dong.map((d) => ({ ma: d.internal_code, ten: d.ten, don_vi: d.don_vi, ton: d.ton }))}
        danhMuc={dm.ok ? dm.v : []}
        congCu={congCuKho}
        canhBao={!dm.ok && <Alert color="warning"><AlertDescription>Chưa tải được danh mục mã ({dm.loi}) — chỉ kiểm được các mã có trong bảng.</AlertDescription></Alert>}
        ghiChu={<GhiChuKho moTa={`Tồn sổ tính từ dòng đã duyệt, ghi gần nhất ${ngayVN(r.v.ghiGanNhat)}. Phần chênh tính theo tồn lúc bấm ghi, có thể khác bảng này nếu sổ vừa có dòng mới`} />}
      />
    </KhungBangKho>
  )
}
