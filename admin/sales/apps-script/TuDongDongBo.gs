/**
 * TỰ ĐỒNG BỘ Sheet Sales → app GWT (Supabase) — thay việc bấm tay menu "☁️ Đồng bộ" (giao 04/11/2026).
 * File RIÊNG, không sửa Code.gs: chỉ GỌI lại đúng các hàm đồng bộ đang dùng (giữ nguyên mọi lớp chặn an toàn của chúng).
 * Bản gốc: gwt-discord-bot (Claude soạn, đẩy bằng Apps Script API). Cài: chạy datLichTuDongBo() MỘT lần trong trình sửa Apps Script.
 *
 * Mỗi 15 phút:
 *   1. So "dấu vân tay" các tab đơn + DM_KHACH_CTY với lần đồng bộ trước — KHÔNG đổi thì thôi (không gọi Supabase vô ích).
 *   2. syncToSupabase()  — đơn + doanh thu (TONG_HOP là bảng công thức, tự cập nhật, không cần dựng lại). Bot Discord báo đơn mới ngay sau.
 *   3. buildKhachHang()  — dựng DM_KHACH (giữ chặn "đánh số lại mã khách": nếu định cấp mã mới quá nhiều, nó cần người bấm xác nhận →
 *                          chạy tự động thì DỪNG, báo Discord để người làm tay).
 *   4. syncCsData()      — khách + lịch sử mua cho CSKH (tự kiểm SĐT trùng + dọn mã khách chết như khi bấm tay).
 *   5. dongBoOSheetBoSung() — SĐT, địa chỉ, tiền cọc, mã vận đơn, quà, ô POE… cho app (DongBoBoSung.gs).
 * Lỗi ở bước nào → dừng, báo Discord (webhook DISCORD_WEBHOOK_URL đang dùng cho báo cáo) MỘT lần cho mỗi lỗi khác nhau.
 */
var TDB_TABS = ['DON_POE', 'DON_POU', 'DON_OTHERS', 'DON_TANG', 'DM_KHACH_CTY'];
var TDB_PHUT = 15;

function dauVanTayDon_() {
  var ss = SpreadsheetApp.getActive();
  var phan = TDB_TABS.map(function (t) { var sh = ss.getSheetByName(t); return sh ? JSON.stringify(sh.getDataRange().getValues()) : ''; });
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, phan.join('\u0001'), Utilities.Charset.UTF_8));
}

function baoDiscordTdb_(noiDung) {
  var url = PropertiesService.getScriptProperties().getProperty('DISCORD_WEBHOOK_URL');
  if (!url) return;
  try { UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ content: noiDung, allowed_mentions: { parse: [] } }) }); } catch (e) { /* báo lỗi hỏng thì thôi */ }
}

function tuDongDongBo() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;                       // có người đang bấm tay / lượt trước chưa xong
  var props = PropertiesService.getScriptProperties();
  var buoc = 'đọc Sheet';
  try {
    var dau = dauVanTayDon_();
    if (dau === props.getProperty('TDB_DAU')) return;   // không có gì mới
    buoc = 'Đồng bộ doanh thu (đơn)'; syncToSupabase();
    buoc = 'Dựng lại DM_KHACH'; buildKhachHang();
    buoc = 'Đồng bộ khách + lịch sử mua'; syncCsData();
    buoc = 'Đồng bộ ô bổ sung (SĐT, địa chỉ, cọc, ô POE…)'; dongBoOSheetBoSung();   // DongBoBoSung.gs (05/11/2026)
    props.setProperty('TDB_DAU', dauVanTayDon_());
    props.setProperty('TDB_LUC', new Date().toISOString());
    if (props.getProperty('TDB_LOI')) { props.deleteProperty('TDB_LOI'); baoDiscordTdb_('✅ Tự đồng bộ Sheet Sales → app đã chạy lại bình thường.'); }
  } catch (e) {
    var msg = String(e && e.message || e);
    if (/getUi|from this context/i.test(msg)) msg = 'bước này cần người bấm XÁC NHẬN (vd định cấp mã khách mới cho nhiều khách) — mở Sheet, bấm tay menu tương ứng';
    var khoa = buoc + '|' + msg;
    if (props.getProperty('TDB_LOI') !== khoa) {
      props.setProperty('TDB_LOI', khoa);
      baoDiscordTdb_('⚠️ **Tự đồng bộ Sheet Sales → app DỪNG** ở bước "' + buoc + '": ' + msg.slice(0, 600)
        + '\nSửa trên Sheet (hoặc bấm tay ☁️ Đồng bộ) — lượt tự động sau (' + TDB_PHUT + ' phút) sẽ thử lại.');
    }
  } finally {
    lock.releaseLock();
  }
}

/** Cài lịch 15 phút (chạy MỘT lần trong trình sửa Apps Script: chọn hàm này → Run → cấp quyền). Chạy lại không tạo trùng. */
function datLichTuDongBo() {
  huyLichTuDongBo();
  ScriptApp.newTrigger('tuDongDongBo').timeBased().everyMinutes(TDB_PHUT).create();
  PropertiesService.getScriptProperties().deleteProperty('TDB_DAU');   // lượt đầu đồng bộ ngay
  tuDongDongBo();
  return 'Đã đặt lịch tự đồng bộ mỗi ' + TDB_PHUT + ' phút.';
}

function huyLichTuDongBo() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tuDongDongBo') ScriptApp.deleteTrigger(t); });
}
