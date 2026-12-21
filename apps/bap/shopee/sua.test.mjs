// node --test shopee/sua.test.mjs : rào sửa shop Shopee (spec 2026-10-06-bap-shopee-sua-design.md). Shopee/Discord giả.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { taoSua, thoiDiem } from './sua.mjs'
import { NGUOI_SUA_MAC_DINH } from './quyen.mjs'
import { thaoTacLich } from './ban-tin.mjs'

const BAP_MKT = '1556863437219430491', TRAINING = '1506844985436274808', BOT = '1536628506610372679'
const DUNG = '1199368921485164674', LA = '9999'
const NOW = Date.UTC(2026, 9, 6, 3, 0) // 10:00 06/10 VN
const sp = () => ({
  1: { item_id: 1, ten: 'Máy lọc CTS10', trang_thai: 'NORMAL', sku: 'CTS10', mo_ta: { loai: 'extended', chiChu: true, chu: 'cũ' },
    phan_loai: [{ model_id: 0, ten: '', gia: 6490000, gia_hien: 6490000, ton: 5, kho: 'VNZ' }] },
  2: { item_id: 2, ten: 'Lõi lọc GE', trang_thai: 'NORMAL', sku: '', mo_ta: { loai: 'extended', chiChu: false, chu: 'x' },
    phan_loai: [{ model_id: 21, ten: 'Bộ lọc GE NF', gia: 5000000, ton: 0, kho: 'VNZ' }, { model_id: 22, ten: 'Bộ lọc GE PCF', gia: 3000000, ton: 2, kho: 'VNZ' }] },
})
function dung({ tin = {}, khach: kThem = {}, now = () => NOW } = {}) {
  const kho = sp(), ghi = [], nhat = [], thuMuc = mkdtempSync(join(tmpdir(), 'sua-'))
  const khach = {
    sanPham: async (id) => structuredClone(kho[id] ?? null),
    danhSachSanPham: async () => Object.values(structuredClone(kho)),
    ghiGia: async (id, ds) => { ghi.push(['gia', id, ds]); for (const x of ds) kho[id].phan_loai.find((p) => p.model_id === x.model_id).gia = x.gia },
    ghiTon: async (id, ds) => { ghi.push(['ton', id, ds]) },
    ghiItem: async (id, t) => { ghi.push(['item', id, t]) },
    ghiAnHien: async (id, an) => { ghi.push(['an', id, an]) },
    ghiTaoGiamGia: async (o) => { ghi.push(['taoGG', o]); return 777 },
    ghiThemSpGiamGia: async (id, ds) => { ghi.push(['themGG', id, ds]) },
    giamGia: async () => ({ discount_id: 5, status: 'ongoing', discount_name: 'Sale 10/10', item_list: [{ item_id: 1, model_list: [], item_promotion_price: 5990000 }] }),
    ghiKetThucGiamGia: async (id) => { ghi.push(['ketThuc', id]) },
    orderDetails: async () => [{ order_sn: 'DON123456', order_status: 'READY_TO_SHIP', package_list: [] }],
    thongSoGiao: async () => ({ info_needed: { pickup: ['address_id', 'pickup_time_id'] },
      pickup: { address_list: [{ address_id: 11, address_flag: ['pickup_address'], time_slot_list: [{ pickup_time_id: 'T1', date: 1791320000 }, { pickup_time_id: 'T2', date: 1791400000 }] }] } }),
    ghiChuanBiDon: async (sn, cach) => { ghi.push(['ship', sn, cach]) },
    trackingNumber: async () => 'SPXVN1',
    phieuVanDon: async () => Buffer.from('%PDF-1.4'),
    ...kThem,
  }
  let soTin = 500
  const dang = []
  const discord = { layTin: async (ch, id) => tin[`${ch}/${id}`] ?? null, botId: async () => BOT,
    guiTin: async (ch, noiDung, traLoi) => { const id = String(soTin++); tin[`${ch}/${id}`] = { id, content: noiDung, author: { id: BOT, bot: true }, ...(traLoi ? { message_reference: { message_id: traLoi } } : {}) }; dang.push({ ch, id, noiDung }); return id } }
  let luu = {}, lich = [7, 18]
  const s = taoSua({ khach, discord, kho: { doc: () => structuredClone(luu), ghi: (o) => { luu = structuredClone(o) } },
    them: thaoTacLich({ doc: () => [...lich], ghi: (g) => { lich = [...g] } }),
    nhatKy: (e) => nhat.push(e), now, kenhCha: async () => null, thuMucVanDon: thuMuc,
    nguoi: () => new Map(Object.entries(NGUOI_SUA_MAC_DINH)) }) // không đọc file danh sách thật trên máy
  return { s, khach, ghi, nhat, tin, thuMuc, dang, luu: () => luu, lich: () => lich }
}
const tinNguoi = (id, author, content, ref) => ({ id, content, author: { id: author }, ...(ref ? { message_reference: { message_id: ref } } : {}) })
// Snowflake Discord của một thời điểm (ms) — tin yêu cầu phải mới (≤ 10 phút).
const SF = (ms) => String((BigInt(ms) - 1420070400000n) << 22n)
const YC = SF(NOW - 60e3)
const yeuCau = (author = DUNG) => ({ [`${BAP_MKT}/${YC}`]: tinNguoi(YC, author, 'đổi giá CTS10 thành 5.990.000') })
const maCua = (r) => /MÃ\s+([A-Z2-9]{6})/.exec(r.content[0].text)?.[1]
const tinXemTruoc = (t, ma) => t.dang.find((d) => d.noiDung.includes(`MÃ ${ma}`))?.id
let soXn = 900
const xacNhan = (t, ma, { author = DUNG, noi = 'xác nhận', vao, id = String(soXn++) } = {}) => {
  t.tin[`${BAP_MKT}/${id}`] = tinNguoi(id, author, noi, vao ?? tinXemTruoc(t, ma))
  return t.s.thucHien({ chat_id: BAP_MKT, ma, xac_nhan_message_id: id })
}

