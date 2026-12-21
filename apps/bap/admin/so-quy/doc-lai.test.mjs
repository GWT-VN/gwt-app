// readBooks đọc 4 tab tuần tự; một lỗi tạm (429/5xx) ở một tab là hỏng CẢ báo cáo 20:30 → mỗi tab đọc lại 1 lần.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { docLai } from '../bo-may/xet-duyet-chi-phi/report.mjs'

const ngu = async () => {}
test('lỗi lần đầu, lần hai được → trả kết quả', async () => {
  let n = 0
  assert.equal(await docLai(async () => { if (++n === 1) throw new Error('503'); return 'ok' }, { ngu }), 'ok')
  assert.equal(n, 2)
})
test('lỗi cả hai lần → ném lỗi (không đổi thành sổ rỗng)', async () => {
  let n = 0
  await assert.rejects(docLai(async () => { n++; throw new Error('403') }, { ngu }), /403/)
  assert.equal(n, 2)
})
