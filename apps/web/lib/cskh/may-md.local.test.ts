/**
 * Máy + serial ở Masterdata (đợt 3): server action THẬT trên DB LOCAL. Mọi hàm ở đây CẤM chạm GWT-SalesTracking
 * (dataClient ném lỗi). Mặc định bỏ qua; chạy:
 *   set -a; . <(grep -vE "^#|^$" .env.local); set +a; CSKH_NGUON=md npx vitest run lib/cskh/may-md.local.test.ts
 */
import { expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (f: unknown) => f }))
vi.mock('@/lib/nen-tang/phien', () => ({
  requireStaff: async () => ({ email: 'ai@gwt.vn' }), layNhanVien: async () => ({ id: '11111111-1111-4111-8111-111111111111', email: 'ai@gwt.vn', ten: 'AI' }),
}))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ doQuyen: async () => {}, coQuyen: async () => true, coQuyenHienNut: async () => true }))
vi.mock('@/lib/nen-tang/db', async (goc) => ({
  ...(await goc<typeof import('@/lib/nen-tang/db')>()),
  // Tạo client thì được (nhiều hàm dựng sẵn cho nhánh ST), DÙNG tới là hỏng.
  dataClient: () => new Proxy({}, { get: () => { throw new Error('ĐỌC / GHI NHẦM GWT-SalesTracking') } }),
}))
import * as A from '@/app/actions'
import * as L from '@/app/ticket/loi-actions'
import * as C from '@/app/may/chua-serial-actions'
import * as H from '@/app/may/huy-lap-actions'
import { serialTheoMa } from '@/lib/kho/serial'
import { mdClient } from '@/lib/nen-tang/db'
import { bangCskh } from './bang'

const LOCAL = process.env.CSKH_NGUON === 'md' && /^http:\/\/(127\.|localhost|172\.)[^/]*:54341$/.test(process.env.MD_SUPABASE_URL ?? '')

it.runIf(LOCAL)('đọc serial + máy', { timeout: 60000 }, async () => {
  const tat = await A.searchSerialsTrang('')
  expect(tat.tong).toBeGreaterThanOrEqual(2593)
  const daLap = await A.searchSerialsTrang('', {}, 'da_lap')
  expect(daLap.tong).toBeGreaterThan(400); expect(daLap.tong).toBeLessThan(tat.tong)
  expect(daLap.rows.every((r) => r.trang_thai === 'da_lap')).toBe(true)
  const mot = daLap.rows.find((r) => r.khach_id)!
  expect(mot.ten_khach).toBeTruthy(); expect(mot.may).toBeTruthy()
  expect((await A.searchSerialsTrang(mot.serial.slice(-9))).rows.map((r) => r.serial)).toContain(mot.serial)
  const sapNguoc = await A.searchSerialsTrang('', { cot: 'serial', chieu: 'giam' } as never)
  expect(sapNguoc.rows[0].serial > sapNguoc.rows[5].serial).toBe(true)
  expect((await A.tuyChonMaySerial()).map((x) => x.giaTri)).toContain('CTS20NG')

  const m = (await A.getMachine(mot.serial))!
  expect(m).toMatchObject({ serial: mot.serial, customer_id: mot.khach_id, customer_name: mot.ten_khach })
  expect((await A.searchMachines(mot.serial)).rows.map((r) => r.serial)).toEqual([mot.serial])
  expect((await A.searchMachines(m.customer_name!.split(' ').pop()!)).tong).toBeGreaterThan(0)
  expect((await A.machineModels()).length).toBeGreaterThan(5)
  expect((await A.machinesOfCustomer(m.customer_id!)).map((x) => x.serial)).toContain(mot.serial)

  const kho = await A.serialKho(mot.serial); expect(kho[0]).toMatchObject({ serial: mot.serial, ten_khach: mot.ten_khach })
  expect((await A.mayKhoInfo(mot.serial))?.da_lap).toBe(true)
  expect((await A.serialInfo(mot.serial))?.serial).toBe(mot.serial)
  const cts = (await A.dsMayCoSerial()).find((x) => x.internal_code === 'CTS20NG')!; expect(cts.con_lai).toBeGreaterThan(0)
  expect((await A.serialsTheoMay('CTS20NG', 5)).every((x) => !x.bh_kich_hoat && x.ma_noi_bo === 'CTS20NG')).toBe(true)
  expect((await A.dsTrangThai()).map((t) => t.code).slice(0, 2)).toEqual(['ton_kho', 'da_lap'])
  expect((await A.listSerialPending()).length).toBeGreaterThan(0)
  const sk = (await bangCskh('serial_su_dung').select('serial').limit(1).single()).data as { serial: string }
  const ls = await A.lichSuSerial(sk.serial); expect(ls.su_kien[0].su_kien).toBeTruthy(); expect(ls.su_kien[0].luc).toBeTruthy(); expect(ls.trang_thai).toBeTruthy()
  expect(await L.traSerial(mot.serial)).toMatchObject({ loai: 'da_lap', customer_id: mot.khach_id })
  const ton = (await A.searchSerialsTrang('', {}, 'ton_kho')).rows[0]
  expect(await L.traSerial(ton.serial)).toMatchObject({ loai: 'chua_kich_hoat', internal_code: ton.internal_code })

  const bo = (await A.boComboThieuCon()); expect(Array.isArray(bo)).toBe(true)
  const cho = await C.dsMayChoSerial(); expect(cho.length).toBeGreaterThan(0)
  expect((await C.docChoSerial(cho[0].serial)).cho_serial).toBe(true)
  expect((await C.dsMayCatalog()).map((x) => x.internal_code)).toContain('CTS20NG')
  const con = (await bangCskh('v_installed_base').select('parent_serial').not('parent_serial', 'is', null).limit(1).single()).data as { parent_serial: string }
  const lap = await H.docThongTinLap(con.parent_serial); expect(lap.la_bo).toBe(true); expect(lap.con[0].full_end).toBeTruthy()
  expect((await A.linhKienCombo('WH30A')).map((x) => x.internal_code).sort()).toEqual(['GTEC-30A01-G', 'GTEF-30A01-G', 'GTEP-50A01-G'])
  expect((await serialTheoMa('CTS20NG')).length).toBeGreaterThan(50)
  // Đợt 6: có cả máy trong đơn bán chưa gắn serial.
  const hang = await A.bhChoKichHoat(); expect(hang.filter((x) => x.nguon === 'da_lap_chua_kich_hoat').every((x) => x.serial)).toBe(true)
  const ban = hang.filter((x) => x.nguon === 'don_sales_chua_gan_may'); expect(ban.length).toBeGreaterThan(300); expect(ban.every((x) => !x.serial && x.ma_don && x.ma_sales)).toBe(true)
  expect(new Set((await A.bhChoKichHoat('', 'don_sales_chua_gan_may')).map((x) => x.nguon))).toEqual(new Set(['don_sales_chua_gan_may']))
  expect((await A.catalogChon()).length).toBeGreaterThan(50)
})