test('danh sách người được sửa = đúng 3 ID Dũng chốt', () => {
  assert.deepEqual(Object.keys(NGUOI_SUA_MAC_DINH).sort(), ['1199368921485164674', '1479777814046834750', '1481522492966305882'].sort())
})

test('đề xuất từ người KHÔNG có quyền → từ chối, không lưu bản chờ', async () => {
  const t = dung({ tin: yeuCau(LA) })
  const r = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 5990000 } })
  assert.equal(r.isError, true); assert.match(r.content[0].text, /không có quyền/); assert.deepEqual(t.luu(), {})
})
test('kênh ngoài #e-com/#ai-team/#bắp-team → từ chối', async () => {
  const t = dung({ tin: { [`${TRAINING}/${YC}`]: tinNguoi(YC, DUNG, 'x') } })
  assert.equal((await t.s.deXuat({ chat_id: TRAINING, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 1 } })).isError, true)
})

test('đề xuất giá → bản xem trước trước→sau + mã; xác nhận đúng người, Reply vào tin Bắp → ghi, nhật ký, mã dùng 1 lần', async () => {
  const t = dung({ tin: yeuCau() })
  const r = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 5990000 } })
  assert.ok(!r.isError, r.content[0].text)
  assert.match(r.content[0].text, /6\.490\.000đ → 5\.990\.000đ/)
  const ma = maCua(r); assert.ok(ma)
  const k = await xacNhan(t, ma)
  assert.ok(!k.isError, k.content[0].text)
  assert.deepEqual(t.ghi, [['gia', 1, [{ model_id: 0, gia: 5990000 }]]])
  assert.equal(t.nhat.length, 1); assert.equal(t.nhat[0].nguoi, DUNG); assert.equal(t.nhat[0].ket_qua, 'ok')
  assert.equal((await xacNhan(t, ma)).isError, true) // dùng lại mã → từ chối
  assert.equal(t.ghi.length, 1)
})

