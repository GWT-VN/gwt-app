import { Suspense } from 'react'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { listKhachChoDuyet, type KhachTom } from '@/app/actions'
import { soSanh } from '@/app/sales/_trang'
import { boDau, KhungChon, sapXepHopLe } from '@/bang'
import { ChonKieuLap } from '@/components/ChonKieuLap'
import { DuyetKhachList } from '@/components/DuyetList'
import { ManV2 } from '@/components/khung/ManV2'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { PageHeader } from '@/components/ui/page-header'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'

const SAP: Record<string, (k: KhachTom) => string | null> = { full_name: (k) => k.full_name }
/**
 * Một tab cố định, KHÔNG tab tự tạo: khoá `duyet_tab` là của /duyet (tab lưu ở đây sẽ hiện bên đó) — trang này chưa có khoá
 * `bang_view` riêng (lib/tab-view.ts, ngoài phạm vi màn).
 */
const TAB = { coDinh: [{ v: 'khach', ten: 'Khách chờ duyệt', loc: '' }], rieng: [], quyenChung: false }

export default async function DangKyBHPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  // Hỏi quyền TRƯỚC rồi mới đọc hàng chờ: listKhachChoDuyet() tự gác bằng
  // cs.khach.duyet_cho và ĐÁ VỀ TRANG CHỦ nếu thiếu — gọi vô điều kiện là nhân
  // viên thường mở trang này liền bị văng, dù phần đăng ký bảo hành phía trên
  // vốn dành cho họ.
  const quyen = await hoiQuyen({ duyetKhach: ['cs.khach.duyet_cho', 'QUANLY'] })
  const choDuyet = quyen.duyetKhach ? await listKhachChoDuyet() : []
  // Tìm + ⇅ áp ở đây (hàng chờ tải trọn) — cùng cách /duyet tab Khách mới. Mặc định = thứ tự server (mới gửi trước).
  const q = boDau((sp.q ?? '').trim()).toLowerCase()
  const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP), { cot: '', tang: true })
  const ds = choDuyet.filter((k) => !q || boDau(`${k.full_name} ${k.primary_phone ?? ''}`).toLowerCase().includes(q))
  if (SAP[sapXep.cot]) ds.sort(soSanh(SAP[sapXep.cot], sapXep.tang))

  return (
    <ManV2>
      <TrangDuLieu className="max-w-6xl">
        <div className="min-w-0 space-y-4">
          <PageHeader tieuDe="Đăng ký bảo hành" meta={["Gắn serial cho khách và kích hoạt bảo hành"]} />

          {/* Việc CẦN LÀM lên trước việc nhập liệu. Chỉ hiện khi thật sự có hồ sơ chờ (đếm trước khi tìm — đang tìm ra rỗng
              vẫn giữ bảng để xoá từ khoá). Khuôn bảng chuẩn (thanh công cụ · ⇅ · dạng xem · Xem nhanh), như /duyet. */}
          {quyen.duyetKhach && choDuyet.length > 0 && (
            <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
              <KhungChon khoaTrang={[]} tong={0} bat={false} thamSo={{ q: sp.q, cot: sp.cot, chieu: sp.chieu }}>
                <Suspense>
                  <DuyetKhachList tieuDe="Khách chờ duyệt kích hoạt" items={ds} tab={TAB} sapXep={sapXep} />
                </Suspense>
              </KhungChon>
            </CauHinhBangDs>
          )}

          <Alert color="info">
            <AlertDescription>
              Gắn máy (serial) cho khách và kích hoạt bảo hành. Chọn <strong>1 máy lẻ</strong> hoặc
              <strong> 1 bộ combo</strong> (WH15A/WH30A…). Thông tin máy tự lấy từ kho serial;
              khách mới tạo được ngay nhưng <strong>chờ admin duyệt</strong>.
            </AlertDescription>
          </Alert>
          <ChonKieuLap />
        </div>
      </TrangDuLieu>
    </ManV2>
  )
}
