// Lời nhắc / trả lời của bot sổ quỹ kèm link sổ của đúng kênh (Hiệp chốt 12/11/2026).
import test from 'node:test'
import assert from 'node:assert/strict'
process.env.DISCORD_BOT_TOKEN ||= 'gia'
const { kemSoQuy } = await import('../bo-may/xet-duyet-chi-phi/scanner.mjs')

const HIEN = 'https://docs.google.com/spreadsheets/d/1voWwLTu0rRnCrbbgUikf_kX48ic1f053oijrKEMbJpk/edit'
const TRANG = 'https://docs.google.com/spreadsheets/d/1cQVJYbYRdDTGBydLhODBit6XIvYrQtWs4uGr8SwBl0U/edit'

test('kemSoQuy: kênh sổ chi / thu chị Hiền → link Sổ quỹ chị Hiền ở dòng cuối', () => {
  assert.equal(kemSoQuy('1524362634768547851', '⚠️ x'), `⚠️ x\n📊 [Mở Sổ quỹ chị Hiền](<${HIEN}>)`)
  assert.equal(kemSoQuy('1524362785373552660', 'y').split('\n').at(-1), `📊 [Mở Sổ quỹ chị Hiền](<${HIEN}>)`)
})

test('kemSoQuy: kênh chị Trang → link Sổ quỹ chị Trang', () => {
  assert.equal(kemSoQuy('1524362923881791509', 'z'), `z\n📊 [Mở Sổ quỹ chị Trang](<${TRANG}>)`)
})

test('kemSoQuy: kênh không phải sổ quỹ / tin đã có link → giữ nguyên', () => {
  assert.equal(kemSoQuy('123', 'z'), 'z')
  const co = kemSoQuy('1524362923881791509', 'z')
  assert.equal(kemSoQuy('1524362923881791509', co), co)
})
