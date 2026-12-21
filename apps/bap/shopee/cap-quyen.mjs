#!/usr/bin/env node
// Cấp quyền shop GWT cho app Shopee của Bắp — CHẠY TRÊN MÀN HÌNH MAC MINI (cần trình duyệt + gõ key).
//   node shopee/cap-quyen.mjs
// Hỏi Partner ID, Partner Key (KHÔNG hiện khi gõ), ngày hết hạn key, redirect → in link → bạn đăng nhập shop GWT, bấm
// Đồng ý → dán lại URL trang Shopee chuyển về → đổi code lấy token, ghi ~/Bots/.secrets/shopee-bap.json (chmod 600),
// gọi get_shop_info để in tên shop. Chạy lại khi: gia hạn/đổi Partner Key, hoặc token chết (bản tin báo lỗi token).
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createInterface } from 'node:readline'
import { dungUrl } from './ky.mjs'
import { ghiBiMat, voiKhoa } from './token.mjs'
import { taoKhach, MAC_DINH } from './api.mjs'

const SHOP_GWT = '1254020613'

export function linkCapQuyen({ host = MAC_DINH.host, partnerId, partnerKey, redirect, ts = Math.floor(Date.now() / 1000) }) {
  return dungUrl({ host, path: '/api/v2/shop/auth_partner', partnerId, partnerKey, ts, query: { redirect } })
}

export function tachCodeTuUrl(s) {
  let u
  try { u = new URL(String(s).trim()) } catch { throw new Error('Không đọc được URL — dán nguyên địa chỉ trên thanh trình duyệt') }
  const code = u.searchParams.get('code'), shop_id = u.searchParams.get('shop_id')
  if (!code || !shop_id) throw new Error('URL thiếu code hoặc shop_id — bấm Đồng ý xong rồi mới copy địa chỉ')
  return { code, shop_id }
}

// Đổi code lấy token rồi MỚI ghi file, một lần, trong khoá (review 2026-10-05):
//   - đổi lỗi (code hết hạn/đã dùng, mạng) thì token ĐANG CHẠY không bị xoá;
//   - bản tin/MCP đang làm mới cùng lúc không ghi đè được file mới bằng token cũ.
//   - shop khác GWT thì dừng hẳn (spec: chỉ shop GWT), không lưu gì.
export async function capQuyen({ partner_id, partner_key, partner_key_het_han, code, shop_id, khach,
  biMatPath = MAC_DINH.biMatPath, lockPath = MAC_DINH.lockPath, now = () => Date.now() }) {
  if (String(shop_id) !== SHOP_GWT) throw new Error(`shop_id ${shop_id} KHÔNG phải shop GWT (${SHOP_GWT}) — đăng nhập đúng shop GWT rồi chạy lại`)
  const tk = await khach.goiVoi({ partner_id, partner_key, shop_id }, '/api/v2/auth/token/get',
    { body: { code, shop_id: Number(shop_id), partner_id: Number(partner_id) } })
  if (!tk?.access_token || !tk?.refresh_token) throw new Error('Shopee không trả token — code có thể đã dùng rồi, chạy lại từ đầu')
  const nowS = Math.floor(now() / 1000)
  const bm = { partner_id, partner_key, partner_key_het_han, shop_id: String(shop_id), access_token: tk.access_token,
    refresh_token: tk.refresh_token, access_het_han: nowS + (Number(tk.expire_in) || 14400), refresh_het_han: nowS + 30 * 86400 }
  mkdirSync(dirname(biMatPath), { recursive: true, mode: 0o700 })
  await voiKhoa(lockPath, async () => ghiBiMat(biMatPath, bm))
  return { shop_id: bm.shop_id }
}

function hoi(rl, cau, { an = false } = {}) {
  return new Promise((ok) => {
    if (an) { rl.stdoutMuted = true; process.stdout.write(cau) }
    rl.question(an ? '' : cau, (tl) => { if (an) { rl.stdoutMuted = false; process.stdout.write('\n') } ok(tl.trim()) })
  })
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // historySize 0: không thì bấm ↑ ở câu hỏi sau là hiện lại Partner Key vừa gõ ẩn (review 2026-10-05).
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true, historySize: 0 })
  rl._writeToOutput = function (s) { if (!rl.stdoutMuted) rl.output.write(s) }
  try {
    const partner_id = await hoi(rl, 'Partner ID (app "GWT Sales Tracking"): ')
    const partner_key = await hoi(rl, 'Live Partner Key (không hiện khi dán): ', { an: true })
    const partner_key_het_han = await hoi(rl, 'Ngày hết hạn Partner Key (YYYY-MM-DD, xem trên Shopee Console): ')
    const redirect = (await hoi(rl, 'Redirect URL đã khai trên app [https://www.gwt.vn]: ')) || 'https://www.gwt.vn'
    if (!/^\d+$/.test(partner_id) || !partner_key) throw new Error('Partner ID phải là số và Partner Key không được trống')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(partner_key_het_han)) throw new Error('Ngày hết hạn phải dạng YYYY-MM-DD')

    console.log('\n1) Mở link dưới, đăng nhập ĐÚNG shop GWT, bấm Đồng ý:\n\n' + linkCapQuyen({ partnerId: partner_id, partnerKey: partner_key, redirect }) + '\n')
    const { code, shop_id } = tachCodeTuUrl(await hoi(rl, '2) Dán NGUYÊN địa chỉ trang Shopee chuyển về rồi Enter:\n'))
    const khach = taoKhach()
    await capQuyen({ partner_id, partner_key, partner_key_het_han, code, shop_id, khach })
    const info = await khach.goi('/api/v2/shop/get_shop_info')
    console.log(`\n✅ Kết nối OK — shop: ${info.shop_name ?? info.response?.shop_name ?? '?'} (shop_id ${shop_id}). Token đã lưu.`)
    console.log('   Thử bản tin: node shopee/ban-tin.mjs --dry')
  } catch (e) {
    console.error('\n❌ ' + (e?.message ?? e)); process.exitCode = 1
  } finally { rl.close() }
}
