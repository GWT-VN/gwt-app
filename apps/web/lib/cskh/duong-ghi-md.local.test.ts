/**
 * Đi hết đường ghi CSKH ở Masterdata bằng server action THẬT trên DB LOCAL (tạo khách / ticket DEMO rồi ẩn). Mặc định bỏ qua; chạy:
 *   set -a; . <(grep -vE "^#|^$" .env.local); set +a; CSKH_NGUON=md npx vitest run lib/cskh/duong-ghi-md.local.test.ts
 */
import { expect, it, vi } from 'vitest'
const quyen = { cao: true }
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (f: unknown) => f }))
vi.mock('@/lib/nen-tang/phien', () => ({
  requireStaff: async () => ({ email: 'ai@gwt.vn' }), layNhanVien: async () => ({ id: '11111111-1111-4111-8111-111111111111', email: 'ai@gwt.vn', ten: 'AI' }),
}))
vi.mock('@/lib/nen-tang/kiem-quyen', () => ({ doQuyen: async () => {}, coQuyen: async () => quyen.cao, coQuyenHienNut: async () => true }))
import * as A from '@/app/actions'
import * as L from '@/app/ticket/loi-actions'
import * as D from '@/app/ticket/dau-ticket-actions'
import * as S from '@/app/khach/[id]/sdt-actions'
import * as T from '@/app/khach/[id]/thong-tin-khac-actions'
import { cskhDb } from './nguon'
import { dongTicketMd } from './ticket'

const LOCAL = process.env.CSKH_NGUON === 'md' && /^http:\/\/(127\.|localhost|172\.)[^/]*:54341$/.test(process.env.MD_SUPABASE_URL ?? '')

