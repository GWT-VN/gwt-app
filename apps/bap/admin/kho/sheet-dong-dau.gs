/**
 * ĐÓNG DẤU NGƯỜI SỬA — dán vào Google Sheet "Kho máy GWT – theo dõi": Tiện ích mở rộng → Apps Script → dán đè toàn bộ → Lưu.
 * (Bản gốc: gwt-discord-bot admin/kho/sheet-dong-dau.gs — sửa ở đó rồi dán lại.)
 *
 * Ai sửa một ô ở tab Nhật ký MM/YYYY, Chờ duyệt, Kiểm kê → script ghi "email · dd/mm hh:mm" vào cột "Sửa bởi (tự ghi)" của đúng dòng đó.
 * Bot kho (5 phút/lần) đọc cột này để ghi LỊCH SỬ SỬA đúng người (tab "Lịch sử sửa" + app). Không có script: vẫn sửa được, lịch sử ghi
 * "sheet (không rõ người)".
 *
 * onEdit là trình kích hoạt đơn giản: KHÔNG cần cấp quyền, KHÔNG cần cài trigger. Email người sửa đọc được với tài khoản cùng tên miền
 * @gwt.vn; tài khoản ngoài → ghi "(không rõ email)".
 */
var COT_SUA_BOI = 'Sửa bởi (tự ghi)';
var TAB_DONG_DAU = /^(Nhật ký \d{2}\/\d{4}|Chờ duyệt|Kiểm kê)$/;

function onEdit(e) {
  if (!e || !e.range) return;
  var sh = e.range.getSheet();
  if (!TAB_DONG_DAU.test(sh.getName())) return;
  var hang1 = e.range.getRow(), soHang = e.range.getNumRows();
  if (hang1 + soHang - 1 < 2) return;                                   // chỉ sửa dòng tiêu đề → bỏ
  var tieuDe = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var cot = tieuDe.indexOf(COT_SUA_BOI) + 1;
  if (cot < 1) return;
  if (e.range.getColumn() === cot && e.range.getNumColumns() === 1) return;   // người gõ thẳng vào cột dấu → không đóng dấu lại
  var email = '';
  try { email = (e.user && e.user.getEmail()) || Session.getActiveUser().getEmail(); } catch (x) {}
  var dau = (email || '(không rõ email)') + ' · ' + Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM HH:mm');
  var tu = Math.max(hang1, 2), den = hang1 + soHang - 1;
  var giaTri = [];
  for (var h = tu; h <= den; h++) giaTri.push([dau]);
  sh.getRange(tu, cot, giaTri.length, 1).setValues(giaTri);
}
