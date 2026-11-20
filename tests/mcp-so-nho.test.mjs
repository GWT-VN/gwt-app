import { test } from 'node:test'
import assert from 'node:assert/strict'
import { timKenh, locViec } from '../chay/api/mcp-so-nho.mjs'

const DS = [{ id: '10', ten: 'sales-poe' }, { id: '11', ten: 'sales-pou' }, { id: '20', ten: 'lắp-đặt-poe' }]

test('timKenh: tên có/không dấu, có #, có dấu cách, id; không có → null', () => {
  assert.equal(timKenh(DS, '#sales-poe').id, '10')
  assert.equal(timKenh(DS, 'lap dat poe').id, '20')
  assert.equal(timKenh(DS, '11').id, '11')
  assert.equal(timKenh(DS, 'kho-eton'), null)
  assert.equal(timKenh(DS, ''), null)
})

test('locViec: lọc theo người (tên không dấu hoặc id), quá hạn; có link', () => {
  const sos = [{ kenh: DS[0], so: { viec: [
    { id: 'v1', ai: 'Sơn', ai_ids: ['111'], viec: 'giao máy', han: '2026-11-19', tin: '10/5' },
    { id: 'v2', ai: 'Hiền', viec: 'gọi khách', han: '2026-11-25' }] } }]
  const o = { homNay: '2026-11-20', guild: '1' }
  assert.equal(locViec(sos, o).length, 2)
  assert.deepEqual(locViec(sos, { ...o, nguoi: 'son' }).length, 1)
  assert.equal(locViec(sos, { ...o, nguoi: '@111' }).length, 1)
  const q = locViec(sos, { ...o, quaHan: true })
  assert.equal(q.length, 1)
  assert.match(q[0], /#sales-poe · \[v1\] Sơn · giao máy · hạn 2026-11-19 · ⚠️ QUÁ HẠN · https:\/\/discord\.com\/channels\/1\/10\/5/)
})
