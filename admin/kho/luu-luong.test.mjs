// Ước lưu lượng Supabase MỘT NGÀY của vòng theo-doi kho NX: cách cũ vs A+ (bộ đệm dấu vân tay).
// Chạy ĐÚNG code bộ đệm (bo-dem.mjs) với DB giả trả dữ liệu CỠ BẰNG dữ liệu thật đo trên prod 20/11/2026 (execute_sql, length(row::text)):
//   catalog 3 cột 24 KB (2 cột ~18 KB) · sổ NX 30 KB · chờ duyệt 27 KB · tồn 15 KB · serial 230 KB · đơn 60 ngày 22 KB · …
// Mỗi phản hồi cộng ~400 byte header. Ngày giả: 4.320 lượt (20 giây/lượt), vòng khởi động lại mỗi giờ (launchd --trong 3600),
// 30 lần dữ liệu đổi (tin kho mới / duyệt trên app — thực tế 7 ngày chỉ có 2 phút đổi), bot ghi 10 lần.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { taoBoDem, bocDb } from './bo-dem.mjs'

const KB = 1024, HEADER = 400
const CO_MD = { tenMa: 18, tenGoiDb: 1.4, daCoTrongSo: 3, choDuyetNX: 27, danhMuc: 24, tonNX: 15, nhatKyNX: 30 + 18, baoCao: 10, lichSuSua: 10, conChoDuyet: 0.1 }
const CO_APP = { dsSerial: 230, lichSu: 0.1 }
const DOC_MD = Object.keys(CO_MD), DOC_APP = Object.keys(CO_APP)

function dbGia(co, dem) {
  const s = { phien: 0 }
  const db = { dauVanTay: async () => { dem.b += 32 + HEADER; return `v${s.phien}` }, ghi: async () => { dem.b += HEADER; s.phien++ } }
  for (const [k, kb] of Object.entries(co)) db[k] = async () => { dem.b += kb * KB + HEADER; return [{ k, n: s.phien }] }
  return { db, s }
}

/** Một lượt không có tin mới (đúng thứ tự các lệnh đọc trong chay() + dongBoSheetCoAnh). */
async function luot(md, app) {
  await md.tenMa(); await md.tenGoiDb(); await md.daCoTrongSo(); await md.choDuyetNX()
  for (let i = 0; i < 5; i++) await md.conChoDuyet(`tin${i}`)            // 5 tin ⏳ đang chờ
  await md.danhMuc(); await md.tonNX(); await md.nhatKyNX(); await md.choDuyetNX(); await md.baoCao('2026-11'); await md.lichSuSua()
  await app.dsSerial(false); await app.lichSu(false)
}

async function motNgay({ aPlus }) {
  const dem = { b: 0 }, dir = mkdtempSync(join(tmpdir(), 'luu-luong-'))
  const MD = dbGia(CO_MD, dem), APP = dbGia(CO_APP, dem)
  let t = 0
  const LUOT = 4320, DOI = new Set([...Array(30)].map((_, i) => Math.floor((i + 0.5) * LUOT / 30))), GHI = new Set([...Array(10)].map((_, i) => Math.floor((i + 0.3) * LUOT / 10)))
  let md, app
  for (let i = 0; i < LUOT; i++) {
    if (i % 180 === 0) {                                                      // khởi động lại mỗi giờ: bộ đệm trong RAM mất, trên đĩa còn
      md = aPlus ? bocDb(MD.db, taoBoDem({ layDau: MD.db.dauVanTay, bayGio: () => t, tep: join(dir, 'md.bin') }), { doc: DOC_MD, ghi: ['ghi'] }) : MD.db
      app = aPlus ? bocDb(APP.db, taoBoDem({ layDau: APP.db.dauVanTay, bayGio: () => t, tep: join(dir, 'app.bin') }), { doc: DOC_APP, ghi: ['ghi'] }) : APP.db
    }
    if (DOI.has(i)) { MD.s.phien++; APP.s.phien++ }                            // ai đó sửa trên app / Sheet
    await luot(md, app)
    if (GHI.has(i)) await md.ghi()                                            // bot ghi tin kho mới
    t += 20e3
  }
  return dem.b / 1024 / 1024
}

test('một ngày: cách cũ ~1,7 GB; A+ dưới 15 MB (Masterdata + serial)', async () => {
  const cu = await motNgay({ aPlus: false }), moi = await motNgay({ aPlus: true })
  console.log(`  cách cũ: ${Math.round(cu)} MB/ngày · A+: ${moi.toFixed(1)} MB/ngày · giảm ${Math.round(cu / moi)} lần`)
  assert.ok(cu > 1500, `cách cũ ${cu} MB`)                                    // khớp ~2 GB/ngày trên dashboard Supabase
  assert.ok(moi < 15, `A+ ${moi} MB`)
})