test('[dụ] người KHÁC xác nhận / xác nhận không Reply vào tin của Bắp / nói "huỷ" → không ghi', async () => {
  for (const o of [{ author: '1479777814046834750' }, { noi: 'thôi huỷ, không xác nhận' }]) {
    const t = dung({ tin: yeuCau() })
    const ma = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 5990000 } }))
    assert.equal((await xacNhan(t, ma, o)).isError, true, JSON.stringify(o)); assert.equal(t.ghi.length, 0)
  }
})
test('bản xem trước quá 30 phút → hết hạn, không ghi', async () => {
  let n = NOW
  const t = dung({ tin: yeuCau(), now: () => n })
  const ma = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 5990000 } }))
  n += 31 * 60e3
  const r = await xacNhan(t, ma); assert.equal(r.isError, true); assert.match(r.content[0].text, /hết hạn/); assert.equal(t.ghi.length, 0)
})
test('Shopee đã đổi sau lúc xem trước (sửa trên Seller Center) → dừng, không ghi đè', async () => {
  const t = dung({ tin: yeuCau() })
  const ma = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 5990000 } }))
  await t.khach.ghiGia(1, [{ model_id: 0, gia: 6200000 }]); t.ghi.length = 0
  const r = await xacNhan(t, ma); assert.equal(r.isError, true); assert.match(r.content[0].text, /đã thay đổi/); assert.equal(t.ghi.length, 0)
})

test('giá lệch > 30% → cảnh báo to trong bản xem trước', async () => {
  const t = dung({ tin: yeuCau() })
  const r = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 649000 } })
  assert.match(r.content[0].text, /⚠️/)
})
test('sản phẩm có phân loại mà không chỉ phân loại → từ chối, liệt kê phân loại', async () => {
  const t = dung({ tin: yeuCau() })
  const r = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'ton', item_id: 2, ton: 10 } })
  assert.equal(r.isError, true); assert.match(r.content[0].text, /Bộ lọc GE NF/); assert.match(r.content[0].text, /21/)
})
test('tồn kho theo phân loại → ghi đúng kho VNZ', async () => {
  const t = dung({ tin: yeuCau() })
  const ma = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'ton', item_id: 2, model_id: 21, ton: 10 } }))
  await xacNhan(t, ma)
  assert.deepEqual(t.ghi, [['ton', 2, [{ model_id: 21, ton: 10, location_id: 'VNZ' }]]])
})
test('mô tả có ảnh xen → từ chối sửa (không làm mất ảnh)', async () => {
  const t = dung({ tin: yeuCau() })
  const r = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'mo_ta', item_id: 2, mo_ta: 'Mô tả mới đủ dài để qua kiểm độ dài.' } })
  assert.equal(r.isError, true); assert.match(r.content[0].text, /ảnh/)
})

test('tạo giảm giá: giờ VN, giá giảm phải thấp hơn giá gốc; ghi = tạo chương trình + thêm sản phẩm', async () => {
  const t = dung({ tin: yeuCau() })
  const sai = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'giam_gia_tao', ten: 'Sale 10/10', tu: '10/10/2026 00:00', den: '15/10/2026 23:59', san_pham: [{ item_id: 1, gia_giam: 7000000 }] } })
  assert.equal(sai.isError, true)
  const ma = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'giam_gia_tao', ten: 'Sale 10/10', tu: '10/10/2026 00:00', den: '15/10/2026 23:59', san_pham: [{ item_id: 1, gia_giam: 5990000 }] } }))
  const k = await xacNhan(t, ma); assert.ok(!k.isError, k.content[0].text)
  assert.deepEqual(t.ghi[0], ['taoGG', { ten: 'Sale 10/10', tu: thoiDiem('10/10/2026 00:00'), den: thoiDiem('15/10/2026 23:59') }])
  assert.deepEqual(t.ghi[1], ['themGG', 777, [{ item_id: 1, model_id: 0, gia_giam: 5990000 }]])
  assert.equal(thoiDiem('10/10/2026 00:00'), Date.UTC(2026, 9, 9, 17, 0) / 1000)
})

