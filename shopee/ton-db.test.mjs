// Ghi ảnh tồn Shopee vào Masterdata cho chatbot GWT-ERP (2026-10-23).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chay, dungAnhTon } from './ton-db.mjs'

const SP = [
  { item_id: 11, ten: 'Máy lọc nước GE CTS20', trang_thai: 'NORMAL', sku: 'CTS20NG', phan_loai: [{ model_id: 0, ten: '', sku: 'CTS20NG', ton: 5 }] },
  { item_id: 12, ten: 'Máy lọc nước GE CTS10', trang_thai: 'NORMAL', sku: '', phan_loai: [
    { model_id: 101, ten: 'Trắng', sku: 'CTS10NW', ton: 2 }, { model_id: 102, ten: 'Đen', sku: 'CTS10NB', ton: -1 }] },
  { item_id: 13, ten: 'Quà tặng', trang_thai: 'UNLIST', sku: '', phan_loai: [{ model_id: 0, ten: '', sku: '', ton: 0 }] },
]

test('dungAnhTon: mỗi phân loại một dòng; không phân loại = model_id 0, không model_name/model_sku; tồn âm → 0; giữ UNLIST', () => {
  assert.deepEqual(dungAnhTon(SP), [
    { item_id: 11, model_id: 0, item_name: 'Máy lọc nước GE CTS20', model_name: null, item_sku: 'CTS20NG', model_sku: null, item_status: 'NORMAL', stock: 5 },
    { item_id: 12, model_id: 101, item_name: 'Máy lọc nước GE CTS10', model_name: 'Trắng', item_sku: null, model_sku: 'CTS10NW', item_status: 'NORMAL', stock: 2 },
    { item_id: 12, model_id: 102, item_name: 'Máy lọc nước GE CTS10', model_name: 'Đen', item_sku: null, model_sku: 'CTS10NB', item_status: 'NORMAL', stock: 0 },
    { item_id: 13, model_id: 0, item_name: 'Quà tặng', model_name: null, item_sku: null, model_sku: null, item_status: 'UNLIST', stock: 0 },
  ])
})

test('chay: đọc đủ → ghi một lần cả ảnh; dry chỉ in, không ghi', async () => {
  const ghi = []
  const log = []
  assert.equal(await chay({ khach: { danhSachSanPham: async () => SP }, ghi: async (r) => { ghi.push(r); return r.length }, log: (o) => log.push(o) }), 4)
  assert.equal(ghi.length, 1)
  assert.equal(ghi[0].length, 4)
  assert.equal(log[0].viec, 'da_ghi')
  const ghi2 = []
  await chay({ khach: { danhSachSanPham: async () => SP }, ghi: async (r) => ghi2.push(r), dry: true, log: (o) => log.push(o) })
  assert.equal(ghi2.length, 0)
  assert.deepEqual(log.at(-1), { viec: 'dry', so_dong: 4, dang_ban: 3 })
})

test('chay: đọc Shopee hỏng giữa chừng → KHÔNG ghi (hàm DB thay trọn ảnh, ảnh thiếu xoá nhầm); 0 sản phẩm → không ghi', async () => {
  const ghi = []
  await assert.rejects(chay({ khach: { danhSachSanPham: async () => { throw new Error('Shopee HTTP 500') } }, ghi: async (r) => ghi.push(r), log: () => {} }))
  assert.equal(await chay({ khach: { danhSachSanPham: async () => [] }, ghi: async (r) => ghi.push(r), log: () => {} }), 0)
  assert.equal(ghi.length, 0)
})

test('ton-db.mjs CHỈ ĐỌC Shopee: không gọi hàm ghi* của api.mjs; ghi DB đúng một hàm sales.ghi_ton_shopee', () => {
  const src = readFileSync(new URL('./ton-db.mjs', import.meta.url), 'utf8')
  assert.doesNotMatch(src, /\.ghi(Gia|Ton|Item|AnHien|TaoGiamGia|ThemSpGiamGia|SuaSpGiamGia|BoSpGiamGia|KetThucGiamGia|XoaGiamGia|ChuanBiDon)\b/)
  assert.match(src, /select sales\.ghi_ton_shopee\(\$1::jsonb\)/)
  assert.doesNotMatch(src, /\b(insert|update|delete)\s+(into\s+)?sales\./i)
})
