/**
 * ĐỒNG BỘ Ô BỔ SUNG Sheet Sales → app GWT (giao 05/11/2026). File RIÊNG, không sửa Code.gs; CHỈ ĐỌC Sheet.
 * Bản gốc: gwt-discord-bot admin/sales/apps-script/DongBoBoSung.gs (Claude soạn, đẩy bằng Apps Script API).
 *
 * syncToSupabase (Code.gs) chỉ đẩy các cột của TONG_HOP (mã, ngày, kênh, khách, tỉnh, sản phẩm, tình trạng, ghi chú…).
 * App cần thêm SĐT, địa chỉ, tiền cọc, mã vận đơn, quà tặng, ô POE… → file này đọc THẲNG các tab DON_*, lấy dòng ĐẦU của
 * mỗi mã đơn, ghi vào bảng sales_order_sheet_bo_sung (order_code, source_tab, data jsonb). Khoá trong data trùng tên cột
 * sales_orders của app (phone, address, tien_coc, so_hd…) để app ghép thẳng.
 * Chạy: tuDongDongBo() gọi sau syncCsData (mỗi 15 phút khi Sheet đổi); chạy tay được: dongBoOSheetBoSung().
 * Cần bảng: gwt-app supabase/migrations/20261105100000_sales_order_sheet_bo_sung.sql.
 */
var BS_BANG = 'sales_order_sheet_bo_sung';
var BS_TABS = ['DON_POE', 'DON_POU', 'DON_OTHERS', 'DON_TANG'];
// [khoá app, tên cột trên Sheet (tab gọi khác nhau thì liệt kê đủ), kiểu: s chữ · n số · b ô tích · d ngày]
var BS_COT = [
  ['phone', ['SĐT'], 's'], ['address', ['Địa chỉ'], 's'], ['shipping_code', ['Mã vận đơn'], 's'],
  ['tracking_url', ['Link Tracking'], 's'], ['install_date', ['Ngày lắp đặt'], 'd'], ['kich_hoat_bh', ['Kích hoạt BH'], 'b'],
  ['gui_hdsd', ['Gửi HDSD'], 'b'], ['qua_tang', ['Quà tặng'], 's'], ['su_dung_qua_tang', ['Sử dụng quà tặng'], 's'],
  ['payment_method', ['Hình thức thanh toán'], 's'], ['tien_coc', ['Số tiền đã cọc', 'Tiền cọc đã thu'], 'n'],
  ['xuat_hoa_don', ['Xuất hóa đơn', 'Xuất HĐ'], 'b'], ['da_doi_soat', ['Đã đối soát'], 'b'], ['ngay_doi_soat', ['Ngày nhận đối soát'], 'd'],
  ['so_hd', ['Số HĐ'], 's'], ['ten_goi_khach', ['Tên gọi khách hàng'], 's'], ['ten_folder', ['Tên folder'], 's'],
  ['ten_khach_theo_doi', ['Tên khách theo dõi'], 's'], ['tien_se_thu', ['Tiền sẽ thu'], 'n'],
  ['bien_ban_xac_nhan', ['Biên bản xác nhận'], 'b'], ['bao_cao_lap_dat', ['Báo cáo lắp đặt'], 'b'],
  ['tien_do_lap_dat', ['Tiến độ lắp đặt'], 's'], ['ngay_hoan_thanh_lap', ['Ngày hoàn thành lắp đặt'], 'd'], ['tu_dien', ['Tủ điện'], 's'],
  ['version', ['Version'], 's'], ['nghe_nghiep', ['Nghề nghiệp'], 's'], ['ngay_sinh', ['Ngày sinh'], 'd'], ['gioi_tinh', ['Giới tính'], 's'],
  ['do_tuoi', ['Độ tuổi'], 's'], ['loai_nha', ['Loại nhà'], 's'], ['tinh_trang_nha', ['Tình trạng nhà'], 's'],
  ['cong_ty_xuat_hd', ['Công ty xuất HĐ'], 's'], ['mst', ['MST'], 's'], ['dia_chi_xuat_hd', ['Địa chỉ xuất HĐ'], 's'],
];

