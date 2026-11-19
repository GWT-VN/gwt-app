// tests/gateway.test.mjs — moGateway với WebSocket giả + đồng hồ giả (khuôn admin/chung/nghe-sua.test.mjs). Không mạng.
import test from 'node:test'
import assert from 'node:assert/strict'
import { moGateway } from '../thu-vien/gateway.mjs'

function moi(t, o = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] })
  const ws = [], dis = [], log = []
  class WS {
    constructor(url) { this.url = url; this.gui = []; ws.push(this) }
    send(s) { this.gui.push(JSON.parse(s)) }
    close() { this.dong = true }
    den(p) { this.onmessage({ data: JSON.stringify(p) }) }
  }
  const g = moGateway({ token: 'tok-gia', intents: 33281, onDispatch: (ten, d) => dis.push([ten, d]), WebSocket: WS, ngau: () => 0.5, log: (s) => log.push(s), ...o })
  t.after(() => g.dung())
  const hello = (i = 0) => ws[i].den({ op: 10, d: { heartbeat_interval: 1e9 } })
  const cho = async (ms) => { t.mock.timers.tick(ms); for (let i = 0; i < 5; i++) await Promise.resolve() }
  return { ws, dis, log, g, hello, cho }
}

test('identify gửi đúng intents truyền vào', (t) => {
  const { ws, hello } = moi(t)
  hello()
  assert.equal(ws[0].url, 'wss://gateway.discord.gg/?v=10&encoding=json')
  assert.equal(ws[0].gui[0].op, 2)
  assert.equal(ws[0].gui[0].d.intents, 33281)
  assert.equal(ws[0].gui[0].d.token, 'tok-gia')
})

test('MESSAGE_CREATE và READY → onDispatch(t, d)', (t) => {
  const { ws, dis, hello } = moi(t)
  hello()
  ws[0].den({ op: 0, t: 'READY', s: 1, d: { user: { id: '9' } } })
  ws[0].den({ op: 0, t: 'MESSAGE_CREATE', s: 2, d: { id: 'm' } })
  assert.deepEqual(dis, [['READY', { user: { id: '9' } }], ['MESSAGE_CREATE', { id: 'm' }]])
})

test('nhịp tim: gửi op 1 với seq mới nhất', async (t) => {
  const { ws, hello, cho } = moi(t)
  ws[0].den({ op: 10, d: { heartbeat_interval: 1000 } })
  await cho(500); assert.deepEqual(ws[0].gui[1], { op: 1, d: null })
  ws[0].den({ op: 11 }); ws[0].den({ op: 0, t: 'READY', s: 7, d: {} })
  await cho(1000); assert.deepEqual(ws[0].gui[2], { op: 1, d: 7 })
})

test('mất ACK → đóng + nối lại sau 5s, lần sau 10s', async (t) => {
  const { ws, cho } = moi(t)
  ws[0].den({ op: 10, d: { heartbeat_interval: 1000 } })
  await cho(500)   // nhịp 1, chưa ACK
  await cho(1000)  // nhịp 2 thấy chưa ACK → đóng
  assert.equal(ws[0].dong, true); assert.equal(ws.length, 1)
  await cho(4999); assert.equal(ws.length, 1)
  await cho(1); assert.equal(ws.length, 2)
  ws[1].den({ op: 10, d: { heartbeat_interval: 1000 } })
  await cho(500); await cho(1000)
  assert.equal(ws[1].dong, true)
  await cho(9999); assert.equal(ws.length, 2)
  await cho(1); assert.equal(ws.length, 3)
})

test('op 7 và op 9 → nối lại', async (t) => {
  const { ws, hello, cho } = moi(t)
  hello(); ws[0].den({ op: 7 })
  await cho(5000); assert.equal(ws.length, 2)
  ws[1].den({ op: 9, d: false })
  await cho(10_000); assert.equal(ws.length, 3)
})

test('kết nối sống > 5 phút rồi đứt → hạn chờ về 5s', async (t) => {
  const { ws, hello, cho } = moi(t)
  hello(); ws[0].onclose({ code: 1006 })
  await cho(5000); assert.equal(ws.length, 2)       // lần sau sẽ là 10s
  await cho(301_000)                                 // sống > 5 phút
  ws[1].onclose({ code: 1006 })
  await cho(4999); assert.equal(ws.length, 2)
  await cho(1); assert.equal(ws.length, 3)
})

test('đóng 4004 → không nối lại, log lỗi', async (t) => {
  const { ws, log, hello, cho } = moi(t)
  hello(); ws[0].onclose({ code: 4004 })
  await cho(600_000); assert.equal(ws.length, 1)
  assert.match(log.join('\n'), /4004/)
})

test('dung() → đóng và không nối lại nữa', async (t) => {
  const { ws, g, hello, cho } = moi(t)
  hello(); g.dung()
  assert.equal(ws[0].dong, true)
  ws[0].onclose?.({ code: 1006 })
  await cho(600_000); assert.equal(ws.length, 1)
})
