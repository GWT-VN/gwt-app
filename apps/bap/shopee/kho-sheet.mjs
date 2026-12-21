// Đồng bộ kho serial → Google Sheets (spec docs/superpowers/specs/2026-11-02-kho-serial-design.md §Sheets). DB là NGUỒN;
// Sheet là bảng theo dõi. Lấy tác vụ từ hàng đợi DB (wh_dong_bo_cho) → ghi theo KHOÁ → đánh dấu xong (wh_dong_bo_xong).
// Không bao giờ xoá/ghi đè cả Sheet:
//   - "Giao dịch": chỉ THÊM dòng mới, khoá cột A = "<mã>#<n>"; khoá đã có thì bỏ qua (thử lại / khởi động lại không trùng).
//   - "Danh sách máy", "Kiểm kê": cập nhật ĐÚNG dòng theo khoá cột A (ID máy / Đợt|Model), chỉ trong các cột bot quản lý.
//   - "Tồn kho", "Máy cần xử lý": tab tổng hợp do bot dựng lại — chỉ xoá + ghi vùng A2:<cột cuối> của bot.
//   - "Nháp kiểm kê": người kiểm kê nhập; bot chỉ ĐỌC và ghi cột "Trạng thái nạp" của đúng dòng đã đọc.
// Cột ngoài vùng bot (thêm bên phải), tab khác, công thức/ghi chú ngoài vùng: không đụng. Hàng tiêu đề khác mẫu → dừng, không ghi.
// io (admin/kho/google.mjs thật; test dùng bảng giả): dsTab() · taoTab(ten) · doc(range) · ghiNhieu([{range, values}]) · xoa(range).

export const NHAN = {
  nhap: 'Nhập kho', xuat: 'Xuất kho', dieu_chuyen: 'Điều chuyển', dinh_danh: 'Định danh serial', thanh_ly: 'Thanh lý (đã thanh lý)',
  phuong_an: 'Ghi phương án', sua: 'Sửa dữ liệu', kiem_ke: 'Kiểm kê',
  hang_moi: 'hàng mới', nhan_lai: 'nhận lại', thu_hoi: 'thu hồi', sau_sua_chua: 'nhận lại sau sửa chữa', khac: 'khác',
  ban: 'bán', tang: 'tặng', trung_bay: 'trưng bày', quay_chup: 'đi quay/chụp', test_nuoc: 'đi test/kiểm định nước', bao_hanh: 'gửi bảo hành',
  bao_tri: 'gửi bảo trì', sua_chua: 'gửi sửa chữa', khoi_tao: 'khởi tạo', dieu_chinh: 'điều chỉnh', khong_tim_thay: 'không tìm thấy',
  moi: 'mới', da_qua_su_dung: 'đã qua sử dụng', hong: 'hỏng', da_tan_trang: 'đã tân trang', chua_xac_nhan: 'chưa xác nhận',
  chua_dinh_danh: 'chưa định danh (chưa có serial)',
  san_sang: 'sẵn sàng', dang_su_dung: 'đang sử dụng', cho_kiem_tra: 'chờ kiểm tra', dang_bao_hanh: 'đang bảo hành', dang_bao_tri: 'đang bảo trì',
  dang_sua_chua: 'đang sửa chữa', de_xuat_thanh_ly: 'đề xuất thanh lý', da_thanh_ly: 'đã thanh lý',
  cong_ty: 'công ty', khach: 'khách', tiep_tuc: 'tiếp tục dùng', refurbish: 'refurbish (tân trang)',
  dau_ky: 'khởi tạo số dư đầu kỳ', doi_soat: 'đối soát với sổ hiện có',
}
export const n = (x) => (x == null || x === '' ? '' : NHAN[x] ?? String(x))

