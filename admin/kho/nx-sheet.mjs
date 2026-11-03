// Sổ kho Nguyễn Xiển trên Google Sheet — các tab mà tab "📘 Hướng dẫn" nhắc tới, dựng từ sổ kho v2 (wh_master, DB GWT-Masterdata).
// DB là nguồn; Sheet là bảng theo dõi. Ô người dùng gõ: "Mã duyệt" (tab Chờ duyệt) và "SL đếm" (tab Kiểm kê) — mỗi lượt đồng bộ
// ĐỌC + ÁP các ô đó trước (duyệt mã → học tên gọi; kiểm kê → bút toán Điều chỉnh), rồi mới ghi lại bảng.
// Dựng dòng = hàm thuần (test); dongBoSheet() = IO (Sheets + REST Supabase truyền vào).

export const KENH_NX = '1484056527173062737'
const GUILD = '1484009253831315456'

export const TAB_NX = {
  ton: { ten: 'Tồn — Nguyễn Xiển', mau: '#1F4E79', cot: ['Mã', 'Tên', 'Danh mục', 'ĐVT', 'Tổng nhập', 'Tổng xuất', 'Tồn cuối', 'Tồn tối thiểu', 'Cảnh báo', 'Cập nhật gần nhất'],
    rong: [140, 280, 120, 60, 80, 80, 80, 90, 90, 120] },
  nhat_ky: { ten: 'Nhật ký', mau: '#1F4E79', cot: ['Ngày', 'Nhập/Xuất', 'Mã', 'Tên mã', 'Tên ghi trong tin', 'SL', 'Lý do / cho ai', 'Ghi chú', 'Người nhắn', 'Trạng thái', 'Link tin Discord', 'Ảnh'],
    rong: [90, 75, 130, 220, 180, 50, 200, 200, 100, 110, 110, 90] },
  cho_duyet: { ten: 'Chờ duyệt', mau: '#C55A11', cot: ['id', 'Ngày', 'Nhập/Xuất', 'Tên ghi trong tin', 'SL', 'Lý do / cho ai', 'Gợi ý mã', 'Gợi ý tên', 'Người nhắn', 'Link tin', 'Mã duyệt (chọn / gõ)', 'Kết quả (bot ghi)', 'Ảnh'],
    rong: [50, 90, 75, 200, 50, 180, 130, 220, 100, 80, 260, 220, 90], nhap: 10 },
  kiem_ke: { ten: 'Kiểm kê', mau: '#C55A11', cot: ['Mã', 'Tên', 'ĐVT', 'Tồn hệ thống', 'SL đếm (gõ)', 'Kết quả (bot ghi)'], rong: [140, 280, 60, 100, 100, 260], nhap: 4 },
  bao_cao: { ten: 'Báo cáo tháng', mau: '#1F4E79', cot: ['Mã', 'Tên', 'ĐVT', 'Đầu kỳ', 'Nhập', 'Xuất', 'Điều chỉnh', 'Cuối kỳ'], rong: [140, 280, 60, 80, 80, 80, 90, 80] },
  danh_muc: { ten: 'Danh mục mã', mau: '#7F7F7F', cot: ['Tên — Mã', 'Mã', 'Tên', 'Danh mục'], rong: [340, 150, 280, 140] },
}
const BO_QUA = /^b[oỏ]\s*qua$/i

const so = (x) => (x == null || x === '' ? '' : Number(x))
const ngayVi = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '')
let KENH_LINK = KENH_NX   // kênh để dựng link tin (đổi theo chế độ test/thật trong dongBoSheet)
const linkTin = (id) => (/^\d{15,22}$/.test(String(id ?? '')) ? `https://discord.com/channels/${GUILD}/${KENH_LINK}/${id}` : '')
const TRANG_THAI = { approved: 'đã vào sổ', need_review: 'chờ duyệt mã', rejected: 'bỏ qua', none: '' }

export const dongTon = (rows) => [...rows].sort((a, b) => a.internal_code.localeCompare(b.internal_code)).map((r) => {
  const ton = so(r.ton_cuoi), min = so(r.ton_toi_thieu)
  return [r.internal_code, r.name ?? '', r.category_l2 ?? '', r.don_vi ?? '', so(r.tong_nhap), so(r.tong_xuat), ton, min,
    min !== '' && ton < min ? 'Sắp hết' : ton < 0 ? 'Âm — kiểm lại' : '', ngayVi(r.cap_nhat_gan_nhat ?? r.cap_nhat)]
})

