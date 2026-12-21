// Dùng chung cho test kho (KHÔNG phải file test): DB PGlite với migration thật + Google Sheets giả theo ngữ nghĩa vùng A1.
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const sql = (f) => readFileSync(new URL(`../db/kho-serial/${f}`, import.meta.url), 'utf8')
export const KHO = '111111111111111111', KIEM = '222222222222222222', QT = '333333333333333333', LA = '444444444444444444'

export async function dbMoi({ cheDo = 'bat_buoc' } = {}) {
  const db = new PGlite()
  await db.exec(sql('test-co-so.sql'))
  await db.exec(sql('migration.sql'))
  await db.exec(`
    insert into catalog_item values ('CTD50NG','Máy lọc nước GE CTD50','POU'),('CTS10NW','Máy lọc nước GE CTS10 (Trắng)','POU'),
                                    ('LX-PP-003','Lõi PP','Filter');
    insert into wh_vai values ('${KHO}','Thủ kho',array['kho']),('${KIEM}','Chị Hiền',array['kiem_ke']),('${QT}','Anh Dũng',array['quan_tri']);
    ${cheDo ? `insert into wh_ma_serial (internal_code, che_do) values ('CTD50NG','${cheDo}'),('CTS10NW','${cheDo}');` : ''}`)
  return db
}

// ---- Google Sheets giả: bang = { 'Tên tab': [[...], ...] } (dòng 1 = chỉ số 0). hong(n, khi) cấy lỗi n lần cho thao tác khi.
const cot = (s) => [...s].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1
function giaiVung(range) {
  const m = /^'((?:[^']|'')+)'!([A-Z]+)(\d+)(?::([A-Z]+)(\d+)?)?$/.exec(range)
  if (!m) throw new Error(`vùng lạ ${range}`)
  return { tab: m[1].replaceAll("''", "'"), c1: cot(m[2]), r1: Number(m[3]) - 1, c2: m[4] ? cot(m[4]) : cot(m[2]), r2: m[5] ? Number(m[5]) - 1 : m[4] ? null : Number(m[3]) - 1 }
}
export function sheetGia(bang = {}) {
  const loi = { ghiNhieu: 0, doc: 0, xoa: 0, dsTab: 0 }
  const no = (k) => { if (loi[k] > 0) { loi[k]--; throw new Error('Sheets 503 (giả lập)') } }
  const luoi = (t) => { if (!(t in bang)) throw new Error(`Unable to parse range: ${t}`); return bang[t] }
  return {
    bang, hong: (soLan, khi = 'ghiNhieu') => { loi[khi] = soLan },
    dsTab: async () => { no('dsTab'); return Object.keys(bang) },
    taoTab: async (ten) => { bang[ten] = [] },
    doc: async (range) => {
      no('doc')
      const v = giaiVung(range), g = luoi(v.tab), het = v.r2 ?? g.length - 1, out = []
      for (let r = v.r1; r <= het; r++) out.push(Array.from({ length: v.c2 - v.c1 + 1 }, (_, i) => g[r]?.[v.c1 + i] ?? ''))
      while (out.length && out.at(-1).every((x) => x === '')) out.pop()
      return out.map((r) => { const x = [...r]; while (x.length && x.at(-1) === '') x.pop(); return x })
    },
    ghiNhieu: async (data) => {
      no('ghiNhieu')
      for (const { range, values } of data) {
        const v = giaiVung(range), g = luoi(v.tab)
        values.forEach((row, i) => { g[v.r1 + i] ??= []; row.forEach((x, j) => { g[v.r1 + i][v.c1 + j] = x }) })
      }
    },
    xoa: async (range) => {
      no('xoa')
      const v = giaiVung(range), g = luoi(v.tab)
      for (let r = v.r1; r < g.length; r++) if (g[r]) for (let c = v.c1; c <= v.c2; c++) g[r][c] = ''
    },
  }
}
// Đếm dòng có dữ liệu ở cột A từ dòng 2 (dòng thật trên Sheet).
export const soDong = (bang, tab) => (bang[tab] ?? []).slice(1).filter((r) => r?.[0]).length