export const TAB = {
  giao_dich: { ten: 'Giao dịch', cot: ['Mã dòng', 'Mã giao dịch', 'Ngày nghiệp vụ', 'Ghi nhận lúc', 'Loại', 'Mục đích', 'Model', 'Tên model', 'SL', 'Serial',
    'Từ', 'Đến', 'Chi tiết nơi đến', 'Tình trạng trước', 'Tình trạng sau', 'Trạng thái sau', 'Người giao', 'Người nhận', 'Người phụ trách',
    'Người đề xuất', 'Người xác nhận', 'Ghi chú', 'Link Discord'] },
  may: { ten: 'Danh sách máy', cot: ['ID máy', 'Serial', 'Model', 'Tên model', 'Tình trạng', 'Trạng thái xử lý', 'Sở hữu', 'Địa điểm', 'Trong/ngoài kho',
    'Chi tiết địa điểm', 'Mục đích hiện tại', 'Phương án', 'Người phụ trách', 'Ghi chú', 'Mã GD gần nhất', 'Cập nhật'] },
  ton: { ten: 'Tồn kho', cot: ['Model', 'Tên model', 'Địa điểm', 'Trong/ngoài kho', 'Tình trạng', 'Số lượng', 'Serial'] },
  kiem_ke: { ten: 'Kiểm kê', cot: ['Khoá', 'Đợt', 'Kho', 'Model', 'Tồn sổ trước', 'Đếm có serial', 'Đếm chưa serial', 'Chênh lệch', 'Loại', 'Ghi vào sổ',
    'Máy không đếm thấy', 'Lý do', 'Người đề xuất', 'Người xác nhận', 'Ngày', 'Mã GD'] },
  can_xu_ly: { ten: 'Máy cần xử lý', cot: ['Serial', 'Model', 'Tên model', 'Tình trạng', 'Trạng thái xử lý', 'Phương án', 'Sở hữu', 'Địa điểm',
    'Mục đích hiện tại', 'Người phụ trách', 'Cập nhật'] },
  nhap_kk: { ten: 'Nháp kiểm kê', cot: ['Đợt', 'Kho', 'Serial', 'Model', 'Tình trạng', 'SL chưa serial', 'Ghi chú', 'Trạng thái nạp (bot ghi)'] },
}

export const linkSheet = (id) => `https://docs.google.com/spreadsheets/d/${id}`
const cotChu = (i) => { let s = ''; for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s }
const q = (ten) => `'${ten.replaceAll("'", "''")}'`
const vung = (t, r1, r2 = r1) => `${q(t.ten)}!A${r1}:${cotChu(t.cot.length - 1)}${r2}`
const chuoi = (v) => (v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v))

/** Tạo tab thiếu + tiêu đề khi trống; tiêu đề đã có mà khác mẫu → dừng (đừng ghi lệch cột lên dữ liệu người khác). */
export async function chuanBi(io, tabs = Object.values(TAB)) {
  const co = new Set(await io.dsTab())
  for (const t of tabs) {
    if (!co.has(t.ten)) await io.taoTab(t.ten)
    const dau = (await io.doc(vung(t, 1)))[0] ?? []
    if (dau.every((x) => chuoi(x).trim() === '')) await io.ghiNhieu([{ range: vung(t, 1), values: [t.cot] }])
    else if (t.cot.some((c, i) => chuoi(dau[i]).trim() !== c)) throw new Error(`SHEET_SAI_CAU_TRUC: tab "${t.ten}" có tiêu đề khác mẫu — sửa tiêu đề hoặc đổi tên tab, bot không ghi`)
  }
}

/** Ghi theo khoá cột A. capNhat=false: khoá đã có thì bỏ qua (nhật ký chỉ thêm). Trả số dòng thêm/sửa. */
export async function ghiTheoKhoa(io, t, dong, { capNhat = true } = {}) {
  if (!dong.length) return { them: 0, sua: 0 }
  const khoa = (await io.doc(`${q(t.ten)}!A2:A`)).map((r) => chuoi(r[0]))
  const viTri = new Map(); khoa.forEach((k, i) => { if (k && !viTri.has(k)) viTri.set(k, i + 2) })
  let cuoi = khoa.length + 1; const ghi = []; let them = 0, sua = 0
  for (const d of dong) {
    const k = chuoi(d[0]), r = viTri.get(k)
    if (r) { if (capNhat) { ghi.push({ range: vung(t, r), values: [d.map(chuoi)] }); sua++ } continue }
    cuoi += 1; viTri.set(k, cuoi); ghi.push({ range: vung(t, cuoi), values: [d.map(chuoi)] }); them++
  }
  if (ghi.length) await io.ghiNhieu(ghi)
  return { them, sua }
}

