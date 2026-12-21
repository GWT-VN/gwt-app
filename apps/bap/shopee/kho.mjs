// Kho theo serial cho phiên Bắp kênh kho (spec docs/superpowers/specs/2026-11-02-kho-serial-design.md). Đăng ký trong
// mcp-kenh.mjs, CHỈ khi kênh của phiên nằm trong kenh/kho.json. Mọi kiểm tra nghiệp vụ, quyền, chống ghi đôi nằm ở hàm DB
// (db/kho-serial/migration.sql); ở đây: đọc tin + tác giả từ Discord (Claude không tự khai người), bản xem trước do LỆNH tự
// đăng, ghi khi có tin "xác nhận" thật (khuôn shopee/duyet.mjs), rồi đồng bộ Google Sheets (shopee/kho-sheet.mjs).
// Người đề xuất = tác giả tin yêu cầu; người xác nhận = tác giả tin "xác nhận" — DB kiểm vai của người xác nhận.
import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { cauHinhSsl } from './tri-thuc.mjs'
import { NHAN, n, dongBo, docNhapKiemKe, ghiTrangThaiNap, linkSheet } from './kho-sheet.mjs'
import { phanTich, ngayVN } from './kho-phan-tich.mjs'

export const HAN_TIN_MS = 10 * 60_000      // tin đề xuất / tin "xác nhận" phải mới
export const HAN_CHO_MS = 30 * 60_000      // bản xem trước còn hiệu lực
const ID = /^\d{5,25}$/
const GUILD = '1484009253831315456' // server GWT (khuôn admin/hang-tang/writer.mjs)
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const FILE_CAU_HINH = fileURLToPath(new URL('../kenh/kho.json', import.meta.url))

/** kenh/kho.json: kenh_ids (kênh chạy kho), sheet_id (bảng theo dõi), cho_hang_khong_serial (mặc định false — hàng số lượng ghi ở luồng cũ). */
export function cauHinhKho(file = FILE_CAU_HINH) {
  try {
    const c = JSON.parse(readFileSync(file, 'utf8'))
    return { kenh: new Set((c.kenh_ids ?? []).map(String)), sheetId: c.sheet_id || null, choHangKhongSerial: c.cho_hang_khong_serial === true }
  } catch { return { kenh: new Set(), sheetId: null, choHangKhongSerial: false } }
}

// ---------------------------------------------------------------- DB
const HAM_GHI = new Set(['wh_ghi_giao_dich', 'wh_kiem_ke_ap', 'wh_cap_quyen', 'wh_cau_hinh_ma_serial'])
const HAM_DOC = new Set(['wh_tra_serial', 'wh_ton_serial', 'wh_may_can_xu_ly', 'wh_doi_chieu_so', 'wh_tim_ma', 'wh_vai_cua',
  'wh_dia_diem_ds', 'wh_kiem_ke_doi_chieu', 'wh_nhat_ky', 'wh_kiem_ke_ghi', 'wh_dong_bo_cho', 'wh_dong_bo_xong', 'wh_tong_hop_sheet'])

/** io DB từ hàm truy vấn `q(sql, params) -> rows` (pg Pool thật hoặc PGlite trong test). */
export function taoDb(q) {
  return {
    ghi: async (fn, p, chiKiem) => { if (!HAM_GHI.has(fn)) throw new Error('HAM_KHONG_CHO_PHEP'); return (await q(`select public.${fn}($1::jsonb, $2) r`, [JSON.stringify(p), chiKiem]))[0].r },
    doc: async (fn, arg) => {
      if (!HAM_DOC.has(fn)) throw new Error('HAM_KHONG_CHO_PHEP')
      if (arg === undefined) return (await q(`select public.${fn}() r`, []))[0].r
      const kieu = typeof arg === 'string' ? 'text' : 'jsonb'
      return (await q(`select public.${fn}($1::${kieu}) r`, [kieu === 'text' ? arg : JSON.stringify(arg)]))[0].r
    },
  }
}

// Kết nối thật bằng role kho_serial_writer (CHỈ EXECUTE hàm wh_*), mở lười. ~/Bots/.secrets/kho-serial.env: KHO_SERIAL_DB_URL=…
export function dbThat() {
  let pool
  return taoDb(async (sql, ts) => {
    if (!pool) {
      const url = /^KHO_SERIAL_DB_URL=(.+)$/m.exec(readFileSync(join(homedir(), 'Bots', '.secrets', 'kho-serial.env'), 'utf8'))?.[1]?.trim()
      if (!url) throw new Error('thiếu KHO_SERIAL_DB_URL trong ~/Bots/.secrets/kho-serial.env')
      const { default: pg } = await import('pg')
      const { ssl, canhBao } = cauHinhSsl()
      if (canhBao) process.stderr.write(`[kho] ${canhBao}\n`)
      pool = new pg.Pool({ connectionString: url.replace(/[?&]sslmode=[^&]*/g, ''), max: 2, statement_timeout: 20_000, connectionTimeoutMillis: 10_000, ssl })
    }
    return (await pool.query(sql, ts)).rows
  })
}

