/** Trạng thái khách ở cột "Trạng thái" — cùng luật suy với `OLoaiKhach` (nhãn trong ô), dùng để LỌC ở server. */
export const TT_KHACH = [
  { giaTri: 'sales', nhan: 'Sales' },
  { giaTri: 'cho-kich-hoat', nhan: 'Chờ kích hoạt' },
  { giaTri: 'cskh', nhan: 'CSKH' },
]
/** Bảng khách Sales có thêm khách chưa nối hồ sơ CSKH. */
export const TT_KHACH_SALES = [{ giaTri: 'chua-co', nhan: 'Chưa có hồ sơ CSKH' }, ...TT_KHACH]

export const ttKhach = (soMay: number, daNhanMay = false) => (soMay > 0 ? 'cskh' : daNhanMay ? 'cho-kich-hoat' : 'sales')
export const ttKhachSales = (cs: { soMay: number; daNhanMay: boolean } | undefined) => (cs ? ttKhach(cs.soMay, cs.daNhanMay) : 'chua-co')
