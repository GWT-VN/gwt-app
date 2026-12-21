// node --test tro-ly/db.test.mjs : cấu hình pool của db.mjs + chống sập khi kết nối RẢNH bị đứt. Không mạng, không DB:
// pg.Pool thật chỉ mở kết nối ở truy vấn đầu tiên, mà ở đây không bao giờ gọi truy vấn.
import test from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import { taoDb } from './db.mjs'

const MAT_KHAU = 'MAT-KHAU-KHONG-DUOC-LO'
const URL_GIA = `postgresql://assistant_worker:${MAT_KHAU}@db.example.test:6543/postgres?sslmode=require`

// Bắt chữ ghi ra stderr cho tới khi gọi tra() (luôn gọi trong finally để không nuốt lỗi của test).
function batStderr() {
  const goc = process.stderr.write, dong = []
  process.stderr.write = (s) => { dong.push(String(s)); return true }
  return { dong, tra: () => { process.stderr.write = goc } }
}

// Dựng db với pg.Pool THẬT (lớp con chỉ để bắt lấy thể hiện) → đọc được option pg-pool thật giữ và phát sự kiện thật trên pool.
function dungDb() {
  const lay = {}
  class PoolBat extends pg.Pool { constructor(o) { super(o); lay.pool = this } }
  const bat = batStderr() // taoDb ghi cảnh báo thiếu file CA vào stderr trên máy dev — nuốt cho khỏi ồn
  try { lay.db = taoDb({ url: URL_GIA, Pool: PoolBat }) } finally { bat.tra() }
  return lay
}

test('Pool dựng với giới hạn thời gian + keepAlive (TCP nửa mở không được treo vòng nhận việc mãi)', async () => {
  const { db, pool } = dungDb()
  try {
    const o = pool.options
    assert.equal(o.query_timeout, 20_000, 'không có thì claimJobs treo mãi khi TCP nửa mở, trong lúc heartbeat vẫn báo "sống"')
    assert.equal(o.keepAlive, true)
    assert.equal(o.statement_timeout, 15_000, 'giữ rào phía máy chủ; query_timeout (phía client) phải lớn hơn để là chốt chặn sau')
    assert.ok(o.query_timeout > o.statement_timeout)
    assert.equal(o.max, 3); assert.equal(o.connectionTimeoutMillis, 10_000)
    assert.equal(o.connectionString, `postgresql://assistant_worker:${MAT_KHAU}@db.example.test:6543/postgres`, 'bỏ sslmode để pg không ghi đè cấu hình ssl')
    assert.equal(typeof o.ssl?.rejectUnauthorized, 'boolean')
  } finally { await db.end() }
})

test('kết nối RẢNH bị đứt → pool phát "error" mà KHÔNG ném (không sập worker); chỉ ghi 1 dòng stderr, không lộ chuỗi kết nối', async () => {
  const { db, pool } = dungDb()
  const bat = batStderr()
  try {
    const loi = Object.assign(new Error('Connection terminated unexpectedly\ndòng thứ hai của thông báo'), { code: 'ECONNRESET' })
    // pg-pool phát kèm client (pool.emit('error', err, client)); client giữ chuỗi kết nối + mật khẩu → dòng log không được in nó.
    const khach = { connectionParameters: { connectionString: URL_GIA, password: MAT_KHAU } }
    assert.doesNotThrow(() => pool.emit('error', loi, khach))
    const dong = bat.dong.join('').split('\n').filter(Boolean)
    assert.equal(dong.length, 1, 'đúng 1 dòng')
    assert.match(dong[0], /^\[tro-ly\] /); assert.match(dong[0], /ECONNRESET/); assert.match(dong[0], /Connection terminated unexpectedly/)
    assert.ok(!dong[0].includes(MAT_KHAU) && !dong[0].includes('postgresql://'), 'không lộ chuỗi kết nối / mật khẩu')
  } finally { bat.tra(); await db.end() }
})
