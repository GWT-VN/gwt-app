import test from 'node:test'
import assert from 'node:assert/strict'
import { chayLuot, napCu } from './hcm-chay.mjs'
import { LoiDangNhap, LoiEton } from './hcm-doc.mjs'

const it = (o) => ({ ObjectCode: 'PN1', ObjectType: 'X', TransType: 'PO_RECEIVED', ConditionType: 1, ConditionTypeName: 'Hàng mới',
  TransDate: '2026-11-25T08:00:00+07:00', ProductName: 'Máy', ActualQty: 3, ...o })
const ITEMS = [it({ Sku: 'GT-A' }), it({ Sku: 'LA-LA' })]
const taoDb = (daCo = []) => {
  const g = { ghi: [], co: new Set(daCo) }
  return { g, danhMuc: async () => [{ 'Mã nội bộ': 'GT-A', 'Mã đối tác/Kho': '', 'Tên ngắn gọn (đề xuất)': 'Máy A' }],
    aliasSp: async () => [], whAlias: async () => [], daCo: async () => g.co,
    ghi: async (d) => { g.ghi.push(...d); for (const x of d) g.co.add(x.eton_key) } }
}
const khoiTao = (o = {}) => {
  const c = { gui: [], dm: [] }
  return { c, deps: { doc: async () => ITEMS, db: taoDb(), gui: async (k, nd) => { c.gui.push([k, nd]); return 'm' + c.gui.length },
    dm: async (t) => { c.dm.push(t) }, ch: { kenh: 'K', bat_dau: '2026-11-25T00:00:00+07:00', lui_ngay: 7 }, tt: { tin: {}, mo: {} }, homNay: '2026-11-25', ...o } }
}

test('2 item mới cùng chứng từ → ghi 2 dòng, gửi 1 tin, tt.tin có chứng từ', async () => {
  const { c, deps } = khoiTao()
  const r = await chayLuot(deps)
  assert.equal(deps.db.g.ghi.length, 2)
  assert.equal(c.gui.length, 1)
  assert.ok('PN1' in r.tt.tin)
  assert.equal(r.ket_qua.moi, 2)
})

test('chạy lại cùng dữ liệu → không ghi, không gửi', async () => {
  const { c, deps } = khoiTao()
  const r1 = await chayLuot(deps)
  const n = deps.db.g.ghi.length
  await chayLuot({ ...deps, tt: r1.tt })
  assert.equal(deps.db.g.ghi.length, n)
  assert.equal(c.gui.length, 1)
})

test('chứng từ ngày < bat_dau → ghi nhưng không gửi', async () => {
  const { c, deps } = khoiTao({ ch: { kenh: 'K', bat_dau: '2026-12-01T00:00:00+07:00', lui_ngay: 7 } })
  await chayLuot(deps)
  assert.equal(deps.db.g.ghi.length, 2)
  assert.equal(c.gui.length, 0)
})

test('doc ném LoiDangNhap → không ghi/gửi, dm 1 lần chứa dang-nhap; lượt 2 không dm thêm', async () => {
  const { c, deps } = khoiTao({ doc: async () => { throw new LoiDangNhap('het phien') } })
  const r1 = await chayLuot(deps)
  assert.equal(r1.ket_qua.loi.loai, 'dang_nhap')
  assert.equal(deps.db.g.ghi.length, 0); assert.equal(c.gui.length, 0)
  assert.equal(c.dm.length, 1); assert.match(c.dm[0], /dang-nhap/)
  await chayLuot({ ...deps, tt: r1.tt })
  assert.equal(c.dm.length, 1)
})

test('LoiEton / lỗi lạ khi đọc → eton_loi', async () => {
  for (const e of [new LoiEton('x'), new TypeError('y')]) {
    const { deps } = khoiTao({ doc: async () => { throw e } })
    assert.equal((await chayLuot(deps)).ket_qua.loi.loai, 'eton_loi')
  }
})

test('gui ném lỗi → ghi_loi, dòng đã ghi, chứng từ chưa vào tt.tin; lượt sau gửi lại', async () => {
  const { c, deps } = khoiTao()
  let hong = true
  const r1 = await chayLuot({ ...deps, gui: async (k, nd) => { if (hong) throw new Error('Discord 500'); c.gui.push([k, nd]); return 'm' } })
  assert.equal(r1.ket_qua.loi.loai, 'ghi_loi')
  assert.equal(deps.db.g.ghi.length, 2)
  assert.deepEqual(r1.tt.tin, {})
  hong = false
  const r2 = await chayLuot({ ...deps, gui: async (k, nd) => { c.gui.push([k, nd]); return 'm' }, tt: r1.tt })
  assert.equal(c.gui.length, 1); assert.ok('PN1' in r2.tt.tin)
})

test('db.ghi ném lỗi → ghi_loi, không gửi', async () => {
  const { c, deps } = khoiTao()
  deps.db.ghi = async () => { throw new Error('Supabase 500') }
  const r = await chayLuot(deps)
  assert.equal(r.ket_qua.loi.loai, 'ghi_loi'); assert.equal(c.gui.length, 0)
})

test('biChan có URL → vẫn ghi + gửi, báo bi_chan', async () => {
  const { c, deps } = khoiTao({ biChan: ['POST https://x.eton.vn/y'] })
  const r = await chayLuot(deps)
  assert.equal(deps.db.g.ghi.length, 2); assert.equal(c.gui.length, 1)
  assert.equal(r.ket_qua.loi.loai, 'bi_chan'); assert.equal(c.dm.length, 1)
})

test('napCu: ghi sổ, không gửi, tt.tin đủ chứng từ, tổng có dấu', async () => {
  const db = taoDb()
  const doc = async () => [it({ Sku: 'GT-A', ActualQty: 5 }), it({ Sku: 'GT-A', ObjectCode: 'PX1', TransType: 'SO_PACKED', ActualQty: -2 })]
  const r = await napCu({ doc, db, tt: { tin: {}, mo: {} }, tu: '2026-06-01', homNay: '2026-11-25' })
  assert.equal(db.g.ghi.length, 2)
  assert.deepEqual(Object.keys(r.tt.tin).sort(), ['PN1', 'PX1'])
  assert.equal(r.tong['GT-A'], 3)
})

test('doc ném Error thường (mở trình duyệt lỗi) 2 lượt → dm đúng 1 lần ở lượt 2, không ghi/gửi', async () => {
  const { c, deps } = khoiTao({ doc: async () => { throw new Error('launch failed') } })
  const r1 = await chayLuot(deps)
  assert.equal(c.dm.length, 0)
  await chayLuot({ ...deps, tt: r1.tt })
  assert.equal(c.dm.length, 1)
  assert.equal(deps.db.g.ghi.length, 0); assert.equal(c.gui.length, 0)
})
