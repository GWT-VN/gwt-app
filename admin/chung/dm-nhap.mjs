// admin/chung/dm-nhap.mjs — DM nháp gửi anh Dũng (brief 2026-10-13-dm-nhap): MỘT chỗ dựng chữ cho mọi tính năng.
// mot-tin.mjs ở chế độ nháp trả { nhap: { viec, tin, …trường } } (dữ liệu, không chữ); mcp.mjs gọi dmNhap() rồi che bí mật.
// Luật hiển thị: KHÔNG id thô (kênh theo tên, người theo tên hiển thị, mention → @tên); link tin chỉ dạng [Mở tin](<…>).
const TRAN = 1990 // = trần dmDung
const TRICH_MAX = 600

// Tin Discord thô (REST) → phần "tin gốc" của DM. chu / so_anh do module truyền (chữ đã gộp tin forward, ảnh đã lọc).
export function tinNhap(raw, { kenh, chu = raw?.content ?? '', so_anh = 0 } = {}) {
  const ten = {}
  for (const u of [...(raw?.mentions ?? []), raw?.author ?? {}]) if (u?.id) ten[String(u.id)] = u.global_name || u.username || ''
  return { kenh, tac_gia: raw?.author?.global_name || raw?.author?.username || '', luc: raw?.timestamp, so_anh, chu: String(chu ?? ''), ten }
}

// Mention / emoji riêng / link tin Discord mang id → chữ thường (DM không ping ai, không hiện id).
export function boMention(s, ten = {}) {
  return String(s ?? '')
    .replace(/<@!?(\d+)>/g, (_, id) => `@${ten[id] || 'người dùng'}`)
    .replace(/<@&\d+>/g, '@vai trò').replace(/<#\d+>/g, '#kênh')
    .replace(/<a?:(\w+):\d+>/g, ':$1:')
    .replace(/https?:\/\/(?:\w+\.)?discord(?:app)?\.com\/channels\/[\d@me/]+/g, '(link tin Discord)')
}

const GIO = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', hourCycle: 'h23' })
function lucVN(ts) {
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  const p = Object.fromEntries(GIO.formatToParts(d).map((x) => [x.type, x.value]))
  return `${p.hour}:${p.minute} ${p.day}/${p.month}`
}
const catChu = (s, n) => (s.length > n ? `${s.slice(0, Math.max(0, n - 1)).trimEnd()}…` : s)
const trich = (s) => s.split('\n').map((l) => `> ${l}`).join('\n')

// Phần "Sẽ …" theo việc — tiêu đề + gạch đầu dòng. Không bao giờ bị cắt khi DM dài.
function phanViec(n, ten) {
  const dong = (ds) => ds.filter(Boolean).map((x) => `• ${x}`).join('\n')
  switch (n.viec) {
    case 'ghi_quy': return `**Sẽ ghi:**\n${dong([`Sổ: ${n.so} › ${n.tab}`, `${n.loai === 'thu' ? 'Thu' : 'Chi'}: **${n.tien}**`,
      `Hoá đơn: ${n.hoa_don}`, `Diễn giải: ${n.dien_giai}`, `Ngày: ${n.ngay}`, n.ghi_chu && `Ghi chú: ${n.ghi_chu}`])}`
    case 'dinh_chung_tu': return `**Sẽ đính chứng từ** vào khoản gốc:\n${dong([
      `Khoản gốc: ${n.goc.tac_gia ? `${n.goc.tac_gia} — ` : ''}"${catChu(boMention(n.goc.chu, ten).replace(/\s+/g, ' ').trim(), 150)}"`,
      `Sổ: ${n.so} › ${n.tab}`, `${n.so_anh} ảnh chứng từ`])}`
    case 'dan_anh_thieu': return `**Sẽ dán 📷** (thiếu ảnh)\n${dong(['Có số tiền nhưng không kèm ảnh chứng từ — không ghi sổ'])}`
    case 'nhac': return `**Sẽ nhắc** (⚠️ + trả lời dưới tin):\n${trich(boMention(n.loi_nhac, ten))}`
    case 'ghi_cong': return `**Sẽ ghi${n.bap_doc ? ' (Bắp tự đọc — bộ máy không đọc được)' : ''}:**\n${dong([
      ...n.ban_ghi.map((r) => `${r.ten} · ${r.loai === 'checkin' ? 'check-in' : 'check-out'} ${r.gio} · ${r.ngay}${r.da_co ? ' (sổ đã có sẵn)' : ''}`),
      n.gan_anh && `Gắn ${n.gan_anh.so_anh} ảnh → ngày ${n.gan_anh.ngay}`,
      n.nhac_kem && `Lượt 00:30 sẽ nhắc thêm (${n.nhac_kem})`])}`
    case 'gan_anh': return `**Sẽ gắn ảnh** vào ngày ${n.ngay}\n${dong([`${n.ten} · ${n.so_anh} ảnh`])}`
    case 'bo_qua': return `**Sẽ bỏ qua** (tin thường)\n${dong(['Không ghi giờ, không nhắc — chỉ đánh dấu đã xử lý'])}`
    default: throw new Error(`dmNhap: việc lạ "${n.viec}"`)
  }
}

// nhap → chữ DM ≤ 1990 ký tự. Dài quá: cắt trích tin gốc trước, phần "Sẽ …" giữ nguyên.
export function dmNhap(nhap, { link } = {}) {
  const t = nhap.tin ?? {}
  const dau = `📝 **NHÁP · #${t.kenh ?? 'kênh'}**`
  const meta = [`**${t.tac_gia || 'không rõ người gửi'}**`, lucVN(t.luc), t.so_anh > 0 && `${t.so_anh} ảnh`].filter(Boolean).join(' · ')
  const viec = phanViec(nhap, t.ten)
  const cuoi = link ? `[Mở tin](<${link}>)` : ''
  const chu = boMention(t.chu, t.ten).trim()
  const dung = (q) => [dau, meta, q, viec, cuoi].filter(Boolean).join('\n')
  if (!chu) return dung('> _(không có chữ)_').slice(0, TRAN)
  let n = TRICH_MAX
  let s = dung(trich(catChu(chu, n)))
  while (s.length > TRAN && n > 1) { n = Math.max(1, n - (s.length - TRAN)); s = dung(trich(catChu(chu, n))) }
  return s.slice(0, TRAN) // phần "Sẽ …" tự nó quá trần (không xảy ra với lời nhắn ≤ 1500) — dmDung cũng cắt ở đây
}