function bsBoDau_(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Dòng tiêu đề → { khoá: chỉ số cột }. Khớp đúng tên trước, rồi khớp phần đầu ("Gửi HDSD (CTD50/CTS10)"). */
function bsChiSoCot_(tieuDe) {
  var td = tieuDe.map(bsBoDau_), out = { _ma: td.indexOf(bsBoDau_('Mã đơn nội bộ')) };
  BS_COT.forEach(function (c) {
    var ten = c[1].map(bsBoDau_), i = -1;
    for (var k = 0; k < ten.length && i < 0; k++) i = td.indexOf(ten[k]);
    for (var k2 = 0; k2 < ten.length && i < 0; k2++) {
      for (var j = 0; j < td.length; j++) if (td[j].indexOf(ten[k2] + ' ') === 0 || td[j].indexOf(ten[k2] + '(') === 0) { i = j; break; }
    }
    if (i >= 0) out[c[0]] = i;
  });
  return out;
}

function bsGiaTri_(kieu, tho, hien) {
  if (kieu === 'b') return tho === true;
  if (kieu === 'd') return (tho instanceof Date) ? Utilities.formatDate(tho, 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd') : null;
  if (kieu === 'n') {
    if (typeof tho === 'number') return tho;
    var n = Number(String(hien || '').replace(/[^\d.-]/g, ''));
    return String(hien || '').trim() === '' || isNaN(n) ? null : n;
  }
  var s = String(hien == null ? '' : hien).trim();        // chữ: lấy bản HIỂN THỊ (SĐT giữ số 0 đầu, mã vận đơn không thành 1.5E+11)
  return s === '' ? null : s;
}

/** Đọc các tab DON_* → [{order_code, source_tab, data}], mỗi mã một bản (dòng đầu tiên gặp). */
function bsDocSheet_() {
  var ss = SpreadsheetApp.getActive(), theoMa = {};
  BS_TABS.forEach(function (tab) {
    var sh = ss.getSheetByName(tab);
    if (!sh || sh.getLastRow() < 2) return;
    var rg = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn());
    var tho = rg.getValues(), hien = rg.getDisplayValues();
    var cot = bsChiSoCot_(hien[0]);
    if (cot._ma < 0) return;
    for (var r = 1; r < tho.length; r++) {
      var ma = String(hien[r][cot._ma] || '').trim();
      if (!ma || theoMa[ma]) continue;
      var data = {};
      BS_COT.forEach(function (c) { if (cot[c[0]] !== undefined) data[c[0]] = bsGiaTri_(c[2], tho[r][cot[c[0]]], hien[r][cot[c[0]]]); });
      theoMa[ma] = { order_code: ma, source_tab: tab, data: data };
    }
  });
  return Object.keys(theoMa).map(function (k) { return theoMa[k]; });
}

/** Ghi đè toàn bộ bảng bổ sung (Sheet là nguồn chuẩn — mã xoá trên Sheet thì bảng cũng mất). */
function dongBoOSheetBoSung() {
  var cfg = salesCfg_();
  var ds = bsDocSheet_();
  if (!ds.length) throw new Error('Không đọc được đơn nào ở các tab DON_* — dừng, không xoá bảng ' + BS_BANG + '.');
  var luc = new Date().toISOString();
  ds.forEach(function (d) { d.synced_at = luc; });
  salesFetch_(cfg, 'delete', BS_BANG + '?order_code=neq.__khong_co__');
  for (var i = 0; i < ds.length; i += 500) salesFetch_(cfg, 'post', BS_BANG, ds.slice(i, i + 500));
  return 'Đã đồng bộ ô bổ sung cho ' + ds.length + ' mã đơn.';
}
