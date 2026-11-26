// Định dạng Google Sheet theo dõi kho serial cho dễ đọc + tab "Hướng dẫn" cú pháp nhắn Bắp. Chạy lại bao nhiêu lần cũng được
// (xoá xen màu / tô màu điều kiện / khoá CŨ do lệnh này tạo rồi thêm lại). CHỈ đổi định dạng: không ghi giá trị vào vùng của bot
// (dòng 1 là tiêu đề bot dùng để kiểm cấu trúc — shopee/kho-sheet.mjs chuanBi), chỉ thêm GHI CHÚ lên ô tiêu đề. Bot đồng bộ ghi
// RAW giá trị → định dạng cột (màu, độ rộng, ô chọn) giữ nguyên.
//   node admin/kho/dinh-dang-sheet.mjs <sheet_id>        định dạng Sheet có sẵn (tự tạo tab bot còn thiếu)
//   node admin/kho/dinh-dang-sheet.mjs --tao-moi "<tên>"  tạo Sheet mới (tài khoản OAuth Admin) rồi định dạng; in ra ID
import { TAB } from '../../shopee/kho-sheet.mjs'
import { APP_HOST } from '../app-url.mjs'

export const TAB_HUONG_DAN = '📘 Hướng dẫn'
const MO_TA_KHOA = 'kho-bot: chỉ xem'
export const CHON_KHO = ['NX', 'HCM']
export const CHON_TINH_TRANG = ['mới', 'đã qua sử dụng', 'hỏng', 'đã tân trang', 'chưa xác nhận']

const rgb = (hex) => ({ red: parseInt(hex.slice(1, 3), 16) / 255, green: parseInt(hex.slice(3, 5), 16) / 255, blue: parseInt(hex.slice(5, 7), 16) / 255 })
const M = {
  xanhDam: rgb('#1F4E79'), xanhNhat: rgb('#EAF1F8'), camDam: rgb('#C55A11'), camNhat: rgb('#FDF0E6'), trang: rgb('#FFFFFF'),
  do: rgb('#F4CCCC'), vang: rgb('#FFF2CC'), xanhLa: rgb('#D9EAD3'), xam: rgb('#F3F3F3'), chuDo: rgb('#990000'), chuXanh: rgb('#274E13'),
}

// Thứ tự tab (sau Hướng dẫn), độ rộng cột (px, theo đúng thứ tự cột TAB[k].cot), số cột cố định, màu tab, ghi chú tiêu đề.
const BO_CUC = {
  ton: { thu_tu: 1, cot_dinh: 2, mau: M.xanhDam, rong: [110, 220, 150, 120, 200, 80, 360] },
  may: { thu_tu: 2, cot_dinh: 2, mau: M.xanhDam, rong: [90, 150, 110, 200, 130, 140, 90, 150, 110, 180, 140, 120, 140, 220, 120, 140] },
  giao_dich: { thu_tu: 3, cot_dinh: 3, mau: M.xanhDam, rong: [110, 120, 110, 140, 120, 130, 110, 200, 50, 150, 130, 150, 160, 120, 120, 120, 120, 120, 130, 140, 140, 260, 160] },
  can_xu_ly: { thu_tu: 4, cot_dinh: 1, mau: M.xanhDam, rong: [150, 110, 200, 130, 140, 140, 90, 150, 140, 140, 140] },
  kiem_ke: { thu_tu: 5, cot_dinh: 2, mau: M.xanhDam, rong: [150, 130, 110, 110, 90, 90, 90, 90, 160, 200, 220, 220, 140, 140, 100, 120] },
  nhap_kk: { thu_tu: 6, cot_dinh: 1, mau: M.camDam, rong: [140, 80, 170, 120, 150, 110, 240, 320] },
}
const GHI_CHU = {
  ton: { 'Trong/ngoài kho': 'ngoài kho = máy công ty đang ở chỗ khác (trưng bày, test nước, quay, bảo hành…)',
    'Tình trạng': '"chưa định danh" = máy có trong sổ số lượng nhưng chưa có serial' },
  may: { 'ID máy': 'Mã cố định của máy trong hệ thống, không đổi kể cả khi sửa serial', 'Trạng thái xử lý': 'sẵn sàng / chờ kiểm tra / đang bảo hành… — máy cần làm gì tiếp' },
  giao_dich: { 'Mã dòng': 'Mỗi máy trong một phiếu là một dòng. Mã giao dịch = mã Bắp báo khi ghi', 'Ngày nghiệp vụ': 'Ngày việc diễn ra (mặc định = ngày gửi tin, giờ VN)',
    'Ghi nhận lúc': 'Lúc người có quyền xác nhận và hệ thống ghi', 'Link Discord': 'Bấm để mở tin gốc trong kênh kho' },
  kiem_ke: { 'Loại': 'khởi tạo số dư đầu kỳ (sổ chưa có số) hoặc đối soát (sổ đã có số — đếm đủ thì không cộng thêm)' },
  nhap_kk: { 'Đợt': 'Tên đợt, cả đợt dùng chung một tên. Vd: KK-NX-2026-11', 'Kho': 'Chọn NX hoặc HCM. Một đợt chỉ một kho',
    'Serial': 'Gõ đúng serial trên máy. Không đọc được → để trống và ghi số máy ở cột "SL chưa serial"', 'Model': 'Mã máy, vd CTD50NG',
    'SL chưa serial': 'Chỉ điền khi dòng này KHÔNG có serial', 'Trạng thái nạp (bot ghi)': 'Bot tự ghi sau khi nạp. Đừng gõ vào cột này' },
}
// Tô màu theo nội dung ở các cột tình trạng / trạng thái.
const TO_MAU = [
  { chua: 'hỏng', nen: M.do }, { chua: 'đề xuất thanh lý', nen: M.do }, { chua: 'không tìm thấy', nen: M.do },
  { chua: 'chưa xác nhận', nen: M.vang }, { chua: 'chờ kiểm tra', nen: M.vang }, { chua: 'chưa định danh', nen: M.vang },
  { bang: 'mới', nen: M.xanhLa }, { bang: 'sẵn sàng', nen: M.xanhLa },
]
const COT_TO_MAU = ['Tình trạng', 'Tình trạng sau', 'Trạng thái xử lý', 'Trạng thái sau']