export const dongNhatKy = (rows) => [...rows]
  .sort((a, b) => String(b.ngay).localeCompare(String(a.ngay)) || String(b.created_at).localeCompare(String(a.created_at)))
  .map((r) => [ngayVi(r.ngay), r.loai, r.internal_code ?? '', r.name ?? '', r.raw_name ?? '', so(r.qty), r.purpose ?? '', r.note ?? '',
    r.keeper ?? '', TRANG_THAI[r.review_status] ?? r.review_status ?? '', linkTin(r.discord_msg_id), r.image_folder_url ?? ''])

export const dongChoDuyet = (rows) => [...rows].sort((a, b) => String(a.ngay).localeCompare(String(b.ngay)) || a.id - b.id)
  .map((r) => [r.id, ngayVi(r.ngay), r.loai, r.raw_name ?? '', so(r.qty), r.purpose ?? '', r.suggest_code ?? '', r.suggest_name ?? '',
    r.keeper ?? '', linkTin(r.discord_msg_id), '', '', r.image_folder_url ?? ''])

export const dongKiemKe = (rows) => [...rows].sort((a, b) => a.internal_code.localeCompare(b.internal_code))
  .map((r) => [r.internal_code, r.name ?? '', r.don_vi ?? '', so(r.ton_cuoi), '', ''])

export const dongBaoCao = (rows) => rows.map((r) => [r.internal_code, r.name ?? '', r.don_vi ?? '', so(r.dau_ky), so(r.nhap), so(r.xuat), so(r.dieu_chinh), so(r.cuoi_ky)])

export const dongDanhMuc = (rows) => [...rows].sort((a, b) => String(a['Mã nội bộ']).localeCompare(String(b['Mã nội bộ'])))
  .map((r) => [`${r['Tên ngắn gọn (đề xuất)'] ?? ''} — ${r['Mã nội bộ']}`, r['Mã nội bộ'], r['Tên ngắn gọn (đề xuất)'] ?? '', r['Danh mục cấp 2'] ?? ''])

/** Ô "Mã duyệt" người dùng gõ → việc cần làm. `maCo`: Set mã có trong danh mục. Dòng đã có "Kết quả" thì bỏ (đã xử lý). */
export function docMaDuyet(values, maCo) {
  const ra = [], c = TAB_NX.cho_duyet.nhap
  const hoa = new Map([...maCo].map((m) => [m.toUpperCase(), m]))
  values.slice(1).forEach((r, i) => {
    const o = String(r[c] ?? '').trim(), daXong = String(r[c + 1] ?? '').trim()
    if (!o || daXong || r[0] === '' || r[0] == null) return
    const base = { id: Number(r[0]), ten: r[3], hang: i + 2 }
    if (BO_QUA.test(o.normalize('NFC'))) return ra.push({ ...base, bo_qua: true })
    const ma = hoa.get((o.includes(' — ') ? o.split(' — ').at(-1) : o).trim().toUpperCase())
    ra.push(ma ? { ...base, ma } : { ...base, loi: `Mã "${o}" không có trong danh mục` })
  })
  return ra
}

/** Ô "SL đếm" ở tab Kiểm kê → [{ma, so_dem, hang}] (chỉ số ≥ 0). */
export function docSoDem(values) {
  const c = TAB_NX.kiem_ke.nhap, ra = []
  values.slice(1).forEach((r, i) => {
    const s = String(r[c] ?? '').trim().replace(',', '.')
    if (!/^\d+(\.\d+)?$/.test(s) || !r[0]) return
    ra.push({ ma: String(r[0]).trim(), so_dem: Number(s), hang: i + 2 })
  })
  return ra
}

// ---------------------------------------------------------------- IO
const rgb = (hex) => ({ red: parseInt(hex.slice(1, 3), 16) / 255, green: parseInt(hex.slice(3, 5), 16) / 255, blue: parseInt(hex.slice(5, 7), 16) / 255 })
const q = (t) => `'${t.replaceAll("'", "''")}'`
const THU_TU = ['📘 Hướng dẫn', 'ton', 'nhat_ky', 'cho_duyet', 'kiem_ke', 'bao_cao', 'Ghép tên gọi', 'Xem trước bot', 'danh_muc']

/**
 * Một lượt: áp ô người gõ (duyệt mã, kiểm kê) → đọc lại sổ → ghi 6 tab + định dạng. `db`: {tonNX, nhatKyNX, choDuyetNX, baoCao(thang),
 * danhMuc, duyet(id, ma, rawNorm), boQua(id), kiemKe(items)}. Trả tóm tắt.
 */