/** Tab tổng hợp: chỉ vùng cột của bot, từ dòng 2. */
export async function dungLai(io, t, dong) {
  await io.xoa(`${q(t.ten)}!A2:${cotChu(t.cot.length - 1)}`)
  if (dong.length) await io.ghiNhieu([{ range: vung(t, 2, dong.length + 1), values: dong.map((d) => d.map(chuoi)) }])
}

const dongGd = (g, d) => [d.ma_dong, g.ma, g.ngay, g.ghi_nhan_luc, n(g.loai), n(d.muc_dich ?? g.muc_dich), d.internal_code, d.ten_model, d.so_luong,
  d.serial ?? '', d.tu ?? g.tu ?? '', d.den ?? g.den ?? '', g.den_chi_tiet ?? '', n(d.tinh_trang_truoc), n(d.tinh_trang_sau), n(d.trang_thai_sau),
  g.nguoi_giao, g.nguoi_nhan, g.nguoi_phu_trach, g.de_xuat, g.xac_nhan, [d.ghi_chu, g.ghi_chu, g.ly_do && `Lý do: ${g.ly_do}`].filter(Boolean).join(' · '), g.nguon]
export const dongMay = (m) => [m.id, m.serial, m.internal_code, m.ten_model, n(m.tinh_trang), n(m.trang_thai), n(m.so_huu), m.dia_diem_ten ?? m.dia_diem,
  m.trong_kho ? 'trong kho' : 'ngoài kho', m.dia_diem_chi_tiet, n(m.muc_dich_hien_tai), n(m.phuong_an), m.nguoi_phu_trach, m.ghi_chu, m.ma_gd_gan_nhat, m.cap_nhat]
const dongKk = (g, k, x) => [`${k.dot_ma}|${x.internal_code}`, k.dot_ma, k.kho, x.internal_code, x.ton_so, x.dem_serial, x.dem_khong_serial, x.dieu_chinh,
  n(x.kieu), x.ghi_so ? 'có' : 'không (mã đang chuẩn bị — sổ do luồng cũ)',
  (k.thieu ?? []).filter((m) => m.internal_code === x.internal_code).map((m) => m.serial).join(', '), k.ly_do, g.de_xuat, g.xac_nhan, g.ngay, g.ma]

/**
 * Một lượt đồng bộ. Trả {trang_thai: 'xong'|'cho'|'chua_cau_hinh', da_dong_bo, con_cho, loi?, link?}.
 * Lỗi giữa chừng: tác vụ giữ 'cho' + ghi lỗi; lượt sau ghi lại theo khoá → không trùng.
 */
