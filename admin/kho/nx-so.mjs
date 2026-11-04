// Tin kho NX đã tách (shopee/kho-nx-doc.mjs) → dòng sổ wh_master ĐÚNG khuôn kho v2 (GWT-Admin-Portal bots/kho/run.mjs
// buildRow), để Portal "Duyệt kho", tab Sheet và khu Kho app đọc chung một sổ.
// Khác kho v2 (anh Dũng chốt 03/11/2026): tên đã học (wh_alias, người đã ghép mã) → TỰ VÀO SỔ (approved). Tên lạ → chờ duyệt
// kèm gợi ý mã; người duyệt chọn mã 1 lần → học tên → lần sau tự vào. Thuần, không IO.
import { chuanTen, tachTin } from '../../shopee/kho-nx-doc.mjs'

/**
 * @param tin   {id, luc, ai, ai_id}
 * @param tach  kết quả tachTin()
 * @param ctx   { tenGoi: Map(raw_norm → {ma, ten}), boQua: Set(raw_norm), goiY: Map(raw_norm → [{internal_code,name,sim,match_kind}]) }
 * @returns { dong: rows, bo_qua: [tên], loi, trang_thai: 'xong'|'cho_duyet'|'loi'|'khong_phai_phieu', bieu_tuong: '✅'|'⏳'|'❌'|null }
 */
export function dungDongSo(tin, tach, { tenGoi, boQua, goiY = new Map(), kho = 'NX', testBatch = null }) {
  if (!tach.la_phieu) return { dong: [], bo_qua: [], loi: [], trang_thai: 'khong_phai_phieu', bieu_tuong: null }
  const dong = [], bo_qua = []
  // Khớp thêm theo tên BỎ HẾT dấu cách: "Pcf610" = "Pcf 610" (cùng một cách gọi, gõ khác nhau).
  const gon = (k) => k.replace(/\s+/g, '')
  const tenGon = new Map([...tenGoi].map(([k, v]) => [gon(k), v])), boQuaGon = new Set([...boQua].map(gon))
  for (const doan of tach.doan) {
    for (const h of doan.hang) {
      const k = chuanTen(h.ten)
      if (boQua.has(k) || boQuaGon.has(gon(k))) { bo_qua.push(h.ten); continue }
      const a = tenGoi.get(k) ?? tenGon.get(gon(k))
      const ung = a ? null : (goiY.get(k) ?? [])
      const top = ung?.[0] ?? null
      const ghiChu = [h.ghi_chu, doan.ghi_chu, doan.nguon_ngay === 'ngay_gui_tin' ? '(ngày gửi tin — tin không ghi ngày)' : null].filter(Boolean).join('; ') || null
      dong.push({
        warehouse: kho, discord_msg_id: tin.id, line_no: dong.length + 1, ngay: doan.ngay, loai: doan.loai,
        internal_code: a ? a.ma : null, raw_name: h.ten, qty: h.sl, purpose: h.ly_do ?? null, note: ghiChu, counterparty: null,
        keeper: tin.ai, keeper_id: tin.ai_id,
        map_status: a ? 'auto' : 'pending', match_kind: a ? 'alias' : (top?.match_kind ?? null), match_sim: a ? 1 : (top?.sim ?? null),
        suggest_code: a ? a.ma : (top?.internal_code ?? null), suggest_name: a ? a.ten : (top?.name ?? null),
        suggest_candidates: a ? null : (ung.length ? ung : null),
        review_status: a ? 'approved' : 'need_review', reviewed_by: a ? 'bot:ten-goi' : null, source_ts: tin.luc,
        ...(testBatch ? { test_batch: testBatch } : {}),
      })
    }
  }
  const choDuyet = dong.some((d) => d.review_status === 'need_review')
  const trang_thai = tach.loi.length ? 'loi' : choDuyet ? 'cho_duyet' : 'xong'
  return { dong, bo_qua, loi: tach.loi, trang_thai, bieu_tuong: { loi: '❌', cho_duyet: '⏳', xong: '✅' }[trang_thai] }
}

/**
 * Kế hoạch một lượt chạy thật (thuần). `trangThai` = { bat_dau: ISO mốc bật bot, tin: { [id]: {sua, luc, ...} } } (tin bot đã ghi).
 * `tin` = các tin vừa đọc liên tục từ `tuMs` tới hiện tại. Trả { moi, sua, xoa }:
 *  - moi: tin của anh kỹ thuật, gửi sau mốc bật, chưa xử lý và chưa có trong sổ (kể cả các dòng kho v2 ghi tay hồi 08/2026)
 *  - sua: tin bot đã ghi mà bị sửa sau đó (edited_timestamp đổi) → xoá dòng cũ, ghi lại
 *  - xoa: tin bot đã ghi, nằm trong khoảng vừa đọc mà không còn trên kênh → huỷ dòng của tin đó
 */
