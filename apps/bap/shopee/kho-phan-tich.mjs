// Tách tin kho tự do (anh kỹ thuật nhắn tắt, không theo thứ tự) → bản nháp có cấu trúc + ý còn thiếu. Thuần quy tắc, KHÔNG
// đoán mã hàng hay serial: token "giống mã" chỉ là ứng viên; lệnh kho_tim_ma / kho_tra_serial và người nhắn chốt. Không nhận
// ra động từ kho → la_nghiep_vu=false (trò chuyện: bot không ghi gì). Ngày nghiệp vụ: ngày ghi trong tin, nếu không có = ngày
// gửi tin theo giờ Việt Nam (ghi rõ nguồn ngày). Spec docs/superpowers/specs/2026-11-02-kho-serial-design.md §Bot.

const boDau = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
export const ngayVN = (iso) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(iso))

const KHO = [[['nguyen', 'xien'], 'KHO_NX'], [['nx'], 'KHO_NX'], [['kho', 'nx'], 'KHO_NX'], [['hcm'], 'KHO_HCM'], [['sg'], 'KHO_HCM'], [['sai', 'gon'], 'KHO_HCM']]
const MUC_XUAT = [[['test'], 'test_nuoc'], [['kiem', 'dinh'], 'test_nuoc'], [['do', 'nuoc'], 'test_nuoc'], [['quay'], 'quay_chup'], [['chup'], 'quay_chup'],
  [['trung', 'bay'], 'trung_bay'], [['showroom'], 'trung_bay'], [['bao', 'hanh'], 'bao_hanh'], [['bh'], 'bao_hanh'], [['bao', 'tri'], 'bao_tri'],
  [['bt'], 'bao_tri'], [['sua'], 'sua_chua']]
// "bán"/"tặng" so trên chữ CÒN DẤU: bỏ dấu thì "bạn" = "ban", "tầng" = "tang" → hiểu nhầm thành bán/tặng.
const CO_DAU = { 'bán': 'ban', 'tặng': 'tang' }
const LOAI_NOI = { test_nuoc: 'kiem_dinh', quay_chup: 'quay_chup', trung_bay: 'trung_bay', bao_hanh: 'bao_hanh', bao_tri: 'bao_hanh', sua_chua: 'bao_hanh' }
const TU_XUAT = new Set(['xuat', 'mang', 'dua', 'lay', 'giao', 'gui', 'muon'])
const TU_NOI = new Set(['sang', 'toi', 'den', 'tai', 'o', 'ra', 'qua'])
const TU_SERIAL = new Set(['sn', 'serial', 'seri', 's/n', 'so-seri'])
const XUNG_HO = new Set(['anh', 'chi', 'em', 'ban', 'a', 'c', 'chu', 'co'])
const DUNG = new Set([',', '.', ';', '!', '?', '-', '–'])

const laMa = (t) => /^[A-Za-z0-9][A-Za-z0-9\-_/]*$/.test(t) && ((/[A-Za-z]/.test(t) && /\d/.test(t)) || /^\d{5,}$/.test(t))

