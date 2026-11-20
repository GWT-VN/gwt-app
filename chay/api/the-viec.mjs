// chay/api/the-viec.mjs — thẻ (embed Discord) cho việc: báo cáo quét của Nho và tin nhắc việc của Bắp (anh Dũng 20/11: "dạng thẻ
// theo từng task và kênh"). Giới hạn Discord: 10 thẻ/tin, tiêu đề 256, ô 1024, mô tả 4096, tổng ~6000 ký tự/tin.
export const MAU = { moi: 0x3b82f6, dang_lam: 0x8b5cf6, xong: 0x22c55e, huy: 0x9ca3af, xac_nhan: 0xeab308, hom_nay: 0xf97316, qua_han: 0xef4444, nho: 0x14b8a6, kenh: 0x64748b }
export const CHAN_NHAC = 'GWT nhắc việc' // chân thẻ nhắc việc — quet-kenh.mjs nhận ra tin nhắc nhờ dòng này (không gửi AI)

const cat = (s, n) => { s = String(s ?? ''); return s.length > n ? `${s.slice(0, n - 1)}…` : s }
export const ngayNgan = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '—')
export const lienKet = (guild, tin) => (tin ? `https://discord.com/channels/${guild}/${tin}` : undefined)
// Anh Dũng 20/11: trong thẻ chỉ GHI TÊN, không dùng tag (<@id>). Tag thật (ping) chỉ ở content tin nhắc khi bật chế độ "that".
export const nguoiLam = (v) => cat(v.ai || 'chưa rõ', 200)

// Thẻ một việc (tin nhắc của Bắp, kiểu B anh Dũng chọn 20/11): dòng nhỏ "nhãn · #kênh", tiêu đề = việc (bấm ra tin gốc),
// một dòng "người · hạn". Màu viền thay cho biểu tượng.
export function theViec(v, { guild, nhan = '', mau = MAU.moi, chan } = {}) {
  const e = { title: cat(v.viec, 256), color: mau, description: `${nguoiLam(v)} · ${v.han ? `hạn ${ngayNgan(v.han)}` : 'chưa có hạn'}` }
  if (nhan) e.author = { name: cat(nhan, 256) }
  const url = lienKet(guild, v.tin)
  if (url) e.url = url
  if (chan) e.footer = { text: cat(chan, 2048) }
  return e
}

// Một dòng việc trong thẻ kênh: chấm màu theo trạng thái · việc · người · hạn · link.
export function dongViec(v, { guild, homNay, loai = 'mo' }) {
  const tre = loai === 'mo' && v.han && v.han < homNay
  const cham = loai === 'xong' ? '✅' : loai === 'huy' ? '✖️' : tre ? '🔴' : v.han === homNay ? '🟠' : v.can_xac_nhan ? '🟡' : '🔵'
  // Gọn (anh Dũng 20/11 "rối quá"): tên việc ngắn, chính nó là link tin gốc; sau đó chỉ tên người + hạn. Chấm màu = trạng thái.
  const ten = cat(v.viec, 70).replace(/[[\]]/g, '')
  const url = lienKet(guild, v.tin)
  const viec = loai === 'mo' ? (url ? `[${ten}](${url})` : ten) : `~~${ten}~~`
  return `${cham} ${viec} — ${nguoiLam(v)}${v.han && loai === 'mo' ? ` · ${tre ? 'quá hạn ' : 'hạn '}${ngayNgan(v.han)}` : ''}`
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

// Báo cáo một lượt quét: một dòng tóm tắt, rồi MỖI KÊNH MỘT THẺ: mỗi việc một dòng, mục ghi nhớ bên dưới.
export function theBaoCao({ guild, tu, den, soKenh, soTin, chi, ketQua, khongMoi, khongDoc, loiAI, gioVN, homNay }) {
  const gio = (ms) => { const s = gioVN(ms); return `${s.slice(11, 16)} ${s.slice(8, 10)}/${s.slice(5, 7)}` }
  homNay ??= gioVN(den).slice(0, 10)
  const dau = [`📋 **Nho đọc ${soKenh} kênh** · ${gio(tu)} → ${gio(den)} · ${soTin} tin mới${ketQua.length ? '' : ' · không có việc mới'} · ~$${chi.toFixed(3)}`]
  if (khongDoc.length) dau.push(`⚠️ Chưa đọc được: ${khongDoc.join(', ')}`)
  if (loiAI.length) dau.push(`⚠️ Lỗi, lượt sau đọc lại: ${loiAI.join(', ')}`)
  const the = []
  for (const k of ketQua) {
    const b = k.bao, dong = [
      ...b.viec_moi.map((v) => dongViec(v, { guild, homNay })), ...b.viec_doi.map((v) => dongViec(v, { guild, homNay })),
      ...b.viec_xong.map((v) => dongViec(v, { guild, homNay, loai: 'xong' })), ...b.viec_huy.map((v) => dongViec(v, { guild, homNay, loai: 'huy' }))]
    const nho = [...b.nho_moi.map((n) => `📌 ${cat(n.noi_dung, 160)}${n.han ? ` · tới ${ngayNgan(n.han)}` : ''}${n.tin ? ` · [tin](${lienKet(guild, n.tin)})` : ''}`),
      ...b.nho_bo.map((n) => `~~${cat(n.noi_dung, 120)}~~ (${cat(n.ly_do, 60)})`)]
    if (!dong.length && !nho.length) continue
    const mo = [...dong, ...(nho.length ? ['', '**Ghi nhớ**', ...nho] : [])].join('\n')
    the.push({ title: cat(`#${k.ten}`, 256), url: `https://discord.com/channels/${guild}/${k.id}`,
      color: k.quaHan ? MAU.qua_han : b.viec_moi.length ? MAU.moi : MAU.kenh, description: cat(mo, 4000),
      ...(k.soTin || k.quaHan ? { footer: { text: [k.soTin && `${k.soTin} tin mới`, k.quaHan && `${k.quaHan} quá hạn`].filter(Boolean).join(' · ') } } : {}) })
  }
  return goiThe(the, cat(dau.join('\n'), 2000))
}