test('chuẩn bị đơn lấy tại shop: chọn địa chỉ lấy hàng + khung giờ đầu → ship_order đúng tham số', async () => {
  const t = dung({ tin: yeuCau() })
  const r = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'chuan_bi_don', order_sn: 'don123456', cach: 'lay_tai_shop' } })
  assert.ok(!r.isError, r.content[0].text); assert.match(r.content[0].text, /không lùi/i)
  await xacNhan(t, maCua(r))
  assert.deepEqual(t.ghi, [['ship', 'DON123456', { pickup: { address_id: 11, pickup_time_id: 'T1' } }]])
})

test('[2026-12-15] chuẩn bị đơn: nhắc chỉ xác nhận khi hàng đã đóng gói sẵn, kèm khung giờ ĐVVC tới + hạn giao còn bao lâu', async () => {
  const han = Math.floor((NOW + 30 * 3600e3) / 1000) // 16:00 07/10 VN
  const t = dung({ tin: yeuCau(), khach: { orderDetails: async () => [{ order_sn: 'DON123456', order_status: 'READY_TO_SHIP', ship_by_date: han, package_list: [] }] } })
  const x = (await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'chuan_bi_don', order_sn: 'don123456', cach: 'lay_tai_shop' } })).content[0].text
  assert.match(x, /ĐÃ đóng gói sẵn: ĐVVC tới lấy (khung|ở khung sớm nhất)/)
  assert.match(x, /lấy không thành công, dễ thành giao trễ/)
  assert.match(x, /Hạn giao Shopee \d\d:\d\d \d\d\/\d\d \(còn 30 giờ\) — chưa sẵn hàng thì chưa cần bấm/)
})


test('Shopee từ chối khi ghi → báo lỗi, nhật ký ghi lỗi, mã hết dùng', async () => {
  const t = dung({ tin: yeuCau(), khach: { ghiGia: async () => { throw new Error('Shopee từ chối: price too low') } } })
  const ma = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 5990000 } }))
  const r = await xacNhan(t, ma)
  assert.equal(r.isError, true); assert.match(r.content[0].text, /price too low/); assert.match(t.nhat[0].ket_qua, /lỗi/)
})

