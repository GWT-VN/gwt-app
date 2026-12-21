// node --test shopee/kho.test.mjs : luồng bot kho đầu-cuối trên máy dev — MCP thật + Postgres thật (PGlite, migration thật) +
// Discord giả + Google Sheets giả. Tin yêu cầu → tách tin → bản xem trước do lệnh đăng → "xác nhận" → ghi DB → Sheet.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { taoServer } from './mcp-kenh.mjs'
import { taoDb, KHO_LENH, HAN_CHO_MS } from './kho.mjs'
import { TAB } from './kho-sheet.mjs'
import { dbMoi, sheetGia, soDong, KHO, KIEM, QT, LA } from './kho-test-chung.mjs'

const KENH = '1700000000000000001'
const TEN = { [KHO]: 'Bình', [KIEM]: 'Chị Hiền', [QT]: 'Anh Dũng', [LA]: 'Lâm' }

async function moi({ sheetId = 'SHEET_TEST', cheDo } = {}) {
  const pg = await dbMoi({ cheDo })
  let gio = Date.parse('2026-11-02T17:30:00Z'), seq = 100            // 00:30 ngày 03/11 giờ VN
  const tin = new Map(), dang = [], sio = sheetGia()
  const nhan = (author, content, extra = {}) => {
    const id = String(1800000000000000000n + BigInt(++seq))
    tin.set(id, { id, channel_id: KENH, content, timestamp: new Date(gio).toISOString(), author: { id: author, username: `u${author.slice(0, 3)}`, global_name: TEN[author] }, ...extra })
    return id
  }
  const api = async (method, path, body) => {
    const m = path.match(/^\/channels\/(\d+)\/messages\/(\d+)$/)
    if (method === 'GET' && m) return tin.has(m[2]) && m[1] === KENH ? { status: 200, json: tin.get(m[2]) } : { status: 404, json: {} }
    if (method === 'POST' && path === `/channels/${KENH}/messages`) {
      const id = nhan('999999999999999999', body.content); tin.get(id).author.bot = true; dang.push({ id, ...body }); return { status: 200, json: { id } }
    }
    if (method === 'GET' && path === `/users/${LA}`) return { status: 200, json: { id: LA, username: 'lam.kt', global_name: 'Lâm Kỹ Thuật' } }
    return { status: 404, json: {} }
  }
  const [a, b] = InMemoryTransport.createLinkedPair()
  await taoServer({ kenhId: KENH, kenhDir: mkdtempSync(join(tmpdir(), 'kho-')), api, triThuc: {},
    kho: { db: taoDb(async (q, p) => (await pg.query(q, p)).rows), now: () => gio, taoSheetIo: async () => sio,
      cauHinh: { kenh: new Set([KENH]), sheetId, choHangKhongSerial: false } } }).connect(a)
  const c = new Client({ name: 't', version: '1' }); await c.connect(b)
  const lenh = async (name, args) => { const r = await c.callTool({ name, arguments: args }); return { loi: !!r.isError, text: r.content[0].text } }
  const ton = async (code = 'CTD50NG', w = 'NX') => Number((await pg.query(`select coalesce(sum(case when loai='Xuất' then -qty else qty end),0) t
    from wh_master where warehouse=$1 and internal_code=$2 and review_status='approved'`, [w, code])).rows[0].t)
  const xacNhan = (ai) => lenh('kho_xac_nhan', { xac_nhan_message_id: nhan(ai, 'xác nhận', { message_reference: { message_id: dang.at(-1).id } }) })
  return { c, lenh, nhan, dang, ton, pg, sio, tin, xacNhan, troi: (ms) => { gio += ms } }
}

const NHAP = { kieu: 'giao_dich', du_lieu: { loai: 'nhap', muc_dich: 'hang_moi', den: { ma: 'KHO_NX' }, nguon_nhap: 'ncc',
  hang: [{ internal_code: 'CTD50NG', so_luong: 2, serials: ['A001', 'A002'], tinh_trang: 'moi' }] } }

