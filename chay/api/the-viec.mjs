// chay/api/the-viec.mjs — thẻ (embed Discord) cho việc: báo cáo quét của Nho và tin nhắc việc của Bắp (anh Dũng 20/11: "dạng thẻ
// theo từng task và kênh"). Giới hạn Discord: 10 thẻ/tin, tiêu đề 256, ô 1024, mô tả 4096, tổng ~6000 ký tự/tin.
export const MAU = { moi: 0x3b82f6, dang_lam: 0x8b5cf6, xong: 0x22c55e, huy: 0x9ca3af, xac_nhan: 0xeab308, hom_nay: 0xf97316, qua_han: 0xef4444, nho: 0x14b8a6, kenh: 0x64748b }
export const CHAN_NHAC = 'GWT nhắc việc' // chân thẻ nhắc việc — quet-kenh.mjs nhận ra tin nhắc nhờ dòng này (không gửi AI)

const cat = (s, n) => { s = String(s ?? ''); return s.length > n ? `${s.slice(0, n - 1)}…` : s }
export const ngayNgan = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '—')
export const lienKet = (guild, tin) => (tin ? `https://discord.com/channels/${guild}/${tin}` : undefined)
// Tag trong thẻ chỉ HIỆN tên, không ping; muốn ping phải đặt trong content của tin (nhac-viec làm vậy).
export const nguoiLam = (v) => (v.ai_ids?.length ? v.ai_ids.map((id) => `<@${id}>`).join(' ') : cat(v.ai || 'chưa rõ', 200))

export function theViec(v, { guild, nhan = '', mau = MAU.moi, trangThai, chan } = {}) {
  const e = {
    title: cat(`${nhan ? `${nhan} · ` : ''}[${v.id}] ${v.viec}`, 256), color: mau,
    fields: [{ name: 'Người làm', value: nguoiLam(v), inline: true }, { name: 'Hạn', value: ngayNgan(v.han), inline: true },
      ...(trangThai ? [{ name: 'Trạng thái', value: cat(trangThai, 200), inline: true }] : [])],
  }
  const url = lienKet(guild, v.tin)
  if (url) e.url = url
  if (chan) e.footer = { text: cat(chan, 2048) }
  return e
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

// Báo cáo một lượt quét: tin đầu tóm tắt (chữ), rồi mỗi kênh một nhóm thẻ: thẻ kênh + thẻ từng việc + một thẻ ghi nhớ.
export function theBaoCao({ guild, tu, den, soKenh, soTin, chi, ketQua, khongMoi, khongDoc, loiAI, gioVN }) {
  const gio = (ms) => { const s = gioVN(ms); return `${s.slice(11, 16)} ${s.slice(8, 10)}/${s.slice(5, 7)}` }
  const dau = [`📋 **Nho đọc kênh** (${gio(tu)} → ${gio(den)}) · ${soKenh} kênh · ${soTin} tin mới · chi ~$${chi.toFixed(3)}`]
  if (!ketQua.length) dau.push('Không có tin mới.')
  if (khongMoi) dau.push(`Kênh không có tin mới: ${khongMoi}`)
  if (khongDoc.length) dau.push(`⚠️ Chưa đọc được (cần quyền View Channel + Read Message History cho Nho): ${khongDoc.join(', ')}`)
  if (loiAI.length) dau.push(`⚠️ Lỗi khi phân loại (lượt sau đọc lại): ${loiAI.join(', ')}`)
  const tin = [{ content: cat(dau.join('\n'), 2000) }]
  for (const k of ketQua) {
    const b = k.bao
    const dem = [`**${b.viec_moi.length}** việc mới`, b.viec_xong.length && `**${b.viec_xong.length}** xong`, b.viec_huy.length && `**${b.viec_huy.length}** huỷ`,
      `**${b.nho_moi.length}** ghi nhớ`, b.nho_bo.length && `**${b.nho_bo.length}** bỏ nhớ`, `**${b.bo_qua.so}** bỏ qua`, k.quaHan && `🔴 **${k.quaHan}** quá hạn`].filter(Boolean)
    const the = [{ title: cat(`#${k.ten}`, 256), url: `https://discord.com/channels/${guild}/${k.id}`, color: MAU.kenh, description: dem.join(' · '),
      ...(b.bo_qua.mau?.length ? { footer: { text: cat(`Bỏ qua (mẫu): ${b.bo_qua.mau.slice(0, 3).map((m) => `"${cat(m, 60)}"`).join(' · ')}`, 2048) } } : {}) }]
    for (const v of b.viec_moi) the.push(theViec(v, { guild, mau: v.can_xac_nhan ? MAU.xac_nhan : MAU.moi, trangThai: v.can_xac_nhan ? '❓ Cần xác nhận' : '🆕 Mới' }))
    for (const v of b.viec_doi) the.push(theViec(v, { guild, mau: MAU.dang_lam, trangThai: '🔄 Cập nhật' }))
    for (const v of b.viec_xong) the.push(theViec(v, { guild, mau: MAU.xong, trangThai: '✅ Xong' }))
    for (const v of b.viec_huy) the.push(theViec(v, { guild, mau: MAU.huy, trangThai: '✖️ Huỷ' }))
    const nho = [...b.nho_moi.map((n) => `📌 ${n.noi_dung}${n.han ? ` · tới ${ngayNgan(n.han)}` : ''}${n.can_xac_nhan ? ' · cần xác nhận' : ''}${n.tin ? ` · [tin gốc](${lienKet(guild, n.tin)})` : ''}`),
      ...b.nho_bo.map((n) => `~~${n.noi_dung}~~ (${n.ly_do})`)]
    if (nho.length) the.push({ title: 'Ghi nhớ', color: MAU.nho, description: cat(nho.join('\n'), 4000) })
    tin.push(...goiThe(the))
  }
  return tin
}
