import { Alert, AlertDescription } from '@/components/ui/alert'
import { daCauHinhKho, kho } from '@/lib/kho/doc'
import { chanKho, coTheSuaKho } from '../_gac'
import { GhiChuKho, KhungBangKho, KhungKho, LoiKho, congCuKho, khoTu, ngayVN, thu } from '../_ui'
import { gopKiem } from '@/lib/kho/tep'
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
  const [r, dm, bc] = await Promise.all([thu(() => kho().ton(k)), thu(() => kho().danhMuc()), k === 'KG' ? thu(() => kho().baoCaoKho(k)) : null])
  if (!r.ok) return <KhungKho tieuDe="Kiểm kê" kho={k}><LoiKho loi={r.loi} /></KhungKho>

  // Kim Giang: bảng gồm cả mã có trong báo cáo Viettel Post mới nhất, để thấy mã nào chưa đếm.
  const vtp = bc?.ok && bc.v ? gopKiem(bc.v.dong.map((d) => ({ sp: d.sp, dem: d.ton })), bc.v.dong) : null
  const coSo = new Set(r.v.dong.map((d) => d.internal_code))
  const tenMa = new Map((dm.ok ? dm.v : []).map((d) => [d.ma, d.ten]))
  const themVtp = Object.keys(vtp?.dem ?? {}).filter((ma) => !coSo.has(ma)).sort().map((ma) => ({ ma, ten: tenMa.get(ma) ?? vtp!.ten[ma], don_vi: null, ton: null }))

  return (
    <KhungBangKho>
      <BangKiemKe
        key={k}
        kho={k}
        dong={[...r.v.dong.map((d) => ({ ma: d.internal_code, ten: d.ten, don_vi: d.don_vi, ton: d.ton })), ...themVtp]}
        vtp={k === 'KG' ? vtp?.dem ?? {} : undefined}
        danhMuc={dm.ok ? dm.v : []}
        congCu={congCuKho(k)}
        canhBao={<>
          {!dm.ok && <Alert color="warning"><AlertDescription>Chưa tải được danh mục mã ({dm.loi}) — chỉ kiểm được các mã có trong bảng.</AlertDescription></Alert>}
          {bc && !bc.ok && <Alert color="warning"><AlertDescription>Chưa đọc được báo cáo Viettel Post ({bc.loi}) — cột Sổ VTP để trống.</AlertDescription></Alert>}
          {bc?.ok && !bc.v && <Alert color="info"><AlertDescription>Chưa có báo cáo Viettel Post nào nên cột Sổ VTP để trống. Bấm “Cập nhật từ báo cáo VTP” để tải lên trước khi kiểm.</AlertDescription></Alert>}
        </>}
        ghiChu={<GhiChuKho kho={k} moTa={`Tồn sổ tính từ dòng đã duyệt${r.v.ghiGanNhat ? `, ghi gần nhất ${ngayVN(r.v.ghiGanNhat)}` : ''}. Phần chênh tính theo tồn lúc bấm ghi, có thể khác bảng này nếu sổ vừa có dòng mới${bc?.ok && bc.v ? `. Sổ VTP là báo cáo xuất ${ngayVN(bc.v.xuatLuc)}. Kiểm xong, xuất ngay một báo cáo mới và tải lên để lần sau tính từ mốc đó` : ''}`} />}
      />
    </KhungBangKho>
  )
}