export function keHoachLuot(trangThai, tin, { kyThuat, daCoTrongSo, tuMs = null }) {
  const daXuLy = trangThai.tin ?? {}, batDau = Date.parse(trangThai.bat_dau)
  const cua = tin.filter((m) => !m.bot && (kyThuat == null || kyThuat.has(m.ai_id)))   // kyThuat null = chế độ test: mọi người
  const sauMoc = (m) => Date.parse(m.luc) >= batDau
  const moi = cua.filter((m) => !daXuLy[m.id] && !daCoTrongSo.has(m.id) && sauMoc(m))
  // Sửa sau khi ghi, HOẶC đã có dòng trong sổ mà bot chưa ghi nhận (lượt trước lỗi sau khi ghi) → xoá dòng cũ, ghi lại.
  const sua = cua.filter((m) => (daXuLy[m.id] && (m.sua ?? null) !== (daXuLy[m.id].sua ?? null))
    || (!daXuLy[m.id] && daCoTrongSo.has(m.id) && sauMoc(m)))
  const conId = new Set(tin.map((m) => m.id))
  const xoa = tuMs == null ? [] : Object.entries(daXuLy)
    .filter(([id, v]) => !v.da_xoa && !conId.has(id) && Date.parse(v.luc) >= tuMs).map(([id]) => id)
  return { moi, sua, xoa }
}

/**
 * Ảnh kèm tin kho (thuần). Ảnh trong chính tin + ảnh ở tin RIÊNG (không phải phiếu) của cùng người, gửi trong ±15 phút
 * — gắn vào tin kho gần nhất. `tinKho`/`tinKhac`: [{id, luc, ai_id, noi_dung, anh: [{url, filename}]}].
 * Trả Map(id tin kho → [{url, filename, tu: id tin chứa ảnh}]).
 */
export function ghepAnh(tinKho, tinKhac, { cuaSoMs = 15 * 60e3 } = {}) {
  const ra = new Map()
  const them = (id, a, tu) => { if (!ra.has(id)) ra.set(id, []); ra.get(id).push(...a.map((x) => ({ ...x, tu }))) }
  for (const k of tinKho) if (k.anh?.length) them(k.id, k.anh, k.id)
  for (const m of tinKhac) {
    if (!m.anh?.length || tachTin(m.noi_dung ?? '', { thoiDiemGui: m.luc }).la_phieu) continue
    let gan = null, dt = Infinity
    for (const k of tinKho) {
      if (k.ai_id !== m.ai_id) continue
      const d = Math.abs(Date.parse(m.luc) - Date.parse(k.luc))
      if (d <= cuaSoMs && d < dt) { gan = k; dt = d }
    }
    if (gan) them(gan.id, m.anh, m.id)
  }
  return ra
}

/** Cây thư mục Drive cho ảnh / video / chứng từ: <Kho>[ (TEST)] / YYYY / MM/YYYY / DD/MM — theo NGÀY NHẬP XUẤT ghi trong tin. */
export function duongDanAnh(ngayIso, { cheDo, tenKho = 'Nguyễn Xiển' }) {
  const [y, m, d] = ngayIso.slice(0, 10).split('-')
  return [cheDo === 'test' ? `${tenKho} (TEST)` : tenKho, y, `${m}/${y}`, `${d}/${m}`]
}

const DUOI_ANH = /\.(jpe?g|png|webp|heic|heif|gif)$/i, DUOI_VIDEO = /\.(mp4|mov|m4v|webm|avi|mkv|3gp)$/i
/** Tệp kèm của tin Discord → ảnh + video (bỏ file khác), giữ dung lượng để chặn video quá lớn. */
export function tepKem(attachments = []) {
  return attachments.map((a) => {
    const ct = a.content_type ?? ''
    const loai = /^image\//.test(ct) || DUOI_ANH.test(a.filename ?? '') ? 'anh' : /^video\//.test(ct) || DUOI_VIDEO.test(a.filename ?? '') ? 'video' : null
    return loai && { url: a.url, filename: a.filename, loai, size: a.size ?? 0 }
  }).filter(Boolean)
}

/** Dòng đang chờ duyệt (v_wh_pending: {id, raw_name}) mà tên đã có trong `tenGoi` (khớp như lúc ghi tin: chuanTen, rồi bỏ hết dấu cách)
 *  → [{id, ma}] để duyệt luôn. Vd: duyệt "Lõi thử C2" kèm nhớ tên → các tin "Lõi thử C2" gửi TRƯỚC đó cũng được duyệt. */
export function duyetTheoTenDaHoc(choDuyet, tenGoi) {
  const gon = (k) => k.replace(/\s+/g, '')
  const tenGon = new Map([...tenGoi].map(([k, v]) => [gon(k), v]))
  return (choDuyet ?? []).map((r) => { const k = chuanTen(r.raw_name ?? ''); const a = tenGoi.get(k) ?? tenGon.get(gon(k)); return a ? { id: r.id, ma: a.ma } : null }).filter(Boolean)
}