export async function dongBoSheet({ api, db, sheetId, chuanTen, nguoi = 'sheet', kenh = KENH_NX }) {
  KENH_LINK = kenh
  const get = async (r) => (await api.spreadsheets.values.get({ spreadsheetId: sheetId, range: r })).data.values ?? []
  let meta = (await api.spreadsheets.get({ spreadsheetId: sheetId, fields: 'sheets(properties(sheetId,title,index))' })).data.sheets.map((s) => s.properties)
  const thieu = Object.values(TAB_NX).filter((t) => !meta.some((p) => p.title === t.ten))
  if (thieu.length) {
    await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: thieu.map((t) => ({ addSheet: { properties: { title: t.ten } } })) } })
    meta = (await api.spreadsheets.get({ spreadsheetId: sheetId, fields: 'sheets(properties(sheetId,title,index))' })).data.sheets.map((s) => s.properties)
  }
  const id = (t) => meta.find((p) => p.title === t.ten).sheetId

  // 1) Áp ô người gõ — trước khi ghi lại bảng (ghi lại sẽ xoá ô gõ).
  const danhMuc = await db.danhMuc()
  const maCo = new Set(danhMuc.map((r) => r['Mã nội bộ']))
  const ketQua = { duyet: 0, bo_qua: 0, kiem_ke: 0, loi: [] }
  const ghiKQ = []
  for (const v of docMaDuyet(thieu.includes(TAB_NX.cho_duyet) ? [] : await get(`${q(TAB_NX.cho_duyet.ten)}!A1:M`), maCo)) {
    try {
      if (v.bo_qua) { await db.boQua(v.id); ketQua.bo_qua++ }
      else if (v.ma) { await db.duyet(v.id, v.ma, chuanTen(v.ten)); ketQua.duyet++ }
      else { ketQua.loi.push(`Chờ duyệt dòng ${v.hang}: ${v.loi}`); ghiKQ.push({ range: `${q(TAB_NX.cho_duyet.ten)}!L${v.hang}`, values: [[`❌ ${v.loi}`]] }) }
    } catch (e) { ketQua.loi.push(`Chờ duyệt dòng ${v.hang}: ${String(e.message).slice(0, 120)}`) }
  }
  const dem = docSoDem(thieu.includes(TAB_NX.kiem_ke) ? [] : await get(`${q(TAB_NX.kiem_ke.ten)}!A1:F`))
  const demHop = dem.filter((d) => maCo.has(d.ma))
  if (demHop.length) {
    try { await db.kiemKe(demHop.map((d) => ({ internal_code: d.ma, so_dem: d.so_dem })), nguoi); ketQua.kiem_ke = demHop.length }
    catch (e) { ketQua.loi.push(`Kiểm kê: ${String(e.message).slice(0, 160)}`) }
  }

  // 2) Đọc lại sổ, ghi 6 tab (xoá vùng cũ, ghi mới).
  const thang = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()).slice(0, 7)
  const [ton, nhatKy, choDuyet, baoCao] = await Promise.all([db.tonNX(), db.nhatKyNX(), db.choDuyetNX(), db.baoCao(thang)])
  const data = {
    ton: dongTon(ton), nhat_ky: dongNhatKy(nhatKy), cho_duyet: dongChoDuyet(choDuyet), kiem_ke: dongKiemKe(ton),
    bao_cao: dongBaoCao(baoCao), danh_muc: dongDanhMuc(danhMuc),
  }
  for (const [k, t] of Object.entries(TAB_NX)) {
    await api.spreadsheets.values.clear({ spreadsheetId: sheetId, range: `${q(t.ten)}!A1:Z` })
    await api.spreadsheets.values.update({ spreadsheetId: sheetId, range: `${q(t.ten)}!A1`, valueInputOption: 'RAW',
      requestBody: { values: [t.cot, ...(data[k].length ? data[k] : [[k === 'cho_duyet' ? '(không có dòng nào chờ duyệt)' : '(chưa có dữ liệu)']])] } })
  }
  if (ghiKQ.length) await api.spreadsheets.values.batchUpdate({ spreadsheetId: sheetId, requestBody: { valueInputOption: 'RAW', data: ghiKQ } })

  // 3) Định dạng (chạy lại được: đặt lại toàn bộ thuộc tính mỗi lượt).
  const full = await api.spreadsheets.get({ spreadsheetId: sheetId, fields: 'sheets(properties(sheetId,title),bandedRanges(bandedRangeId),protectedRanges(protectedRangeId,description))' })
  const rq = []
  for (const s of full.data.sheets) {
    if (!Object.values(TAB_NX).some((t) => t.ten === s.properties.title)) continue
    for (const b of s.bandedRanges ?? []) rq.push({ deleteBanding: { bandedRangeId: b.bandedRangeId } })
    for (const p of s.protectedRanges ?? []) if (p.description === 'kho-nx: chỉ xem') rq.push({ deleteProtectedRange: { protectedRangeId: p.protectedRangeId } })
  }
  for (const [k, t] of Object.entries(TAB_NX)) {
    const sid = id(t), n = t.cot.length, mau = rgb(t.mau)
    rq.push(
      { updateSheetProperties: { properties: { sheetId: sid, tabColor: mau, gridProperties: { frozenRowCount: 1, frozenColumnCount: k === 'cho_duyet' ? 0 : 1 } },
        fields: 'tabColor,gridProperties.frozenRowCount,gridProperties.frozenColumnCount' } },
      { repeatCell: { range: { sheetId: sid, startRowIndex: 0, endRowIndex: 1, startColumnIndex: 0, endColumnIndex: n }, cell: { userEnteredFormat: {
        backgroundColor: mau, wrapStrategy: 'WRAP', verticalAlignment: 'MIDDLE', horizontalAlignment: 'CENTER', textFormat: { bold: true, foregroundColor: rgb('#FFFFFF') } } },
        fields: 'userEnteredFormat(backgroundColor,wrapStrategy,verticalAlignment,horizontalAlignment,textFormat)' } },
      { addBanding: { bandedRange: { range: { sheetId: sid, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: n },
        rowProperties: { headerColor: mau, firstBandColor: rgb('#FFFFFF'), secondBandColor: rgb(t.nhap != null ? '#FDF0E6' : '#EAF1F8') } } } },
      { setBasicFilter: { filter: { range: { sheetId: sid, startRowIndex: 0, startColumnIndex: 0, endColumnIndex: n } } } },
      ...t.rong.map((px, i) => ({ updateDimensionProperties: { range: { sheetId: sid, dimension: 'COLUMNS', startIndex: i, endIndex: i + 1 }, properties: { pixelSize: px }, fields: 'pixelSize' } })),
    )
    if (t.nhap != null) rq.push({ repeatCell: { range: { sheetId: sid, startRowIndex: 1, startColumnIndex: t.nhap, endColumnIndex: t.nhap + 1 },
      cell: { userEnteredFormat: { backgroundColor: rgb('#FFF2CC') } }, fields: 'userEnteredFormat.backgroundColor' } })
    else rq.push({ addProtectedRange: { protectedRange: { range: { sheetId: sid }, description: 'kho-nx: chỉ xem', warningOnly: true } } })
  }
  // Ô "Mã duyệt": chọn từ tab Danh mục mã (vẫn gõ tay được); cột id ẩn.
  rq.push({ setDataValidation: { range: { sheetId: id(TAB_NX.cho_duyet), startRowIndex: 1, endRowIndex: 1000, startColumnIndex: 10, endColumnIndex: 11 },
    rule: { condition: { type: 'ONE_OF_RANGE', values: [{ userEnteredValue: `=${q(TAB_NX.danh_muc.ten)}!$A$2:$A` }] }, strict: false, showCustomUi: true,
      inputMessage: 'Chọn "Tên — Mã" hoặc gõ mã. Gõ BỎ QUA nếu không phải hàng kho.' } } })
  rq.push({ updateDimensionProperties: { range: { sheetId: id(TAB_NX.cho_duyet), dimension: 'COLUMNS', startIndex: 0, endIndex: 1 }, properties: { hiddenByUser: true }, fields: 'hiddenByUser' } })
  // Thứ tự tab: Hướng dẫn → sổ → Ghép tên gọi → Xem trước bot → Danh mục mã.
  THU_TU.forEach((k, i) => {
    const ten = TAB_NX[k]?.ten ?? k, p = meta.find((x) => x.title === ten)
    if (p) rq.push({ updateSheetProperties: { properties: { sheetId: p.sheetId, index: i }, fields: 'index' } })
  })
  await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: rq } })
  return { ...ketQua, dong: Object.fromEntries(Object.entries(data).map(([k, v]) => [TAB_NX[k].ten, v.length])) }
}
