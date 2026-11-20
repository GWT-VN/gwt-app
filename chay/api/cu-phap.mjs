// chay/api/cu-phap.mjs — tin giao việc theo CÚ PHÁP (anh Dũng 20/11: chị Trang giao việc bằng cú pháp):
//   Task: <nội dung việc> @người làm
//   Deadline: <hạn>            ← không bắt buộc; cùng dòng cũng được: "Việc: … - Deadline: 25/11 17h"
// Từ khoá đầu tin: Task / Work / Việc, phải có dấu ngăn (":", "-", "->", "–") để không bắt nhầm câu "Việc này em làm rồi".
// Đọc bằng code, không qua AI: tên việc, người làm (người được tag), người giao (người gửi), hạn + giờ.
const MO = /^\s*(?:task|work|việc|viec)\s*(?::|->|=>|–|—|-|>)\s*/iu
const DONG_HAN = /(?:^|\n|\s[-–—|·,]\s*|\s)(?:deadline|dl|hạn|han)\s*(?::|->|–|—|-)?\s*([^\n]+)$/imu
const THU = { hai: 1, ba: 2, 'tư': 3, tu: 3, 'năm': 4, nam: 4, 'sáu': 5, sau: 5, 'bảy': 6, bay: 6 }
const ngay = (d) => d.toISOString().slice(0, 10)
const cong = (s, n) => ngay(new Date(Date.parse(s) + n * 864e5))

// Hạn từ chữ: "25/11", "25/11/2026", "25/11 17h", "17h30 25/11", "mai", "hôm nay", "thứ 6", "thứ 6 tuần sau", "t7", "cn".
// ngayTin = ngày gửi tin (YYYY-MM-DD, giờ VN). Không hiểu → null.
export function docHan(chu, ngayTin) {
  const s = String(chu ?? '').toLowerCase().normalize('NFC')
  const g = s.match(/(\d{1,2})\s*(?:h|giờ|g|:)\s*(\d{2})?(?!\s*[\/.-]\s*\d)/u)
  const gio = g && Number(g[1]) < 24 ? `${g[1].padStart(2, '0')}:${(g[2] ?? '00').padStart(2, '0')}` : ''
  const sGio = g ? s.replace(g[0], ' ') : s
  let han = ''
  const d = sGio.match(/(\d{1,2})\s*[\/.-]\s*(\d{1,2})(?:\s*[\/.-]\s*(\d{2,4}))?/)
  if (d) {
    const [nam0] = ngayTin.split('-').map(Number)
    let nam = d[3] ? Number(d[3].length === 2 ? `20${d[3]}` : d[3]) : nam0
    const thu = (y) => `${y}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`
    if (!d[3] && Date.parse(thu(nam)) < Date.parse(ngayTin) - 60 * 864e5) nam++ // "05/01" gửi cuối năm → năm sau
    if (Number(d[2]) >= 1 && Number(d[2]) <= 12 && Number(d[1]) >= 1 && Number(d[1]) <= 31 && !Number.isNaN(Date.parse(thu(nam)))) han = thu(nam)
  } else if (/\b(hôm nay|hnay|hôm này)\b|^\s*nay\b/u.test(sGio)) han = ngayTin
  else if (/\b(mốt|ngày kia)\b/u.test(sGio)) han = cong(ngayTin, 2)
  else if (/\b(ngày mai|mai)\b/u.test(sGio)) han = cong(ngayTin, 1)
  else {
    // Không dùng \b sau chữ có dấu ("tư", "sáu"): \b của JS chỉ hiểu chữ ASCII.
    const t = sGio.match(/(?:^|\s)(?:thứ\s*([2-7]|hai|ba|tư|tu|năm|nam|sáu|sau|bảy|bay)|t([2-7]))(?=$|[\s,.;)])|(?:^|\s)(chủ nhật|cn)(?=$|[\s,.;)])/u)
    if (t) {
      const dow = t[3] ? 7 : t[2] ? Number(t[2]) - 1 : /^\d$/.test(t[1]) ? Number(t[1]) - 1 : THU[t[1]] // T2=1 … T7=6, CN=7
      const hom = new Date(Date.parse(ngayTin)).getUTCDay() || 7 // 1..7, CN=7
      if (dow >= 1 && dow <= 7) han = cong(ngayTin, /tuần sau|tuan sau/u.test(sGio) ? dow - hom + 7 : (dow - hom + 7) % 7)
    }
  }
  if (!han && gio) han = ngayTin // chỉ có giờ → trong ngày gửi
  return han ? { han, gio } : null
}

// Tin Discord → việc (dạng viec_moi của apDung) nếu đúng cú pháp, không thì null. ngayTin: YYYY-MM-DD giờ VN của tin.
export function docCuPhap(m, ngayTin) {
  const goc = String(m.content ?? '')
  if (!MO.test(goc)) return null
  const ten = (u) => u.global_name || u.username || '?'
  let than = goc.replace(MO, '').replace(/<@!?(\d+)>/g, ' ').replace(/[ \t]+/g, ' ')
  let hanChu = ''
  const h = than.match(DONG_HAN)
  if (h) { hanChu = h[1].trim(); than = than.slice(0, h.index) }
  const [dau, ...con] = than.split('\n').map((x) => x.trim()).filter(Boolean)
  let tenViec = (dau ?? '').replace(/\s*[-–—,:;|>]+\s*$/u, '').trim()
  tenViec = tenViec.charAt(0).toUpperCase() + tenViec.slice(1)
  if (!tenViec) return null
  const nguoi = (m.mentions ?? []).filter((u) => !u.bot)
  const han = hanChu ? docHan(hanChu, ngayTin) : null
  const ngan = tenViec.length > 60 ? `${tenViec.slice(0, 60).replace(/\s+\S*$/, '')}…` : tenViec
  const chiTiet = [ngan !== tenViec ? tenViec : '', ...con, hanChu && !han ? `Deadline: ${hanChu}` : ''].filter(Boolean).join(' · ')
  return { viec: ngan, chi_tiet: chiTiet, ai: nguoi.map(ten).join(', '), ai_ids: nguoi.map((u) => String(u.id)), han: han?.han ?? '', gio: han?.gio ?? '',
    tin: m.id, tra_loi_tin: String(m.referenced_message?.id ?? m.message_reference?.message_id ?? ''), giao_boi: ten(m.author ?? {}), can_xac_nhan: !nguoi.length || (!!hanChu && !han), nguon: 'cu_phap' }
}
