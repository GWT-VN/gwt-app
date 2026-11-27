// admin/chung/dm-nhap.mjs — DM nháp gửi anh Dũng (brief 2026-10-13-dm-nhap): MỘT chỗ dựng chữ cho mọi tính năng.
// mot-tin.mjs ở chế độ nháp trả { nhap: { viec, tin, …trường } } (dữ liệu, không chữ); mcp.mjs gọi dmNhap() rồi che bí mật.
// Luật hiển thị: KHÔNG id thô (kênh theo tên, người theo tên hiển thị, mention → @tên, link ảnh CDN → [ảnh]); link tin chỉ dạng
// [Mở tin](<…>). Số người gửi tự gõ (số tài khoản…) giữ nguyên — DM chỉ tới anh Dũng, cần đúng nội dung (controller chốt 2026-10-13).
export const KE = '──────────────' // đường kẻ cuối mỗi DM (mcp.mjs nối vào) — các DM liên tiếp không dính nhau (Dũng 2026-10-13)
const TRAN = 1990 - KE.length - 1 // chừa chỗ cho \n + KE; tổng = trần dmDung 1990
const TRICH_MAX = 600
const TRUONG_MAX = 300
const THIEU = '(không đủ dữ liệu bản nháp)'
const NHAC_KEM = { 'bu-xa': 'có dòng ngày lệch xa ngày gửi — chưa ghi dòng đó, lượt 00:30 sẽ hỏi lại', 'ngay-sai': 'ngày ở tương lai' }
// Ảnh = file đính TRỰC TIẾP của tin (không tính ảnh tin forward) — một cách đếm cho mọi tính năng.
const laAnh = (a) => String(a?.content_type ?? '').startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(String(a?.filename ?? ''))

// Tin Discord thô (REST) → phần "tin gốc" của DM. chu do module truyền (chữ đã gộp tin forward).
export function tinNhap(raw, { kenh, chu = raw?.content ?? '' } = {}) {
  const ten = {}
  for (const u of [...(raw?.mentions ?? []), raw?.author ?? {}]) if (u?.id) ten[String(u.id)] = u.global_name || u.username || ''
  return { kenh, tac_gia: raw?.author?.global_name || raw?.author?.username || '', luc: raw?.timestamp,
    so_anh: (raw?.attachments ?? []).filter(laAnh).length, chu: String(chu ?? ''), ten }
}