// ---------------------------------------------------------------- Hướng dẫn
// Mẫu tin kho NX (cách anh kỹ thuật vẫn nhắn — anh Dũng chốt 03/11/2026: không gọi Bắp, chỉ tên + SL + nhập/xuất + lý do).
// Mỗi mẫu lấy từ TIN THẬT đã được bộ tách tin đọc đúng (kênh kho NX 04→11/2026); `doc` = bot hiểu thành gì.
export const VI_DU = [
  { nhom: 'Một loại hàng', tin: '29/7 kho xuất\nGas đen : 1 ship vtp', doc: 'Xuất 29/7 · Gas đen × 1 · lý do: ship vtp' },
  { nhom: 'Nhiều hàng một tin', tin: '20/8 kho nhận\ncts20 : 2\nNf 620 : 01\nPcf 620 : 02', doc: 'Nhập 20/8 · cts20 × 2 · Nf 620 × 1 · Pcf 620 × 2' },
  { nhom: 'Số lượng đứng trước', tin: '3/9 kho xuất\n01 bình gas đen mới\n02 đồng hồ áp', doc: 'Xuất 3/9 · bình gas đen mới × 1 · đồng hồ áp × 2' },
  { nhom: 'Cả xuất lẫn nhập', tin: '30/9 kho xuất\nBình gas đen : 1\nKho nhập\nVỏ gas đen : 1', doc: 'Xuất 30/9 · Bình gas đen × 1  +  Nhập 30/9 · Vỏ gas đen × 1' },
  { nhom: 'Ghi lý do / cho ai', tin: '30/10 kho xuất\nCts10 : 1 ship quảng ngãi\nTủ bao che 30a : 1 lắp Phúc Thọ', doc: 'chữ sau số lượng = lý do / cho ai' },
]

