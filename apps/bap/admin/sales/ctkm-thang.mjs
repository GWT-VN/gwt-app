// Khuyến mãi theo tháng của bot Pancake + Bắp (Masterdata chatbot.promotions). Dũng chốt 29/12/2026: không ai báo đổi thì GIỮ như tháng
// trước; gần cuối tháng hỏi trong nhóm xem có đổi gì không. Bot chỉ đọc dòng của tháng hiện tại — thiếu dòng là báo giá niêm yết, không quà.
//   node admin/sales/ctkm-thang.mjs [--dry]      launchd com.gwt.bap.ton gọi 8:00 mỗi ngày (mac/chay-dinh-ky.sh ton), tự lọc ngày:
//     còn 3 ngày hết tháng → hỏi trong #training-sales-và-cskh · ngày cuối tháng → chép sang tháng sau (mã nào tháng sau đã nhập thì giữ nguyên)
//     tháng này chưa có dòng nào (máy tắt đúng ngày cuối) → chép bù từ tháng trước
//   --dry: in tin nhắc + số dòng sẽ chép nếu hôm nay là ngày cuối tháng; không gửi, không ghi.
// CHỈ thêm dòng mới, không sửa / xoá dòng đang có. Lỗi → nhắn riêng Dũng, thoát mã 1.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const KENH = '1484057657043189860' // #training-sales-và-cskh — nơi chị Trang báo đổi CTKM
export const TAG = ['1479777814046834750', '1199368921485164674'] // chị Trang (quyết CTKM), Dũng (sửa bot)
const HOI_TRUOC = 3

const dauThang = (nam, thang0) => new Date(Date.UTC(nam, thang0, 1)).toISOString().slice(0, 10)
const tien = (n) => `${Number(n).toLocaleString('vi-VN')}đ`
/** "Combo …; 1. 02 bình gas (2.400.000đ); 2. … — voucher…" → "02 bình gas, …" */
const gonQua = (s) => String(s).split(/;\s*\d+\.\s*/).slice(1).map((x) => x.split(' — ')[0].replace(/\s*\([\d.]+đ\)/g, '').trim()).join(', ')

export function vietNhac(ds, ten, thangSau) {
  const [nam, th] = thangSau.split('-').map(Number)
  const laLoi = (r) => /^bộ lọc/i.test(ten.get(r.internal_code) ?? '')
  const gon = (r) => (ten.get(r.internal_code) ?? r.internal_code).replace(/^(Máy|Hệ thống) lọc nước GE /, '')
  const may = ds.filter((r) => !laLoi(r)).map((r) => `• **${gon(r)}**: ${tien(r.gia_sau_km)}${r.pct_giam ? ` (giảm ${Number(r.pct_giam)}%)` : ''} · `
    + (r.qua_mo_ta ? `quà ${tien(r.qua_gia_tri)}: ${gonQua(r.qua_mo_ta)}` : 'không quà'))
  const pt = ds.filter(laLoi).map((r) => Number(r.pct_giam)), min = Math.min(...pt), max = Math.max(...pt)
  const dau = [`🎁 **CTKM tháng ${th}/${nam} có đổi gì không?** ${TAG.map((id) => `<@${id}>`).join(' ')}`,
    'Tới hết tháng không ai báo thì giữ nguyên như dưới đây. Có đổi thì trả lời tin này: máy nào, giá, quà.']
  const cuoi = pt.length ? [`• **${pt.length} mã lõi lọc**: giảm ${min === max ? min : `${min}–${max}`}%`] : []
  let n = may.length
  const dung = () => [...dau, ...may.slice(0, n), ...(n < may.length ? [`… và ${may.length - n} máy nữa`] : []), ...cuoi].join('\n')
  while (dung().length > 2000 && n > 0) n--
  return dung()
}

