import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chungTu, khoaEton, loaiCua, taoGhepMa, dongSo, gopTrungKhoa, tinThongBao, quyetBaoLoi, TINH_TRANG_BIET } from './hcm-so.mjs'
import { chuanTen } from '../../shopee/kho-nx-doc.mjs'

const item = (o = {}) => ({
  TransDate: '2026-11-01T00:00:00+07:00', TransDesc: 'Xuất bán', TransType: 'SO_PACKED', ObjectCode: 'SOGWTTEST1', ObjectType: 'SaleOrder',
  ObjectExternalCode: 'TEST123', Sku: 'GT-PCF10-F02G', ClientPrivateSKU: 'LX-PCF-004-G', ProductName: 'Loi loc thu',
  ActualQty: -1, ConditionType: 1, ConditionTypeName: 'Hàng mới', ...o,
})
const catalog = [
  { 'Mã nội bộ': 'GT-PCF10-F02G', 'Mã đối tác/Kho': '' },
  { 'Mã nội bộ': 'GTEC-30A01-G', 'Mã đối tác/Kho': 'Mã quốc tế v2: GTEC-30A02-G' },
  { 'Mã nội bộ': 'DUP-A', 'Mã đối tác/Kho': 'TRUNG-01' },
  { 'Mã nội bộ': 'DUP-B', 'Mã đối tác/Kho': 'TRUNG-01' },
]
const ghep = taoGhepMa({ catalog, aliasSp: [{ alias: 'C00000131', internal_code: 'VOISEN-LOITHOM' }], whAlias: [{ raw_norm: chuanTen('KH999-X Ten la'), internal_code: 'MA-HOC' }] })
const LUC = '2026-11-02T01:00:00Z'

test('chungTu/khoaEton: AdjustInventory không ObjectCode → dùng TransType', () => {
  const a = item({ ObjectCode: null, ObjectType: 'AdjustInventory', TransType: 'Giảm tồn ( CONVERT_DAMAGE_TO_QUARANTINE 1 )', ActualQty: -23 })
  assert.equal(chungTu(a), a.TransType)
  assert.ok(khoaEton(a).startsWith('Giảm tồn'))
  assert.notEqual(dongSo(a, ghep, { luc: LUC }).dong.discord_msg_id, 'eton:')
})

test('loaiCua', () => {
  assert.equal(loaiCua(item()), 'Xuất')
  assert.equal(loaiCua(item({ TransType: 'RECEIVE_RETURN', ActualQty: 2 })), 'Nhập')
  assert.equal(loaiCua(item({ ObjectType: 'AdjustInventory', ActualQty: -23 })), 'Điều chỉnh')
})

test('taoGhepMa: 4 bước + mơ hồ', () => {
  assert.deepEqual(ghep('GTEC-30A02-G', null, 'x'), { ma: 'GTEC-30A01-G', cach: 'ma_kho' })
  assert.deepEqual(ghep('C00000131', null, 'x'), { ma: 'VOISEN-LOITHOM', cach: 'alias_sp' })
  assert.deepEqual(ghep('GT-PCF10-F02G', 'LX-PCF-004-G', 'x'), { ma: 'GT-PCF10-F02G', cach: 'ma_noi_bo' })
  assert.deepEqual(ghep('KH999-X', null, 'KH999-X Ten la'), { ma: 'MA-HOC', cach: 'wh_alias' })
  assert.equal(ghep('KH182-B', null, 'KH182-B gì đó'), null)
  assert.equal(ghep('TRUNG-01', null, 'x'), null)
})

