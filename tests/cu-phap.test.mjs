import { test } from 'node:test'
import assert from 'node:assert/strict'
import { docHan, docCuPhap } from '../chay/api/cu-phap.mjs'

const N = '2026-11-20' // thứ 6

test('docHan: ngày, giờ, mai, hôm nay, thứ, tuần sau, sang năm; không hiểu → null', () => {
  const h = (s) => docHan(s, N)
  assert.deepEqual(h('25/11'), { han: '2026-11-25', gio: '' })
  assert.deepEqual(h('25/11 17h'), { han: '2026-11-25', gio: '17:00' })
  assert.deepEqual(h('17h30 25/11'), { han: '2026-11-25', gio: '17:30' })
  assert.deepEqual(h('25/11/2026'), { han: '2026-11-25', gio: '' })
  assert.equal(h('mai').han, '2026-11-21')
  assert.deepEqual(h('hôm nay 17h'), { han: '2026-11-20', gio: '17:00' })
  assert.equal(h('17h').han, '2026-11-20')
  assert.equal(h('thứ 6').han, '2026-11-20')
  assert.equal(h('thứ 6 tuần sau').han, '2026-11-27')
  assert.equal(h('t3').han, '2026-11-24')
  assert.equal(h('thứ tư').han, '2026-11-25')
  assert.equal(h('cn').han, '2026-11-22')
  assert.equal(h('05/01').han, '2027-01-05')
  assert.equal(h('khi nào rảnh'), null)
  assert.equal(h('32/13'), null)
})

const tin = (content, mentions = []) => ({ id: '9', content, author: { id: '1', global_name: 'Tuyết Trang' }, mentions })
const dun = { id: '2', global_name: 'Dún' }

test('docCuPhap: Task/Work/Việc + Deadline (dòng riêng hoặc cùng dòng); người làm = người được tag; người giao = người gửi', () => {
  assert.deepEqual(docCuPhap(tin('Task: làm banner BF CTD50 <@2>\nDeadline: 25/11 17h', [dun]), N), {
    viec: 'Làm banner BF CTD50', chi_tiet: '', ai: 'Dún', ai_ids: ['2'], han: '2026-11-25', gio: '17:00', tin: '9', tra_loi_tin: '', giao_boi: 'Tuyết Trang', can_xac_nhan: false, nguon: 'cu_phap' })
  const b = docCuPhap(tin('Việc - Sửa biên bản nghiệm thu showroom <@2> - Deadline 28/11', [dun]), N)
  assert.equal(b.viec, 'Sửa biên bản nghiệm thu showroom'); assert.equal(b.han, '2026-11-28')
  const c = docCuPhap(tin('WORK: gọi khách Hà Đông <@2>', [dun]), N)
  assert.equal(c.viec, 'Gọi khách Hà Đông'); assert.equal(c.han, ''); assert.equal(c.can_xac_nhan, false)
})

test('docCuPhap: không phải cú pháp → null; không tag ai / hạn không hiểu → cần xác nhận; tên dài → cắt, đủ ở chi tiết', () => {
  assert.equal(docCuPhap(tin('Việc này em làm rồi'), N), null)
  assert.equal(docCuPhap(tin('task là gì'), N), null)
  assert.equal(docCuPhap(tin('Task:   '), N), null)
  const d = docCuPhap(tin('Task: soát hợp đồng anh Minh\nDeadline: khi nào rảnh'), N)
  assert.equal(d.can_xac_nhan, true); assert.equal(d.han, ''); assert.equal(d.chi_tiet, 'Deadline: khi nào rảnh')
  const dai = 'Làm bộ ảnh sản phẩm cho toàn bộ dòng máy lọc nước để up lên website và các sàn thương mại điện tử'
  const e = docCuPhap(tin(`Việc: ${dai} <@2>`, [dun]), N)
  assert.ok(e.viec.length <= 61 && e.viec.endsWith('…')); assert.equal(e.chi_tiet, dai)
})
