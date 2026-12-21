// node --test tests/so-chi.test.mjs : sổ chi của bộ chạy API (ngày theo giờ VN, cộng chênh lệch total_cost_usd).
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ngayVN, ngayMaiVN, chenhLech, congChi, docChi } from '../chay/api/so-chi.mjs'

test('ngayVN: 16:59Z còn hôm nay, 17:00Z đã sang ngày VN', () => {
  assert.equal(ngayVN(new Date('2026-11-19T16:59:59Z')), '2026-11-19')
  assert.equal(ngayVN(new Date('2026-11-19T17:00:00Z')), '2026-11-20')
})

test('ngayMaiVN: qua tháng, qua năm, theo giờ VN', () => {
  assert.equal(ngayMaiVN(new Date('2026-11-30T10:00:00Z')), '2026-12-01')
  assert.equal(ngayMaiVN(new Date('2026-12-31T16:30:00Z')), '2027-01-01')
  assert.equal(ngayMaiVN(new Date('2026-12-31T17:30:00Z')), '2027-01-02')
})

test('chenhLech: phiên resume trừ tổng lần trước; tổng tụt (phiên mới) → lấy cả tổng', () => {
  assert.equal(chenhLech(undefined, 0.3), 0.3)
  assert.ok(Math.abs(chenhLech(0.3, 0.45) - 0.15) < 1e-12)
  assert.equal(chenhLech(0.3, 0.1), 0.1)
  assert.equal(chenhLech(0.3, undefined), 0)
})

test('congChi: cộng dồn trong ngày, file logs/chi-<tên>-<ngày VN>.json, sang ngày mới tính lại', () => {
  const dir = mkdtempSync(join(tmpdir(), 'chi-'))
  const t1 = new Date('2026-11-19T03:00:00Z'), t2 = new Date('2026-11-19T17:30:00Z')
  assert.equal(docChi({ dir, ten: 'bo', now: t1 }), 0)
  congChi({ dir, ten: 'bo', delta: 0.2, now: t1 })
  assert.ok(Math.abs(congChi({ dir, ten: 'bo', delta: 0.15, now: t1 }) - 0.35) < 1e-12)
  const f = join(dir, 'chi-bo-2026-11-19.json')
  assert.ok(existsSync(f))
  const j = JSON.parse(readFileSync(f, 'utf8'))
  assert.equal(j.luot, 2)
  assert.ok(Math.abs(j.tong - 0.35) < 1e-12)
  assert.equal(docChi({ dir, ten: 'bo', now: t2 }), 0) // 00:30 ngày 20 giờ VN
  assert.equal(docChi({ dir, ten: 'nho', now: t1 }), 0)
})
