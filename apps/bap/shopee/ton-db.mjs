#!/usr/bin/env node
// Ghi ẢNH TỒN Shopee vào Masterdata cho chatbot GWT-ERP (đã chốt 2026-10-23): nháp Pancake trả lời khách "còn / hết hàng" khi chưa
// có kho chuẩn. launchd com.gwt.bap.tondb mỗi 15 phút (mac/cai-launchd.sh).
//   node shopee/ton-db.mjs [--dry]     --dry: chỉ đọc Shopee, in số dòng sẽ ghi, KHÔNG ghi DB
// CHỈ ĐỌC Shopee (danhSachSanPham — không gọi hàm ghi* nào). Ghi DB qua `sales.ghi_ton_shopee(jsonb)` bằng role
// `shopee_stock_writer` (CHỈ EXECUTE hàm đó — rào ở DB, migration GWT-Masterdata 20261023074949). Hàm thay TRỌN ảnh (xoá dòng
// không có trong ảnh) → chỉ ghi khi đọc ĐỦ: danhSachSanPham ném ở bất kỳ lời gọi nào thì không ghi gì.
// Chuỗi kết nối: ~/Bots/.secrets/shopee-ton.env (SHOPEE_TON_DB_URL). Lỗi chỉ ghi log (logs/com.gwt.bap.tondb.log), không báo Discord.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { taoKhach } from './api.mjs'
import { cauHinhSsl } from './tri-thuc.mjs'

const FILE_ENV = join(homedir(), 'Bots', '.secrets', 'shopee-ton.env')
// Lỗi có thể mang token Shopee / chuỗi kết nối → che trước khi in (khuôn `che` của dinh-ky.mjs).
const che = (e) => String(e?.message ?? e).replace(/(access_token|refresh_token|sign|partner_key)=[^&\s]+/gi, '$1=***')
  .replace(/postgres(ql)?:\/\/[^\s]+/gi, 'postgres://***').replace(/\s+/g, ' ').slice(0, 300)

/** Sản phẩm đã chuẩn (api.mjs chuanSanPham) → dòng của sales.ghi_ton_shopee: mỗi phân loại một dòng, không phân loại = model_id 0. */
export function dungAnhTon(dsSp) {
  return dsSp.flatMap((p) => p.phan_loai.map((x) => ({
    item_id: Number(p.item_id),
    model_id: Number(x.model_id || 0),
    item_name: p.ten || '?',
    model_name: x.model_id ? (x.ten || null) : null,
    item_sku: p.sku || null,
    model_sku: x.model_id ? (x.sku || null) : null,
    item_status: p.trang_thai || 'NORMAL',
    stock: Math.max(0, Number(x.ton) || 0),
  })))
}

/** Một lượt: đọc đủ Shopee → dựng ảnh → ghi (hoặc chỉ in khi dry). `ghi(rows)` trả số dòng DB đã ghi. */
export async function chay({ khach, ghi, dry = false, log = (o) => console.log(JSON.stringify(o)) }) {
  const batDau = Date.now()
  const rows = dungAnhTon(await khach.danhSachSanPham())
  if (!rows.length) { log({ viec: 'bo_qua', ly_do: 'Shopee trả 0 sản phẩm — không ghi (giữ ảnh cũ)' }); return 0 }
  if (dry) { log({ viec: 'dry', so_dong: rows.length, dang_ban: rows.filter((r) => r.item_status === 'NORMAL').length }); return rows.length }
  const so = await ghi(rows)
  log({ viec: 'da_ghi', so_dong: so, ms: Date.now() - batDau })
  return so
}

function docUrl() {
  const url = /^SHOPEE_TON_DB_URL=(.+)$/m.exec(readFileSync(FILE_ENV, 'utf8'))?.[1]?.trim()
  if (!url) throw new Error('thiếu SHOPEE_TON_DB_URL trong ~/Bots/.secrets/shopee-ton.env')
  return url
}

async function ghiThat(rows) {
  const { default: pg } = await import('pg')
  const { ssl, canhBao } = cauHinhSsl()
  if (canhBao) process.stderr.write(`[ton-db] ${canhBao}\n`)
  // URL có sslmode thì pg ghi đè cấu hình ssl → bỏ tham số đó (khuôn tro-ly/db.mjs). 20 s > statement_timeout 15 s của role.
  const client = new pg.Client({ connectionString: docUrl().replace(/[?&]sslmode=[^&]*/g, ''), statement_timeout: 15_000,
    query_timeout: 20_000, connectionTimeoutMillis: 10_000, ssl })
  await client.connect()
  try {
    return (await client.query('select sales.ghi_ton_shopee($1::jsonb) as so', [JSON.stringify(rows)])).rows[0]?.so ?? 0
  } finally { await client.end().catch(() => {}) }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const dry = process.argv.includes('--dry')
  chay({ khach: taoKhach(), ghi: ghiThat, dry }).catch((e) => {
    console.log(JSON.stringify({ viec: 'loi', loi: che(e), luc: new Date().toISOString() }))
    process.exit(1)
  })
}