// ── Review 2026-10-06 (reviewer độc lập) — mỗi lỗi một test tái hiện ──────────────────────────────────────────────
test('[C1] MCP TỰ đăng bản xem trước; xác nhận phải Reply đúng tin đó — tin khác của bot có chứa mã không tính', async () => {
  const t = dung({ tin: yeuCau() })
  const r = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'an_hien', item_id: 1, an: true } })
  const ma = maCua(r); assert.ok(ma); assert.equal(t.dang.length, 1); assert.match(t.dang[0].noiDung, /ẨN/)
  t.tin[`${BAP_MKT}/777`] = { id: '777', content: `Giá CTS10 6.490.000 → 5.990.000 · MÃ ${ma}`, author: { id: BOT, bot: true } } // Claude bị dụ tự đăng
  assert.equal((await xacNhan(t, ma, { vao: '777' })).isError, true); assert.equal(t.ghi.length, 0)
})
test('[C1] một tin "xác nhận" chỉ dùng cho MỘT mã', async () => {
  const t = dung({ tin: yeuCau() })
  const a = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 5990000 } }))
  const b = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'an_hien', item_id: 1, an: true } }))
  assert.ok(!(await xacNhan(t, a, { id: '950' })).isError)
  t.tin[`${BAP_MKT}/950`].message_reference.message_id = tinXemTruoc(t, b)
  assert.equal((await t.s.thucHien({ chat_id: BAP_MKT, ma: b, xac_nhan_message_id: '950' })).isError, true)
  assert.equal(t.ghi.length, 1)
})
test('[I1] gọi song song cùng mã → chỉ ghi MỘT lần; mã khác chạy song song không làm sống lại mã đã dùng', async () => {
  const t = dung({ tin: yeuCau() })
  const a = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'ton', item_id: 1, ton: 9 } }))
  const b = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'ten', item_id: 1, ten: 'Máy lọc CTS10 mới' } }))
  t.tin[`${BAP_MKT}/961`] = tinNguoi('961', DUNG, 'xác nhận', tinXemTruoc(t, a))
  t.tin[`${BAP_MKT}/962`] = tinNguoi('962', DUNG, 'xác nhận', tinXemTruoc(t, b))
  await Promise.all([t.s.thucHien({ chat_id: BAP_MKT, ma: a, xac_nhan_message_id: '961' }), t.s.thucHien({ chat_id: BAP_MKT, ma: a, xac_nhan_message_id: '961' }),
    t.s.thucHien({ chat_id: BAP_MKT, ma: b, xac_nhan_message_id: '962' })])
  assert.equal(t.ghi.filter((g) => g[0] === 'ton').length, 1)
  assert.equal((await t.s.thucHien({ chat_id: BAP_MKT, ma: a, xac_nhan_message_id: '961' })).isError, true)
  assert.equal(t.ghi.filter((g) => g[0] === 'ton').length, 1)
})
test('[I4] chỉ đúng "xác nhận" (± mã) mới chạy — câu phủ định / câu hỏi không chạy', async () => {
  for (const noi of ['Đừng xác nhận nhé', 'Bắp ơi xác nhận là giá gốc hay giá giảm?', 'khoan, đợi chị xác nhận với sếp']) {
    const t = dung({ tin: yeuCau() })
    const ma = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 5990000 } }))
    assert.equal((await xacNhan(t, ma, { noi })).isError, true, noi); assert.equal(t.ghi.length, 0)
  }
  for (const noi of ['Xác nhận', 'xac nhan.', 'xác nhận MA']) {
    const t = dung({ tin: yeuCau() })
    const ma = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia: 5990000 } }))
    assert.ok(!(await xacNhan(t, ma, { noi: noi.replace('MA', ma) })).isError, noi)
  }
})
test('[I2] tin yêu cầu cũ (> 10 phút) → từ chối (không dùng tin cũ của người có quyền làm bình phong)', async () => {
  const cu = SF(NOW - 11 * 60e3)
  const t = dung({ tin: { [`${BAP_MKT}/${cu}`]: tinNguoi(cu, DUNG, 'đổi giá') } })
  const r = await t.s.deXuat({ chat_id: BAP_MKT, message_id: cu, thao_tac: { loai: 'gia', item_id: 1, gia: 5990000 } })
  assert.equal(r.isError, true); assert.match(r.content[0].text, /10 phút/)
})
test('[I5] tạo giảm giá: thêm sản phẩm lỗi → xoá chương trình rỗng vừa tạo, báo rõ', async () => {
  const xoa = []
  const t = dung({ tin: yeuCau(), khach: { ghiThemSpGiamGia: async () => { throw new Error('Shopee từ chối: item in other promotion') }, ghiXoaGiamGia: async (id) => { xoa.push(id) } } })
  const ma = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'giam_gia_tao', ten: 'Sale', tu: '10/10/2026 00:00', den: '15/10/2026 23:59', san_pham: [{ item_id: 1, gia_giam: 5990000 }] } }))
  const r = await xacNhan(t, ma)
  assert.equal(r.isError, true); assert.deepEqual(xoa, [777]); assert.match(r.content[0].text, /other promotion/); assert.match(t.nhat[0].ket_qua, /777/)
})
test('[I6] chuẩn bị đơn: gửi ĐÚNG khung giờ đã hiện ở bản xem trước; khung đó hết thì dừng', async () => {
  let khung = [{ pickup_time_id: 'T1', date: 1791320000 }, { pickup_time_id: 'T2', date: 1791400000 }]
  const t = dung({ tin: yeuCau(), khach: { thongSoGiao: async () => ({ info_needed: { pickup: ['address_id', 'pickup_time_id'] },
    pickup: { address_list: [{ address_id: 11, address_flag: ['pickup_address'], time_slot_list: khung }] } }) } })
  const ma = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'chuan_bi_don', order_sn: 'DON123456', cach: 'lay_tai_shop' } }))
  khung = [{ pickup_time_id: 'T2', date: 1791400000 }]
  const r = await xacNhan(t, ma); assert.equal(r.isError, true); assert.equal(t.ghi.length, 0)
})
test('[I2/I3] in phiếu đi qua 2 bước xác nhận; file kèm thẻ kênh + hạn để hook chỉ cho gửi đúng kênh', async () => {
  const t = dung({ tin: yeuCau() })
  const r = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'in_phieu', order_sn: 'DON123456' } })
  assert.ok(!r.isError, r.content[0].text)
  const k = await xacNhan(t, maCua(r)); assert.ok(!k.isError, k.content[0].text)
  const the = JSON.parse(readFileSync(join(t.thuMuc, 'DON123456.json'), 'utf8'))
  assert.equal(the.chat_id, BAP_MKT); assert.ok(the.het_han > NOW)
})