it.runIf(LOCAL)('đi hết đường ghi MD trên DB local', { timeout: 90000 }, async () => {
  const ok = (r: { ok: boolean; error?: string }, viec: string) => { if (!r.ok) throw new Error(`${viec}: ${r.error}`) }
  const so = () => '09' + String(Date.now()).slice(-8)
  const don = async () => { const c = (await A.listKhachHang('demo dot hai')).rows.map((x: { id: string }) => x.id); if (c.length) ok(await A.xoaHangLoat('cs_customers', c), 'dọn khách DEMO') }
  await don()
  // Khách
  const s1 = so(); const k1 = await A.taoKhachChoDuyet({ full_name: 'DEMO Đợt Hai', primary_phone: s1, address: 'Số 1 Láng', province: 'Hà Nội',
    sdt_phu: [{ phone: '0900000001', contact_name: 'Vợ' }], dia_chi_phu: [{ dia_chi: 'Kho Thử', loai: 'cty', tinh: 'Hà Nội' }] })
  ok(k1, 'tạo khách'); const a = (k1 as { id: string }).id
  const k2 = await A.taoKhachChoDuyet({ full_name: 'DEMO Đợt Hai' }); ok(k2, 'tạo khách 2'); const b = (k2 as { id: string }).id
  const trung = await A.taoKhachChoDuyet({ full_name: 'x', primary_phone: s1 }); expect(trung.ok).toBe(false)
  ok(await S.suaTruongKhach(a, 'province', 'Hưng Yên'), 'sửa tỉnh')
  ok(await S.datDiaChiMacDinh(a, 'Kho Thử'), 'địa chỉ mặc định')
  ok(await T.luuThongTinKhac(a, [{ nhan: 'Sinh nhật', noiDung: '1/1' }]), 'thông tin khác')
  expect((await T.thongTinKhacCuaKhach(a)).map((x) => x.nhan)).toEqual(['Sinh nhật'])
  const dc = await A.diaChiCuaKhach(a); expect(dc.map((x) => [x.dia_chi, x.loai])).toEqual([['Kho Thử', 'cty'], ['Số 1 Láng', 'nha']])
  ok(await A.suaDiaChiKhachAction(dc[0].id, a, { dia_chi: 'Kho Sửa', loai: 'khac', ghi_chu: 'g' }), 'sửa địa chỉ')
  const h = await A.getCustomer(a); expect(h.customer).toMatchObject({ province: 'Hưng Yên', address: 'Kho Thử', primary_phone: s1 }); expect(h.contacts).toHaveLength(1)
  expect((await A.khachDayDu(a))?.dia_chi_phu).toHaveLength(2)
  expect((await A.listKhachHang('demo dot hai')).rows.map((x: { id: string }) => x.id).sort()).toEqual([a, b].sort())
  // Trùng
  const cap = (await A.capKhachNghiTrung()).filter((c) => [c.giu.id, c.gop.id].includes(b)); expect(cap.length).toBe(1)
  ok(await A.danhDauKhongTrung(a, b), 'không trùng'); expect((await A.capKhachNghiTrung()).filter((c) => [c.giu.id, c.gop.id].includes(b))).toHaveLength(0)
  // Ticket
  const t = await A.createTicket({ customer_id: b, ticket_type: 'Lỗi máy', description: 'máy rò nước dưới chân', dong_may: [{ serial: '', mo_ta: 'rò ở chân' }] })
  ok(t, 'tạo ticket'); const ma = (t as { code: string }).code; expect(ma).toMatch(/^THU-/)
  ok(await A.updateTicket(ma, { khan: true, last_note: 'tóm tắt' }), 'sửa ticket')
  ok(await A.nhanTicket(ma), 'nhận ticket')
  ok(await D.datNgayBao(ma, '2026-12-20'), 'ngày báo'); expect((await D.docThemTicket(ma)).ngay_bao).toBe('2026-12-20')
  const tk = await A.getTicket(ma); expect(JSON.stringify(tk)).toContain('tóm tắt')
  const dong = (await L.dongMayTheoTickets([ma]))[ma]; expect(dong).toHaveLength(1); expect(dong[0].loi_code).toBe('RO-RI-NUOC')
  ok(await L.suaDongMay(dong[0].id, { loi_code: 'MUI-LA' }), 'đổi lỗi')
  ok(await L.xacNhanHuongXuLy(dong[0].id, 'thay gioăng', false), 'hướng xử lý')
  const d2 = (await L.dongMayTheoTickets([ma]))[ma][0]; expect([d2.loi_code, d2.huong_xu_ly]).toEqual(['MUI-LA', 'thay gioăng'])
  const may = (await cskhDb().from('v_installed_base').select('serial, customer_id').not('customer_id', 'is', null).limit(1).single()).data as { serial: string }
  const sai = await L.doiMayTicket(ma, may.serial); expect(sai).toEqual({ ok: false, error: 'Máy này không thuộc khách của ticket' })
  // Ghi chú, vật tư, doanh số
  ok(await A.addTicketNote(ma, 'ghi chú 1'), 'ghi chú'); const n = (await A.listTicketNotes(ma))[0]; expect([n.noi_dung, n.tac_gia]).toEqual(['ghi chú 1', 'ai@gwt.vn'])
  ok(await A.updateTicketNote(n.id, ma, { noi_dung: 'ghi chú sửa' }), 'sửa ghi chú'); expect((await A.listTicketNotes(ma))[0].noi_dung).toBe('ghi chú sửa')
  ok(await A.addTicketItem(ma, { loai: 'doi_may', serial_cu: 'A', serial_moi: 'B', mo_ta: 'đổi' } as never), 'vật tư')
  expect((await A.listTicketItems(ma)).map((x) => [x.loai, x.serial_moi])).toEqual([['doi_may', 'B']])
  expect(Array.isArray(await A.doanhSoCskh())).toBe(true)
  expect((await A.searchTickets(ma)).rows.map((r) => r.ticket_code)).toEqual([ma])
  expect((await A.searchTickets('', undefined, false, undefined, { cot: 'hoat_dong', chieu: 'giam' } as never)).rows.length).toBeGreaterThan(0)
  // Chuyến kỹ thuật xong → đóng ticket
  const t3 = await A.createTicket({ customer_id: b, ticket_type: 'Lỗi máy', description: 'DEMO chưa xử lý', dong_may: [{ serial: '', mo_ta: 'x' }] }); ok(t3, 'ticket 3')
  expect((await dongTicketMd((t3 as { code: string }).code, 'ai@gwt.vn')).error?.message).toMatch(/chưa ghi xử lý/)
  expect(await dongTicketMd(ma, 'ai@gwt.vn')).toEqual({ error: null, count: 1 }); expect(await dongTicketMd(ma, 'ai@gwt.vn')).toEqual({ error: null, count: 0 })
  // Hàng chờ: nhân viên gửi → quản lý duyệt / từ chối
  quyen.cao = false
  const g = await S.suaTruongKhach(b, 'notes', 'qua duyệt'); expect(g).toEqual({ ok: true, applied: false })
  await S.suaTruongKhach(b, 'notes', 'bị từ chối'); quyen.cao = true
  const cho = (await A.listYeuCauThayDoi()).filter((y) => y.ban_ghi_id === b); expect(cho).toHaveLength(2)
  ok(await A.tuChoiYeuCau(cho.find((y) => y.payload?.notes === 'bị từ chối')!.id, 'sai'), 'từ chối')
  ok(await A.duyetYeuCau(cho.find((y) => y.payload?.notes === 'qua duyệt')!.id), 'duyệt'); expect((await A.getCustomer(b)).customer?.notes).toBe('qua duyệt')
  // Gộp b → a, dọn
  ok(await A.deXuatGopKhach(b, a), 'gộp'); const g2 = await A.getCustomer(b)
  expect(g2.customer).toMatchObject({ primary_phone: s1, address: 'Kho Thử' }); expect(g2.contacts).toHaveLength(1); expect(await A.diaChiCuaKhach(b)).toHaveLength(2)
  expect((await T.thongTinKhacCuaKhach(b)).map((x) => x.nhan)).toEqual(['Sinh nhật']); expect((await A.getCustomer(a)).customer).toMatchObject({ trang_thai: 'da_xoa' })
  expect((await A.listNhatKyThaoTac('dat_ngay_bao')).rows[0]).toMatchObject({ actor: 'ai@gwt.vn', doi_tuong: `ticket:${ma}` })
  ok(await A.updateTicket(ma, { description: 'DEMO đợt 2 — bỏ' }), 'dọn'); await don()
})
