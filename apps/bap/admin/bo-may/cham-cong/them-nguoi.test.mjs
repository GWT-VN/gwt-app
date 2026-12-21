// Thêm người vào chấm công (cham-cong/them-nguoi.mjs): phát hiện giờ đáng ngờ + chèn members.json đúng khuôn.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gioDangNgo, chenThanhVien } from './them-nguoi.mjs'

test('giờ đáng ngờ: ra buổi sáng (gõ kiểu 12 giờ), ra sớm hơn vào, vào ghi sáng mà gửi chiều; giờ bình thường → không báo', () => {
  const r = gioDangNgo([
    { id: '1', date: '03/11/2026', type: 'checkin', time: '8:57', guiLuc: 9 * 60 + 23 },
    { id: '2', date: '03/11/2026', type: 'checkout', time: '6:33', guiLuc: 18 * 60 + 37 },
    { id: '3', date: '02/11/2026', type: 'checkin', time: '2:29', guiLuc: 14 * 60 + 35 },
    { id: '4', date: '02/11/2026', type: 'checkout', time: '18:20', guiLuc: 18 * 60 + 22 },
    { id: '5', date: '04/11/2026', type: 'checkin', time: '8:58', guiLuc: 9 * 60 + 8 },
  ])
  assert.deepEqual(r.map((x) => [x.date, x.time]), [['03/11/2026', '6:33'], ['02/11/2026', '2:29']])
  assert.match(r[0].ly_do, /có lẽ 18:33/); assert.match(r[1].ly_do, /có lẽ 14:29/)
})

test('chèn thành viên: thêm một dòng cuối mảng members, JSON vẫn hợp lệ', () => {
  const goc = '{\n  "members": [\n    { "userId": "1", "name": "A" }\n  ]\n}\n'
  const moi = chenThanhVien(goc, { userId: '2', name: 'Vũ Ngân Hà', type: 'official' })
  assert.deepEqual(JSON.parse(moi).members.map((m) => m.userId), ['1', '2'])
  assert.match(moi, /\n    \{ "userId": "2", "name": "Vũ Ngân Hà", "type": "official" \}\n  \]/)
})
