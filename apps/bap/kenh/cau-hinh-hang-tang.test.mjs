import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {capNhatNhanTin} from './cau-hinh-hang-tang.mjs'

test('existing gift channel receives reports without mentions and preserves every other access rule',()=>{
  const p=join(mkdtempSync(join(tmpdir(),'gift-access-')),'access.json')
  const before={groups:{'1491298082510475264':{requireMention:true,allowFrom:['1600000000000000001']},'1600000000000000002':{requireMention:true,allowFrom:[]}},dmPolicy:'allowlist',allowFrom:[],pending:{}}
  writeFileSync(p,JSON.stringify(before))
  capNhatNhanTin(p)
  const after=JSON.parse(readFileSync(p,'utf8'))
  assert.equal(after.groups['1491298082510475264'].requireMention,false)
  before.groups['1491298082510475264'].requireMention=false
  assert.deepEqual(after,before)
  capNhatNhanTin(p)
  assert.deepEqual(JSON.parse(readFileSync(p,'utf8')),before)
})
