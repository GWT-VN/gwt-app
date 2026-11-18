import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..')

test('khong_con_duong_dan_cung_ngoai_docs', () => {
  let hits = ''
  try {
    hits = execSync("git grep -n 'Bots/gwt-discord-bot' -- . ':!docs' ':!tests/khong-duong-dan-cung.test.mjs'", { encoding: 'utf8', cwd: GOC }).trim()
  } catch (e) {
    if (e.status !== 1) throw e // git grep thoát 1 khi không có kết quả
  }
  assert.equal(hits, '')
})