// [kiểu, cột A, cột B]. kiểu: tieu_de | muc | nhom | dong | mau (cột B là tin mẫu) | trong
const HD = [
  ['tieu_de', 'SỔ KHO NGUYỄN XIỂN — HƯỚNG DẪN', ''],
  ['dong', 'Bảng này để làm gì', 'Theo dõi nhập / xuất / tồn kho Nguyễn Xiển. Anh kỹ thuật nhắn trong kênh Discord kho như vẫn làm — bot tự đọc, tự ghi sổ, tự cập nhật bảng này mỗi 5 phút.'],
  ['dong', 'Một sổ, ba nơi', `Sổ kho nằm ở MỘT chỗ (DB). Bảng này, app GWT (${APP_HOST}/kho) và tin Discord đều đọc / ghi cùng sổ đó → sửa ở Sheet hay ở app thì nơi kia cũng tự cập nhật. Mọi lần sửa đều được ghi lại ở tab "Lịch sử sửa": ai sửa, lúc nào, sửa từ đâu, trước → sau.`],
  ['dong', 'Lưu ý quan trọng', 'KHÔNG cần gọi Bắp, không cần tag ai. Chỉ gõ vào các cột có TIÊU ĐỀ VÀNG / Ô VÀNG — cột khác bot ghi đè mỗi 5 phút. Gõ xong đợi tối đa 5 phút để bot áp vào sổ.'],
  ['trong', '', ''],
  ['muc', '1. CÁCH NHẮN (kênh Discord kho)', ''],
  ['dong', 'Dòng đầu', 'Ngày + "kho xuất" hoặc "kho nhập" / "kho nhận". Vd: 3/11 kho xuất · 3/11-kho nhận · 3/11: kho nhập. Không ghi ngày = bot lấy ngày gửi tin (nên ghi ngày để sổ đúng ngày thực tế).'],
  ['dong', 'Mỗi món một dòng', 'Tên hàng : số lượng   (vd  Pcf 610 : 2)   hoặc   số lượng tên hàng   (vd  02 lõi pcf 610). Gõ tên quen dùng là được.'],
  ['dong', 'Lý do / cho ai', 'Viết SAU số lượng, cùng dòng. Vd: Gas đen : 1 ship vtp · Pre : 1 lắp nhà anh Quang · Cts10 : 1 bảo hành.'],
  ['dong', 'Serial máy', 'Ghi serial trên dòng món, sau lý do. Vd: CTS10NB : 1 cho anh Huy Quảng Trị, serial F00000270UC600010040. Máy cũ chưa ghi serial thì khi XUẤT nhớ ghi kèm. Gõ thiếu số 0 / nhầm 1 với I: bot tự sửa.'],
  ['dong', 'Ghi tình trạng máy', 'Không nhập / xuất, chỉ ghi hiện trạng: mỗi máy một dòng "<tên> (<mã>) - <serial>: <tình trạng>". Vd: CTS10 đen (CTS10NB) - F00000270UC600010040: thu hồi, thiếu bình tạo gas. Bot ghi vào lịch sử máy trên app + tab "Lịch sử máy".'],
  ['dong', 'Ảnh / video / chứng từ', 'Gửi kèm tin, hoặc thành tin riêng ngay trước / sau (trong 15 phút) → bot đưa lên Google Drive "7. Tồn kho / Nguyễn Xiển / Năm / Tháng / Ngày" và gắn link ở cột "Ảnh / video". Video tối đa 200 MB.'],
  ['dong', 'Xuất và nhập cùng lúc', 'Một tin có thể có nhiều đoạn: "kho xuất" ... rồi "kho nhập" ... — mỗi đoạn tính riêng.'],
  ['dong', 'Không ghi ở đây', 'Tin hỏi han, nhờ việc ("xuất giúp chị…"), mã vận đơn — bot bỏ qua. Chỉ tin có dòng "kho xuất / nhập / nhận" (hoặc dòng tình trạng máy có serial) mới được ghi.'],
  ['trong', '', ''],
  ['muc', '2. MẪU TIN — NHẮN GIỐNG THẾ NÀY', ''],
  ...VI_DU.flatMap((v) => [['nhom', v.nhom, ''], ['mau', `Bot hiểu: ${v.doc}`, v.tin]]),
  ['trong', '', ''],
  ['muc', '3. BOT BÁO LẠI THẾ NÀO (biểu tượng trên tin)', ''],
  ['dong', '✅', 'Đã ghi sổ đủ các dòng.'],
  ['dong', '⏳', 'Đã ghi, nhưng có tên hàng bot chưa biết mã (chờ duyệt 1 lần ở tab "Chờ duyệt" hoặc trên app — lần sau tự nhận); hoặc serial chưa có trong danh sách / không đúng mã ghi trong tin.'],
  ['dong', '❌', 'Không đọc được (thiếu số lượng / thiếu dòng "kho xuất / nhập"). Sửa lại tin là bot đọc lại.'],
  ['dong', '⚠️', 'Tin bị sửa trên Discord nhưng dòng đó ĐÃ ĐƯỢC SỬA TAY (Sheet / app) → bot giữ bản sửa tay, không ghi đè. Người quản lý xem lại.'],
  ['dong', 'Sửa / xoá tin', 'Trong 3 ngày: sửa tin đã gửi → bot đọc lại và ghi lại sổ; xoá tin → huỷ các dòng của tin đó. Quá 3 ngày: sửa trực tiếp trên bảng này hoặc trên app (mục 4).'],
  ['trong', '', ''],
  ['muc', '4. SỬA SỔ (trên bảng này hoặc trên app)', ''],
  ['dong', 'Sửa một dòng', 'Tab "Nhật ký MM/YYYY": gõ đè thẳng vào ô ở các cột TIÊU ĐỀ VÀNG ĐẬM — Ngày (dd/mm/yyyy), Nhập/Xuất, Mã (chọn trong danh sách), SL, Lý do / cho ai, Ghi chú. Trong ≤ 5 phút bot ghi vào sổ; cột Trạng thái hiện "· sửa tay".'],
  ['dong', 'Huỷ một dòng', 'Dòng ghi sai / trùng: gõ LÝ DO vào cột "Huỷ dòng (gõ lý do)". Dòng không bị xoá, chỉ đánh dấu huỷ và không tính vào tồn.'],
  ['dong', 'Ai sửa — tự ghi', 'Cột "Sửa bởi (tự ghi)" tự điền email người sửa + giờ (script gắn trong bảng). Đừng gõ vào cột này. Không có email → lịch sử ghi "sheet (không rõ người)".'],
  ['dong', 'Sửa sai thì sao', 'Bot ghi "❌ <lý do>" vào cột "Sửa bởi" của dòng đó (vd mã không có trong danh mục, SL không phải số) và giữ nguyên sổ — sửa lại ô cho đúng.'],
  ['dong', 'Dòng sửa tay bị khoá', 'Đã sửa tay thì tin Discord gốc có sửa lại bot cũng không ghi đè dòng đó (báo ⚠️).'],
  ['dong', 'Sửa trên app', `${APP_HOST}/kho — Nhật ký (Sửa / Huỷ), Chờ duyệt (Duyệt / Bỏ qua), Kiểm kê, Lịch sử sửa. Chỉ tài khoản quản trị (ai@gwt.vn) được sửa; mọi người khác xem.`],
  ['trong', '', ''],
  ['muc', '5. VIỆC CỦA NGƯỜI QUẢN LÝ', ''],
  ['dong', 'Ghép tên gọi (1 lần)', 'Tab "Ghép tên gọi": các cách gọi đã gặp, bot gợi ý sẵn mã. Soát và gõ mã đúng vào cột "Mã đúng" — bot học, các tin sau tự vào sổ.'],
  ['dong', 'Chờ duyệt', 'Tên hàng mới: chọn mã ở ô vàng "Mã duyệt" (hoặc gõ BỎ QUA nếu không phải hàng kho) → bot ghi sổ + nhớ tên đó.'],
  ['dong', 'Kiểm kê', 'Gõ số đếm thực tế vào ô vàng "SL đếm" → bot ghi dòng Điều chỉnh để tồn khớp số đếm. Có hiệu lực ngay, không có bước xác nhận — kiểm số trước khi gõ.'],
  ['trong', '', ''],
  ['muc', '6. CÁC TAB', ''],
  ['dong', 'Tồn — Nguyễn Xiển', 'Tồn hiện tại theo mã: tổng nhập, tổng xuất, tồn cuối, cảnh báo sắp hết / âm.'],
  ['dong', 'Nhật ký MM/YYYY', 'Mỗi tháng một tab (mới nhất trước), gom theo NGÀY nhập xuất thực tế: dòng xanh "📅 ngày · x nhập · y xuất", dưới là từng dòng hàng. Sửa / huỷ được (mục 4).'],
  ['dong', 'Chờ duyệt', 'Dòng có tên hàng bot chưa biết mã — chưa tính vào tồn.'],
  ['dong', 'Kiểm kê', 'Tồn hệ thống theo mã + ô "SL đếm".'],
  ['dong', 'Báo cáo tháng', 'Đầu kỳ · nhập · xuất · điều chỉnh · cuối kỳ theo mã.'],
  ['dong', 'Lịch sử sửa', 'Mọi lần sửa sổ (sửa / huỷ / duyệt / bỏ qua / kiểm kê) từ Sheet hoặc app: lúc nào, ai, nguồn, trước → sau, lý do. Chỉ xem.'],
  ['dong', 'Serial theo mã', 'Toàn bộ serial chuẩn (danh sách của app) theo mã: trạng thái, sự kiện gần nhất, link mở máy trên app. Lọc cột Mã để xem một mã có những serial nào.'],
  ['dong', 'Lịch sử máy', 'Sự kiện bot đọc từ kênh kho theo serial: nhập kho, xuất kho, tình trạng — kèm ghi chú, người nhắn, link tin, ảnh / video.'],
  ['dong', 'Ghép tên gọi · Danh mục mã', 'Tên gọi tắt → mã; danh sách mã nội bộ để chọn. Không sửa Danh mục mã.'],
  ['dong', 'Xem trước bot', 'Bot đọc thử tin kênh kho (chưa ghi sổ) — chỉ để kiểm tra.'],
  ['dong', 'Hỏi nhanh', 'Trong kênh Bắp có thể hỏi: "Bắp còn bao nhiêu lõi pcf 610?".'],
]

