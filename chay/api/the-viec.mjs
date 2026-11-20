// chay/api/the-viec.mjs — thẻ (embed Discord) cho việc: báo cáo quét của Nho, tin nhắc + ghi chú cuối ngày của Bắp.
// Anh Dũng 20/11: mỗi việc MỘT DÒNG ngắn "Tên việc - Người (trạng thái)", không chi tiết rườm rà. Tên việc là link tin gốc.
// Giới hạn Discord: mô tả 4096, tiêu đề 256, 10 thẻ/tin, tổng ~6000 ký tự/tin.
export const MAU = { moi: 0x3b82f6, dang_lam: 0x8b5cf6, xong: 0x22c55e, huy: 0x9ca3af, xac_nhan: 0xeab308, hom_nay: 0xf97316, qua_han: 0xef4444, nho: 0x14b8a6, kenh: 0x64748b }
export const CHAN_NHAC = 'GWT nhắc việc' // chân thẻ nhắc việc — quet-kenh.mjs nhận ra tin nhắc nhờ dòng này (không gửi AI)

const cat = (s, n) => { s = String(s ?? ''); return s.length > n ? `${s.slice(0, n - 1)}…` : s }
export const ngayNgan = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '—')
export const lienKet = (guild, tin) => (tin ? `https://discord.com/channels/${guild}/${tin}` : undefined)
// Chỉ GHI TÊN, không dùng tag (<@id>). Tag thật (ping) chỉ ở content tin nhắc khi bật chế độ "that".
export const nguoiLam = (v) => cat(v.ai || 'chưa rõ', 60)
const soNgay = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
export const tenViec = (v) => cat(v.viec, 45).replace(/[[\]`*_~|]/g, '') // tên ≤ 40 ký tự theo lời dặn phân loại; cắt phòng việc cũ dài

// Trạng thái trong ngoặc. loai: 'mo' | 'xong' | 'huy'.
export const khung = (tt) => tt.split(', ').map((x) => `\`${x}\``).join(' ')

export function trangThai(v, { homNay, loai = 'mo' }) {
  if (loai === 'xong') return 'xong'
  if (loai === 'huy') return 'huỷ'
  const gio = v.gio ? ` ${v.gio.replace(/^0?(\d+):00$/, '$1h').replace(/^0?(\d+):(\d\d)$/, '$1h$2')}` : ''
  const han = v.han ? (v.han < homNay ? `quá hạn ${soNgay(v.han, homNay)} ngày` : v.han === homNay ? `hạn hôm nay${gio}` : `hạn${gio} ${ngayNgan(v.han)}`) : ''
  return [v.can_xac_nhan && 'cần xác nhận', han, !han && !v.can_xac_nhan && (v.trang_thai === 'dang_lam' ? 'đang làm' : 'mới')].filter(Boolean).join(', ')
}

// Dấu nhỏ đầu dòng (anh Dũng 20/11: không dùng chấm tròn to): 🔹 mới/đang làm · 🔸 cần xác nhận / hạn hôm nay · 🔻 quá hạn · ✓ xong.
export function dau(v, { homNay, loai = 'mo' }) {
  if (loai !== 'mo') return loai === 'xong' ? '✓' : '✕'
  return v.han && v.han < homNay ? '🔻' : v.han === homNay || v.can_xac_nhan ? '🔸' : '🔹'
}

// "Tên việc - Người `trạng thái`" (trạng thái trong khung nhỏ như nhãn bản tin Shopee, anh Dũng 20/11); tên việc là link tin gốc (link=false khi dùng làm tiêu đề thẻ — tiêu đề có url riêng).
export function dongViec(v, { guild, homNay, loai = 'mo', link = true, coDau = true }) {
  const url = link && lienKet(guild, v.tin), ten = tenViec(v)
  return `${coDau ? `${dau(v, { homNay, loai })} ` : ''}${(() => { const t = url ? `[${ten}](${url})` : ten; return loai === 'mo' ? t : `~~${t}~~` })()} - ${nguoiLam(v)} ${khung(trangThai(v, { homNay, loai }))}`
}

// Thẻ một việc (tin nhắc của Bắp): tiêu đề = dòng việc (bấm ra tin gốc), dòng nhỏ #kênh, chân thẻ = hướng dẫn.
export function theViec(v, { guild, homNay, kenh = '', mau = MAU.moi, chan } = {}) {
  // Tiêu đề thẻ không hiện khung → trạng thái để ở dòng dưới.
  const e = { title: cat(`${tenViec(v)} - ${nguoiLam(v)}`, 256), color: mau, description: [khung(trangThai(v, { homNay })), v.giao_boi && `${v.giao_boi} giao`, kenh && `#${kenh}`].filter(Boolean).join(' · ') }
  const url = lienKet(guild, v.tin)
  if (url) e.url = url
  if (chan) e.footer = { text: cat(chan, 2048) }
  return e
}

// Thẻ theo kênh: tiêu đề "#kênh · N việc", mỗi việc một dòng, ghi nhớ bên dưới.
export function theKenh({ guild, homNay, k, mo = [], xong = [], huy = [], nho = [], tieuDe, mau, chan }) {
  const dong = [...mo.map((v) => dongViec(v, { guild, homNay })), ...xong.map((v) => dongViec(v, { guild, homNay, loai: 'xong' })),
    ...huy.map((v) => dongViec(v, { guild, homNay, loai: 'huy' }))]
  const mota = [...(dong.length ? dong : ['_Không còn việc mở._']), ...(nho.length ? ['', '**Ghi nhớ**', ...nho] : [])].join('\n')
  return [{ title: cat(tieuDe ?? `#${k.ten}`, 256), url: `https://discord.com/channels/${guild}/${k.id}`, color: mau,
    description: cat(mota, 4000), ...(chan ? { footer: { text: cat(chan, 2048) } } : {}) }]
}

const doDai = (e) => JSON.stringify(e).length
// Gom thẻ thành các tin ≤ 10 thẻ và ≤ ~5500 ký tự; content (nếu có) chỉ ở tin đầu.
export function goiThe(embeds, content) {
  const ra = []
  let cur = { ...(content ? { content } : {}), embeds: [] }, n = content?.length ?? 0
  for (const e of embeds) {
    if (cur.embeds.length && (cur.embeds.length >= 10 || n + doDai(e) > 5500)) { ra.push(cur); cur = { embeds: [] }; n = 0 }
    cur.embeds.push(e); n += doDai(e)
  }
  if (cur.embeds.length || cur.content) ra.push(cur)
  return ra
}

// Báo cáo một lượt quét: một dòng tóm tắt, rồi mỗi kênh có thay đổi một thẻ.
export function theBaoCao({ guild, tu, den, soKenh, soTin, chi, ketQua, khongMoi, khongDoc, loiAI, gioVN, homNay }) {
  const gio = (ms) => { const s = gioVN(ms); return `${s.slice(11, 16)} ${s.slice(8, 10)}/${s.slice(5, 7)}` }
  homNay ??= gioVN(den).slice(0, 10)
  const dau = [`📋 **Nho đọc ${soKenh} kênh** · ${gio(tu)} → ${gio(den)} · ${soTin} tin mới${ketQua.length ? '' : ' · không có việc mới'} · ~$${chi.toFixed(3)}`]
  if (khongDoc.length) dau.push(`⚠️ Chưa đọc được: ${khongDoc.join(', ')}`)
  if (loiAI.length) dau.push(`⚠️ Lỗi, lượt sau đọc lại: ${loiAI.join(', ')}`)
  const the = []
  for (const k of ketQua) {
    const b = k.bao
    const nho = [...b.nho_moi.map((n) => `${cat(n.noi_dung, 100)}${n.han ? ` (tới ${ngayNgan(n.han)})` : ''}`), ...b.nho_bo.map((n) => `~~${cat(n.noi_dung, 80)}~~ (bỏ)`)]
    const mo = [...b.viec_moi, ...b.viec_doi]
    if (!mo.length && !b.viec_xong.length && !b.viec_huy.length && !nho.length) continue
    const dem = [mo.length && `${mo.length} việc`, b.viec_xong.length && `${b.viec_xong.length} xong`].filter(Boolean).join(' · ')
    the.push(...theKenh({ guild, homNay, k, mo, xong: b.viec_xong, huy: b.viec_huy, nho, tieuDe: `#${k.ten}${dem ? ` · ${dem}` : ''}`,
      mau: k.quaHan ? MAU.qua_han : mo.length ? MAU.moi : MAU.kenh }))
  }
  return goiThe(the, cat(dau.join('\n'), 2000))
}