export function phanTich(text, { thoiDiemGui } = {}) {
  const goc = String(text ?? '').replace(/<@[!&]?\d+>/g, ' ').match(/[^\s,.;!?]+|[,.;!?]/g) ?? []
  const t = goc.map(boDau), td = goc.map((x) => x.toLowerCase())
  const co = (cum, tu = 0) => { for (let i = tu; i <= t.length - cum.length; i++) if (cum.every((w, j) => t[i + j] === w)) return i; return -1 }
  const coBatKy = (ds) => ds.map(([cum, v]) => ({ i: co(cum), v, len: cum.length })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i)

  // ---- nơi kho trong tin
  const kho = coBatKy(KHO)
  // ---- loại
  const ve = co(['ve']), chuyen = co(['chuyen']), nhap = Math.max(co(['nhap']), co(['nhan'])), thuHoi = co(['thu'])
  const xuatI = t.findIndex((w, i) => TU_XUAT.has(w) || td[i] in CO_DAU)
  let loai = null
  if (ve >= 0 && (kho.some((k) => k.i > ve) || t[ve + 1] === 'kho')) loai = 'nhap'
  else if (chuyen >= 0 && kho.length) loai = 'dieu_chuyen'
  else if (nhap >= 0 || thuHoi >= 0) loai = 'nhap'
  else if (xuatI >= 0) loai = 'xuat'

  // ---- serial / model / số lượng
  const serials = [], ungVien = []
  let soLuong = null, model = null
  const iSn = t.findIndex((w) => TU_SERIAL.has(w))
  goc.forEach((tok, i) => {
    if (kho.some((k) => i >= k.i && i < k.i + k.len)) return
    if (/^\d{1,3}$/.test(tok) && i + 1 < goc.length && laMa(goc[i + 1]) && soLuong == null && (iSn < 0 || i < iSn)) { soLuong = Number(tok); model = goc[i + 1]; return }
    if (!laMa(tok) || tok === model) return
    if (iSn >= 0 && i > iSn) serials.push(tok); else ungVien.push(tok)
  })
  if (iSn < 0) serials.push(...ungVien.filter((x) => x !== model))   // không có chữ "SN": mã đứng riêng (không kèm số lượng) coi là serial ứng viên
  else if (!model && ungVien.length === 1) model = ungVien[0]

  // ---- mục đích
  let mucDich = null
  if (loai === 'xuat') mucDich = [...coBatKy(MUC_XUAT), ...td.flatMap((w, i) => (w in CO_DAU ? [{ i, v: CO_DAU[w] }] : []))]
    .sort((a, b) => a.i - b.i)[0]?.v ?? null
  if (loai === 'nhap') mucDich = thuHoi >= 0 ? 'thu_hoi' : co(['sua', 'xong']) >= 0 || co(['sau', 'sua']) >= 0 ? 'sau_sua_chua'
    : ve >= 0 || co(['nhan', 'lai']) >= 0 || co(['tra', 've']) >= 0 ? 'nhan_lai' : 'hang_moi'
  if (loai === 'dieu_chuyen') mucDich = 'dieu_chuyen'

  // ---- tình trạng / trạng thái
  const tinhTrang = co(['chua', 'kiem', 'tra']) >= 0 || co(['chua', 'xac', 'nhan']) >= 0 ? 'chua_xac_nhan'
    : co(['tan', 'trang']) >= 0 ? 'da_tan_trang' : co(['hong']) >= 0 || co(['loi']) >= 0 ? 'hong'
    : co(['cu']) >= 0 || co(['da', 'qua', 'su', 'dung']) >= 0 || co(['da', 'dung']) >= 0 ? 'da_qua_su_dung' : co(['moi']) >= 0 || co(['new']) >= 0 ? 'moi' : null
  const trangThai = co(['cho', 'kiem', 'tra']) >= 0 ? 'cho_kiem_tra' : null

  // ---- nơi đến ngoài kho: cụm sau "sang/tới/đến/tại/ở/ra" tới dấu câu hoặc từ mục đích
  let den = null, tu = null
  const khoMa = kho.map((k) => k.v)
  if (loai === 'nhap') den = khoMa.at(-1) ? { ma: khoMa.at(-1) } : null
  if (loai === 'dieu_chuyen') { den = khoMa.at(-1) ? { ma: khoMa.at(-1) } : null; if (khoMa.length > 1) tu = { ma: khoMa[0] } }
  if (loai === 'xuat') {
    if (khoMa.length) tu = { ma: khoMa[0] }
    const iNoi = t.findIndex((w, i) => TU_NOI.has(w) && i + 1 < t.length && !DUNG.has(t[i + 1]) && !kho.some((k) => k.i === i + 1))
    if (iNoi >= 0) {
      const muc = new Set(coBatKy(MUC_XUAT).map((x) => x.i))
      const ten = []
      for (let i = iNoi + 1; i < goc.length && !DUNG.has(goc[i]) && !muc.has(i) && !(t[i] === 'di' && i > iNoi + 1); i++) ten.push(goc[i])
      if (ten.length) den = { ten: ten.join(' '), loai: LOAI_NOI[mucDich] ?? 'khac' }
    }
  }

  // ---- người phụ trách: "<xưng hô> <Tên> giữ/nhận/cầm/phụ trách" hoặc "giao (cho) <xưng hô> <Tên>"
  let nguoiPhuTrach = null
  for (let i = 0; i < t.length - 1; i++) {
    if (XUNG_HO.has(t[i]) && /^\p{Lu}/u.test(goc[i + 1] ?? '') && ['giu', 'nhan', 'cam', 'phu'].includes(t[i + 2])) { nguoiPhuTrach = `${goc[i]} ${goc[i + 1]}`; break }
    if (t[i] === 'giao' && XUNG_HO.has(t[i + (t[i + 1] === 'cho' ? 2 : 1)])) { const j = i + (t[i + 1] === 'cho' ? 2 : 1); nguoiPhuTrach = `${goc[j]} ${goc[j + 1] ?? ''}`.trim(); break }
  }

  // ---- ngày nghiệp vụ
  let ngay = null, nguonNgay = null
  const m = String(text ?? '').match(/(?:^|\s|ngày\s*|ngay\s*)(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s|$|[,.;])/i)
  if (m) {
    const nam = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : Number((thoiDiemGui ? ngayVN(thoiDiemGui) : ngayVN(Date.now())).slice(0, 4))
    ngay = `${nam}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`; nguonNgay = 'trong_tin'
  } else if (thoiDiemGui) { ngay = ngayVN(thoiDiemGui); nguonNgay = 'ngay_gui_tin_gio_VN' }

  // ---- thiếu gì
  const thieu = []
  if (loai) {
    if (!serials.length && !(model && soLuong)) thieu.push('serial')
    if (soLuong != null && serials.length && serials.length !== soLuong) thieu.push('so_luong_khop_serial')
    if (loai === 'nhap' && !den) thieu.push('kho_nhan')
    if (loai === 'nhap' && !tinhTrang) thieu.push('tinh_trang')
    if (loai === 'nhap' && mucDich === 'hang_moi' && !model) thieu.push('model')
    if (loai === 'xuat' && !mucDich) thieu.push('muc_dich')
    if (loai === 'xuat' && !den && !['ban', 'tang'].includes(mucDich)) thieu.push('noi_den')
    if (loai === 'dieu_chuyen' && !den) thieu.push('kho_den')
  }
  const CAU = {
    serial: 'Máy nào (serial)?', so_luong_khop_serial: `Số lượng ${soLuong} nhưng có ${serials.length} serial — đúng là bao nhiêu máy, serial nào?`,
    kho_nhan: 'Về kho nào: NX hay HCM?', tinh_trang: 'Máy tình trạng gì: mới / đã qua sử dụng / hỏng / chưa kiểm tra?',
    model: 'Model gì?', muc_dich: 'Xuất để làm gì: bán / tặng / trưng bày / đi quay / test nước / bảo hành / bảo trì / khác?',
    noi_den: 'Mang tới đâu?', kho_den: 'Chuyển sang kho nào?',
  }
  return {
    // động từ kho mà không có máy/model/kho nào ("chiều em qua lấy cơm") → trò chuyện, không phải nghiệp vụ
    la_nghiep_vu: !!loai && (serials.length > 0 || !!model || kho.length > 0 || t.includes('kho')), loai, muc_dich: mucDich, so_luong: soLuong ?? (serials.length || null), model_tu_khoa: model, serials,
    tu, den, tinh_trang: tinhTrang, trang_thai: trangThai, nguoi_phu_trach: nguoiPhuTrach, ngay, nguon_ngay: nguonNgay,
    thieu, cau_hoi: thieu.length ? CAU[thieu[0]] : null,
    luu_y: [
      model && 'model_tu_khoa chỉ là chữ trong tin: tra kho_tim_ma để ra mã đúng',
      loai === 'nhap' && mucDich === 'nhan_lai' && 'nếu máy đang ở khách thì là thu hồi (hỏi máy về thuộc công ty hay vẫn của khách)',
      (loai === 'xuat' || loai === 'dieu_chuyen') && !tu && 'nơi đi = nơi máy đang ở (kho_tra_serial)',
      serials.length && 'serial là ứng viên: kho_tra_serial để kiểm có hồ sơ chưa',
    ].filter(Boolean),
  }
}