export const huongDan = () => HD.map((d) => `${d[1]} ${d[2]}`)

// ---------------------------------------------------------------- dựng yêu cầu batchUpdate
const vungCot = (id, c0, c1, r0 = 0, r1) => ({ sheetId: id, startColumnIndex: c0, endColumnIndex: c1, startRowIndex: r0, ...(r1 != null ? { endRowIndex: r1 } : {}) })
const chu = (o = {}) => ({ fontFamily: 'Arial', fontSize: 10, ...o })

function dinhDangHuongDan(id) {
  const rs = [
    { updateSheetProperties: { properties: { sheetId: id, index: 0, tabColor: rgb('#38761D'), gridProperties: { frozenRowCount: 1, hideGridlines: true } },
      fields: 'index,tabColor,gridProperties.frozenRowCount,gridProperties.hideGridlines' } },
    { unmergeCells: { range: vungCot(id, 0, 3, 0, HD.length + 50) } },
    { updateCells: { range: vungCot(id, 0, 3, 0, HD.length + 50), fields: 'userEnteredValue,userEnteredFormat' } }, // xoá bản cũ
    { updateDimensionProperties: { range: { sheetId: id, dimension: 'COLUMNS', startIndex: 0, endIndex: 1 }, properties: { pixelSize: 260 }, fields: 'pixelSize' } },
    { updateDimensionProperties: { range: { sheetId: id, dimension: 'COLUMNS', startIndex: 1, endIndex: 2 }, properties: { pixelSize: 640 }, fields: 'pixelSize' } },
  ]
  const kieu = {
    tieu_de: [{ bg: M.xanhDam, f: chu({ bold: true, fontSize: 15, foregroundColor: M.trang }) }, null],
    muc: [{ bg: M.xanhNhat, f: chu({ bold: true, fontSize: 12, foregroundColor: M.xanhDam }) }, null],
    nhom: [{ f: chu({ bold: true, fontSize: 11, foregroundColor: M.camDam }) }, {}],
    dong: [{ f: chu({ bold: true }) }, { f: chu() }],
    mau: [{ f: chu({ foregroundColor: rgb('#444444') }) }, { bg: M.xam, f: { fontFamily: 'Roboto Mono', fontSize: 10, bold: true, foregroundColor: rgb('#0B5394') } }],
    trong: [{}, {}],
  }
  const o = (v, k) => ({ userEnteredValue: { stringValue: v }, userEnteredFormat: { wrapStrategy: 'WRAP', verticalAlignment: 'MIDDLE', padding: { top: 4, bottom: 4, left: 8, right: 8 },
    ...(k?.bg ? { backgroundColor: k.bg } : {}), ...(k?.f ? { textFormat: k.f } : {}) } })
  rs.push({ updateCells: { start: { sheetId: id, rowIndex: 0, columnIndex: 0 }, fields: 'userEnteredValue,userEnteredFormat',
    rows: HD.map(([k, a, b]) => ({ values: kieu[k][1] === null ? [o(a, kieu[k][0]), o('', kieu[k][0])] : [o(a, kieu[k][0]), o(b, kieu[k][1])] })) } })
  // Chiều cao dòng theo nội dung (tin mẫu nhiều dòng) — xoá chiều cao cố định của bản hướng dẫn cũ.
  rs.push({ autoResizeDimensions: { dimensions: { sheetId: id, dimension: 'ROWS', startIndex: 0, endIndex: HD.length + 50 } } })
  HD.forEach(([k], i) => {
    if (kieu[k][1] === null) rs.push({ mergeCells: { range: vungCot(id, 0, 2, i, i + 1), mergeType: 'MERGE_ALL' } })
    if (k === 'tieu_de' || k === 'muc') rs.push({ updateDimensionProperties: { range: { sheetId: id, dimension: 'ROWS', startIndex: i, endIndex: i + 1 }, properties: { pixelSize: k === 'tieu_de' ? 44 : 32 }, fields: 'pixelSize' } })
  })
  return rs
}

