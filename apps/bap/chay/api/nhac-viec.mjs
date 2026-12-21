#!/usr/bin/env node
// chay/api/nhac-viec.mjs — Bắp nhắc việc 8h sáng trong từng nhóm, lấy từ sổ việc Nho ghi (~/Bots/agent-nho/quet/<kênh>/so.json).
// Anh Dũng chốt 20/11/2026: chỉ 8h sáng, TAG người được giao, giọng khẩn. Chạy ngay sau lượt quét 8h của Nho (mac/chay-dinh-ky.sh
// nhoquet). Mỗi việc một tin: thả ✅ vào tin = xong (lượt quét sau của Nho gạch, không cần AI); trả lời tin = cập nhật (xong / hạn
// mới / bỏ). Nhắc: việc QUÁ HẠN, HẠN HÔM NAY, và việc mới ghi cần xác nhận. Không có gì thì không đăng.
// Chế độ (agents/bap/nhac-viec.json): "thu" = đăng hết vào #bắp-team, KHÔNG ping ai (xem trước); "that" = đăng ở đúng nhóm, ping
// đúng người được giao (allowed_mentions chỉ gồm các id đó — không @everyone/@here/role). Mỗi ngày một lần (--ngay để chạy lại).
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ngayVN } from './so-chi.mjs'
import { taoApi, KENH_DOI, kenhQuet } from './quet-kenh.mjs'
import { theViec, theKenh, trungViec, MAU, CHAN_NHAC } from './the-viec.mjs' // chân thẻ CHAN_NHAC = dấu để Nho không đọc lại tin nhắc // mở đầu tin ở đây phải khớp MO_DAU_NHAC bên quet-kenh.mjs

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const TOI_DA_VIEC = 10 // mỗi nhóm; còn lại gộp một dòng
const ghiDe = (f, s) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(`${f}.tmp`, s); renameSync(`${f}.tmp`, f) }
const docJson = (f, macDinh) => { try { return JSON.parse(readFileSync(f, 'utf8')) } catch { return macDinh } }
const ngayNgan = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`
const soNgay = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

// Việc cần nhắc hôm nay, khẩn nhất trước: quá hạn (lâu nhất trước) → hạn hôm nay → mới ghi cần xác nhận (hôm nay/hôm qua).
export function chonViec(so, homNay, daNhac = new Set()) {
  const homQua = new Date(Date.parse(homNay) - 864e5).toISOString().slice(0, 10)
  const quaHan = so.viec.filter((v) => v.han && v.han < homNay).sort((a, b) => a.han.localeCompare(b.han))
  const homNayDs = so.viec.filter((v) => v.han === homNay)
  const xacNhan = so.viec.filter((v) => v.can_xac_nhan && (!v.han || v.han > homNay) && (v.ngay >= homQua || (v.ra_soat_ngay ?? '') >= homQua) && !daNhac.has(v.id)) // hỏi xác nhận một lần
  return [...quaHan.map((v) => ['qua_han', v]), ...homNayDs.map((v) => ['hom_nay', v]), ...xacNhan.map((v) => ['xac_nhan', v])]
}

// Mỗi việc một tin: content = tag người được giao (để PING — tag trong thẻ không ping) + một thẻ việc. ✅ / trả lời vào tin này.
export function tinViec(loai, v, { guild, homNay, that = false, kenh = '' }) {
  const [nhan, mau] = loai === 'qua_han' ? [`Quá hạn ${soNgay(v.han, homNay)} ngày`, MAU.qua_han] : loai === 'hom_nay' ? ['Hạn hôm nay', MAU.hom_nay] : ['Cần xác nhận', MAU.xac_nhan]
  const cuoi = loai === 'xac_nhan'
    ? 'Đúng là việc → trả lời kèm hạn · không phải → trả lời "bỏ"'
    : 'Xong → thả ✅ · chưa xong → trả lời kèm hạn mới'
  // Chạy thử (anh Dũng 20/11): KHÔNG tag thật — chỉ ghi chữ thường người sẽ được tag.
  const tag = that && v.ai_ids?.length ? v.ai_ids.map((id) => `<@${id}>`).join(' ') : '' // chạy thử: không tag, tên đã có trong thẻ
  return { ...(tag ? { content: tag } : {}), embeds: [theViec(v, { guild, homNay, kenh, mau, chan: `${v.id} · ${cuoi} · ${CHAN_NHAC}` })] } // nhãn nằm trong (trạng thái) của tiêu đề
}

// Tin mở đầu mỗi nhóm: một dòng chữ (mở đầu khớp MO_DAU_NHAC bên quet-kenh.mjs).
export function tinDau(k, n, { homNay, that }) {
  return { content: `${that ? '' : `🧪 THỬ (sẽ đăng ở #${k.ten}) · `}🚨 **NHẮC VIỆC SÁNG ${ngayNgan(homNay)}** · #${k.ten} · ${n} việc` }
}