it.runIf(LOCAL)('ghi serial + máy: đi hết vòng đời', { timeout: 90000 }, async () => {
  const ok = <T extends { ok: boolean; error?: string }>(r: T, viec: string) => { if (!r.ok) throw new Error(`${viec}: ${r.error}`); return r as Extract<T, { ok: true }> }
  const loi = (r: { ok: boolean; error?: string }) => (r.ok ? 'KHÔNG LỖI' : r.error)
  const d = 'DEMO3' + String(Date.now()).slice(-7)
  const sn = (x: string) => `${d}-${x}`
  const tt = async (x: string) => (await A.lichSuSerial(sn(x))).trang_thai
  const cc = mdClient().schema('customer_care')
  const khach = async (ten: string) => ok(await A.taoKhachChoDuyet({ full_name: ten }), 'tạo khách') as unknown as { id: string }
  const k1 = (await khach('DEMO Máy Một')).id, k2 = (await khach('DEMO Máy Hai')).id
  try {
    // Kho serial
    ok(await A.themSerialKho({ serial: sn('A'), internal_code: 'CTS20NG' }), 'thêm serial')
    expect(loi(await A.themSerialKho({ serial: sn('A'), internal_code: 'CTS20NG' }))).toBe('Serial này đã có trong kho.')
    const lo = ok(await A.nhapSerialBang({ internal_code: 'CTS20NG', dong: ['B', 'B', 'A', 'C', 'D'].map((x) => ({ serial: sn(x), po: null, ngay: null })) }), 'nhập lô').kq
    expect([lo.tong, lo.them, lo.boQua.map((x) => x.ly_do)]).toEqual([5, 3, ['trùng trong danh sách', 'đã có trong kho']])
    ok(await A.createSerialPending({ serial: sn('E'), internal_code: 'CTS20NG', ghi_chu: 'g' }), 'khai serial')
    expect(loi(await A.createSerialPending({ serial: sn('E') }))).toBe('Serial này đang chờ duyệt.')
    expect(loi(await A.createSerialPending({ serial: sn('A') }))).toMatch(/đã có trong kho/)
    const cho = (await A.listSerialPending()).find((x) => x.serial === sn('E'))!; expect([cho.nguoi_tao, cho.ghi_chu]).toEqual(['ai@gwt.vn', 'g'])
    ok(await A.approveSerial(cho.id), 'duyệt'); expect(await tt('E')).toBe('ton_kho'); expect((await A.approveSerial(cho.id)).ok).toBe(false)
    ok(await A.createSerialPending({ serial: sn('F') }), 'khai 2'); const f = (await A.listSerialPending()).find((x) => x.serial === sn('F'))!
    ok(await A.rejectSerial(f.id, 'sai'), 'từ chối'); expect((await A.listSerialPending('tu_choi')).find((x) => x.id === f.id)?.ly_do_tu_choi).toBe('sai')
    ok(await A.deleteSerialPending(f.id), 'xoá yêu cầu')
    ok(await A.datTrangThaiSerial(sn('A'), 'trung_bay', 'kệ 1', '2026-12-01'), 'trưng bày')
    ok(await A.datTrangThaiSerial(sn('A'), 'mkt', 'quay', '2026-12-02'), 'mkt'); expect(await tt('A')).toBe('mkt')
    const sk = (await A.lichSuSerial(sn('A'))).su_kien; expect(sk.map((x) => [x.tu_trang_thai, x.den_trang_thai, x.boi])).toEqual([['trung_bay', 'mkt', 'ai@gwt.vn'], ['ton_kho', 'trung_bay', 'ai@gwt.vn']])
    ok(await A.xoaSuKien(sk[0].id), 'xoá sự kiện'); expect(await tt('A')).toBe('trung_bay')
    ok(await A.suaSuKien(sk[1].id, '2026-12-03', 'sửa', 'ton_kho'), 'sửa sự kiện'); expect(await tt('A')).toBe('ton_kho')
    const ma = d.toLowerCase(); const v = { nhan: 'DEMO', mau: 'sky', cho_dat_tay: true }
    ok(await A.taoTrangThai(ma, v), 'tạo trạng thái'); expect(loi(await A.taoTrangThai(ma, v))).toMatch(/đã tồn tại/)
    ok(await A.suaTrangThai(ma, { ...v, nhan: 'DEMO 2' }), 'sửa trạng thái'); expect((await A.dsTrangThai()).find((x) => x.code === ma)?.nhan).toBe('DEMO 2')
    ok(await A.datTrangThaiSerial(sn('D'), ma, 'x'), 'đặt'); expect(loi(await A.xoaTrangThai(ma))).toMatch(/Còn 1 máy/)
    ok(await A.datTrangThaiSerial(sn('D'), 'ton_kho', 'x'), 'trả'); ok(await A.xoaTrangThai(ma), 'xoá trạng thái')
    expect(loi(await A.xoaTrangThai('da_lap'))).toMatch(/hệ thống/)

    // Lắp + kích hoạt
    ok(await A.dangKyBaoHanh({ serial: sn('A'), customer_id: k1, install_date: '2026-12-05', install_address: 'Số 5', ngay_lap_do_chac: 'uoc_luong', ghi_chu: 'gc' }), 'đăng ký BH')
    expect(await A.getMachine(sn('A'))).toMatchObject({ customer_id: k1, install_date: '2026-12-05', warranty_activated: true, warranty_full_end: '2027-12-05' })
    expect((await A.machinesOfCustomer(k1)).map((x) => x.serial)).toEqual([sn('A')]); expect(await tt('A')).toBe('da_lap')
    expect(loi(await A.dangKyBaoHanh({ serial: sn('A'), customer_id: k2, install_date: '2026-12-05' }))).toMatch(/đã gắn cho khách khác/)
    expect(loi(await A.datTrangThaiSerial(sn('A'), 'mkt', 'x'))).toMatch(/đang lắp cho khách/)
    ok(await A.lapMayChoKhach(sn('B'), k1, '2026-11-01', false, 'dùng thử', 'Kho'), 'lắp nội bộ')
    expect(await A.getMachine(sn('B'))).toMatchObject({ warranty_activated: false, install_address: 'Kho' })
    expect((await A.lichSuSerial(sn('B'))).su_kien[0]).toMatchObject({ su_kien: 'lap_dat', ghi_chu: 'Lắp nội bộ (không BH). dùng thử' })
    expect((await A.bhChoKichHoat(sn('B'))).map((x) => x.serial)).toEqual([sn('B')])
    ok(await A.kichHoatNhanh({ serial: sn('B'), customer_id: k1, install_date: '2026-11-02' }), 'kích hoạt nhanh')
    ok(await A.activateWarranty(sn('B'), '2026-11-03'), 'đổi mốc'); expect(await A.getMachine(sn('B'))).toMatchObject({ install_date: '2026-11-03', warranty_start: '2026-11-03', install_address: 'Kho' })
    const tam = ok(await C.kichHoatChuaSerial({ internal_code: 'CTS20NG', customer_id: k1, install_date: '2026-12-06' }), 'chưa serial').serial
    expect(tam).toMatch(/^TAM2026125\d\d$/); expect((await C.docChoSerial(tam)).cho_serial).toBe(true)
    ok(await A.capNhatDiaChiMay(k1, 'Địa chỉ mới'), 'địa chỉ máy'); expect((await A.getMachine(tam) as unknown as { install_address: string }).install_address).toBe('Địa chỉ mới')
    const kq = ok(await C.boSungSerial(tam, sn('C')), 'bổ sung'); expect(kq.serial).toBe(sn('C'))
    expect(await A.getMachine(tam)).toBeNull(); expect(await A.getMachine(sn('C'))).toMatchObject({ customer_id: k1, warranty_start: '2026-12-06' })
    const bo = ok(await A.lapBoCombo({ combo: 'WH30A', customer_id: k1, install_date: '2026-12-07', serials: (await A.linhKienCombo('WH30A')).map((x) => ({ internal_code: x.internal_code, serial: '', chua_serial: true })) }), 'lắp bộ')
    expect([bo.so_chua_serial, (await H.docThongTinLap(bo.ma_bo)).con.length]).toEqual([3, 3])
    expect(ok(await H.suaNgayBaoHanhBo(bo.ma_bo, '2026-12-08'), 'ngày bộ').so_thiet_bi).toBe(3)
    expect(ok(await H.huyLapMay(bo.ma_bo, 'nhập nhầm bộ'), 'huỷ bộ')).toMatchObject({ so_may: 4, customer_id: k1 })

    // Serial đang ở nhà khách mà danh sách chưa có: nhập vào thì là "đã lắp", không phải tồn kho
    for (const nhap of [() => A.themSerialKho({ serial: sn('A'), internal_code: 'CTS20NG' }), () => A.nhapSerialBang({ internal_code: 'CTS20NG', dong: [{ serial: sn('A'), po: null, ngay: null }] })]) {
      await cc.from('machine_serials').delete().eq('serial', sn('A'))
      ok(await nhap(), 'nhập lại'); expect(await tt('A')).toBe('da_lap')
    }

    // Sửa serial, thu hồi, đổi, xoá
    ok(await A.doiSerialMay(sn('C'), sn('D')), 'đổi serial'); expect([await tt('C'), await tt('D')]).toEqual(['ton_kho', 'da_lap'])
    expect(await A.getMachine(sn('D'))).toMatchObject({ warranty_start: '2026-12-06' })
    expect(ok(await A.doiMayChoKhach(sn('B'), sn('C'), 'rò'), 'đổi máy').ma_moi).toBe(sn('C'))
    expect(await A.getMachine(sn('C'))).toMatchObject({ customer_id: k1, warranty_start: '2026-11-03' }); expect([await A.getMachine(sn('B')), await tt('B')]).toEqual([null, 'thu_hoi_bao_hanh'])
    ok(await A.thuHoiMay(sn('A'), 'bơm hỏng'), 'thu hồi'); expect(await tt('A')).toBe('bao_tri')
    const mau = (await A.serialsTheoMay('CTS20NG', 1000)).map((x) => x.serial).filter((x) => x.startsWith(d)) // máy thu hồi về không mời lắp tiếp
    expect(mau).toEqual([sn('E')])
    ok(await A.dangKyBaoHanh({ serial: sn('A'), customer_id: k2, install_date: '2026-12-09' }), 'lắp lại máy thu hồi')
    ok(await A.xoaMayDaLap(sn('A')), 'xoá máy'); expect([await A.getMachine(sn('A')), await tt('A')]).toEqual([null, 'ton_kho'])
    ok(await A.xoaMayDaLap(sn('D')), 'dọn'); ok(await A.xoaMayDaLap(sn('C')), 'dọn')
    expect(await A.machinesOfCustomer(k1)).toEqual([])
  } finally {
    ok(await A.xoaHangLoat('cs_customers', [k1, k2]), 'ẩn khách DEMO')
    const demo = `${d}-%`
    await mdClient().from('installed_base').delete().like('serial', demo)
    for (const b of ['machine_events', 'serial_requests', 'machine_serials']) await cc.from(b).delete().like('serial', demo)
    await cc.from('machine_statuses').delete().eq('code', d.toLowerCase())
  }
})
