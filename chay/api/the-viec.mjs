// chay/api/the-viec.mjs — thẻ (embed Discord) cho việc: báo cáo quét của Nho, tin nhắc + ghi chú cuối ngày của Bắp.
// Anh Dũng 20/11: mỗi việc MỘT DÒNG ngắn "Tên việc - Người (trạng thái)", không chi tiết rườm rà. Tên việc là link tin gốc.
// Giới hạn Discord: mô tả 4096, tiêu đề 256, 10 thẻ/tin, tổng ~6000 ký tự/tin.
export const MAU = { moi: 0x3b82f6, dang_lam: 0x8b5cf6, xong: 0x22c55e, huy: 0x9ca3af, xac_nhan: 0xeab308, hom_nay: 0xf97316, qua_han: 0xef4444, nho: 0x14b8a6, kenh: 0x64748b }
export const CHAN_NHAC = 'GWT nhắc việc' // chân thẻ nhắc việc — quet-kenh.mjs nhận ra tin nhắc nhờ dòng này (không gửi AI)

const cat = (s, n) => { s = String(s ?? ''); return s.length > n ? `${s.slice(0, n - 1)}…` : s }
export const ngayNgan = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '—')
export const lienKet = (guild, tin) => (tin ? `https://discord.com/channels/${guild}/${tin}` : undefined)
// Chỉ GHI TÊN, không dùng tag (<@id>). Tag thật (ping) chỉ ở content tin nhắc khi bật chế độ "that".
// Tên gọi ngắn theo sổ đội (agents/doi.md "Người trong công ty"): id Discord / tên đầy đủ / tên Discord → "anh Như", "chị Hiền"…
// Nạp một lần ở tiến trình chạy thật (napTenGoi); test không nạp thì giữ tên gốc.
const TEN_GOI = new Map()
export function napTenGoi(doiMd) {
  const i = String(doiMd ?? '').indexOf('## Người trong công ty')
  if (i < 0) return TEN_GOI
  for (const d of String(doiMd).slice(i).split('\n')) {
    const o = d.split('|').map((x) => x.trim())
    if (o.length < 4 || !/^\d{17,20}$/.test(o[2])) continue
    const [, cot, id] = o, ngoac = cot.match(/\(([^)]*)\)/)?.[1] ?? ''
    const truoc = cot.replace(/\(.*\)/, '').trim()
    const goi = ngoac && !ngoac.includes(',') ? ngoac : /^(anh|chị|em)\s/i.test(truoc) ? truoc.replace(/^./, (c) => c.toLowerCase()) : truoc
    for (const k of [id, truoc, ...ngoac.split(',').map((x) => x.replace(/Discord|"/g, '').trim())].filter(Boolean)) TEN_GOI.set(k.toLowerCase(), goi)
  }
  return TEN_GOI
}
const goiTen = (t) => TEN_GOI.get(String(t ?? '').trim().toLowerCase()) ?? t
export const nguoiLam = (v) => cat(v.ai_ids?.length && v.ai_ids.every((id) => TEN_GOI.has(id)) ? v.ai_ids.map((id) => TEN_GOI.get(id)).join(', ')
  : String(v.ai || '').split(/,\s*/).map(goiTen).join(', ') || 'chưa rõ', 60)
export const nguoiGiao = (v) => goiTen(v.giao_boi ?? '')
const soNgay = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
export const tenViec = (v) => cat(v.viec, 45).replace(/[[\]`*_~|]/g, '') // tên ≤ 40 ký tự theo lời dặn phân loại; cắt phòng việc cũ dài

// Trạng thái trong ngoặc. loai: 'mo' | 'xong' | 'huy'.
export const khung = (tt) => [].concat(tt).map((x) => `\`${x}\``).join(' ')

// Ngày giao: ngay_giao, không có thì lấy từ id tin gốc (snowflake Discord), cuối cùng là ngày Nho ghi.
export function ngayGiao(v) {
  if (v.ngay_giao) return v.ngay_giao
  const id = String(v.tin ?? '').split('/').pop()
  if (/^\d{17,20}$/.test(id)) { const ms = Number(BigInt(id) >> 22n) + 1420070400000; if (ms > Date.UTC(2024, 0, 1)) return new Date(ms + 7 * 3600e3).toISOString().slice(0, 10) }
  return v.ngay ?? ''
}

const gioNgan = (g) => (g ? g.replace(/^0?(\d+):00$/, '$1h').replace(/^0?(\d+):(\d\d)$/, '$1h$2') : '')

// MỘT khung cho dòng việc (anh Dũng 20/11 "rối quá"): "17 → 22/11", "từ 17/11", "17 → 19/11 · trễ 2 ngày", "17 → 20/11 · hôm nay".
export function trangThai(v, { homNay, loai = 'mo' }) {
  if (loai === 'xong') return 'xong'
  if (loai === 'huy') return 'huỷ'
  const g = ngayGiao(v), h = v.han, gio = gioNgan(v.gio)
  const hanChu = h ? `${ngayNgan(h)}${gio ? ` ${gio}` : ''}` : ''
  if (h && h === homNay) return `${g && g < h ? `${ngayNgan(g)} → ` : ''}hôm nay${gio ? ` ${gio}` : ''}`
  const moc = g && h ? `${g.slice(5, 7) === h.slice(5, 7) && g <= h ? g.slice(8, 10) : ngayNgan(g)} → ${hanChu}` : h ? `hạn ${hanChu}` : g ? `từ ${ngayNgan(g)}` : 'mới'
  return `${moc}${h && h < homNay ? ` · trễ ${soNgay(h, homNay)} ngày` : ''}`
}

// Nhãn hạn cho thẻ nhắc của Bắp: "quá hạn 2 ngày" / "hạn hôm nay 17h" / "hạn 17h 25/11" / "chưa có hạn"; kèm "cần xác nhận".
export function nhanHan(v, { homNay }) {
  const gio = gioNgan(v.gio)
  const h = !v.han ? 'chưa có hạn' : v.han < homNay ? `quá hạn ${soNgay(v.han, homNay)} ngày` : v.han === homNay ? `hạn hôm nay${gio ? ` ${gio}` : ''}` : `hạn${gio ? ` ${gio}` : ''} ${ngayNgan(v.han)}`
  return [v.can_xac_nhan && 'cần xác nhận', h].filter(Boolean)
}

// Dấu nhỏ đầu dòng (anh Dũng 20/11: không dùng chấm tròn to): 🔹 mới/đang làm · ❔ cần xác nhận · 🔸 hạn hôm nay · 🔻 quá hạn · ✓ xong.
export function dau(v, { homNay, loai = 'mo' }) {
  if (loai !== 'mo') return loai === 'xong' ? '✓' : '✕'
  return v.han && v.han < homNay ? '🔻' : v.han === homNay ? '🔸' : v.can_xac_nhan ? '❔' : '🔹'
}

// "Tên việc - Người `trạng thái`" (trạng thái trong khung nhỏ như nhãn bản tin Shopee, anh Dũng 20/11); tên việc là link tin gốc (link=false khi dùng làm tiêu đề thẻ — tiêu đề có url riêng).
export function dongViec(v, { guild, homNay, loai = 'mo', link = true, coDau = true }) {
  const url = link && lienKet(guild, v.tin), ten = tenViec(v)
  return `${coDau ? `${dau(v, { homNay, loai })} ` : ''}${(() => { const t = url ? `[${ten}](${url})` : ten; return loai === 'mo' ? t : `~~${t}~~` })()} - ${nguoiLam(v)} ${khung(trangThai(v, { homNay, loai }))}`
}

// Thẻ một việc (tin nhắc của Bắp): tiêu đề = dòng việc (bấm ra tin gốc), dòng nhỏ #kênh, chân thẻ = hướng dẫn.
export function theViec(v, { guild, homNay, kenh = '', mau = MAU.moi, chan } = {}) {
  // Tiêu đề thẻ không hiện khung → trạng thái để ở dòng dưới.
  const e = { title: cat(`${tenViec(v)} - ${nguoiLam(v)}`, 256), color: mau, description: [khung(nhanHan(v, { homNay })), (v.giao_boi || ngayGiao(v)) && `${v.giao_boi ? `${nguoiGiao(v)} ` : ''}giao${ngayGiao(v) ? ` ${ngayNgan(ngayGiao(v))}` : ''}`, kenh && `#${kenh}`].filter(Boolean).join(' · ') }
  const url = lienKet(guild, v.tin)
  if (url) e.url = url
  if (chan) e.footer = { text: cat(chan, 2048) }
  return e
}

// Thẻ theo kênh: tiêu đề "#kênh · N việc", mỗi việc một dòng, ghi nhớ bên dưới.
export function theKenh({ guild, homNay, k, mo = [], xong = [], huy = [], nho = [], canXem = [], wiki = [], tieuDe, mau, chan }) {
  const dong = [...mo.map((v) => `${dongViec(v, { guild, homNay })}${v._cungO?.length ? ` · cũng ở ${v._cungO.map((t) => `#${t}`).join(', ')}` : ''}`), ...xong.map((v) => dongViec(v, { guild, homNay, loai: 'xong' })),
    ...huy.map((v) => dongViec(v, { guild, homNay, loai: 'huy' }))]
  const muc = (ten, ds) => (ds.length ? ['', `**${ten}**`, ...ds] : [])
  const mota = [...(dong.length ? dong : canXem.length || wiki.length || nho.length ? [] : ['_Không còn việc mở._']), ...muc('Cần check', canXem), ...muc('Đề xuất wiki', wiki), ...muc('Ghi nhớ', nho)].join('\n').replace(/^\n+/, '')
  return [{ title: cat(tieuDe ?? `#${k.ten}`, 256), url: `https://discord.com/channels/${guild}/${k.id}`, color: mau,
    description: cat(mota, 4000), ...(chan ? { footer: { text: cat(chan, 2048) } } : {}) }]
}

// Việc trùng giữa các kênh (cùng việc đăng ở 2 kênh): cùng người làm + cùng hạn + tên gần giống (≥ 60% từ chung, bỏ dấu).
const tuCua = (s) => new Set(String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1))
export function trungViec(a, b) {
  if (nguoiLam(a) !== nguoiLam(b) || (a.han ?? '') !== (b.han ?? '')) return false
  const x = tuCua(a.viec), y = tuCua(b.viec)
  if (!x.size || !y.size) return false
  const chung = [...x].filter((w) => y.has(w)).length
  return chung / Math.min(x.size, y.size) >= 0.6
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
  // Gộp việc trùng giữa các kênh (làm TRƯỚC khi vẽ thẻ): việc lặp ở kênh sau bỏ, thẻ kênh đầu ghi "cũng ở #…".
  const daCo = [], moCua = new Map()
  for (const k of ketQua) moCua.set(k, [...k.bao.viec_moi, ...k.bao.viec_doi].flatMap((v) => {
    const goc = daCo.find((x) => trungViec(x, v))
    if (goc) { goc._cungO.push(k.ten); return [] }
    const c = { ...v, _cungO: [] }; daCo.push(c); return [c]
  }))
  const the = []
  for (const k of ketQua) {
    const b = k.bao
    const lk = (t) => (t ? ` · [tin](${lienKet(guild, t)})` : '')
    const nho = [...b.nho_moi.filter((n) => !n.wiki).map((n) => `${cat(n.noi_dung, 100)}${n.han ? ` (tới ${ngayNgan(n.han)})` : ''}`), ...b.nho_bo.map((n) => `~~${cat(n.noi_dung, 80)}~~ (bỏ)`)]
    const wiki = b.nho_moi.filter((n) => n.wiki).map((n) => `📚 ${cat(n.noi_dung, 100)}${lk(n.tin)}`)
    const canXem = [...(b.can_xem ?? []).map((x) => `👀 ${cat(x.noi_dung, 90)}${x.nguoi ? ` - ${cat(x.nguoi, 40)}` : ''}${lk(x.tin)}`),
      ...(b.check_thanh_viec ?? []).map((x) => `👀 ~~${cat(x.noi_dung, 70)}~~ → thành việc: ${cat(x.viec, 50)}`),
      ...(b.check_dong ?? []).map((x) => `👀 ~~${cat(x.noi_dung, 70)}~~ \`đã xử lý\``)]
    const mo = moCua.get(k)
    if (!mo.length && !b.viec_xong.length && !b.viec_huy.length && !nho.length && !wiki.length && !canXem.length) continue
    const dem = [mo.length && `${mo.length} việc`, b.viec_xong.length && `${b.viec_xong.length} xong`, (b.can_xem ?? []).length && `${b.can_xem.length} cần check`].filter(Boolean).join(' · ')
    the.push(...theKenh({ guild, homNay, k, mo, xong: b.viec_xong, huy: b.viec_huy, nho, canXem, wiki, tieuDe: `#${k.ten}${dem ? ` · ${dem}` : ''}`,
      mau: k.quaHan ? MAU.qua_han : mo.length ? MAU.moi : MAU.kenh }))
  }
  return goiThe(the, cat(dau.join('\n'), 2000))
}