// Ghi chú cuối ngày (nhóm kỹ thuật, anh Dũng 20/11): MỘT thẻ — việc còn mở + việc xong hôm nay. Không tag, không nhắc sáng.
export function theCuoiNgay(k, so, { guild, homNay, that }) {
  const homNayXong = (so.da_xong ?? []).filter((v) => v.ngay_xong === homNay)
  const xong = homNayXong.filter((v) => !v.huy), huy = homNayXong.filter((v) => v.huy)
  if (!so.viec.length && !homNayXong.length) return null
  return { ...(that ? {} : { content: `🧪 THỬ (sẽ đăng ở #${k.ten})` }),
    embeds: theKenh({ guild, homNay, k, mo: so.viec, xong, huy, tieuDe: `📝 Việc cuối ngày ${ngayNgan(homNay)} — #${k.ten}`, mau: MAU.kenh,
      chan: `${so.viec.length} việc còn mở · ${xong.length} xong hôm nay · ${CHAN_NHAC}` }).slice(0, 10) }
}

// io: api (token Bắp), goc = thư mục sổ quét của Nho. Gọi sau MỖI lượt quét: sáng (< 12h) → nhắc việc các nhóm thường;
// chiều (≥ 16h) → ghi chú cuối ngày các nhóm trong cuoiNgay. Mỗi buổi một lần/ngày (ngay = chạy lại). Trả { soNhom, soTin, loi }.
export async function nhac({ ch, api, goc, now = new Date(), cheDo = 'thu', ngay = false, cuoiNgay = [], buoi, log = console.error }) {
  const homNay = ngayVN(now), gio = new Date(now.getTime() + 7 * 3600e3).getUTCHours()
  buoi ??= gio < 12 ? 'sang' : gio >= 16 ? 'chieu' : null
  if (!buoi) { log('nhac-viec: không phải buổi sáng hay cuối ngày, bỏ'); return null }
  const fLan = join(goc, buoi === 'sang' ? 'nhac-lan-cuoi.json' : 'nhac-cuoi-ngay.json')
  if (!ngay && docJson(fLan, {}).ngay === homNay) { log(`nhac-viec: ${buoi} ${homNay} đã làm, bỏ`); return null }
  const that = cheDo === 'that', loi = [], laCuoiNgay = new Set(cuoiNgay)
  let soNhom = 0, soTin = 0
  if (buoi === 'chieu') {
    for (const k of ch.kenh.filter((x) => laCuoiNgay.has(x.id))) {
      const so = docJson(join(goc, k.id, 'so.json'), null)
      const tin = so && theCuoiNgay(k, so, { guild: ch.guild, homNay, that })
      if (!tin) continue
      soNhom++
      const r = await api('POST', `/channels/${that ? k.id : KENH_DOI}/messages`, { ...tin, allowed_mentions: { parse: [] } })
      if (r.status === 200) soTin++; else { loi.push(`#${k.ten} (Discord ${r.status})`); log(`nhac-viec: #${k.ten}: Discord ${r.status}`) }
    }
    if (soTin || !loi.length) ghiDe(fLan, JSON.stringify({ ngay: homNay }))
    log(`nhac-viec: cuối ngày ${soNhom} nhóm, ${soTin} tin, chế độ ${cheDo}${loi.length ? `, lỗi: ${loi.join(', ')}` : ''}`)
    return { soNhom, soTin, loi }
  }
  const daNhacLuot = [] // việc trùng giữa các nhóm: chỉ nhắc ở nhóm đầu tiên trong lượt
  for (const k of ch.kenh.filter((x) => !laCuoiNgay.has(x.id))) {
    const so = docJson(join(goc, k.id, 'so.json'), null)
    if (!so) continue
    const fNhac = join(goc, k.id, 'nhac.json'), daNhac = docJson(fNhac, [])
    const ds = chonViec(so, homNay, new Set(daNhac.filter((n) => n.loai === 'xac_nhan').map((n) => n.viec))).filter(([, v]) => !daNhacLuot.some((x) => trungViec(x, v)) && daNhacLuot.push(v))
    if (!ds.length) continue
    soNhom++
    const kenh = that ? k.id : KENH_DOI
    const dang = async (tin, ids = []) => {
      const r = await api('POST', `/channels/${kenh}/messages`, { ...tin, allowed_mentions: { parse: [], users: that ? [...new Set(ids)].slice(0, 100) : [] } })
      if (r.status !== 200) throw new Error(`Discord ${r.status}`)
      soTin++; return r.json.id
    }
    try {
      await dang(tinDau(k, ds.length, { homNay, that }))
      for (const [loai, v] of ds.slice(0, TOI_DA_VIEC)) {
        const msg = await dang(tinViec(loai, v, { guild: ch.guild, homNay, that, kenh: k.ten }), v.ai_ids ?? [])
        daNhac.push({ msg, chat: kenh, viec: v.id, loai, ngay: homNay })
        ghiDe(fNhac, JSON.stringify(daNhac, null, 2))
      }
      if (ds.length > TOI_DA_VIEC) await dang({ embeds: [{ description: `…và **${ds.length - TOI_DA_VIEC}** việc khác đang chờ — hỏi Nho "việc kênh này" để xem đủ.`, color: MAU.kenh, footer: { text: CHAN_NHAC } }] })
    } catch (e) { loi.push(`#${k.ten} (${e?.message ?? e})`); log(`nhac-viec: #${k.ten}: ${e?.message ?? e}`) }
  }
  if (soTin || !loi.length) ghiDe(fLan, JSON.stringify({ ngay: homNay })) // đăng hỏng hết (token/Discord lỗi) → lượt sau thử lại
  log(`nhac-viec: ${soNhom} nhóm, ${soTin} tin, chế độ ${cheDo}${loi.length ? `, lỗi: ${loi.join(', ')}` : ''}`)
  return { soNhom, soTin, loi }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { docEnv, che } = await import('./agent.mjs')
  const home = process.env.HOME
  let bimat = []
  const log = (s) => process.stderr.write(`${new Date().toISOString()} ${che(String(s), bimat)}\n`)
  try {
    const token = docEnv(join(home, '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN // token Bắp
    bimat = [token]
    if (!token) throw new Error('thiếu DISCORD_BOT_TOKEN của Bắp trong ~/.claude/channels/discord/.env')
    const ch = kenhQuet(JSON.parse(readFileSync(join(GOC, 'kenh', 'nhom-cv.json'), 'utf8')), docJson(join(GOC, 'agents', 'nho', 'quet-kenh.json'), {}))
    const { che_do: cheDo = 'thu', cuoi_ngay: cuoiNgay = [] } = docJson(join(GOC, 'agents', 'bap', 'nhac-viec.json'), {})
    try { (await import('./the-viec.mjs')).napTenGoi(readFileSync(join(GOC, 'agents', 'doi.md'), 'utf8')) } catch {}
    await nhac({ ch, api: taoApi(token), goc: join(home, 'Bots', 'agent-nho', 'quet'), cheDo, cuoiNgay: cuoiNgay.map((k) => k.id),
      ngay: process.argv.includes('--ngay'), log })
  } catch (e) {
    log(e?.message ?? String(e)); process.exit(1)
  }
}