test('kênh kho có đủ lệnh; kênh khác không có (kenh/kho.json rỗng)', async () => {
  const { c } = await moi()
  assert.deepEqual((await c.listTools()).tools.map((t) => t.name).filter((x) => x.startsWith('kho_')).sort(), [...KHO_LENH].sort())
})

test('ĐẦU-CUỐI: "Nhập NX 2 CTD50 mới, SN A001 A002." → tách tin → xem trước (ngày VN) → xác nhận → DB + Sheet + mã GD + link; bấm lại không trùng', async () => {
  const { lenh, nhan, dang, ton, sio, xacNhan, pg } = await moi()
  const yc = nhan(KHO, '<@999> Nhập NX 2 CTD50 mới, SN A001 A002.')
  const pt = JSON.parse((await lenh('kho_phan_tich', { message_id: yc })).text)
  assert.deepEqual([pt.loai, pt.den, pt.serials, pt.model_tu_khoa, pt.ngay, pt.thieu], ['nhap', { ma: 'KHO_NX' }, ['A001', 'A002'], 'CTD50', '2026-11-03', []])
  const ma = JSON.parse((await lenh('kho_tim_ma', { tu_khoa: pt.model_tu_khoa })).text)
  assert.equal(ma[0].ma, 'CTD50NG')
  const r = await lenh('kho_de_xuat', { message_id: yc, thao_tac: NHAP })
  assert.equal(r.loi, false, r.text)
  assert.match(dang[0].content, /Ngày nghiệp vụ: \*\*03\/11\/2026\*\* \(mặc định = ngày gửi tin, giờ VN\)/)
  assert.match(dang[0].content, /chưa ghi/); assert.deepEqual(dang[0].allowed_mentions, { parse: [] })
  assert.equal(await ton(), 0); assert.equal(soDong(sio.bang, 'Giao dịch'), 0)

  const ok = await xacNhan(KHO)
  assert.equal(ok.loi, false, ok.text)
  assert.equal(await ton(), 2)
  const kq = dang.at(-1).content
  assert.match(kq, /✅ Đã ghi mã `K/); assert.match(kq, /📊 Đồng bộ Sheet: ✅ https:\/\/docs\.google\.com\/spreadsheets\/d\/SHEET_TEST/)
  assert.equal(soDong(sio.bang, 'Giao dịch'), 2); assert.equal(soDong(sio.bang, 'Danh sách máy'), 2)
  const g = (await pg.query(`select ngay::text, nguoi_de_xuat_id, nguoi_xac_nhan_id, nguon_message_id, nguon_channel_id, du_lieu->>'noi_dung_nguon' nd from wh_giao_dich`)).rows[0]
  assert.deepEqual([g.ngay, g.nguoi_de_xuat_id, g.nguoi_xac_nhan_id, g.nguon_message_id, g.nguon_channel_id], ['2026-11-03', KHO, KHO, yc, KENH])
  assert.match(g.nd, /SN A001 A002/)

  assert.match((await xacNhan(KHO)).text, /đã ghi trước đó/)
  assert.equal(await ton(), 2); assert.equal(soDong(sio.bang, 'Giao dịch'), 2)
})

test('người đề xuất không có vai → thủ kho/quản trị xác nhận bằng TRẢ LỜI vào bản xem trước; người không vai xác nhận bị chặn', async () => {
  const { lenh, nhan, dang, ton, pg, xacNhan } = await moi()
  await lenh('kho_de_xuat', { message_id: nhan(LA, 'nhập 2 ctd50 mới A001 A002 về NX'), thao_tac: NHAP })
  assert.equal(dang.length, 1)
  const t = await xacNhan(LA)
  assert.equal(t.loi, true); assert.match(t.text, /KHONG_CO_QUYEN/); assert.equal(await ton(), 0)
  const ngoai = await lenh('kho_xac_nhan', { xac_nhan_message_id: nhan(KHO, 'xác nhận') })   // không trả lời vào bản xem trước
  assert.match(ngoai.text, /KHONG_CO_BAN_CHO/)
  assert.equal((await xacNhan(KHO)).loi, false)
  assert.equal(await ton(), 2)
  const g = (await pg.query(`select nguoi_de_xuat_id, nguoi_xac_nhan_id, xac_nhan_message_id from wh_giao_dich`)).rows[0]
  assert.deepEqual([g.nguoi_de_xuat_id, g.nguoi_xac_nhan_id], [LA, KHO]); assert.ok(g.xac_nhan_message_id)
  assert.match(dang.at(-1).content, /đề xuất Lâm · xác nhận Bình/)
})

test('Sheets lỗi lúc xác nhận → "đã ghi nhận, chờ đồng bộ"; kho_dong_bo thử lại → lên Sheet, không trùng', async () => {
  const { lenh, nhan, dang, ton, sio, xacNhan } = await moi()
  await lenh('kho_de_xuat', { message_id: nhan(KHO, 'nhập'), thao_tac: NHAP })
  sio.hong(1, 'dsTab')
  await xacNhan(KHO)
  assert.equal(await ton(), 2, 'DB đã ghi dù Sheet lỗi')
  assert.match(dang.at(-1).content, /⏳ đã ghi nhận, chờ đồng bộ/)
  assert.equal(soDong(sio.bang, 'Giao dịch'), 0)
  const r = JSON.parse((await lenh('kho_dong_bo', {})).text)
  assert.deepEqual([r.trang_thai, r.da_dong_bo], ['xong', 1]); assert.equal(soDong(sio.bang, 'Giao dịch'), 2)
  await lenh('kho_dong_bo', {}); assert.equal(soDong(sio.bang, 'Giao dịch'), 2)
})

test('chưa có Sheet (sheet_id null) → vẫn ghi DB, báo "chưa cấu hình", tác vụ chờ', async () => {
  const { lenh, nhan, dang, ton, xacNhan } = await moi({ sheetId: null })
  await lenh('kho_de_xuat', { message_id: nhan(KHO, 'nhập'), thao_tac: NHAP }); await xacNhan(KHO)
  assert.equal(await ton(), 2); assert.match(dang.at(-1).content, /CHƯA cấu hình Sheet/)
  assert.equal(JSON.parse((await lenh('kho_dong_bo', {})).text).con_cho, 1)
})

test('"Mang A001 sang cơ sở X test nước, anh Nam giữ." → xuất tạm; tra serial + Sheet đúng vị trí; sửa tin gốc sau khi ghi không đổi phiếu', async () => {
  const { lenh, nhan, dang, ton, sio, tin, pg, xacNhan } = await moi()
  await lenh('kho_de_xuat', { message_id: nhan(KHO, 'nhập'), thao_tac: NHAP }); await xacNhan(KHO)
  const yc = nhan(KHO, 'Mang A001 sang cơ sở X test nước, anh Nam giữ.')
  const pt = JSON.parse((await lenh('kho_phan_tich', { message_id: yc })).text)
  const tu = JSON.parse((await lenh('kho_tra_serial', { serial: pt.serials[0] })).text).may.dia_diem_ma
  await lenh('kho_de_xuat', { message_id: yc, thao_tac: { kieu: 'giao_dich', du_lieu: { loai: pt.loai, muc_dich: pt.muc_dich, tu: { ma: tu }, den: pt.den,
    nguoi_phu_trach: pt.nguoi_phu_trach, hang: [{ internal_code: 'CTD50NG', so_luong: 1, serials: pt.serials }] } } })
  assert.match(dang.at(-1).content, /phụ trách: anh Nam/)
  await xacNhan(KHO)
  assert.equal(await ton(), 1)
  const t = JSON.parse((await lenh('kho_tra_serial', { serial: 'a001' })).text)
  assert.deepEqual([t.dia_diem_ten, t.may.so_huu, t.lich_su.length], ['cơ sở X', 'cong_ty', 2])
  assert.equal(sio.bang['Danh sách máy'].find((x) => x[1] === 'A001')[7], 'cơ sở X')
  tin.get(yc).content = 'đã sửa: không mang nữa'
  assert.match((await pg.query(`select du_lieu->>'noi_dung_nguon' nd from wh_giao_dich where nguon_message_id=$1`, [yc])).rows[0].nd, /Mang A001/)
  assert.equal(await ton(), 1)
})

test('mã chưa bắt buộc serial → nhập/xuất bị từ chối có lý do (luồng cũ vẫn ghi); hàng không serial không ghi ở kênh kho', async () => {
  const { lenh, nhan } = await moi({ cheDo: 'chuan_bi' })
  assert.match((await lenh('kho_de_xuat', { message_id: nhan(KHO, 'nhập'), thao_tac: NHAP })).text, /MA_DANG_CHUAN_BI_SERIAL/)
  const k = await moi()
  assert.match((await k.lenh('kho_de_xuat', { message_id: k.nhan(KHO, 'xuất 5 lõi pp'), thao_tac: { kieu: 'giao_dich', du_lieu: { loai: 'xuat', muc_dich: 'ban',
    tu: { ma: 'KHO_NX' }, hang: [{ internal_code: 'LX-PP-003', so_luong: 5 }] } } })).text, /HANG_KHONG_SERIAL_GHI_O_LUONG_CU/)
})

test('cấp quyền: xem trước hiện tài khoản Discord đã đối chiếu; chỉ quản trị xác nhận; xem nhật ký chỉ quản trị', async () => {
  const { lenh, nhan, dang, pg, xacNhan } = await moi()
  await lenh('kho_de_xuat', { message_id: nhan(KHO, 'cấp quyền kho cho Lâm'), thao_tac: { kieu: 'cap_quyen', discord_id: LA, vai: ['kho'], ly_do: 'Kỹ thuật ghi kho' } })
  assert.match(dang.at(-1).content, /Lâm Kỹ Thuật \(@lam\.kt\)/); assert.match(dang.at(-1).content, new RegExp(LA))
  assert.match((await xacNhan(KHO)).text, /KHONG_CO_QUYEN/)
  assert.equal((await pg.query(`select count(*)::int n from wh_vai where discord_id=$1`, [LA])).rows[0].n, 0)
  assert.equal((await xacNhan(QT)).loi, false)
  assert.deepEqual((await pg.query(`select vai from wh_vai where discord_id=$1`, [LA])).rows[0].vai, ['kho'])
  assert.match((await lenh('kho_nhat_ky', { message_id: nhan(KHO, 'xem lịch sử') })).text, /KHONG_CO_QUYEN/)
  assert.equal(JSON.parse((await lenh('kho_nhat_ky', { message_id: nhan(QT, 'xem lịch sử') })).text)[0].loai, 'cap_quyen')
})

test('chị Hiền kiểm kê qua tab "Nháp kiểm kê": nạp nháp (không đổi tồn, ghi trạng thái từng dòng) → đối chiếu → áp 2 bước → tab Kiểm kê', async () => {
  const { lenh, nhan, dang, ton, sio, xacNhan } = await moi()
  sio.bang['Nháp kiểm kê'] = [TAB.nhap_kk.cot, ['KK-NX-11', 'NX', 'S1', 'CTD50NG', 'mới'], ['KK-NX-11', 'NX', 'S2', 'CTD50NG', 'cũ'],
    ['KK-NX-11', 'NX', '', 'CTD50NG', '', '1'], ['KK-NX-11', 'NX', 'S3', 'CTD50NG', 'xịn']]
  const sai = await lenh('kho_kiem_ke_tu_sheet', { message_id: nhan(KIEM, 'nạp kiểm kê KK-NX-11'), dot_ma: 'KK-NX-11' })
  assert.equal(sai.loi, true); assert.match(sai.text, /dòng 5/); assert.match(sio.bang['Nháp kiểm kê'][4][7], /^Lỗi/)
  sio.bang['Nháp kiểm kê'][4][4] = 'mới'
  assert.match((await lenh('kho_kiem_ke_tu_sheet', { message_id: nhan(KHO, 'nạp'), dot_ma: 'KK-NX-11' })).text, /KHONG_CO_QUYEN/)
  const ok = await lenh('kho_kiem_ke_tu_sheet', { message_id: nhan(KIEM, 'nạp kiểm kê KK-NX-11'), dot_ma: 'KK-NX-11' })
  assert.equal(ok.loi, false, ok.text)
  assert.match(sio.bang['Nháp kiểm kê'][1][7], /Đã nạp/); assert.equal(await ton(), 0)
  const dc = JSON.parse((await lenh('kho_kiem_ke_doi_chieu', { dot_ma: 'KK-NX-11' })).text)
  assert.deepEqual([dc.so_luong[0].dem_serial, dc.so_luong[0].dem_khong_serial, dc.so_luong[0].kieu], [3, 1, 'dau_ky'])
  await lenh('kho_de_xuat', { message_id: nhan(KIEM, 'áp'), thao_tac: { kieu: 'kiem_ke_ap', dot_ma: 'KK-NX-11', ly_do: 'Số dư đầu kỳ NX' } })
  assert.match(dang.at(-1).content, /khởi tạo số dư đầu kỳ: \+4/)
  await xacNhan(KIEM)
  assert.equal(await ton(), 4)
  const kk = sio.bang['Kiểm kê'].slice(1).filter((x) => x[0])
  assert.deepEqual(kk.map((x) => [x[0], x[5], x[6], x[7], x[13]]), [['KK-NX-11|CTD50NG', '3', '1', '4', 'Chị Hiền']])
  assert.match(dang.at(-1).content, /Đồng bộ Sheet: ✅/)
})

test('dữ liệu đổi sau bản xem trước (thêm dòng kiểm kê) → xác nhận bị từ chối; bản xem trước hết hạn / tin cũ bị chặn', async () => {
  const { lenh, nhan, ton, xacNhan, troi } = await moi()
  const dot = { dot_ma: 'KK12', dia_diem: { ma: 'KHO_NX' } }
  await lenh('kho_kiem_ke_nhap', { message_id: nhan(KIEM, 'kk'), ...dot, dong: [{ serial: 'S1', internal_code: 'CTD50NG', tinh_trang: 'moi' }] })
  await lenh('kho_de_xuat', { message_id: nhan(KIEM, 'áp'), thao_tac: { kieu: 'kiem_ke_ap', dot_ma: 'KK12', ly_do: 'Kiểm kê NX' } })
  await lenh('kho_kiem_ke_nhap', { message_id: nhan(KIEM, 'thêm'), ...dot, dong: [{ serial: 'S9', internal_code: 'CTD50NG', tinh_trang: 'moi' }] })
  assert.match((await xacNhan(KIEM)).text, /DU_LIEU_DOI_SAU_XEM_TRUOC/); assert.equal(await ton(), 0)
  await lenh('kho_de_xuat', { message_id: nhan(KHO, 'nhập'), thao_tac: NHAP })
  troi(HAN_CHO_MS + 1000)
  assert.match((await xacNhan(KHO)).text, /BAN_XEM_TRUOC_HET_HAN/)
  const cu = nhan(KHO, 'nhập'); troi(11 * 60_000)
  assert.match((await lenh('kho_de_xuat', { message_id: cu, thao_tac: NHAP })).text, /TIN_DA_CU/)
})