// Mention / emoji riêng / link tin Discord mang id → chữ thường (DM không ping ai, không hiện id).
export function boMention(s, ten = {}) {
  return String(s ?? '')
    .replace(/<@!?(\d+)>/g, (_, id) => `@${ten?.[id] || 'người dùng'}`)
    .replace(/<@&\d+>/g, '@vai trò').replace(/<#\d+>/g, '#kênh')
    .replace(/<a?:(\w+):\d+>/g, ':$1:')
    .replace(/https?:\/\/(?:\w+\.)?discord(?:app)?\.com\/channels\/[\d@me/]+/g, '(link tin Discord)')
}
// Chữ do người dùng gõ → an toàn trong DM: bỏ mention/id, link ảnh CDN → [ảnh], ``` không mở được code block.
const sach = (s, ten) => boMention(s, ten)
  .replace(/https?:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/\S+/g, '[ảnh]')
  .replace(/```/g, '`‍`‍`')

const GIO = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', hourCycle: 'h23' })
function lucVN(ts) {
  const d = new Date(ts)
  if (ts == null || Number.isNaN(d.getTime())) return ''
  const p = Object.fromEntries(GIO.formatToParts(d).map((x) => [x.type, x.value]))
  return `${p.hour}:${p.minute} ${p.day}/${p.month}`
}
const catChu = (s, n) => (s.length > n ? `${s.slice(0, Math.max(0, n - 1)).trimEnd()}…` : s)
const trich = (s) => s.split('\n').map((l) => `> ${l}`).join('\n')

// Phần "Sẽ …" theo việc — tiêu đề + gạch đầu dòng; trường thiếu thì bỏ dòng, mỗi trường cắt ≤ cap.
function phanViec(n, ten, cap) {
  const v = (x) => (x == null || x === '' ? '' : catChu(sach(x, ten), cap))
  const dong = (ds) => ds.filter(Boolean).map((x) => `• ${x}`).join('\n')
  const khoi = (tieuDe, than) => `${tieuDe}\n${than || THIEU}`
  const so = [v(n.so), v(n.tab)].filter(Boolean).join(' › ')
  switch (n.viec) {
    // doc_anh: số tiền Bắp đọc từ ảnh (Dũng 2026-10-14); khac: khoản nghi trùng, tác giả trả lời "khác" (tin = tin gốc).
    case 'ghi_quy': return khoi(`**Sẽ ghi${n.doc_anh ? ' (Bắp đọc số tiền từ ảnh)' : n.khac ? ' (tác giả trả lời "khác" — không trùng)' : n.bap_doc ? ` (Bắp đọc tin không theo cú pháp${n.de_nghi_thanh_toan ? ', đề nghị thanh toán — sẽ nhắc bổ sung chứng từ' : ''})` : ''}:**`, dong([so && `Sổ: ${so}`, v(n.tien) && `${n.loai === 'thu' ? 'Thu' : 'Chi'}: **${v(n.tien)}**`,
      v(n.hoa_don) && `Hoá đơn: ${v(n.hoa_don)}`, v(n.dien_giai) && `Diễn giải: ${v(n.dien_giai)}`, v(n.ngay) && `Ngày: ${v(n.ngay)}`,
      v(n.ghi_chu) && `Ghi chú: ${v(n.ghi_chu)}`]))
    case 'dinh_chung_tu': {
      const goc = v(String(n.goc?.chu ?? '').replace(/\s+/g, ' ').trim()), tac = v(n.goc?.tac_gia)
      return khoi('**Sẽ đính chứng từ** vào khoản gốc:', dong([(goc || tac) && `Khoản gốc: ${[tac, goc && `"${goc}"`].filter(Boolean).join(' — ')}`,
        so && `Sổ: ${so}`, n.so_anh > 0 && `${n.so_anh} ảnh chứng từ`]))
    }
    case 'dan_anh_thieu': return khoi('**Sẽ dán 📷** (thiếu ảnh)', dong(['Có số tiền nhưng không kèm ảnh chứng từ — không ghi sổ']))
    case 'nhac': return khoi('**Sẽ nhắc** (⚠️ + trả lời dưới tin):', v(n.loi_nhac) && trich(v(n.loi_nhac)))
    // xac_nhan_bu: tin là lời trả lời "bù" — ghi các dòng của TIN GỐC (chữ gốc hiện một dòng để anh Dũng đối chiếu).
    case 'ghi_cong': return khoi(`**Sẽ ghi${n.bap_doc ? ' (Bắp tự đọc)' : n.xac_nhan_bu ? ' (xác nhận bù)' : ''}:**`, Array.isArray(n.ban_ghi) && n.ban_ghi.length && dong([
      n.xac_nhan_bu && v(String(n.goc?.chu ?? '').replace(/\s+/g, ' ').trim()) && `Tin gốc: "${v(String(n.goc.chu).replace(/\s+/g, ' ').trim())}"`,
      ...n.ban_ghi.map((r) => [v(r?.ten), [{ checkin: 'check-in', checkout: 'check-out' }[r?.loai], v(r?.gio)].filter(Boolean).join(' '), v(r?.ngay)]
        .filter(Boolean).join(' · ') + (r?.da_co ? ' (sổ đã có sẵn)' : '')),
      n.gan_anh && `Gắn ${Number(n.gan_anh.so_anh) || 0} ảnh${v(n.gan_anh.ngay) ? ` → ngày ${v(n.gan_anh.ngay)}` : ''}`,
      NHAC_KEM[n.nhac_kem] && `Lưu ý: ${NHAC_KEM[n.nhac_kem]}`]))
    case 'gan_anh': return khoi(`**Sẽ gắn ảnh**${v(n.ngay) ? ` vào ngày ${v(n.ngay)}` : ''}`,
      dong([[v(n.ten), Number.isFinite(n.so_anh) && `${n.so_anh} ảnh`].filter(Boolean).join(' · ')]))
    case 'bo_qua': return khoi('**Sẽ bỏ qua** (tin thường)', dong(['Không ghi giờ, không nhắc — chỉ đánh dấu đã xử lý']))
    // bao_cao_quy (Dũng 2026-10-19): chỉ đọc sổ — sẽ DM báo cáo cho người hỏi, hoặc từ chối dưới tin.
    case 'bao_cao_quy': return n.tu_choi ? khoi('**Sẽ từ chối** dưới tin', dong(['Người hỏi không được xem báo cáo quỹ']))
      : khoi(`**Sẽ gửi báo cáo quỹ**${v(n.ky) ? ` (${v(n.ky)})` : ''} qua tin nhắn riêng người hỏi:`, n.noi_dung && trich(catChu(sach(n.noi_dung, ten), cap * 3)))
    default: return khoi(`**Sẽ …** (việc lạ: ${v(n.viec) || 'trống'})`, '')
  }
}

// nhap → chữ DM ≤ 1990 ký tự. Dài quá: cắt trích tin gốc trước, rồi hạ trần từng trường của khối "Sẽ …"; link nguyên hoặc bỏ.
export function dmNhap(nhap, { link } = {}) {
  const n = nhap ?? {}, t = n.tin ?? {}
  const dau = `📝 **NHÁP · #${sach(t.kenh || 'kênh')}**`
  const meta = [`**${sach(t.tac_gia || 'không rõ người gửi')}**`, lucVN(t.luc), t.so_anh > 0 && `${t.so_anh} ảnh`].filter(Boolean).join(' · ')
  const chu = sach(t.chu ?? '', t.ten).trim()
  const cuoi = link ? `[Mở tin](<${link}>)` : ''
  // Trong 1 DM để liền, không dòng trống (Dũng 2026-10-13).
  const dung = (nTrich, cap, coLink = true) => [dau, meta, chu ? trich(catChu(chu, nTrich)) : '> _(không có chữ)_',
    phanViec(n, t.ten, cap), coLink && cuoi].filter(Boolean).join('\n')
  let nTrich = TRICH_MAX, cap = TRUONG_MAX, s = dung(nTrich, cap)
  while (s.length > TRAN && nTrich > 1) { nTrich = Math.max(1, nTrich - (s.length - TRAN)); s = dung(nTrich, cap) }
  while (s.length > TRAN && cap > 20) { cap = Math.max(20, cap - Math.ceil((s.length - TRAN) / 4)); s = dung(nTrich, cap) }
  if (s.length > TRAN) s = dung(nTrich, cap, false) // vẫn quá (rất nhiều bản ghi): bỏ hẳn link chứ không cắt đôi
  return s.slice(0, TRAN)
}