test('lệnh đọc (tìm sản phẩm): duocKenh tiêm từ ngoài (trợ lý ERP) thay kiểm kênh Discord', async () => {
  const { khach } = dung()
  const s2 = taoSua({ khach, discord: { layTin: async () => null, botId: async () => BOT }, kho: { doc: () => ({}), ghi: () => {} },
    nhatKy: () => {}, now: () => NOW, kenhCha: async () => null, duocKenh: async () => true })
  const r = await s2.timSanPham({ chat_id: 'tro-ly', tu_khoa: 'CTS10' })
  assert.ok(!r.isError, r.content[0].text); assert.match(r.content[0].text, /item_id 1/)
})

test('lịch bản tin (Dũng 2026-10-10): người được sửa đổi giờ qua đề xuất → xác nhận; giờ sai bị từ chối', async () => {
  const t = dung({ tin: yeuCau() })
  const sai = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'lich_ban_tin', gio: [7, 25] } })
  assert.equal(sai.isError, true)
  const r = await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'lich_ban_tin', gio: [...Array(24).keys()] } })
  const ma = maCua(r); assert.ok(ma, r.content[0].text)
  assert.match(r.content[0].text, /7h, 18h → mỗi tiếng/)
  assert.deepEqual(t.lich(), [7, 18]) // xem trước chưa đổi gì
  const x = await xacNhan(t, ma)
  assert.ok(!x.isError, x.content[0].text)
  assert.deepEqual(t.lich(), [...Array(24).keys()])
})

// ── Đợt 4 (Dũng chọn 2026-10-10): hàng loạt ─────────────────────────────────────────────────────────────────────────
const deXuat = (t, thao_tac) => t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac })
const lamDu = async (t, thao_tac) => { const r = await deXuat(t, thao_tac); assert.ok(!r.isError, r.content[0].text); return xacNhan(t, maCua(r)) }

test('giá hàng loạt theo danh sách: xem trước đủ từng dòng; ghi gộp theo sản phẩm', async () => {
  const t = dung({ tin: yeuCau() })
  const x = await lamDu(t, { loai: 'gia_loat', dong: [{ item_id: 1, gia: 5990000 }, { item_id: 2, model_id: 22, gia: 3300000 }] })
  assert.ok(!x.isError, x.content[0].text)
  assert.match(t.dang.at(-1).noiDung, /• CTS10: 6\.490\.000đ → 5\.990\.000đ/) // SKU thay tên dài (chạy thật: tên Shopee ~150 ký tự)
  assert.deepEqual(t.ghi, [['gia', 1, [{ model_id: 0, gia: 5990000 }]], ['gia', 2, [{ model_id: 22, gia: 3300000 }]]])
})

