// admin/bo-may/cham-cong/upsert-anh-tre.test.mjs — upsert KHÔNG còn ghi cột "Gửi ảnh trễ" (Dũng chốt 2026-10-13:
// "ảnh trễ giữ nguyên xong không ghi vào nữa là được"). Dòng mới → ô cờ rỗng; sửa dòng cũ → không đụng ô cờ.
import test from 'node:test'
import assert from 'node:assert/strict'
const { upsert, schemaFor } = await import('./chamcong.mjs')

const schema = schemaFor('official') // flagCol0 = 8 → cột I (khối bắt đầu ở cột A)
// 22:00 ảnh, đăng 2026-10-13 04:36 VN → trễ ~6.6h: trước đây sẽ ra "⚠️ Trễ 6.6h".
const rec = { date: '12/10/2026', type: 'checkout', time: '22:00', month: 10, year: 2026, postMs: Date.parse('2026-10-12T21:36:00Z') }

// Chỉ những lời gọi upsert thật sự dùng (không có link ảnh → không gọi setEvidenceLink/ensureCols).
function gia(dateCol, bc) {
  const updates = []
  const sheets = { spreadsheets: {
    values: {
      get: async ({ range }) => ({ data: { values: range.endsWith('!1:1') ? [['Tháng 10']] : range.includes('3:A') ? dateCol.map((d) => [d]) : [bc] } }),
      update: async (p) => { updates.push(p) },
    },
    batchUpdate: async () => ({}),
  } }
  return { sheets, updates }
}

test('dòng mới (checkout): ô cờ ghi "" — không còn "⚠️ Trễ"', async () => {
  const { sheets, updates } = gia([], [])
  await upsert(sheets, 'S', 'An', 1, schema, rec, '')
  const tail = updates.find((u) => u.range === 'An!B3:I3').requestBody.values[0]
  assert.equal(tail.length, 8)
  assert.equal(tail.at(-1), '')
})

test('sửa dòng cũ có sẵn "⚠️ Trễ 22.6h" (checkout): không gửi lệnh ghi nào vào cột cờ', async () => {
  const { sheets, updates } = gia(['12/10/2026'], ['', '', '', '', '', '', '', '⚠️ Trễ 22.6h'])
  const r = await upsert(sheets, 'S', 'An', 1, schema, rec, '')
  assert.equal(r.action, 'update')
  assert.ok(updates.length >= 4) // giờ vào/ra, công thức, chi tiết, ghi chú vẫn được ghi
  assert.deepEqual(updates.filter((u) => /!I3(:|$)/.test(u.range)), [])
})