function dinhDangTabBot(k, t, s) {
  const id = s.properties.sheetId, b = BO_CUC[k], n = t.cot.length
  const xoa = [], them = []
  for (const br of s.bandedRanges ?? []) xoa.push({ deleteBanding: { bandedRangeId: br.bandedRangeId } })
  for (let i = (s.conditionalFormats ?? []).length - 1; i >= 0; i--) xoa.push({ deleteConditionalFormatRule: { sheetId: id, index: i } })
  for (const p of s.protectedRanges ?? []) if (p.description === MO_TA_KHOA) xoa.push({ deleteProtectedRange: { protectedRangeId: p.protectedRangeId } })

  const nhapLieu = k === 'nhap_kk'
  them.push(
    { updateSheetProperties: { properties: { sheetId: id, index: b.thu_tu, tabColor: b.mau, gridProperties: { frozenRowCount: 1, frozenColumnCount: b.cot_dinh } },
      fields: 'index,tabColor,gridProperties.frozenRowCount,gridProperties.frozenColumnCount' } },
    { repeatCell: { range: vungCot(id, 0, n, 0, 1), cell: { userEnteredFormat: { backgroundColor: b.mau, wrapStrategy: 'WRAP', verticalAlignment: 'MIDDLE', horizontalAlignment: 'CENTER',
      textFormat: chu({ bold: true, foregroundColor: M.trang }) } }, fields: 'userEnteredFormat(backgroundColor,wrapStrategy,verticalAlignment,horizontalAlignment,textFormat)' } },
    { updateDimensionProperties: { range: { sheetId: id, dimension: 'ROWS', startIndex: 0, endIndex: 1 }, properties: { pixelSize: 40 }, fields: 'pixelSize' } },
    { repeatCell: { range: vungCot(id, 0, n, 1), cell: { userEnteredFormat: { verticalAlignment: 'TOP', wrapStrategy: 'CLIP', textFormat: chu() } },
      fields: 'userEnteredFormat(verticalAlignment,wrapStrategy,textFormat)' } },
    ...b.rong.map((px, i) => ({ updateDimensionProperties: { range: { sheetId: id, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 }, properties: { pixelSize: px }, fields: 'pixelSize' } })),
    { setBasicFilter: { filter: { range: vungCot(id, 0, n) } } },
    { addBanding: { bandedRange: { range: vungCot(id, 0, n), rowProperties: { headerColor: b.mau, firstBandColor: M.trang, secondBandColor: nhapLieu ? M.camNhat : M.xanhNhat } } } },
  )
  // Cột số canh giữa; cột dài (serial nhiều máy, ghi chú, lỗi nạp) xuống dòng.
  t.cot.forEach((c, i) => {
    if (/^(SL|Số lượng|Tồn sổ trước|Đếm có serial|Đếm chưa serial|Chênh lệch|SL chưa serial)$/.test(c))
      them.push({ repeatCell: { range: vungCot(id, i, i + 1, 1), cell: { userEnteredFormat: { horizontalAlignment: 'CENTER' } }, fields: 'userEnteredFormat.horizontalAlignment' } })
    if (/^(Serial|Ghi chú|Máy không đếm thấy|Lý do|Trạng thái nạp)/.test(c) && k !== 'may' && k !== 'can_xu_ly')
      them.push({ repeatCell: { range: vungCot(id, i, i + 1, 1), cell: { userEnteredFormat: { wrapStrategy: 'WRAP' } }, fields: 'userEnteredFormat.wrapStrategy' } })
  })
  // Tô màu theo nội dung.
  t.cot.forEach((c, i) => {
    if (!COT_TO_MAU.includes(c)) return
    for (const m of TO_MAU) them.push({ addConditionalFormatRule: { index: 0, rule: { ranges: [vungCot(id, i, i + 1, 1)], booleanRule: {
      condition: m.chua ? { type: 'TEXT_CONTAINS', values: [{ userEnteredValue: m.chua }] } : { type: 'TEXT_EQ', values: [{ userEnteredValue: m.bang }] },
      format: { backgroundColor: m.nen } } } } })
  })
  if (nhapLieu) {
    const cot = (ten) => t.cot.indexOf(ten)
    const chon = (ten, ds) => ({ setDataValidation: { range: vungCot(id, cot(ten), cot(ten) + 1, 1, 2000),
      rule: { condition: { type: 'ONE_OF_LIST', values: ds.map((v) => ({ userEnteredValue: v })) }, strict: true, showCustomUi: true,
        inputMessage: `Chọn: ${ds.join(' / ')}` } } })
    them.push(chon('Kho', CHON_KHO), chon('Tình trạng', CHON_TINH_TRANG))
    const tt = cot('Trạng thái nạp (bot ghi)')
    them.push(
      { addConditionalFormatRule: { index: 0, rule: { ranges: [vungCot(id, tt, tt + 1, 1)], booleanRule: { condition: { type: 'TEXT_STARTS_WITH', values: [{ userEnteredValue: 'Lỗi' }] },
        format: { backgroundColor: M.do, textFormat: { foregroundColor: M.chuDo } } } } } },
      { addConditionalFormatRule: { index: 0, rule: { ranges: [vungCot(id, tt, tt + 1, 1)], booleanRule: { condition: { type: 'TEXT_STARTS_WITH', values: [{ userEnteredValue: 'Đã nạp' }] },
        format: { backgroundColor: M.xanhLa, textFormat: { foregroundColor: M.chuXanh } } } } } },
      { repeatCell: { range: vungCot(id, tt, tt + 1, 1), cell: { userEnteredFormat: { backgroundColor: M.xam, textFormat: chu({ italic: true, foregroundColor: rgb('#666666') }) } },
        fields: 'userEnteredFormat(backgroundColor,textFormat)' } },
    )
  } else {
    them.push({ addProtectedRange: { protectedRange: { range: { sheetId: id }, description: MO_TA_KHOA, warningOnly: true } } })
  }
  // Ghi chú lên ô tiêu đề (chỉ trường note — KHÔNG đổi chữ tiêu đề).
  for (const [ten, note] of Object.entries(GHI_CHU[k] ?? {})) {
    const i = t.cot.indexOf(ten)
    if (i >= 0) them.push({ updateCells: { range: vungCot(id, i, i + 1, 0, 1), rows: [{ values: [{ note }] }], fields: 'note' } })
  }
  return { xoa, them }
}