// io Google Sheets thật (admin/kho/google.mjs, dùng googleapis của admin/). Nạp lười: thiếu credential chỉ làm lỗi phần đồng bộ.
const sheetIoThat = async (id) => (await import('../admin/kho/google.mjs')).taoSheetIo(id)

// Lỗi nghiệp vụ từ DB: message = MÃ, detail = giải thích. Lỗi khác: không lộ chuỗi kết nối.
export function moTaLoi(e) {
  const ma = String(e?.message ?? e)
  if (/^[A-Z][A-Z0-9_]+(:|$)/.test(ma)) return `${ma}${e?.detail ? ` — ${e.detail}` : ''}`
  return `Lỗi kết nối/DB (${ma.replace(/postgres(ql)?:\/\/\S+/gi, 'postgres://***').slice(0, 160)})`
}

// ---------------------------------------------------------------- trình bày
const ngayVi = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '')
const soLuong = (r) => (r.so_luong_so ?? []).length
  ? [`Sổ số lượng (Portal): ${r.so_luong_so.map((x) => `${x.warehouse} ${x.loai} ${x.internal_code} ${x.qty}`).join(' · ')}`] : ['Sổ số lượng (Portal): không đổi']

export function tomTat(kieu, r, p = {}) {
  if (kieu === 'giao_dich' && r.loai === 'sua') {
    const m = r.may[0], doi = Object.keys(m.sau).filter((k) => JSON.stringify(m.sau[k]) !== JSON.stringify(m.truoc[k]))
    return [`✏️ **Sửa dữ liệu máy ${m.truoc.serial}**`, ...doi.map((k) => `• ${k}: ${m.truoc[k] ?? '—'} → **${m.sau[k] ?? '—'}**`),
      `Lý do: ${p.sua?.ly_do ?? ''}`, ...soLuong(r)].join('\n')
  }
  if (kieu === 'giao_dich') {
    const dau = `📦 **${n(r.loai)}${r.muc_dich && !['dieu_chuyen', 'phuong_an', 'thanh_ly', 'dinh_danh'].includes(r.muc_dich) ? ` — ${n(r.muc_dich)}` : ''}**` +
      (r.tu || r.den ? ` · ${r.tu ?? '—'} → ${r.den ?? (r.muc_dich === 'ban' || r.muc_dich === 'tang' ? 'KHACH' : '—')}` : '') +
      (p.den_chi_tiet ? ` (${p.den_chi_tiet})` : '')
    const ngay = `Ngày nghiệp vụ: **${ngayVi(r.ngay)}**${p.nguon_ngay === 'trong_tin' ? ' (ghi trong tin)' : ' (mặc định = ngày gửi tin, giờ VN)'}`
    const may = (r.may ?? []).map((m) => `• ${m.internal_code} · **${m.serial}**${m.moi_tao ? ' (hồ sơ mới)' : ''} · tình trạng ${m.tinh_trang_truoc ? `${n(m.tinh_trang_truoc)} → ` : ''}${n(m.tinh_trang_sau)}` +
      (m.trang_thai_sau ? ` · ${n(m.trang_thai_sau)}` : '') + (m.so_huu_sau && m.so_huu_sau !== 'cong_ty' ? ` · thuộc ${n(m.so_huu_sau)}` : ''))
    const hang = (r.hang_khong_serial ?? []).map((h) => `• ${h.internal_code} × ${h.so_luong} (không serial)`)
    const nguoi = [p.nguoi_giao && `giao: ${p.nguoi_giao}`, p.nguoi_nhan && `nhận: ${p.nguoi_nhan}`, p.nguoi_phu_trach && `phụ trách: ${p.nguoi_phu_trach}`].filter(Boolean)
    return [dau, ngay, ...may, ...hang, ...(nguoi.length ? [nguoi.join(' · ')] : []), ...(p.phuong_an ? [`Phương án: ${n(p.phuong_an)}`] : []),
      ...(p.ghi_chu ? [`Ghi chú: ${p.ghi_chu}`] : []), ...soLuong(r), ...(r.canh_bao ?? []).map((c) => `⚠️ ${c}`)].join('\n')
  }
  if (kieu === 'kiem_ke_ap') {
    const dc = r.doi_chieu
    const dem = (k) => dc.dong.filter((x) => (x.ket_qua ?? '').split(',').includes(k)).length
    return [`🧾 **Áp kiểm kê ${dc.dot_ma}** · ${dc.dia_diem}`,
      `• Khớp: ${dc.dong.filter((x) => !x.ket_qua).length} · Máy mới có hồ sơ: ${dem('moi')} · Sai vị trí: ${dem('sai_vi_tri')} · Sai tình trạng: ${dem('sai_tinh_trang')} · Sai model: ${dem('sai_model')}`,
      `• Hệ thống có mà không đếm thấy: ${dc.thieu.length}${dc.thieu.length ? ` (${dc.thieu.slice(0, 15).map((x) => x.serial).join(', ')}${dc.thieu.length > 15 ? '…' : ''})` : ''}` +
        (p.danh_dau_thieu ? ' → chuyển "Không tìm thấy"' : ' → giữ nguyên, hiện ở đối chiếu'),
      ...((r.bo_qua ?? []).map((b) => `⚠️ Bỏ qua ${b.serial}: ${b.ly_do}`)),
      ...dc.so_luong.map((x) => `• ${x.internal_code}: sổ ${x.ton_so} · đếm serial ${x.dem_serial} + chưa serial ${x.dem_khong_serial} → ` +
        (x.ghi_so ? `${n(x.kieu)}: ${x.dieu_chinh > 0 ? '+' : ''}${x.dieu_chinh}` : `chênh ${x.dieu_chinh > 0 ? '+' : ''}${x.dieu_chinh} (chỉ báo — mã đang chuẩn bị, sổ do luồng cũ)`)),
      `Lý do: ${p.ly_do ?? ''}`].join('\n')
  }
  if (kieu === 'cap_quyen') return [`🔑 **Cấp quyền kho** cho tài khoản Discord **${p.ten_discord}** (ID ${p.discord_id})`,
    `• Trước: ${r.truoc ? `${r.truoc.vai.join(', ') || '—'}${r.truoc.active ? '' : ' (tắt)'}` : 'chưa có'} → Sau: **${r.sau.vai.join(', ') || '—'}**${r.sau.active ? '' : ' (tắt)'}`,
    `Lý do: ${p.ly_do}`, 'Chỉ quản trị xác nhận được.'].join('\n')
  if (kieu === 'cau_hinh_ma') return [`⚙️ **Quản lý serial mã ${r.internal_code}**: ${r.truoc?.che_do ?? 'chưa bật'} → **${r.sau?.che_do ?? 'gỡ'}**`,
    ...(r.doi_soat ?? []).map((x) => `• ${x.warehouse}: sổ ${x.ton_so} · có serial ${x.so_may_serial} · chờ định danh ${x.cho_dinh_danh}${x.thua_serial ? ` · ⚠️ thừa serial ${x.thua_serial}` : ''}`),
    r.sau?.che_do === 'bat_buoc' ? '⚠️ Từ lúc xác nhận: duyệt mã / kiểm kê số lượng trên Portal cho mã này bị chặn — thủ kho ghi qua kênh kho.' : '',
    `Lý do: ${p.ly_do}`].filter(Boolean).join('\n')
  return JSON.stringify(r)
}

