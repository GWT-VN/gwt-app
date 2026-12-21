// node --test shopee/quyen.test.mjs : danh sách người sửa shop đổi qua Discord — CHỈ anh Dũng, 2 bước, không bỏ được Dũng.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { taoDuyet } from './duyet.mjs'
import { caiDat } from './cai-dat.mjs'
import { CHU, NGUOI_SUA_MAC_DINH, nguoiSua, thaoTacQuyen } from './quyen.mjs'
import { thaoTacLich } from './ban-tin.mjs'

const KENH = '1556863437219430491', BOT = '1536628506610372679'
const HIEN = '1481522492966305882', MOI = '1234567890123456789'
const NOW = Date.UTC(2026, 9, 10, 3, 0)
const SF = (ms) => String((BigInt(ms) - 1420070400000n) << 22n)
let n = 0, soXn = 900

function moi() {
  let file = { ...NGUOI_SUA_MAC_DINH }, luu = {}, soTin = 500, lich = [7, 18]
  const cd = { doc: () => structuredClone(file), ghi: (v) => { file = structuredClone(v) } }
  const tin = {}, dang = []
  const discord = { layTin: async (ch, id) => tin[`${ch}/${id}`] ?? null,
    guiTin: async (ch, nd) => { const id = String(soTin++); tin[`${ch}/${id}`] = { id, content: nd, author: { id: BOT, bot: true } }; dang.push({ id, nd }); return id } }
  const d = taoDuyet({ discord, kenhCha: async () => null, now: () => NOW, nhatKy: () => {}, nguoi: () => nguoiSua(cd),
    kho: { doc: () => structuredClone(luu), ghi: (o) => { luu = structuredClone(o) } },
    thaoTac: { ...thaoTacQuyen(cd), ...thaoTacLich({ doc: () => lich, ghi: (g) => { lich = g } }) } })
  const deXuat = (author, thao_tac, tag = (thao_tac.them || []).map((x) => x.id)) => { const id = SF(NOW - 60e3 + n++)
    tin[`${KENH}/${id}`] = { id, content: 'yêu cầu', author: { id: author }, mentions: tag.map((u) => ({ id: u })) }; return d.deXuat({ chat_id: KENH, message_id: id, thao_tac }) }
  const xacNhan = (author) => { const id = String(soXn++); tin[`${KENH}/${id}`] = { id, content: 'xác nhận', author: { id: author }, message_reference: { message_id: dang.at(-1).id } }
    return d.thucHien({ chat_id: KENH, xac_nhan_message_id: id }) } // không truyền mã: lệnh tự tìm theo tin được Trả lời
  return { d, deXuat, xacNhan, dang, file: () => file, lich: () => lich }
}

test('mặc định = đúng 3 người Dũng chốt; chưa có file → mặc định; file HỎNG → chỉ anh Dũng (đóng, không mở lại); anh Dũng luôn có quyền', () => {
  assert.deepEqual(Object.keys(NGUOI_SUA_MAC_DINH).sort(), [CHU, '1479777814046834750', HIEN].sort())
  const dir = mkdtempSync(join(tmpdir(), 'quyen-'))
  const cd = (f) => caiDat(join(dir, f), NGUOI_SUA_MAC_DINH, (o) => !!o && typeof o === 'object', { [CHU]: 'Dũng' })
  assert.ok(!existsSync(join(dir, 'chua.json'))); assert.deepEqual([...nguoiSua(cd('chua.json')).keys()].sort(), Object.keys(NGUOI_SUA_MAC_DINH).sort())
  writeFileSync(join(dir, 'a.json'), '{hỏng')
  assert.deepEqual([...nguoiSua(cd('a.json')).keys()], [CHU])
  assert.ok(nguoiSua({ doc: () => ({ [HIEN]: 'Thanh Hiền' }) }).has(CHU))
})

test('người có quyền sửa shop nhưng KHÔNG phải anh Dũng → không đổi được danh sách, không đăng xem trước', async () => {
  const t = moi()
  const r = await t.deXuat(HIEN, { loai: 'nguoi_sua', them: [{ id: MOI, ten: 'Lan' }] })
  assert.equal(r.isError, true); assert.match(r.content[0].text, /chỉ Dũng/); assert.equal(t.dang.length, 0)
})

test('[review #2] ID không được anh Dũng tag trong tin yêu cầu → từ chối; tên có mention/định dạng → từ chối; xem trước hiện <@id> (Discord hiện tên thật)', async () => {
  const t = moi()
  assert.match((await t.deXuat(CHU, { loai: 'nguoi_sua', them: [{ id: MOI, ten: 'Lan' }] }, [])).content[0].text, /phải được anh Dũng tag/)
  assert.equal((await t.deXuat(CHU, { loai: 'nguoi_sua', them: [{ id: MOI, ten: 'Lan <@1199368921485164674>' }] })).isError, true)
  assert.equal(t.dang.length, 0)
  assert.ok(!(await t.deXuat(CHU, { loai: 'nguoi_sua', them: [{ id: MOI, ten: 'Thanh Hiền' }] })).isError)
  assert.match(t.dang.at(-1).nd, new RegExp(`Thanh Hiền <@${MOI}>`))
})

test('thao tác riêng của anh Dũng không tự đề xuất được (deXuatTuDong)', async () => {
  const t = moi()
  assert.equal((await t.d.deXuatTuDong({ chat_id: KENH, thao_tac: { loai: 'nguoi_sua', bo: [HIEN] } })).isError, true)
  assert.equal(t.dang.length, 0)
})

test('anh Dũng thêm người → xem trước + cảnh báo; xác nhận xong người mới làm được thao tác ngay (không cần khởi động lại)', async () => {
  const t = moi()
  assert.equal((await t.deXuat(MOI, { loai: 'lich_ban_tin', gio: [7] })).isError, true) // chưa có quyền
  const r = await t.deXuat(CHU, { loai: 'nguoi_sua', them: [{ id: MOI, ten: 'Lan' }] })
  assert.ok(!r.isError, r.content[0].text); assert.match(t.dang.at(-1).nd, /Lan <@1234567890123456789>/); assert.match(t.dang.at(-1).nd, /Người mới được/)
  assert.equal(t.file()[MOI], undefined) // xem trước chưa đổi gì
  const x = await t.xacNhan(CHU); assert.ok(!x.isError, x.content[0].text)
  assert.equal(t.file()[MOI], 'Lan')
  const r2 = await t.deXuat(MOI, { loai: 'lich_ban_tin', gio: [7, 12] }); assert.ok(!r2.isError, r2.content[0].text)
  assert.ok(!(await t.xacNhan(MOI)).isError); assert.deepEqual(t.lich(), [7, 12])
})

test('[dụ] người khác Reply "xác nhận" vào đề xuất đổi danh sách của anh Dũng → không ghi', async () => {
  const t = moi()
  await t.deXuat(CHU, { loai: 'nguoi_sua', bo: [HIEN] })
  assert.equal((await t.xacNhan(HIEN)).isError, true); assert.equal(t.file()[HIEN], 'Thanh Hiền')
})

test('không bỏ được anh Dũng; ID sai dạng bị từ chối', async () => {
  const t = moi()
  assert.match((await t.deXuat(CHU, { loai: 'nguoi_sua', bo: [CHU] })).content[0].text, /Không bỏ được anh Dũng/)
  assert.equal((await t.deXuat(CHU, { loai: 'nguoi_sua', them: [{ id: '123', ten: 'X' }] })).isError, true)
  assert.equal(t.dang.length, 0)
})