test('dongSo: xuất có mã, điều chỉnh âm, tình trạng lạ', () => {
  const { dong, canh_bao } = dongSo(item(), ghep, { luc: LUC })
  assert.equal(canh_bao, null)
  assert.deepEqual(dong, {
    warehouse: 'HCM', eton_key: 'SOGWTTEST1|GT-PCF10-F02G|SO_PACKED|1', discord_msg_id: 'eton:SOGWTTEST1|GT-PCF10-F02G|SO_PACKED|1', line_no: 1,
    ngay: '2026-11-01', loai: 'Xuất', internal_code: 'GT-PCF10-F02G', raw_name: 'GT-PCF10-F02G Loi loc thu', qty: 1,
    condition_raw: 'Hàng mới', condition_group: 'moi', kenh_xuat: 'khach', purpose: 'Xuất bán', note: 'đơn TEST123', keeper: 'Eton',
    map_status: 'auto', review_status: 'approved', reviewed_by: 'bot:eton', source_ts: LUC,
  })
  const adj = dongSo(item({ ObjectCode: null, ObjectType: 'AdjustInventory', TransType: 'Giảm tồn ( X 1 )', ObjectExternalCode: null, ActualQty: -23 }), ghep, { luc: LUC }).dong
  assert.equal(adj.qty, -23); assert.equal(adj.loai, 'Điều chỉnh'); assert.equal(adj.note, null)
  const la = dongSo(item({ ConditionTypeName: '[Kho] Hư hết', TransType: 'TRANSFER_PACKED' }), ghep, { luc: LUC })
  assert.notEqual(la.canh_bao, null); assert.equal(la.dong.kenh_xuat, 'noi_bo')
  assert.ok(!TINH_TRANG_BIET.includes('[Kho] Hư hết'))
  const chua = dongSo(item({ Sku: 'KH182-B', ClientPrivateSKU: null }), ghep, { luc: LUC }).dong
  assert.deepEqual([chua.map_status, chua.review_status, chua.reviewed_by], ['pending', 'need_review', null])
})

test('gopTrungKhoa', () => {
  const r = gopTrungKhoa([item({ ActualQty: -1 }), item({ ActualQty: -2 }), item({ Sku: 'KHAC' })])
  assert.equal(r.items.length, 2); assert.equal(r.items[0].ActualQty, -3)
  assert.deepEqual(r.trung, [khoaEton(item())])
  assert.deepEqual(gopTrungKhoa([item()]).trung, [])
})

test('tinThongBao: một tin mỗi chứng từ, ⏳ và tình trạng', () => {
  const a = dongSo(item(), ghep, { luc: LUC }).dong
  const b = dongSo(item({ Sku: 'KH182-B', ClientPrivateSKU: null, ConditionTypeName: '[Client] Hư hộp', ConditionType: 2 }), ghep, { luc: LUC }).dong
  const c = dongSo(item({ ObjectCode: 'SOGWTTEST2' }), ghep, { luc: LUC }).dong
  const tin = tinThongBao([a, b, c], new Map([['GT-PCF10-F02G', 'Lõi lọc thử']]))
  assert.equal(tin.length, 2)
  assert.equal(tin[0].chung_tu, 'SOGWTTEST1')
  assert.match(tin[0].noi_dung, /^01\/11 kho HCM xuất\n/)
  assert.match(tin[0].noi_dung, /Lõi lọc thử : 1 \(đơn TEST123\)/)
  assert.match(tin[0].noi_dung, /\(\[Client\] Hư hộp\)/)
  assert.match(tin[0].noi_dung, /⏳/)
  const dai = Array.from({ length: 200 }, (_, i) => ({ ...a, raw_name: 'Hàng dài ' + i, internal_code: null }))
  const t = tinThongBao(dai, new Map())[0].noi_dung
  assert.ok(t.length <= 1900); assert.match(t, /… \(\+\d+ dòng\)$/)
})

test('quyetBaoLoi', () => {
  let r = quyetBaoLoi({ mo: {} }, { loi: { loai: 'eton_loi', chi_tiet: 'HTTP 500' } })
  assert.equal(r.nhan, null)
  r = quyetBaoLoi(r.trangThai, { loi: { loai: 'eton_loi', chi_tiet: 'HTTP 500' } })
  assert.match(r.nhan, /HTTP 500/)
  r = quyetBaoLoi(r.trangThai, { loi: { loai: 'eton_loi', chi_tiet: 'HTTP 500' } })
  assert.equal(r.nhan, null)
  let d = quyetBaoLoi({ mo: {} }, { loi: { loai: 'dang_nhap', chi_tiet: '' } })
  assert.match(d.nhan, /CCP hết phiên/)
  d = quyetBaoLoi(d.trangThai, { loi: { loai: 'dang_nhap', chi_tiet: '' } })
  assert.equal(d.nhan, null)
  d = quyetBaoLoi(d.trangThai, { loi: null })
  assert.equal(d.nhan, 'Kho HCM chạy lại bình thường.'); assert.deepEqual(d.trangThai.mo, {})
  assert.equal(quyetBaoLoi(d.trangThai, { loi: null }).nhan, null)
})
