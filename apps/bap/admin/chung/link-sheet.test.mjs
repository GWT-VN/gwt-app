// admin/chung/link-sheet.test.mjs — dòng "mở Sheet" gắn cuối mọi tin bot (Hiệp chốt 12/11/2026).
import test from 'node:test'
import assert from 'node:assert/strict'
import { urlSheet, dongSheet, SHEET } from './link-sheet.mjs'

test('urlSheet: có gid → nhảy thẳng tab; không gid → mở file', () => {
  assert.equal(urlSheet('abc'), 'https://docs.google.com/spreadsheets/d/abc/edit')
  assert.equal(urlSheet('abc', 0), 'https://docs.google.com/spreadsheets/d/abc/edit#gid=0')
  assert.equal(urlSheet('abc', 457279497), 'https://docs.google.com/spreadsheets/d/abc/edit#gid=457279497')
})

test('dongSheet: một dòng Discord, link trong <> để không bung khung xem trước', () => {
  assert.equal(dongSheet('Sheet Sales', 'abc', 5), '📊 [Mở Sheet Sales](<https://docs.google.com/spreadsheets/d/abc/edit#gid=5>)')
  assert.equal(dongSheet('Sổ quỹ chị Hiền', 'x'), '📊 [Mở Sổ quỹ chị Hiền](<https://docs.google.com/spreadsheets/d/x/edit>)')
})

test('dongSheet: thiếu id → chuỗi rỗng (không in link hỏng)', () => {
  assert.equal(dongSheet('Sheet Sales', ''), '')
  assert.equal(dongSheet('Sheet Sales', null), '')
})

test('SHEET: có Sheet Sales', () => {
  assert.equal(SHEET.SALES, '1Ih-aXvN2nmqQ5LjNBmhQ4BQ4H3MzQ9qS57263yL2Hpk')
})
