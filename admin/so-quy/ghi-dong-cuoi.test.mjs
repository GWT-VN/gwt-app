// Ghi sổ vào dòng NGAY DƯỚI dòng cuối có dữ liệu — không dùng values.append dò bảng (vụ bot Zalo 19/10/2026: dòng giữa sổ bị
// xoá trắng, append OVERWRITE ghi 5 khoản liền ĐÈ lên đúng dòng đó, mất 4 khoản đã ✅).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { commit } from '../bo-may/xet-duyet-chi-phi/books.mjs'

function giaSheets({ hang, rowCount = 1000 }) {
  const goi = []
  return {
    goi,
    spreadsheets: {
      get: async () => ({ data: { sheets: [{ properties: { sheetId: 7, title: 'Sổ tiền mặt', gridProperties: { rowCount } } }] } }),
      batchUpdate: async (x) => { goi.push(['luoi', x.requestBody.requests]) },
      values: {
        get: async (x) => { goi.push(['doc', x.range]); return { data: { values: hang } } },
        update: async (x) => { goi.push(['ghi', x.range, x.valueInputOption, x.requestBody.values]); return { data: {} } },
        append: async (x) => { goi.push(['append', x.range, x.requestBody.values.length]); return { data: {} } },
      },
    },
  }
}

test('ghi dưới dòng CUỐI có dữ liệu, bỏ qua dòng trống giữa sổ; _state vẫn append', async () => {
  const hang = Array.from({ length: 50 }, (_, i) => (i === 40 ? [] : ['x'])) // dòng 1..50, dòng 41 bị xoá trắng
  const sheets = giaSheets({ hang })
  await commit({ sheetId: 'S', tab: 'Sổ tiền mặt', rows: [['=ROW()-1', '21/10/2026', 'a']], msgIds: ['1'] }, { sheets, sep: ';' })
  assert.deepEqual(sheets.goi.find((g) => g[0] === 'doc'), ['doc', "'Sổ tiền mặt'!B:M"])
  const ghi = sheets.goi.find((g) => g[0] === 'ghi')
  assert.equal(ghi[1], "'Sổ tiền mặt'!A51")
  assert.equal(ghi[2], 'USER_ENTERED')
  assert.deepEqual(sheets.goi.filter((g) => g[0] === 'append').map((g) => g[1]), ['_state!A:D']) // sổ KHÔNG append
})

test('nhiều dòng một lần: ghi liền từ dòng kế tiếp', async () => {
  const sheets = giaSheets({ hang: [['h'], ['x'], ['x']] })
  await commit({ sheetId: 'S', tab: 'Sổ tiền mặt', rows: [['a'], ['b']], msgIds: [] }, { sheets, sep: ';' })
  assert.equal(sheets.goi.find((g) => g[0] === 'ghi')[1], "'Sổ tiền mặt'!A4")
  assert.equal(sheets.goi.filter((g) => g[0] === 'append').length, 0)
})

test('sổ chạm đáy lưới: nới thêm dòng trước khi ghi (values.update không tự nới như append)', async () => {
  const sheets = giaSheets({ hang: Array.from({ length: 1000 }, () => ['x']), rowCount: 1000 })
  await commit({ sheetId: 'S', tab: 'Sổ tiền mặt', rows: [['a']], msgIds: [] }, { sheets, sep: ';' })
  const luoi = sheets.goi.find((g) => g[0] === 'luoi')
  assert.ok(luoi, 'phải appendDimension')
  assert.equal(luoi[1][0].appendDimension.sheetId, 7)
  assert.ok(luoi[1][0].appendDimension.length >= 1)
  assert.ok(sheets.goi.indexOf(luoi) < sheets.goi.findIndex((g) => g[0] === 'ghi'))
})

// Công thức Tồn KHÔNG neo ô F2/G2 cố định (sự cố 2026-10-27): xoá dòng 2 của tab làm mọi "$F$2" thành #REF! → cả cột Tồn hỏng.
// INDEX($F:$F;2) luôn trỏ dòng 2 hiện tại dù dòng cũ bị xoá.
test('buildFundRow: Tồn = SUM(INDEX(F;2):INDEX(F;ROW())) — không có $F$2/$G$2', async () => {
  const { buildFundRow, localizeRows } = await import('../bo-may/xet-duyet-chi-phi/books.mjs')
  const [row] = localizeRows([buildFundRow({ loai: 'chi', ngay: '27/10/2026', amount: 1 })], ';')
  assert.equal(row[7], '=SUM(INDEX($F:$F;2):INDEX($F:$F;ROW()))-SUM(INDEX($G:$G;2):INDEX($G:$G;ROW()))')
  assert.doesNotMatch(row[7], /\$[FG]\$2/)
})