const dongDongBo = (s) => s.trang_thai === 'xong' ? `📊 Đồng bộ Sheet: ✅ ${s.link}`
  : s.trang_thai === 'chua_cau_hinh' ? '📊 Đồng bộ Sheet: ⏳ đã ghi nhận, CHƯA cấu hình Sheet — sẽ đồng bộ khi có (không mất).'
  : `📊 Đồng bộ Sheet: ⏳ đã ghi nhận, chờ đồng bộ (${(s.loi ?? '').slice(0, 120)}). Nhắn "Bắp đồng bộ lại kho" để thử lại — không tạo dòng trùng.${s.link ? ` ${s.link}` : ''}`

// ---------------------------------------------------------------- trạng thái chờ xác nhận (file trong thư mục kênh)
export function khoCho(file) {
  const doc = () => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {})
  return {
    doc,
    ghi: (ma, v) => { const s = doc(); s[ma] = v; writeFileSync(`${file}.tmp`, JSON.stringify(s), { mode: 0o600 }); renameSync(`${file}.tmp`, file) },
  }
}

const laXacNhan = (s) => String(s ?? '').replace(/<@[!&]?\d+>/g, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd')
  .toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^bap /, '') === 'xac nhan'

// Dấu vết bản xem trước: kết quả DB bỏ trường chỉ-đánh-dấu, để so lúc xác nhận.
export const dauVet = (r) => JSON.stringify(r, (k, v) => (k === 'xem_truoc' || k === 'da_co' ? undefined : v))