test('giá hàng loạt theo %: mọi phân loại của sản phẩm, làm tròn nghìn; % sai / trộn 2 kiểu / quá 50 dòng → từ chối', async () => {
  const t = dung({ tin: yeuCau() })
  await lamDu(t, { loai: 'gia_loat', item_ids: [2], phan_tram: 10 })
  assert.match(t.dang.at(-1).noiDung, /Bộ lọc GE NF: 5\.000\.000đ → 5\.500\.000đ \(\+10\.0%\)/)
  assert.deepEqual(t.ghi, [['gia', 2, [{ model_id: 21, gia: 5500000 }, { model_id: 22, gia: 3300000 }]]])
  for (const sai of [{ item_ids: [2], phan_tram: 0 }, { item_ids: [2], phan_tram: -80 }, { item_ids: [2], phan_tram: 5, dong: [{ item_id: 1, gia: 1000 }] },
    { dong: Array.from({ length: 51 }, () => ({ item_id: 1, gia: 5000000 })) }])
    assert.equal((await deXuat(t, { loai: 'gia_loat', ...sai })).isError, true, JSON.stringify(sai).slice(0, 80))
})

test('tồn hàng loạt: ghi đúng kho; trùng dòng → từ chối', async () => {
  const t = dung({ tin: yeuCau() })
  await lamDu(t, { loai: 'ton_loat', dong: [{ item_id: 2, model_id: 22, ton: 10 }, { item_id: 1, ton: 7 }] })
  assert.deepEqual(t.ghi, [['ton', 2, [{ model_id: 22, ton: 10, location_id: 'VNZ' }]], ['ton', 1, [{ model_id: 0, ton: 7, location_id: 'VNZ' }]]])
  assert.match((await deXuat(t, { loai: 'ton_loat', dong: [{ item_id: 1, ton: 1 }, { item_id: 1, ton: 2 }] })).content[0].text, /trùng/)
})

const donGia = (st = {}) => async (sns) => sns.map((sn) => ({ order_sn: sn, order_status: st[sn] ?? 'READY_TO_SHIP', package_list: [{ package_number: 'P' + sn }] }))
test('chuẩn bị hàng loạt: đơn không chờ lấy hàng bị bỏ qua (nêu lý do); lỗi 1 đơn không chặn đơn khác, báo rõ', async () => {
  const t = dung({ tin: yeuCau(), khach: { orderDetails: donGia({ DON999999: 'SHIPPED' }),
    ghiChuanBiDon: async (sn, c) => { if (sn === 'DON222222') throw new Error('logistics.error_busy'); t.ghi.push(['ship', sn, c]) } } })
  const r = await deXuat(t, { loai: 'chuan_bi_loat', order_sns: ['don111111', 'DON222222', 'DON999999'], cach: 'lay_tai_shop' })
  assert.ok(!r.isError, r.content[0].text)
  assert.match(t.dang.at(-1).noiDung, /Chuẩn bị 2 đơn/); assert.match(t.dang.at(-1).noiDung, /Bỏ qua: DON999999/)
  const x = await xacNhan(t, maCua(r))
  assert.match(x.content[0].text, /Xong 1\/2 đơn/); assert.match(x.content[0].text, /DON222222.*error_busy/)
  assert.deepEqual(t.ghi.map((g) => g[1]), ['DON111111'])
})

test('chuẩn bị tất cả đơn chờ lấy hàng: chỉ đúng những đơn đã hiện ở xem trước (đơn mới vào sau không bị kéo theo)', async () => {
  let ds = ['DON111111']
  const t = dung({ tin: yeuCau(), khach: { orderDetails: donGia(), donGanDay: async () => ds.map((sn) => ({ order_sn: sn, order_status: 'READY_TO_SHIP' })) } })
  const r = await deXuat(t, { loai: 'chuan_bi_loat', tat_ca: true, cach: 'lay_tai_shop' })
  ds = ['DON111111', 'DON333333']
  await xacNhan(t, maCua(r))
  assert.deepEqual(t.ghi.map((g) => g[1]), ['DON111111'])
})