/**
 * Từ metadata Sheet (spreadsheets.get: sheets(properties, bandedRanges, conditionalFormats, protectedRanges)) → danh sách
 * yêu cầu batchUpdate. Mọi tab bot + tab Hướng dẫn phải có sẵn (taoDu lo việc tạo). Xoá cũ đứng trước thêm mới.
 */
export function yeuCau(meta) {
  const theoTen = new Map(meta.sheets.map((s) => [s.properties.title, s]))
  const xoa = [], them = []
  for (const [k, t] of Object.entries(TAB)) {
    const s = theoTen.get(t.ten)
    if (!s) throw new Error(`THIEU_TAB: ${t.ten}`)
    const r = dinhDangTabBot(k, t, s)
    xoa.push(...r.xoa); them.push(...r.them)
  }
  const hd = theoTen.get(TAB_HUONG_DAN)
  if (!hd) throw new Error(`THIEU_TAB: ${TAB_HUONG_DAN}`)
  return [{ updateSpreadsheetProperties: { properties: { locale: 'vi_VN', timeZone: 'Asia/Ho_Chi_Minh' }, fields: 'locale,timeZone' } },
    ...xoa, ...dinhDangHuongDan(hd.properties.sheetId), ...them]
}

/** Chỉ tab Hướng dẫn (+ locale) — dùng khi Sheet không còn các tab bot serial (luồng serial tạm dừng ở kho NX). */
export function yeuCauHuongDan(meta) {
  const hd = meta.sheets.find((s) => s.properties.title === TAB_HUONG_DAN)
  if (!hd) throw new Error(`THIEU_TAB: ${TAB_HUONG_DAN}`)
  return [{ updateSpreadsheetProperties: { properties: { locale: 'vi_VN', timeZone: 'Asia/Ho_Chi_Minh' }, fields: 'locale,timeZone' } },
    ...dinhDangHuongDan(hd.properties.sheetId)]
}

