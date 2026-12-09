import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ManV2 } from '@/components/khung/ManV2'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { PageHeader } from '@/components/ui/page-header'
import { chanNeuThieuQuyen } from '@/lib/nen-tang/kiem-quyen'
import Link from 'next/link'
import { Suspense } from 'react'
import { listTabView } from '@/app/actions'
import { KhungChon, boDau, sapXepHopLe } from '@/bang'
import { apLoc, docTatCa, type TruongDuLieu } from '@/bang/locTruong'
import { BangLechQuyen } from '@/components/BangLechQuyen'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { MaTranQuyen } from '@/components/MaTranQuyen'
import { docLech, docMaTran } from '@/lib/nen-tang/ma-tran'
import { hoiQuyen, maTranDangLamLuat } from '@/lib/nen-tang/kiem-quyen'
import type { DongLech } from '@/lib/nen-tang/ma-tran'
import { QUYEN } from '@/lib/nen-tang/quyen'
import { soSanh } from '@/app/sales/_trang'
import { TRUONG_LECH, maTranNoi, tenViec } from './truong-lech-quyen'

/** Lọc trong bộ nhớ: `docLech` trả tối đa 300 dòng. */
const DU_LIEU: TruongDuLieu<DongLech>[] = [{ id: 'mt', kieu: 'chon', lay: maTranNoi }]
/** Cột sắp được (⇅ như Khách hàng — sắp phía server qua `?cot=&chieu=`); mặc định = thứ tự `docLech` (nhiều lần trước). */
const SAP: Record<string, (d: DongLech) => string | number | null> = {
  viec: tenViec, email: (d) => d.email, so_lan: (d) => d.so_lan, lan_cuoi: (d) => d.lan_cuoi,
}

export default async function PhanQuyenPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // Rào THẬT của trang này.
  await chanNeuThieuQuyen('he_thong.phan_quyen', 'ADMIN')
  const sp = await searchParams
  const [maTran, lech, tabRieng, quyen] = await Promise.all([
    docMaTran(), docLech(), listTabView('lech_quyen_tab'), hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
  ])
  const lamLuat = maTranDangLamLuat()
  const q = boDau((sp.q ?? '').trim()).toLowerCase()
  const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP), { cot: 'so_lan', tang: false })
  const dsLech = apLoc(
    lech.filter((d) => !q || boDau(`${d.email ?? ''} ${d.ma_quyen} ${tenViec(d)}`).toLowerCase().includes(q)),
    docTatCa(sp, TRUONG_LECH),
    DU_LIEU,
  ).sort(soSanh(SAP[sapXep.cot], sapXep.tang))

  return (
    <ManV2>
      <TrangDuLieu className="space-y-4">
        <PageHeader tieuDe="Phân quyền theo vai trò"
          duongDan={<Button asChild variant="ghost"><Link href="/nhan-vien">← Nhân viên</Link></Button>}
        />

        {lamLuat ? (
          <Alert color="danger">
            <AlertTitle>⚡ Ma trận ĐANG LÀ LUẬT THẬT — bỏ tick một ô là người đó mất việc đó ngay.</AlertTitle>
            <AlertDescription>
              Không còn chạy thử. Muốn quay về luật cũ thì đặt biến môi trường
              <code className="mx-1 text-xs">MA_TRAN_QUYEN=off</code> rồi khởi động lại — mất khoảng một
              phút, không cần deploy lại.
            </AlertDescription>
          </Alert>
        ) : (
          <Alert color="warning">
            <AlertTitle>Ma trận đang CHẠY THỬ — tick ở đây chưa đổi quyền thật của ai.</AlertTitle>
            <AlertDescription>
              Luật quyết định hiện vẫn là luật cũ trong code. Bảng này được lưu lại và
              đối chiếu, để anh chỉnh cho đúng ý trước khi bật làm luật thật. Bật rồi thì mỗi ô
              bỏ tick là một người mất một việc — nên chỉnh xong hãy báo.
            </AlertDescription>
          </Alert>
        )}

        <p className="text-sm text-muted-foreground">
          {QUYEN.length} việc trong app, gom từ 149 thao tác thật. Cột <b>Quản trị</b> khoá cứng
          toàn quyền — bỏ tick là khoá chết chính màn hình này. Kéo ngang để thấy hết vai trò;
          cột việc luôn dính bên trái. Di chuột vào tên cột để xem tên vai trò đầy đủ.
        </p>

        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
          <KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={{}}>
            <Suspense>
              <BangLechQuyen ds={dsLech} sapXep={sapXep} tong={lech.length} tabRieng={tabRieng} quyenTabChung={quyen.viewChung} />
            </Suspense>
          </KhungChon>
        </CauHinhBangDs>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-foreground">Ma trận</h2>
          <MaTranQuyen maTran={maTran} />
        </section>
      </TrangDuLieu>
    </ManV2>
  )
}