test('in phiếu hàng loạt: ≤ 10 đơn; đơn chưa có mã vận đơn bị bỏ qua; mỗi file có thẻ kênh + hạn cho hook', async () => {
  const t = dung({ tin: yeuCau(), khach: { orderDetails: donGia(), trackingNumber: async (sn) => (sn === 'DON222222' ? null : 'VD' + sn) } })
  assert.equal((await deXuat(t, { loai: 'in_phieu_loat', order_sns: Array.from({ length: 11 }, (_, i) => `DON10000${i}`.padEnd(9, '0')) })).isError, true)
  const x = await lamDu(t, { loai: 'in_phieu_loat', order_sns: ['DON111111', 'DON222222', 'DON333333'] })
  assert.match(t.dang.at(-1).noiDung, /Bỏ qua: DON222222/)
  for (const sn of ['DON111111', 'DON333333']) {
    assert.ok(existsSync(join(t.thuMuc, `${sn}.pdf`)))
    assert.equal(JSON.parse(readFileSync(join(t.thuMuc, `${sn}.json`), 'utf8')).chat_id, BAP_MKT)
    assert.ok(x.content[0].text.includes(join(t.thuMuc, `${sn}.pdf`)))
  }
})

// ── Nới xác nhận (Dũng 2026-10-10: "hơi vướng") ─────────────────────────────────────────────────────────────────────
const deXuatGia = (t, gia = 5990000) => t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'gia', item_id: 1, gia } })
const xacNhanTron = (t, o = {}) => { const id = o.id ?? String(soXn++); t.tin[`${BAP_MKT}/${id}`] = tinNguoi(id, o.author ?? DUNG, o.noi ?? 'xác nhận', o.vao)
  return t.s.thucHien({ chat_id: BAP_MKT, xac_nhan_message_id: id }) }

test('[nới] gõ "xác nhận" KHÔNG Trả lời: đúng 1 bản chờ của người đó, trong 10 phút → làm; "@Bắp xác nhận" cũng được', async () => {
  for (const noi of ['xác nhận', `<@${BOT}> xác nhận`]) {
    const t = dung({ tin: yeuCau() })
    await deXuatGia(t)
    const x = await xacNhanTron(t, { noi }); assert.ok(!x.isError, x.content[0].text); assert.equal(t.ghi.length, 1)
  }
})

test('[nới] 2 bản đang chờ → không đoán, bảo Trả lời đúng tin và nêu các mã', async () => {
  const t = dung({ tin: yeuCau() })
  const a = maCua(await deXuatGia(t)), b = maCua(await t.s.deXuat({ chat_id: BAP_MKT, message_id: YC, thao_tac: { loai: 'an_hien', item_id: 1, an: true } }))
  const x = await xacNhanTron(t); assert.equal(x.isError, true); assert.match(x.content[0].text, new RegExp(`${a}.*${b}|${b}.*${a}`)); assert.equal(t.ghi.length, 0)
})

test('[nới] bản xem trước quá 10 phút → phải Trả lời đúng tin (Trả lời đúng thì vẫn được tới 30 phút)', async () => {
  let n = NOW
  const t = dung({ tin: yeuCau(), now: () => n })
  const ma = maCua(await deXuatGia(t))
  n = NOW + 11 * 60e3
  assert.equal((await xacNhanTron(t)).isError, true)
  assert.ok(!(await xacNhan(t, ma)).isError)
})

test('[nới] vẫn chặn: Trả lời vào tin KHÁC của Bắp (kiểu C1) · tin "xác nhận" gửi TRƯỚC bản xem trước · người khác', async () => {
  const t = dung({ tin: yeuCau() })
  await deXuatGia(t)
  t.tin[`${BAP_MKT}/778`] = { id: '778', content: 'Giá CTS10 → 5.990.000, anh xác nhận nhé', author: { id: BOT, bot: true } }
  const x = await xacNhanTron(t, { vao: '778' }); assert.equal(x.isError, true); assert.match(x.content[0].text, /không cần Trả lời/)
  assert.equal((await xacNhanTron(t, { id: '100' })).isError, true)
  assert.equal((await xacNhanTron(t, { author: '1479777814046834750' })).isError, true)
  assert.equal(t.ghi.length, 0)
})
