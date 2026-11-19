// Đọc TIN TICKET ở Discord (#chăm-sóc-khách-hàng) → bản xem trước ticket trên app GWT. Giao 04/11/2026; GIAI ĐOẠN THỬ (chưa ghi app).
// Khuôn chị Hiền đang nhắn:
//   Chị Phương Anh - 0900000107
//   Máy CST10 - CTS10NB - F00000270UC600010004
//   - Địa chỉ: …
//   - Ticket:
//   + Ngày 22/7: máy chỉ lấy được chế độ lạnh…
//   + Ngày 5/8: kỹ thuật đã thay…
// Ai nhắn cũng được, miễn tin có DẤU HIỆU ticket: (dòng "- Ticket" hoặc "+ Ngày …") VÀ (SĐT hoặc serial). Hàm thuần (test: tk-doc.test.mjs).
import { timSerial, khopSerial } from '../../shopee/kho-nx-serial.mjs'

const RE_SDT = /(?<!\d)(?:\+?84|0)[\s.]?(?:\d[\s.]?){8,9}\d(?!\d)/
const bo = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
export const chuanSdt = (s) => { const d = String(s ?? '').replace(/\D/g, ''); return d.startsWith('84') ? `0${d.slice(2)}` : d }

export function laTinTicket(noiDung) {
  const t = String(noiDung ?? '')
  const dauHieu = /^\s*[-•]\s*ticket\b/im.test(t) || /^\s*\+\s*ngay\s*\d/im.test(bo(t))
  return dauHieu && (RE_SDT.test(t) || timSerial(t).length > 0)
}