// ---------------------------------------------------------------- đăng ký lệnh
const TINH = z.enum(['moi', 'da_qua_su_dung', 'hong', 'da_tan_trang', 'chua_xac_nhan'])
const DIA_DIEM = z.union([z.object({ ma: z.string().max(40) }), z.object({ ten: z.string().min(1).max(120),
  loai: z.enum(['trung_bay', 'kiem_dinh', 'quay_chup', 'bao_hanh', 'khach', 'nha_cung_cap', 'khac']).optional() })])
const HANG = z.object({ internal_code: z.string().min(1).max(80), so_luong: z.number().int().min(1).max(500),
  serials: z.array(z.string().min(1).max(80)).max(200).optional(), tinh_trang: TINH.optional(),
  chua_co_ho_so: z.boolean().optional(), ghi_chu: z.string().max(300).optional() })
const GIAO_DICH = z.object({
  loai: z.enum(['nhap', 'xuat', 'dieu_chuyen', 'dinh_danh', 'thanh_ly', 'phuong_an', 'sua']),
  muc_dich: z.string().max(30).optional(), ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()
    .describe('ngày DIỄN RA nghiệp vụ nếu người nhắn nói rõ; bỏ trống = ngày gửi tin (giờ VN)'),
  tu: DIA_DIEM.optional(), den: DIA_DIEM.optional(), den_chi_tiet: z.string().max(200).optional(),
  nguoi_giao: z.string().max(100).optional(), nguoi_nhan: z.string().max(100).optional(), nguoi_phu_trach: z.string().max(100).optional(),
  ghi_chu: z.string().max(500).optional(), doi_tac: z.string().max(120).optional(), nguon_nhap: z.enum(['kim_giang', 'ncc']).optional(),
  so_huu_sau: z.enum(['cong_ty', 'khach']).optional(), tinh_trang_sau: TINH.optional(),
  trang_thai_sau: z.enum(['san_sang', 'dang_su_dung', 'cho_kiem_tra', 'dang_bao_hanh', 'dang_bao_tri', 'dang_sua_chua']).optional(),
  phuong_an: z.enum(['tiep_tuc', 'sua_chua', 'refurbish', 'thanh_ly']).optional(),
  hang: z.array(HANG).max(30).optional(),
  sua: z.object({ serial: z.string().min(1).max(80), ly_do: z.string().min(3).max(300), thay_doi: z.record(z.string(), z.any()) }).optional(),
})
const THAO_TAC = z.discriminatedUnion('kieu', [
  z.object({ kieu: z.literal('giao_dich'), du_lieu: GIAO_DICH }),
  z.object({ kieu: z.literal('kiem_ke_ap'), dot_ma: z.string().min(1).max(40), ly_do: z.string().min(3).max(300), danh_dau_thieu: z.boolean().optional() }),
  z.object({ kieu: z.literal('cap_quyen'), discord_id: z.string().regex(ID), vai: z.array(z.enum(['kho', 'kiem_ke', 'quan_tri'])).max(3), active: z.boolean().optional(), ly_do: z.string().min(3).max(300) }),
  z.object({ kieu: z.literal('cau_hinh_ma'), internal_code: z.string().min(1).max(80), che_do: z.enum(['chuan_bi', 'bat_buoc', 'tat']),
    da_san_sang: z.boolean().optional(), ly_do: z.string().min(3).max(300) }),
])
const HAM_THEO_KIEU = { giao_dich: 'wh_ghi_giao_dich', kiem_ke_ap: 'wh_kiem_ke_ap', cap_quyen: 'wh_cap_quyen', cau_hinh_ma: 'wh_cau_hinh_ma_serial' }
export const KHO_LENH = ['kho_tra_serial', 'kho_ton', 'kho_may_can_xu_ly', 'kho_doi_chieu_so', 'kho_tim_ma', 'kho_dia_diem',
  'kho_kiem_ke_doi_chieu', 'kho_nhat_ky', 'kho_kiem_ke_nhap', 'kho_kiem_ke_tu_sheet', 'kho_phan_tich', 'kho_de_xuat', 'kho_xac_nhan', 'kho_dong_bo']