// ---------------------------------------------------------------- chạy thật
const FIELDS = 'sheets(properties(sheetId,title,index),bandedRanges(bandedRangeId),conditionalFormats(booleanRule(condition(type))),protectedRanges(protectedRangeId,description))'

async function chay(argv) {
  const { existsSync, readFileSync } = await import('node:fs')
  const { join, dirname } = await import('node:path')
  const { fileURLToPath } = await import('node:url')
  const admin = dirname(dirname(fileURLToPath(import.meta.url)))
  for (const [key, name] of [['GOOGLE_OAUTH_CREDENTIALS_JSON', 'credentials.json'], ['GOOGLE_OAUTH_TOKEN_JSON', 'token.json']]) {
    const p = join(admin, 'bo-may', name)
    if (!process.env[key] && existsSync(p)) process.env[key] = readFileSync(p, 'utf8')
  }
  const { google } = await import('googleapis')
  const { getAuthClient } = await import('../bo-may/lib/google-auth.mjs')
  const { taoSheetIo } = await import('./google.mjs')
  const { chuanBi } = await import('../../shopee/kho-sheet.mjs')
  const api = google.sheets({ version: 'v4', auth: getAuthClient() })
  let id = argv[0]
  if (id === '--tao-moi') {
    const ten = argv[1] || 'Kho máy GWT – theo dõi'
    id = (await api.spreadsheets.create({ requestBody: { properties: { title: ten, locale: 'vi_VN', timeZone: 'Asia/Ho_Chi_Minh' } } })).data.spreadsheetId
    console.log(`Đã tạo Sheet mới: ${id}`)
  }
  if (!/^[\w-]{20,}$/.test(id ?? '')) throw new Error('dùng: node admin/kho/dinh-dang-sheet.mjs <sheet_id> [--chi-huong-dan] | --tao-moi "<tên>"')
  if (argv.includes('--chi-huong-dan')) {
    const m = (await api.spreadsheets.get({ spreadsheetId: id, fields: FIELDS })).data
    const rs = yeuCauHuongDan(m)
    await api.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: rs } })
    return console.log(`Đã ghi tab Hướng dẫn (${rs.length} yêu cầu): https://docs.google.com/spreadsheets/d/${id}`)
  }
  // Tab bot còn thiếu → tạo + ghi tiêu đề (dùng đúng chuanBi của bot: tiêu đề có sẵn mà khác mẫu thì dừng).
  await chuanBi(taoSheetIo(id))
  let meta = (await api.spreadsheets.get({ spreadsheetId: id, fields: FIELDS })).data
  if (!meta.sheets.some((s) => s.properties.title === TAB_HUONG_DAN)) {
    // Đổi tên tab mặc định trống ("Sheet1"/"Trang tính1") thành Hướng dẫn; không có thì thêm tab mới.
    const botTen = new Set(Object.values(TAB).map((t) => t.ten))
    const thua = meta.sheets.find((s) => !botTen.has(s.properties.title) && /^(Sheet|Trang tính)\s*1$/.test(s.properties.title))
    await api.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: [thua
      ? { updateSheetProperties: { properties: { sheetId: thua.properties.sheetId, title: TAB_HUONG_DAN }, fields: 'title' } }
      : { addSheet: { properties: { title: TAB_HUONG_DAN, index: 0 } } }] } })
    meta = (await api.spreadsheets.get({ spreadsheetId: id, fields: FIELDS })).data
  }
  const rs = yeuCau(meta)
  await api.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: rs } })
  console.log(`Đã định dạng ${meta.sheets.length} tab (${rs.length} yêu cầu): https://docs.google.com/spreadsheets/d/${id}`)
}

if (process.argv[1] && import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href) {
  chay(process.argv.slice(2)).catch((e) => { console.error(String(e?.message ?? e).replace(/(access_token|refresh_token|client_secret)["'=:\s]+[^\s"',}]+/gi, '$1=***')); process.exit(1) })
}