/** Ngày "22/7" / "22/7/2026" → ISO, năm suy theo NGÀY GỬI (giờ VN) (xa hơn 60 ngày về sau → lùi một năm). */
export function ngayIso(chu, thoiDiemGui) {
  const m = /(\d{1,2})\s*\/\s*(\d{1,2})(?:\s*\/\s*(\d{2,4}))?/.exec(chu ?? '')
  if (!m) return null
  const gui = new Date(new Date(thoiDiemGui ?? Date.now()).getTime() + 7 * 36e5)        // giờ VN: gửi 01:00 ngày 1/1 VN vẫn là năm mới
  let y = m[3] ? Number(m[3].length === 2 ? `20${m[3]}` : m[3]) : gui.getUTCFullYear()
  const iso = (yy) => `${yy}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  // Ngày hẹn sắp tới (≤ 60 ngày sau lúc gửi, vd "+ Ngày 6/11: kỹ thuật qua") giữ năm nay; xa hơn → năm trước (vd gửi 4/1 ghi "20/12").
  if (!m[3] && iso(y) > new Date(gui.getTime() + 60 * 864e5).toISOString().slice(0, 10)) y -= 1
  return iso(y)
}

/** Tách một tin ticket. Trả { ten_khach, sdt, may_ten, ma, serial_go, dia_chi, muc: [{ngay, noi_dung}], loi }. */
export function tachTicket(noiDung, { thoiDiemGui } = {}) {
  const dong = String(noiDung ?? '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  const kq = { ten_khach: null, sdt: null, may_ten: null, ma: null, serial_go: null, dia_chi: null, muc: [], loi: [] }
  let trongTicket = false
  for (const s of dong) {
    const b = bo(s)
    const sdt = RE_SDT.exec(s)
    if (!kq.sdt && sdt && !/^\s*[+]/.test(s)) {
      kq.sdt = chuanSdt(sdt[0])
      kq.ten_khach = s.slice(0, sdt.index).replace(/[\s\-–—:|,]+$/, '').trim() || null
      continue
    }
    if (/^\s*[-•]?\s*(may|thiet bi)\b/.test(b) && !kq.may_ten && !/^\s*[+]/.test(s)) {
      const p = s.replace(/^\s*[-•]?\s*/, '').split(/\s+[-–—]\s+|\s+[-–—]$/).map((x) => x.trim())
      kq.may_ten = p[0]?.replace(/^(máy|thiết bị)\s*/i, '') || null
      kq.ma = p.slice(1).find((x) => /^[A-Za-z0-9][A-Za-z0-9-]{3,}$/.test(x) && !timSerial(x).length)?.toUpperCase() ?? null
      kq.serial_go = timSerial(s)[0] ?? null
      continue
    }
    if (/^\s*[-•]\s*dia chi\s*:/.test(b)) { kq.dia_chi = s.replace(/^\s*[-•]\s*(địa chỉ|dia chi)\s*:\s*/i, '').trim(); continue }
    if (/^\s*[-•]\s*ticket\b/.test(b)) { trongTicket = true; const sau = s.replace(/^\s*[-•]\s*ticket\s*:?\s*/i, '').trim(); if (sau) kq.muc.push({ ngay: null, noi_dung: sau }); continue }
    // "+ Ngày 22/7: …" — dấu ":" / "-" sau ngày có thể thiếu ("+ Ngày 4/11 màn hình tối đen…", tin chị Hiền 04/11/2026)
    const m = /^\s*\+\s*ng[aà]y\s*(\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*\d{2,4})?)\s*[:\-–]?\s*(.*)$/i.exec(s)
    if (m) { kq.muc.push({ ngay: ngayIso(m[1], thoiDiemGui), noi_dung: m[2].trim() }); trongTicket = true; continue }
    // "+ 21/10: …" (không chữ "Ngày") hoặc, trong khối Ticket, dòng "21/10: …" / "21/10/2026: …" — PHẢI có dấu ":" / "-" sau ngày
    // (dòng "26/12 sẽ sửa" không dấu là phần tiếp của mục trước)
    const m2 = /^\s*(\+)?\s*(\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*\d{2,4})?)\s*[:\-–]\s*(.*)$/.exec(s)
    if (m2 && (m2[1] || trongTicket)) { kq.muc.push({ ngay: ngayIso(m2[2], thoiDiemGui), noi_dung: m2[3].trim() }); trongTicket = true; continue }
    if (/^\s*\+/.test(s)) { kq.muc.push({ ngay: null, noi_dung: s.replace(/^\s*\+\s*/, '') }); continue }
    if (trongTicket && kq.muc.length) kq.muc[kq.muc.length - 1].noi_dung += ` ${s}`        // dòng tiếp nối của mục trước
  }
  if (!kq.serial_go) kq.serial_go = timSerial(noiDung)[0] ?? null
  if (!kq.muc.length) kq.loi.push('không thấy mô tả sự cố (dòng "+ Ngày …: …")')
  return kq
}

// Gợi ý loại ticket theo từ khoá (so trên chữ ĐÃ BỎ DẤU) → CHỈ trả loại đang có trên app (`loaiCo`); không chắc → "Khác".
const LUAT_LOAI = [
  [/ro ri|ro nuoc|ri nuoc|chay nuoc|bung|vo cong|tham nuoc|nho giot/, ['Rò rỉ nước']],
  [/khong ra nuoc|khong chay nuoc|yeu nuoc|nuoc ra yeu/, ['Máy không ra nước (máy để bàn)']],
  [/mui/, ['Nước có mùi lạ (máy để bàn)', 'Máy có mùi sau một thời gian sử dụng']],
  [/keu to|tieng on|keu re/, ['Máy kêu to']],
  [/man hinh|phim|bam khong/, ['Màn hình bấm phím không phản hồi (máy để bàn)', 'Màn hình bấm không phản hồi. (POE)']],
  [/thay loi|loi loc het|het loi/, ['Yêu cầu thay lõi lọc']],
  [/bao tri/, ['Yêu cầu bảo trì']],
  [/bao hanh|loi e\d|bao loi|hong|khong lanh|khong nong|khong lam lanh|gia nhiet/, ['Yêu cầu bảo hành']],
  [/chat luong nuoc|tds|ph /, ['Than phiền về chất lượng nước']],
  [/huong dan/, ['Hướng dẫn sử dụng']],
]
export function goiYLoai(moTa, loaiCo = []) {
  const b = bo(moTa)
  for (const [re, ds] of LUAT_LOAI) if (re.test(b)) { const x = ds.find((l) => loaiCo.includes(l)); if (x) return x }
  return loaiCo.includes('Khác') ? 'Khác' : (loaiCo[0] ?? 'Khác')
}

/**
 * Bản xem trước ticket từ tin đã tách + kết quả tra DB (bot_tra_ticket) + danh sách serial chuẩn (sửa lỗi gõ).
 * Trả { du, ticket: {khach, serial, ma, loai, mo_ta, ngay_tao, ghi_chu[]}, thieu[], canh_bao[] }. `du` = đủ để tạo ticket trên app.
 */
export function xemTruocTicket(tach, tra, { chiMuc = new Map(), thoiDiemGui } = {}) {
  const thieu = [], canh_bao = []
  const khach = tra?.khach ?? []
  if (!tach.sdt) thieu.push('SĐT khách')
  else if (!khach.length) thieu.push(`khách có SĐT ${tach.sdt} chưa có trên app (tạo khách trên app trước)`)
  else if (khach.length > 1) canh_bao.push(`SĐT ${tach.sdt} trùng ${khach.length} khách — lấy ${khach[0].full_name}`)
  const k = khach[0] ?? null
  let serial = null
  if (tach.serial_go) {
    const kh = khopSerial(tach.serial_go, chiMuc)
    serial = kh?.serial ?? tach.serial_go.toUpperCase()
    if (kh?.sua_tu) canh_bao.push(`serial gõ "${kh.sua_tu}" → sửa thành ${serial}`)
  }
  const may = (tra?.may ?? []).find((m) => m.serial === serial) ?? null
  const mayKhach = (tra?.may_cua_khach ?? []).filter((m) => !tach.ma || String(m.internal_code).toUpperCase() === tach.ma)
  if (!serial) {
    if (mayKhach.length === 1) { serial = mayKhach[0].serial; canh_bao.push(`tin không ghi serial — khách chỉ có 1 máy ${tach.ma ?? ''} đã lắp: ${serial}`) }
    else thieu.push(mayKhach.length ? `serial máy (khách có ${mayKhach.length} máy ${tach.ma ?? ''}: ${mayKhach.map((m) => m.serial).join(', ')})` : 'serial máy')
  } else if (!may && !mayKhach.some((m) => m.serial === serial)) {
    thieu.push(`máy ${serial} chưa có hồ sơ lắp trên app (vào trang máy để lắp cho khách trước)`)
  } else if (may && k && may.customer_id && may.customer_id !== k.id) {
    canh_bao.push(`máy ${serial} đang thuộc khách ${may.ten_khach ?? '?'}, không phải ${k.full_name}`)
  }
  if (tach.ma && may?.internal_code && may.internal_code !== tach.ma) canh_bao.push(`tin ghi mã ${tach.ma}, máy ${serial} là ${may.internal_code}`)
  if (!tach.muc.length) thieu.push('mô tả sự cố (dòng "+ Ngày …: …")')
  const dau = tach.muc[0]
  const ticket = {
    khach: k ? { id: k.id, ten: k.full_name, ma: k.customer_code } : null, serial, ma: may?.internal_code ?? tach.ma,
    // Đoán loại theo MÔ TẢ CHÍNH (mục đầu); không ra gì mới xét cả các mục sau (mục sau hay nói chuyện xử lý, dễ lệch loại).
    loai: (() => { const l1 = goiYLoai(dau?.noi_dung ?? '', tra?.loai ?? []); return l1 !== 'Khác' ? l1 : goiYLoai(tach.muc.map((m) => m.noi_dung).join(' '), tra?.loai ?? []) })(),
    mo_ta: dau?.noi_dung ?? null, ngay_tao: dau?.ngay ?? (thoiDiemGui ? String(thoiDiemGui).slice(0, 10) : null),
    ghi_chu: tach.muc.slice(1).map((m) => `${m.ngay ? m.ngay.split('-').reverse().join('/') + ': ' : ''}${m.noi_dung}`),
  }
  // cùng nội dung + ngày riêng của từng mục → bot_tao_ticket bản 2 lưu created_at = ngày đó (db/ticket/bot-tao-ticket-v2.sql)
  ticket.ghi_chu_ngay = tach.muc.slice(1).map((m, i) => ({ noi_dung: ticket.ghi_chu[i], ngay: m.ngay ?? null }))
  return { du: !thieu.length, ticket, thieu, canh_bao }
}

/** Trả lời dưới tin ở kênh thử (Discord markdown). */
export function tinXemTruoc(x) {
  const t = x.ticket
  return [
    x.du ? '🧪 **Xem trước ticket** — chế độ THỬ, chưa tạo trên app' : '🧪 **Xem trước ticket** — ⏳ CHƯA ĐỦ để tạo (chế độ thử)',
    `• Khách: ${t.khach ? `${t.khach.ten}${t.khach.ma ? ` (${t.khach.ma})` : ''}` : '—'}`,
    `• Máy: ${t.serial ?? '—'}${t.ma ? ` · ${t.ma}` : ''}`,
    `• Loại: ${t.loai}`,
    `• Ngày tạo: ${t.ngay_tao ? t.ngay_tao.split('-').reverse().join('/') : '—'}`,
    `• Mô tả: ${t.mo_ta ?? '—'}`,
    ...(t.ghi_chu.length ? [`• Ghi chú (${t.ghi_chu.length}): ${t.ghi_chu.map((g) => `\n   – ${g}`).join('')}`] : []),
    ...(x.thieu.length ? [`⏳ **Thiếu:** ${x.thieu.join('; ')}`] : []),
    ...(x.canh_bao.length ? [`⚠️ ${x.canh_bao.join('; ')}`] : []),
  ].join('\n')
}