export async function dongBo({ db, io, sheetId }) {
  if (!sheetId || !io) return { trang_thai: 'chua_cau_hinh', da_dong_bo: 0, con_cho: (await db.doc('wh_dong_bo_cho', { gioi_han: 200 })).length }
  const cho = await db.doc('wh_dong_bo_cho', { gioi_han: 100 })
  const ids = cho.map((x) => x.id)
  try {
    await chuanBi(io)
    await ghiTheoKhoa(io, TAB.giao_dich, cho.flatMap((x) => x.dong.map((d) => dongGd(x.giao_dich, d))), { capNhat: false })
    const may = new Map(); for (const x of cho) for (const m of x.may) if (m) may.set(m.id, m)
    await ghiTheoKhoa(io, TAB.may, [...may.values()].map(dongMay))
    await ghiTheoKhoa(io, TAB.kiem_ke, cho.filter((x) => x.kiem_ke).flatMap((x) => x.kiem_ke.so_luong.map((s) => dongKk(x.giao_dich, x.kiem_ke, s))))
    const th = await db.doc('wh_tong_hop_sheet')
    await dungLai(io, TAB.ton, th.ton.map((r) => [r.internal_code, r.ten, r.dia_diem_ten ?? r.dia_diem, r.loai_dia_diem === 'kho' ? 'trong kho' : 'ngoài kho (công ty)',
      n(r.tinh_trang), r.so_luong, (r.serials ?? []).join(', ')]))
    await dungLai(io, TAB.can_xu_ly, th.can_xu_ly.map((m) => [m.serial, m.internal_code, m.ten_model, n(m.tinh_trang), n(m.trang_thai), n(m.phuong_an),
      n(m.so_huu), m.dia_diem_ten ?? m.dia_diem, n(m.muc_dich_hien_tai), m.nguoi_phu_trach, m.cap_nhat]))
  } catch (e) {
    const loi = String(e?.message ?? e).replace(/(access_token|refresh_token|client_secret)["'=:\s]+[^\s"',}]+/gi, '$1=***').slice(0, 300)
    const kq = ids.length ? await db.doc('wh_dong_bo_xong', { ids, loi }) : { con_cho: 0 }
    return { trang_thai: 'cho', da_dong_bo: 0, con_cho: kq.con_cho, loi, link: linkSheet(sheetId) }
  }
  const kq = ids.length ? await db.doc('wh_dong_bo_xong', { ids }) : { con_cho: 0 }
  return { trang_thai: kq.con_cho ? 'cho' : 'xong', da_dong_bo: ids.length, con_cho: kq.con_cho, link: linkSheet(sheetId) }
}

// ---------------------------------------------------------------- tab "Nháp kiểm kê" (Sheet → DB, có kiểm tra; KHÔNG đồng bộ hai chiều)
const boDau = (s) => chuoi(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim()
const TINH_TRANG = { 'moi': 'moi', 'new': 'moi', 'da qua su dung': 'da_qua_su_dung', 'cu': 'da_qua_su_dung', 'hong': 'hong', 'loi': 'hong',
  'da tan trang': 'da_tan_trang', 'refurbish': 'da_tan_trang', 'chua xac nhan': 'chua_xac_nhan', 'chua kiem tra': 'chua_xac_nhan', '': 'chua_xac_nhan' }
const KHO = { nx: 'KHO_NX', kho_nx: 'KHO_NX', 'kho nx': 'KHO_NX', 'nguyen xien': 'KHO_NX', 'kho nguyen xien': 'KHO_NX', hcm: 'KHO_HCM', kho_hcm: 'KHO_HCM', sg: 'KHO_HCM', 'kho hcm': 'KHO_HCM' }

/** Đọc các dòng của MỘT đợt. Dòng sai trả về `loi` kèm số dòng; không đoán. */
export async function docNhapKiemKe(io, dotMa) {
  const t = TAB.nhap_kk
  await chuanBi(io, [t])
  const rows = await io.doc(`${q(t.ten)}!A2:${cotChu(t.cot.length - 1)}`)
  const out = { kho: null, dong: [], khong_serial: [], loi: [], hang: [] }
  rows.forEach((r, i) => {
    const so = i + 2
    if (chuoi(r[0]).trim() !== dotMa) return
    out.hang.push(so)
    const kho = KHO[boDau(r[1])] ?? (chuoi(r[1]).trim().toUpperCase().startsWith('KHO_') ? chuoi(r[1]).trim().toUpperCase() : null)
    if (!kho) return out.loi.push({ dong: so, ly_do: `Kho "${chuoi(r[1])}" không rõ (NX / HCM)` })
    if (out.kho && out.kho !== kho) return out.loi.push({ dong: so, ly_do: 'Một đợt chỉ một kho' })
    out.kho = kho
    const serial = chuoi(r[2]).trim(), model = chuoi(r[3]).trim(), tt = TINH_TRANG[boDau(r[4])], sl = chuoi(r[5]).trim()
    if (!model) return out.loi.push({ dong: so, ly_do: 'Thiếu model' })
    if (serial) {
      if (!tt) return out.loi.push({ dong: so, ly_do: `Tình trạng "${chuoi(r[4])}" không rõ` })
      out.dong.push({ dong: so, serial, internal_code: model, tinh_trang: tt, ghi_chu: chuoi(r[6]).trim() || undefined })
    } else if (/^\d+$/.test(sl)) out.khong_serial.push({ dong: so, internal_code: model, so_luong: Number(sl), ghi_chu: chuoi(r[6]).trim() || undefined })
    else out.loi.push({ dong: so, ly_do: 'Không có serial thì phải ghi "SL chưa serial" (số)' })
  })
  return out
}

export async function ghiTrangThaiNap(io, hang, noiDung) {
  const t = TAB.nhap_kk, cot = cotChu(t.cot.length - 1)
  if (hang.length) await io.ghiNhieu(hang.map((h) => ({ range: `${q(t.ten)}!${cot}${h.dong ?? h}`, values: [[h.noi_dung ?? noiDung]] })))
}