export function dangKyKho(server, { kenhId, kenhDir, api, db = dbThat(), cho = khoCho(join(kenhDir, '.kho-cho.json')), now = () => Date.now(),
  cauHinh = cauHinhKho(), taoSheetIo = sheetIoThat }) {
  if (!cauHinh.kenh.has(String(kenhId))) return false
  const json = (r) => chu(JSON.stringify(r))
  const chay = (fn) => async (a) => { try { return await fn(a) } catch (e) { return chu(`Chưa làm được: ${moTaLoi(e)}`, true) } }
  const tinCuaKenh = async (id) => {
    const r = await api('GET', `/channels/${kenhId}/messages/${id}`)
    if (r.status !== 200) throw new Error('KHONG_DOC_DUOC_TIN')
    const m = r.json
    if (String(m.channel_id ?? kenhId) !== String(kenhId) || m.author?.bot) throw new Error('TIN_KHONG_HOP_LE')
    if (now() - Date.parse(m.timestamp) > HAN_TIN_MS) throw new Error('TIN_DA_CU')
    return m
  }
  const tenNguoi = (m) => m.author?.global_name || m.author?.username || m.author?.id
  const linkTin = (m) => `https://discord.com/channels/${GUILD}/${kenhId}/${m.id}`
  const dang = async (noiDung, replyTo) => {
    const r = await api('POST', `/channels/${kenhId}/messages`, { content: noiDung.slice(0, 1990), allowed_mentions: { parse: [] },
      ...(replyTo ? { message_reference: { message_id: replyTo, fail_if_not_exists: false } } : {}) })
    if (r.status !== 200) throw new Error('KHONG_DANG_DUOC_TIN')
    return r.json.id
  }
  const canQuanTri = async (id) => { const v = await db.doc('wh_vai_cua', id); if (!v?.active || !v.vai.includes('quan_tri')) throw new Error('KHONG_CO_QUYEN') }
  let io
  const layIo = async () => (io ??= cauHinh.sheetId ? await taoSheetIo(cauHinh.sheetId) : null)
  // Đồng bộ không bao giờ làm hỏng phiếu đã ghi: lỗi gì cũng trả 'cho' — tác vụ còn nằm trong hàng đợi DB.
  const chayDongBo = async () => {
    try {
      const sio = await layIo()
      const motLuot = () => dongBo({ db, io: sio, sheetId: cauHinh.sheetId })
      return sio?.khoa ? await sio.khoa(motLuot) : await motLuot()
    } catch (e) { return { trang_thai: 'cho', loi: moTaLoi(e), link: cauHinh.sheetId ? linkSheet(cauHinh.sheetId) : null } }
  }

  // ---- đọc
  server.registerTool('kho_tra_serial', { description: 'CHỈ ĐỌC: hồ sơ + vị trí + toàn bộ lịch sử một máy theo serial (gõ thường/có dấu cách vẫn tìm; serial cũ đã sửa cũng tìm ra).',
    inputSchema: { serial: z.string().min(1).max(80) } }, chay(async (a) => json(await db.doc('wh_tra_serial', a.serial))))
  server.registerTool('kho_ton', { description: 'CHỈ ĐỌC: máy theo serial gom theo model · địa điểm · tình trạng kèm danh sách serial. Mặc định máy thuộc công ty. chi_ngoai_kho=true: máy công ty đang ở ngoài kho (test, trưng bày, quay, bảo hành…). so_huu="khach": máy đã bán/tặng.',
    inputSchema: { internal_code: z.string().max(80).optional(), dia_diem: z.string().max(40).optional(), tinh_trang: z.string().max(30).optional(),
      so_huu: z.enum(['cong_ty', 'khach', 'da_thanh_ly']).optional(), chi_trong_kho: z.boolean().optional(), chi_ngoai_kho: z.boolean().optional() } },
  chay(async (a) => json(await db.doc('wh_ton_serial', a))))
  server.registerTool('kho_may_can_xu_ly', { description: 'CHỈ ĐỌC: máy cũ/hỏng/chưa xác nhận, chờ kiểm tra, đang bảo hành/bảo trì/sửa, có phương án (tiếp tục, sửa, refurbish, đề xuất thanh lý). Không gồm máy đã thanh lý.',
    inputSchema: { tinh_trang: z.string().max(30).optional(), trang_thai: z.string().max(30).optional(), phuong_an: z.string().max(30).optional() } },
  chay(async (a) => json(await db.doc('wh_may_can_xu_ly', a))))
  server.registerTool('kho_doi_chieu_so', { description: 'CHỈ ĐỌC: sổ số lượng (Portal) so với số máy có serial, theo kho + mã đã cấu hình serial. cho_dinh_danh = máy trong sổ chưa có serial; chenh<0 = thừa serial cần kiểm. Không tự sửa gì.',
    inputSchema: {} }, chay(async () => json(await db.doc('wh_doi_chieu_so'))))
  server.registerTool('kho_tim_ma', { description: 'CHỈ ĐỌC: tìm mã hàng trong danh mục theo mã/tên/tên gọi tắt đã học; cho biết chế độ serial (chuan_bi/bat_buoc/không). Không thấy → thử từ khác, rồi HỎI người nhắn; không đoán mã.',
    inputSchema: { tu_khoa: z.string().min(1).max(80) } }, chay(async (a) => json(await db.doc('wh_tim_ma', a.tu_khoa))))
  server.registerTool('kho_dia_diem', { description: 'CHỈ ĐỌC: danh sách địa điểm (kho, cơ sở kiểm định, trưng bày…).', inputSchema: {} },
    chay(async () => json(await db.doc('wh_dia_diem_ds'))))
  server.registerTool('kho_kiem_ke_doi_chieu', { description: 'CHỈ ĐỌC: đối chiếu đợt kiểm kê với hệ thống — máy mới, khớp, sai vị trí/tình trạng/model, máy hệ thống có mà không đếm thấy, số điều chỉnh sổ từng mã (khởi tạo đầu kỳ hay đối soát).',
    inputSchema: { dot_ma: z.string().min(1).max(40) } }, chay(async (a) => json(await db.doc('wh_kiem_ke_doi_chieu', a.dot_ma))))
  server.registerTool('kho_nhat_ky', { description: 'CHỈ ĐỌC, CHỈ QUẢN TRỊ: lịch sử các lần ghi/sửa (ai đề xuất, ai xác nhận, lúc, lý do, kết quả). message_id = tin người hỏi vừa nhắn.',
    inputSchema: { message_id: z.string().regex(ID), loai: z.string().max(20).optional(), gioi_han: z.number().int().min(1).max(100).optional() } },
  chay(async (a) => { const m = await tinCuaKenh(a.message_id); await canQuanTri(m.author.id); return json(await db.doc('wh_nhat_ky', { loai: a.loai, gioi_han: a.gioi_han })) }))
  server.registerTool('kho_phan_tich', { description: 'Tách một tin kho tự do (nhắn tắt, không theo thứ tự) thành bản nháp: loại, mục đích, serial ứng viên, model (chữ trong tin), nơi đi/đến, tình trạng, người phụ trách, NGÀY nghiệp vụ (giờ VN) + ý còn thiếu và câu hỏi gợi ý. la_nghiep_vu=false → trò chuyện, đừng ghi gì. Gọi ĐẦU TIÊN cho tin kho.',
    inputSchema: { message_id: z.string().regex(ID) } },
  chay(async (a) => { const m = await tinCuaKenh(a.message_id); return json(phanTich(m.content, { thoiDiemGui: m.timestamp })) }))

  // ---- kiểm kê: ghi dòng NHÁP vào đợt (không đổi tồn; áp đợt mới đi 2 bước)
  const dongKk = z.object({ serial: z.string().min(1).max(80), internal_code: z.string().min(1).max(80), tinh_trang: TINH.optional(),
    trang_thai: z.enum(['san_sang', 'dang_su_dung', 'cho_kiem_tra', 'dang_bao_hanh', 'dang_bao_tri', 'dang_sua_chua', 'de_xuat_thanh_ly']).optional(),
    ghi_chu: z.string().max(300).optional() })
  server.registerTool('kho_kiem_ke_nhap', { description: 'Ghi dòng kiểm kê NHÁP vào đợt (tạo đợt nếu chưa có, cần dia_diem = kho). Ghi lại cùng serial = cập nhật dòng, không nhân đôi. khong_serial: máy đếm được mà chưa có serial. Không đổi tồn — xem kho_kiem_ke_doi_chieu rồi áp bằng kho_de_xuat {kieu:"kiem_ke_ap"}. message_id = tin người kiểm kê vừa nhắn.',
    inputSchema: { message_id: z.string().regex(ID), dot_ma: z.string().min(1).max(40), dia_diem: DIA_DIEM.optional(), ghi_chu: z.string().max(300).optional(),
      dong: z.array(dongKk).max(200).optional(),
      khong_serial: z.array(z.object({ internal_code: z.string().min(1).max(80), so_luong: z.number().int().min(0).max(1000), ghi_chu: z.string().max(300).optional() })).max(100).optional(),
      xoa_serial: z.array(z.string().min(1).max(80)).max(100).optional() } },
  chay(async (a) => {
    const m = await tinCuaKenh(a.message_id)
    return json(await db.doc('wh_kiem_ke_ghi', { ...a, actor_id: m.author.id, actor_ten: tenNguoi(m) }))
  }))
  server.registerTool('kho_kiem_ke_tu_sheet', { description: 'Nạp các dòng của MỘT đợt từ tab "Nháp kiểm kê" trên Google Sheet vào đợt kiểm kê NHÁP (không đổi tồn). Có dòng sai → không nạp gì, ghi lỗi vào cột "Trạng thái nạp" của dòng đó. Xong thì xem kho_kiem_ke_doi_chieu và đề xuất áp. message_id = tin người kiểm kê vừa nhắn.',
    inputSchema: { message_id: z.string().regex(ID), dot_ma: z.string().min(1).max(40) } },
  chay(async (a) => {
    const m = await tinCuaKenh(a.message_id)
    const sio = await layIo()
    if (!sio) throw new Error('CHUA_CAU_HINH_SHEET: chưa có sheet_id trong kenh/kho.json')
    const d = await docNhapKiemKe(sio, a.dot_ma)
    if (!d.hang.length) throw new Error(`KHONG_THAY_DOT_TREN_SHEET: không có dòng nào cột "Đợt" = ${a.dot_ma}`)
    if (d.loi.length) {
      await ghiTrangThaiNap(sio, d.loi.map((x) => ({ dong: x.dong, noi_dung: `Lỗi: ${x.ly_do}` })))
      return chu(`Chưa nạp gì — ${d.loi.length} dòng sai (đã ghi lỗi vào cột "Trạng thái nạp"): ${d.loi.slice(0, 10).map((x) => `dòng ${x.dong}: ${x.ly_do}`).join('; ')}`, true)
    }
    const r = await db.doc('wh_kiem_ke_ghi', { dot_ma: a.dot_ma, dia_diem: { ma: d.kho }, actor_id: m.author.id, actor_ten: tenNguoi(m),
      dong: d.dong.map(({ dong, ...x }) => x), khong_serial: d.khong_serial.map(({ dong, ...x }) => x) })
    await ghiTrangThaiNap(sio, d.hang, `Đã nạp vào đợt nháp ${new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' }).format(now())} — chưa áp`)
    return json({ ...r, so_dong_sheet: d.hang.length })
  }))

  // ---- ghi 2 bước
  server.registerTool('kho_de_xuat', { description: 'BƯỚC 1 mọi thao tác ghi kho (nhập/xuất/điều chuyển/định danh/phương án/thanh lý/sửa dữ liệu, áp kiểm kê, cấp quyền, chế độ serial cho mã). Lệnh tự kiểm nghiệp vụ ở DB và TỰ ĐĂNG bản tóm tắt có MÃ; chưa ghi gì. Bạn KHÔNG đăng lại. Lỗi → đọc mã lỗi, hỏi người nhắn đúng chỗ thiếu. message_id = tin yêu cầu VỪA nhắn (ngày nghiệp vụ mặc định lấy ngày gửi tin này, giờ VN).',
    inputSchema: { message_id: z.string().regex(ID), thao_tac: THAO_TAC } },
  chay(async (a) => {
    const m = await tinCuaKenh(a.message_id)
    const nguon = { actor_id: m.author.id, actor_ten: tenNguoi(m), nguon_message_id: m.id, nguon_channel_id: String(kenhId), nguon: linkTin(m), noi_dung_nguon: String(m.content ?? '').slice(0, 1000) }
    const ma = `K${now().toString(36).toUpperCase()}${randomBytes(2).toString('hex').toUpperCase()}`
    const t = a.thao_tac
    let p, phu = {}
    if (t.kieu === 'giao_dich') {
      p = { ...t.du_lieu, ...nguon, ma, ngay: t.du_lieu.ngay ?? ngayVN(m.timestamp), nguon_ngay: t.du_lieu.ngay ? 'trong_tin' : 'ngay_gui_tin_gio_VN' }
    } else if (t.kieu === 'kiem_ke_ap') p = { dot_ma: t.dot_ma, ly_do: t.ly_do, danh_dau_thieu: t.danh_dau_thieu ?? false, ngay: ngayVN(m.timestamp), ...nguon }
    else if (t.kieu === 'cau_hinh_ma') p = { ma, internal_code: t.internal_code, che_do: t.che_do, da_san_sang: t.da_san_sang ?? false, ly_do: t.ly_do, ...nguon }
    else {
      // Đối chiếu tài khoản Discord THẬT trước khi cấp: không đoán từ tên.
      const u = await api('GET', `/users/${t.discord_id}`)
      if (u.status !== 200) throw new Error('KHONG_THAY_TAI_KHOAN_DISCORD')
      phu = { ten_discord: `${u.json.global_name ?? ''} (@${u.json.username})`.trim() }
      p = { ma, discord_id: t.discord_id, ten: u.json.global_name || u.json.username, vai: t.vai, active: t.active ?? true, ly_do: t.ly_do, ...nguon }
    }
    const r = await db.ghi(HAM_THEO_KIEU[t.kieu], p, true)
    if (r.da_co) return chu(`Thao tác này đã ghi trước đó (mã ${r.ma}). Không đề xuất lại.`)
    if (t.kieu === 'giao_dich' && (r.hang_khong_serial ?? []).length && !cauHinh.choHangKhongSerial)
      throw new Error(`HANG_KHONG_SERIAL_GHI_O_LUONG_CU: ${r.hang_khong_serial.map((h) => h.internal_code).join(', ')} quản lý theo số lượng — ghi ở luồng kho hiện có (Portal), kênh này chỉ ghi máy theo serial`)
    const maCho = t.kieu === 'kiem_ke_ap' ? `KK-${t.dot_ma}` : ma
    const noiDung = `${tomTat(t.kieu, r, { ...p, ...phu })}\n\n_Bản xem trước — chưa ghi._ Đề xuất: **${tenNguoi(m)}**. Người có quyền trả lời **xác nhận** vào tin này trong 30 phút để ghi. Mã: \`${maCho}\``
    if (noiDung.length > 1990) throw new Error('XEM_TRUOC_QUA_DAI: chia nhỏ thao tác (ít serial hơn mỗi lần) rồi đề xuất lại')
    const tinXem = await dang(noiDung, m.id)
    cho.ghi(maCho, { kieu: t.kieu, ham: HAM_THEO_KIEU[t.kieu], p, phu, xem: dauVet(r), actor: m.author.id, tin_xem: tinXem, het_han: now() + HAN_CHO_MS, trang_thai: 'cho' })
    return chu(`Đã đăng bản xem trước (mã ${maCho}). Chờ người có quyền trả lời "xác nhận". Không đăng lại nội dung.`)
  }))

  server.registerTool('kho_xac_nhan', { description: 'BƯỚC 2: gọi khi có tin "xác nhận" thật — trả lời vào bản xem trước (ai có quyền cũng được), hoặc người đề xuất nhắn thẳng khi họ chỉ có 1 bản chờ. Lệnh tự kiểm người, tin, hạn, quyền; ghi, đồng bộ Sheet, rồi TỰ ĐĂNG kết quả. Gọi lại không ghi lần hai. KHÔNG gọi khi chưa có tin xác nhận thật.',
    inputSchema: { xac_nhan_message_id: z.string().regex(ID) } },
  chay(async (a) => {
    const m = await tinCuaKenh(a.xac_nhan_message_id)
    if (!laXacNhan(m.content)) throw new Error('KHONG_PHAI_TIN_XAC_NHAN')
    const ds = Object.entries(cho.doc())
    const tra = m.message_reference?.message_id
    let muc = tra ? ds.find(([, v]) => v.tin_xem === tra || v.tin_kq === tra) : null
    if (!muc) {
      const cua = ds.filter(([, v]) => v.actor === m.author.id && v.trang_thai === 'cho' && v.het_han > now())
      if (cua.length !== 1) throw new Error(cua.length ? 'NHIEU_BAN_CHO: trả lời "xác nhận" thẳng vào bản xem trước cần ghi' : 'KHONG_CO_BAN_CHO: người xác nhận khác người đề xuất thì trả lời thẳng vào bản xem trước')
      muc = cua[0]
    }
    const [maCho, v] = muc
    if (v.trang_thai === 'xong') return chu(`Mã ${maCho} đã ghi trước đó — không ghi lần hai.`)
    if (v.het_han <= now()) throw new Error('BAN_XEM_TRUOC_HET_HAN: đề xuất lại')
    // Dữ liệu đổi sau bản xem trước (vd thêm dòng kiểm kê, máy vừa bị phiếu khác xuất) → không ghi thứ người xác nhận chưa thấy.
    const lai = await db.ghi(v.ham, v.p, true)
    if (!lai.da_co && dauVet(lai) !== v.xem) throw new Error('DU_LIEU_DOI_SAU_XEM_TRUOC: đề xuất lại để xem bản mới')
    const r = await db.ghi(v.ham, { ...v.p, xac_nhan_id: m.author.id, xac_nhan_ten: tenNguoi(m), xac_nhan_message_id: m.id }, false)
    cho.ghi(maCho, { ...v, trang_thai: 'xong', xac_nhan: m.id, nguoi_xac_nhan: m.author.id, luc: now() })
    const dbo = await chayDongBo()
    const tinKq = await dang(`✅ ${r.da_co ? 'Đã ghi từ trước' : 'Đã ghi'} mã \`${maCho}\` · đề xuất ${v.p.actor_ten} · xác nhận ${tenNguoi(m)}\n${tomTat(v.kieu, r, { ...v.p, ...v.phu })}\n${dongDongBo(dbo)}`, m.id)
    cho.ghi(maCho, { ...cho.doc()[maCho], tin_kq: tinKq })   // "xác nhận" trả lời vào tin kết quả → báo đã ghi, không ghi lại
    return chu(`Đã ghi mã ${maCho}; đồng bộ Sheet: ${dbo.trang_thai}. Kết quả đã đăng vào kênh — không đăng lại.`)
  }))

  server.registerTool('kho_dong_bo', { description: 'Đẩy các phiếu đã ghi mà chưa lên Google Sheet (Sheet lỗi lúc trước, bot vừa khởi động lại…). Ghi theo khoá nên chạy lại không tạo dòng trùng. Trả trạng thái + link bảng.',
    inputSchema: {} }, chay(async () => json(await chayDongBo())))
  return true
}

export { NHAN }