/** `homNay` = YYYY-MM-DD giờ VN. db: { doc(thang), chep(dongs) → số dòng mới, ten() → Map mã→tên }. */
export async function chayCtkm({ db, gui, homNay }) {
  const [nam, th, ngay] = homNay.split('-').map(Number)
  const nay = dauThang(nam, th - 1), sau = dauThang(nam, th), conLai = new Date(Date.UTC(nam, th, 0)).getUTCDate() - ngay
  const sang = (ds, thang) => ds.map(({ id, created_at, updated_at, ...r }) => ({ ...r, thang }))
  let chep = 0, ds = await db.doc(nay)
  if (!ds.length) {
    const truoc = await db.doc(dauThang(nam, th - 2))
    if (!truoc.length) throw new Error(`Masterdata không có dòng khuyến mãi nào cho ${nay} và tháng trước đó`)
    chep += await db.chep(sang(truoc, nay)); ds = sang(truoc, nay)
  }
  if (conLai === 0) chep += await db.chep(sang(ds, sau))
  const nhac = conLai === HOI_TRUOC
  if (nhac) await gui(vietNhac(ds, await db.ten(), sau))
  return { chep, nhac }
}

/** REST Masterdata bằng khoá admin.env (khuôn dbHcm, admin/kho/hcm-chay.mjs). */
function dbThat(e) {
  if (!e.SUPABASE_URL?.includes('qynpywysgltspmgnhhga') || !e.SUPABASE_SERVICE_ROLE_KEY) throw new Error('Thiếu SUPABASE_URL/KEY (Masterdata) trong admin.env')
  const goi = async (path, init = {}) => {
    const r = await fetch(`${e.SUPABASE_URL}/rest/v1/${path}`, { ...init, signal: AbortSignal.timeout(20_000),
      headers: { apikey: e.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${e.SUPABASE_SERVICE_ROLE_KEY}`, 'Content-Type': 'application/json', ...init.headers } })
    if (!r.ok) throw new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`)
    return r.json()
  }
  return {
    doc: (thang) => goi(`promotions?thang=eq.${thang}&select=*&order=internal_code`, { headers: { 'Accept-Profile': 'chatbot' } }),
    chep: async (dongs) => (await goi('promotions?on_conflict=internal_code,kenh,thang&select=internal_code', { method: 'POST', body: JSON.stringify(dongs),
      headers: { 'Content-Profile': 'chatbot', Prefer: 'resolution=ignore-duplicates,return=representation' } })).length,
    ten: async () => new Map((await goi(`catalog_item?select=${encodeURIComponent('"Mã nội bộ","Tên ngắn gọn (đề xuất)"')}`)).map((x) => [x['Mã nội bộ'], x['Tên ngắn gọn (đề xuất)']])),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dry = process.argv.includes('--dry')
  const env = (f) => Object.fromEntries([...readFileSync(f, 'utf8').matchAll(/^([A-Z_]+)=(.*)$/gm)].map((m) => [m[1], m[2].trim().replace(/^"|"$/g, '')]))
  let admin = {}, token
  try {
    admin = env(join(homedir(), 'Bots', '.secrets', 'admin.env')); token = env(join(homedir(), '.claude', 'channels', 'discord', '.env')).DISCORD_BOT_TOKEN
    const { guiKenh } = await import('./bao-don.mjs')
    const db = dbThat(admin), homNay = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
    if (dry) {
      const [nam, th] = homNay.split('-').map(Number), sau = dauThang(nam, th)
      const [ds, co, ten] = await Promise.all([db.doc(dauThang(nam, th - 1)), db.doc(sau), db.ten()])
      const da = new Set(co.map((r) => `${r.internal_code}|${r.kenh}`))
      console.log(`${vietNhac(ds, ten, sau)}\n---\n${ds.length} dòng tháng này; tháng sau đã có ${co.length}, sẽ chép ${ds.filter((r) => !da.has(`${r.internal_code}|${r.kenh}`)).length}`)
    } else {
      const r = await chayCtkm({ db, homNay, gui: (t) => guiKenh(token, KENH, t, TAG) })
      console.log(`${homNay} ctkm chep=${r.chep} nhac=${r.nhac}`)
    }
  } catch (e) {
    console.error(`ctkm lỗi: ${e?.message ?? e}`); process.exitCode = 1
    if (!dry) await (await import('../chung/dm.mjs')).dmDung(`⚠️ Chưa chép / nhắc được CTKM tháng: ${String(e?.message ?? e).slice(0, 300)}`, { env: { DISCORD_BOT_TOKEN: token, DUNG_USER_ID: admin.DUNG_USER_ID } })
  }
}
