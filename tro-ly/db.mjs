// Kết nối Masterdata bằng role assistant_worker (CHỈ EXECUTE 6 hàm assistant.* — rào ở DB, plan Task 1).
// Tên hàm JS = tên hàm SQL. Chuỗi kết nối: ~/Bots/.secrets/tro-ly-worker.env (TRO_LY_DB_URL) — ngoài tầm đọc mọi phiên Claude.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import pg from 'pg'
import { cauHinhSsl } from '../shopee/tri-thuc.mjs'

export function docUrl() {
  const env = readFileSync(join(homedir(), 'Bots', '.secrets', 'tro-ly-worker.env'), 'utf8')
  const url = /^TRO_LY_DB_URL=(.+)$/m.exec(env)?.[1]?.trim()
  if (!url) throw new Error('thiếu TRO_LY_DB_URL trong ~/Bots/.secrets/tro-ly-worker.env')
  return url
}

export function taoDb({ url = docUrl() } = {}) {
  const { ssl, canhBao } = cauHinhSsl()
  if (canhBao) process.stderr.write(`[tro-ly] ${canhBao}\n`)
  // URL có sslmode thì pg ghi đè cấu hình ssl → bỏ tham số đó (khuôn truyVanThat của shopee/tri-thuc.mjs).
  const pool = new pg.Pool({ connectionString: url.replace(/[?&]sslmode=[^&]*/g, ''), max: 3, statement_timeout: 15_000,
    connectionTimeoutMillis: 10_000, ssl })
  const q = async (sql, ts) => (await pool.query(sql, ts)).rows
  return {
    claimJobs: (n) => q('select * from assistant.claim_jobs($1)', [n]),
    writeReply: async (replyId, content, status, error) =>
      (await q('select assistant.write_reply($1, $2, $3, $4) as ok', [replyId, content, status, error]))[0]?.ok === true,
    setSession: (conversationId, sessionId) => q('select assistant.set_session($1, $2)', [conversationId, sessionId]),
    attachFile: async (replyId, name, mime, data) =>
      (await q('select assistant.attach_file($1, $2, $3, $4) as id', [replyId, name, mime, data]))[0]?.id,
    heartbeat: (version) => q('select assistant.heartbeat($1)', [version]),
    releaseStuck: async (minutes) => (await q('select assistant.release_stuck($1) as n', [minutes]))[0]?.n ?? 0,
    end: () => pool.end(),
  }
}
