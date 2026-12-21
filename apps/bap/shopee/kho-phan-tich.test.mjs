// node --test shopee/kho-phan-tich.test.mjs — tách tin kho tự do (các câu mẫu người dùng đưa 2026-11-02).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { phanTich, ngayVN } from './kho-phan-tich.mjs'

const GUI = '2026-11-02T18:30:00Z'   // 01:30 ngày 03/11 giờ VN — ngày nghiệp vụ mặc định phải là 03/11, không phải 02/11 (UTC)

test('"Nhập NX 2 CTD50 mới, SN A001 A002." → nhập hàng mới về NX, 2 máy, đủ ý', () => {
  const r = phanTich('Nhập NX 2 CTD50 mới, SN A001 A002.', { thoiDiemGui: GUI })
  assert.deepEqual([r.loai, r.muc_dich, r.den, r.so_luong, r.model_tu_khoa, r.serials, r.tinh_trang],
    ['nhap', 'hang_moi', { ma: 'KHO_NX' }, 2, 'CTD50', ['A001', 'A002'], 'moi'])
  assert.deepEqual(r.thieu, [])
  assert.deepEqual([r.ngay, r.nguon_ngay], ['2026-11-03', 'ngay_gui_tin_gio_VN'])
})

test('"Mang A001 sang cơ sở X test nước, anh Nam giữ." → xuất tạm đi test, nơi đến ngoài kho, người phụ trách', () => {
  const r = phanTich('Mang A001 sang cơ sở X test nước, anh Nam giữ.', { thoiDiemGui: GUI })
  assert.deepEqual([r.loai, r.muc_dich, r.serials, r.den, r.nguoi_phu_trach],
    ['xuat', 'test_nuoc', ['A001'], { ten: 'cơ sở X', loai: 'kiem_dinh' }, 'anh Nam'])
  assert.deepEqual(r.thieu, [])
  assert.ok(r.luu_y.some((x) => /nơi đi = nơi máy đang ở/.test(x)))
})

test('"A001 về NX rồi, máy cũ, chờ kiểm tra." → nhận lại về NX, đã qua sử dụng, chờ kiểm tra', () => {
  const r = phanTich('A001 về NX rồi, máy cũ, chờ kiểm tra.', { thoiDiemGui: GUI })
  assert.deepEqual([r.loai, r.muc_dich, r.den, r.serials, r.tinh_trang, r.trang_thai],
    ['nhap', 'nhan_lai', { ma: 'KHO_NX' }, ['A001'], 'da_qua_su_dung', 'cho_kiem_tra'])
  assert.deepEqual(r.thieu, [])
  assert.ok(r.luu_y.some((x) => /thu hồi/.test(x)))
})

test('"Xuất A002 đi quay tại địa điểm Y." → xuất đi quay, nơi đến "địa điểm Y"', () => {
  const r = phanTich('Xuất A002 đi quay tại địa điểm Y.', { thoiDiemGui: GUI })
  assert.deepEqual([r.loai, r.muc_dich, r.serials, r.den], ['xuat', 'quay_chup', ['A002'], { ten: 'địa điểm Y', loai: 'quay_chup' }])
  assert.deepEqual(r.thieu, [])
})

test('thiếu ý → hỏi đúng chỗ; trò chuyện → không phải nghiệp vụ; ngày ghi trong tin thắng ngày gửi', () => {
  const x = phanTich('<@123> Xuất A002', { thoiDiemGui: GUI })
  assert.deepEqual(x.thieu, ['muc_dich', 'noi_den']); assert.match(x.cau_hoi, /làm gì/)
  const v = phanTich('A005 về kho rồi', { thoiDiemGui: GUI })
  assert.deepEqual([v.loai, v.thieu], ['nhap', ['kho_nhan', 'tinh_trang']]); assert.match(v.cau_hoi, /kho nào/)
  const sl = phanTich('nhap NX 2 CTD50 moi SN A001', { thoiDiemGui: GUI })
  assert.ok(sl.thieu.includes('so_luong_khop_serial'))
  assert.equal(phanTich('ok anh, chiều em qua lấy cơm', { thoiDiemGui: GUI }).la_nghiep_vu, false)
  assert.equal(phanTich('cảm ơn mọi người nhé', { thoiDiemGui: GUI }).la_nghiep_vu, false)
  const d = phanTich('Nhập NX 1 CTD50 mới SN B9 ngày 28/10', { thoiDiemGui: GUI })
  assert.deepEqual([d.ngay, d.nguon_ngay], ['2026-10-28', 'trong_tin'])
  assert.equal(ngayVN('2026-11-02T16:59:00Z'), '2026-11-02'); assert.equal(ngayVN('2026-11-02T17:00:00Z'), '2026-11-03')
})

test('"bán"/"tặng" chỉ khớp chữ còn dấu: "bạn" không thành bán; các câu trong hướng dẫn dùng', () => {
  const b = phanTich('Bắp bán A004 cho anh Hùng Hà Đông', { thoiDiemGui: GUI })
  assert.deepEqual([b.loai, b.muc_dich, b.serials, b.thieu], ['xuat', 'ban', ['A004'], []])
  const t = phanTich('tặng A005 cho KOL chị B', { thoiDiemGui: GUI })
  assert.deepEqual([t.loai, t.muc_dich], ['xuat', 'tang'])
  const ban = phanTich('Xuất A002 cho bạn Nam đi test nước tại cơ sở X', { thoiDiemGui: GUI })
  assert.equal(ban.muc_dich, 'test_nuoc')
  const c = phanTich('Bắp chuyển A003 ra HCM', { thoiDiemGui: GUI })
  assert.deepEqual([c.loai, c.den, c.serials, c.thieu], ['dieu_chuyen', { ma: 'KHO_HCM' }, ['A003'], []])
  assert.equal(phanTich('Bắp A001 đang ở đâu?', { thoiDiemGui: GUI }).la_nghiep_vu, false)
})
