// io Google Sheets cho đồng bộ kho serial (shopee/kho-sheet.mjs). Nằm ở admin/ vì dùng googleapis + OAuth sẵn của Admin
// (khuôn admin/hang-tang/google.mjs: credential nạp trong tiến trình, không trả cho model). Ghi RAW: serial "0012", "1/2" giữ
// nguyên chữ, không bị Sheets đổi thành số/ngày. Một khoá chung (~/Bots/.khoa/kho-sheet) cho phiên bot và lệnh chạy tay.
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { google } from 'googleapis'
import { getAuthClient } from '../bo-may/lib/google-auth.mjs'
import { voiKhoa } from '../chung/khoa.mjs'

export function taoSheetIo(sheetId) {
  const admin = dirname(dirname(fileURLToPath(import.meta.url)))
  for (const [key, name] of [['GOOGLE_OAUTH_CREDENTIALS_JSON', 'credentials.json'], ['GOOGLE_OAUTH_TOKEN_JSON', 'token.json']]) {
    const p = join(admin, 'bo-may', name)
    if (!process.env[key] && existsSync(p)) process.env[key] = readFileSync(p, 'utf8')
  }
  const api = google.sheets({ version: 'v4', auth: getAuthClient() })
  const o = { timeout: 30000, retry: false }
  return {
    khoa: (fn) => voiKhoa(join(homedir(), 'Bots', '.khoa', 'kho-sheet'), fn, { choMs: 60000 }),
    dsTab: async () => (await api.spreadsheets.get({ spreadsheetId: sheetId, fields: 'sheets(properties(title))' }, o)).data.sheets.map((s) => s.properties.title),
    taoTab: async (ten) => { await api.spreadsheets.batchUpdate({ spreadsheetId: sheetId, requestBody: { requests: [{ addSheet: { properties: { title: ten } } }] } }, o) },
    doc: async (range) => (await api.spreadsheets.values.get({ spreadsheetId: sheetId, range, valueRenderOption: 'FORMATTED_VALUE' }, o)).data.values ?? [],
    ghiNhieu: async (data) => { await api.spreadsheets.values.batchUpdate({ spreadsheetId: sheetId, requestBody: { valueInputOption: 'RAW', data } }, o) },
    xoa: async (range) => { await api.spreadsheets.values.clear({ spreadsheetId: sheetId, range }, o) },
  }
}
