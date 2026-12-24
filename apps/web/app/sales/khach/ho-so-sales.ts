import 'server-only'
import { donHangCuaKhach } from '@/app/khach/[id]/don-hang-doc'
import type { ThongTinKhac } from '@/app/khach/[id]/thong-tin-khac-actions'
import type { DsDonKhach } from '@/components/khach/don-hang'
import type { HoSoSales, KhachHoSo } from '@/components/khach/HoSoKhach'
import { coTheVaoCS } from '@/lib/nen-tang/gac-cong'
import { chiTietKhach, kenhChonDuoc, nhanVienChonDuoc } from '../actions'
import { getCustomerForEdit, isAppCustomer } from '../_db'

export type HoSoKhachSales = { khach: KhachHoSo; thongTinKhac: ThongTinKhac[]; donHang: DsDonKhach; sales: HoSoSales }

/**
 * Hồ sơ một khách khu Sales theo ĐÚNG khuôn dữ liệu trang khách (`HoSoKhach`) — trang `/sales/khach/[code]` và panel Xem nhanh
 * của danh sách khách Sales cùng đọc ở đây (CEO 23/12: "cùng format KH để quản lý, không mỗi cái một kiểu").
 * Quyền: `chiTietKhach` gác cổng khu Sales (chanSales).
 */
export async function hoSoSales(code: string): Promise<HoSoKhachSales | null> {
  const [data, initial, donHang, kenh, nhanVien, vaoCs] = await Promise.all([
    chiTietKhach(code), getCustomerForEdit(code), donHangCuaKhach(code), kenhChonDuoc(), nhanVienChonDuoc(), coTheVaoCS(),
  ])
  if (!data || !initial) return null
  const c = data.customer
  return {
    khach: {
      id: c.customer_code,
      ten: c.name || '(chưa có tên)',
      sdt: c.phone,
      tinh: c.province,
      diaChi: c.address,
      nguon: null,
      maKh: c.ma_kh,
      maSales: c.customer_code,
      phuTrach: c.sales_owner,
      email: c.email,
      ngaySinh: initial.ngay_sinh,
      cty: {
        ten: c.company_invoice, mst: c.tax_code, daiDien: c.nguoi_dai_dien, chucVu: c.chuc_vu_dai_dien,
        sdt: c.sdt_cty, email: initial.email_cty, diaChi: c.dia_chi_cty,
      },
    },
    thongTinKhac: c.note ? [{ id: 'ghi-chu', nhan: 'Ghi chú', noiDung: c.note }] : [],
    donHang,
    sales: { coCskh: data.daNoiCS, taoCskh: vaoCs && !data.daNoiCS, kenh: c.kenh, sua: { initial, kenh, nhanVien, khoaSheet: !isAppCustomer(code) } },
  }
}
