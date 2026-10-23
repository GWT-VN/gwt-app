// bots/xet-duyet-chi-phi/mirror.mjs — đọc 4 tab sheet -> full-refresh cashbook_entry theo (fund,book).
//   node xet-duyet-chi-phi/mirror.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { google } from 'googleapis'
import { getAuthClient } from '../lib/google-auth.mjs'
import { rowToEntry } from './mirror-map.mjs'
import { sbDeleteCashbook, sbInsertCashbook } from './sb.mjs'

const DIR = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(DIR, '..')
function loadEnv() {
  try {
    for (const line of readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/i)
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim()
    }
  } catch {}
}
loadEnv()
const BOOKS = JSON.parse(readFileSync(path.join(DIR, 'channels.json'), 'utf8'))._books || {}
export const SOURCES = [
  { fund: 'trang', book: 'so_quy',   sheetId: BOOKS.trang.sheetId, tab: BOOKS.trang.tabs.default },
  { fund: 'hien',  book: 'tien_mat', sheetId: BOOKS.hien.sheetId,  tab: BOOKS.hien.tabs.tienmat },
  { fund: 'hien',  book: 'tam_ung',  sheetId: BOOKS.hien.sheetId,  tab: BOOKS.hien.tabs.tamung },
  // Quỹ tiền mặt Trang (2026-10-23). Thiếu trong config (lùi) → không mirror; tab chưa có/đọc lỗi → bỏ qua nguồn này, giữ bản chiếu cũ.
  ...(BOOKS.trang.tabs.tienmat ? [{ fund: 'trang', book: 'tien_mat', sheetId: BOOKS.trang.sheetId, tab: BOOKS.trang.tabs.tienmat, tuyChon: true }] : []),
]
// sheets/xoa/chen: test thay Google Sheets + Supabase.
export async function mirror({ sheets = google.sheets({ version: 'v4', auth: getAuthClient() }), xoa = sbDeleteCashbook, chen = sbInsertCashbook } = {}) {
  const summary = {}
  for (const s of SOURCES) {
    let res
    try {
      res = await sheets.spreadsheets.values.get({
        spreadsheetId: s.sheetId, range: `'${s.tab}'!A2:M`,
        valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'FORMATTED_STRING',
      })
    } catch (e) {
      if (!s.tuyChon) throw e
      summary[`${s.fund}/${s.book}`] = `bỏ qua: ${e?.message ?? e}`
      continue
    }
    const rows = res.data.values || []
    const entries = rows.map((row, i) => rowToEntry(row, { fund: s.fund, book: s.book, sheetRow: i + 2 })).filter(Boolean)
    await xoa(s.fund, s.book)
    await chen(entries)
    summary[`${s.fund}/${s.book}`] = entries.length
  }
  return { ok: true, summary }
}
// CLI khi chạy trực tiếp.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  mirror().then((r) => console.log(JSON.stringify(r, null, 2)))
    .catch((e) => { console.error('LỖI mirror: ' + (e?.message ?? e)); process.exit(1) })
}
