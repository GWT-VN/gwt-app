// node --test shopee/chat-khach.test.mjs : khách chờ trả lời trên Shopee — đếm + thời gian chờ, KHÔNG tên/nội dung khách; báo 1 lần.
import test from 'node:test'
import assert from 'node:assert/strict'
import { docChatCho, vietChatCho, canhBaoChat } from './chat-khach.mjs'

const NOW = Date.UTC(2026, 9, 10, 5, 0), SHOP = 1254020613
const hoi = (id, phut, tuShop = false, unread = 2) => ({ conversation_id: id, to_name: 'khach_' + id, latest_message_id: 'm' + id, latest_message_from_id: tuShop ? SHOP : 777,
  shop_id: SHOP, unread_count: unread, last_message_timestamp: (NOW - phut * 60e3) * 1e6, latest_message_content: { text: 'cho em hỏi giá' } })
const khach = (ds) => ({ goi: async () => ({ response: { conversations: ds, page_result: { more: false } } }) })

test('chỉ đếm cuộc khách nhắn cuối mà shop chưa đọc; KHÔNG lộ tên / nội dung khách', async () => {
  const ds = await docChatCho(khach([hoi('a', 45), hoi('b', 5), hoi('c', 90, true), hoi('d', 200, false, 0)]), NOW)
  assert.deepEqual(ds.map((x) => x.id), ['a', 'b'])
  const t = vietChatCho(ds)
  assert.match(t, /2 khách đang chờ trả lời trên Shopee · lâu nhất 45 phút/)
  for (const lo of ['khach_', 'cho em hỏi']) assert.ok(!t.includes(lo), lo)
})

test('cảnh báo theo ngưỡng cài đặt (phút); mỗi tin khách chỉ báo 1 lần; ngưỡng 0 = tắt', async () => {
  const ds = await docChatCho(khach([hoi('a', 45), hoi('b', 5)]), NOW)
  const a = canhBaoChat(ds, {}, 30); assert.match(a.tin, /💬 1 khách chờ trả lời trên Shopee quá 30 phút \(lâu nhất 45 phút\)/)
  assert.equal(canhBaoChat(ds, a.daBao, 30).tin, null)
  assert.equal(canhBaoChat(ds, {}, 0).tin, null)
})
