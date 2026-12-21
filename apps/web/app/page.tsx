import { redirect } from 'next/navigation'
import { coTheVaoCS, coTheVaoSales, laChiKyThuatVien } from '@/lib/nen-tang/gac-cong'

/**
 * `/` chỉ còn định tuyến. Bảng "Máy đã lắp" dời nguyên sang tab "Đã lắp" của Kho serial (CEO 17/12 "dời nguyên bảng").
 * Link / dấu trang cũ có lọc (`/?bh=…&sp=…`) → đúng tab đó, giữ lọc; vào trống → Tổng quan (mục đầu menu CSKH).
 */
const GIU = ['q', 'sp', 'bh', 'lap', 'cot', 'chieu', 'trang']

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [chiKyThuat, vaoCS, vaoSales] = await Promise.all([laChiKyThuatVien(), coTheVaoCS(), coTheVaoSales()])
  // Kỹ thuật hiện trường → lịch của họ; ngoài khu CS: Sales thuần → Sales, còn lại (Marketing…) → Việc.
  if (chiKyThuat) redirect('/ky-thuat/cua-toi')
  if (!vaoCS) redirect(vaoSales ? '/sales' : '/work')
  const sp = await searchParams
  const loc = GIU.filter((k) => sp[k]).map((k) => [k, sp[k]!])
  if (!loc.length) redirect('/tong-quan')
  redirect(`/serial?${new URLSearchParams([['tt', 'da_lap'], ['view', 'da_lap'], ...loc])}`)
}
