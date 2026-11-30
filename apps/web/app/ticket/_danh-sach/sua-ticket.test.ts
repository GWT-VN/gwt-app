import { describe, expect, test, vi } from 'vitest'

vi.mock('@/app/actions', () => ({ updateTicket: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/app/ticket/loi-actions', () => ({}))
vi.mock('@/app/ticket/trang-thai-actions', () => ({
  doiTrangThai: vi.fn(async () => ({ ok: true })),
  lanKhiDong: vi.fn(async () => ({ thieu: [{ id: 'r2', lan: 2, khachBao: null }], conMo: 1 })),
}))

import { updateTicket } from '@/app/actions'
import { doiTrangThai, type LanDong } from '@/app/ticket/trang-thai-actions'
import { keoTrangThai } from './sua-ticket'
import { ghiTrangThaiSauTao, moLaiTrongPhien } from './luu-ticket'

const o = (id: string, nhom: 'Open' | 'Done' | 'Cancel') => ({ id, nhan: id, mau: 'gray' as const, nhom, macDinh: false, nguongNgay: null, an: false })
const ds = [o('cho-khach', 'Open'), o('doi-may', 'Done')]

describe('keoTrangThai — kéo thẻ Kanban (nhóm theo Trạng thái, md)', () => {
  test('sang cột option → lạc quan state = nhóm của option, lưu bằng doiTrangThai (không updateTicket)', async () => {
    const k = keoTrangThai('TK-1', 'doi-may', ds)!
    expect(k.moi).toEqual({ state: 'Done', trang_thai: ds[1] })
    await k.luu()
    expect(doiTrangThai).toHaveBeenCalledWith('TK-1', 'doi-may')
    expect(updateTicket).not.toHaveBeenCalled()
  })
  test('cột không phải option → null (đường cũ)', () => {
    expect(keoTrangThai('TK-1', 'Open', ds)).toBeNull()
  })
  test('sang cột Done khi còn lần thiếu xử lý → mở hộp; Huỷ → ném AbortError (thẻ về cột cũ, không báo), không đổi trạng thái', async () => {
    vi.mocked(doiTrangThai).mockClear()
    const dong = { mo: vi.fn(async (): Promise<LanDong[] | false> => false), daDong: new Map<string, LanDong[]>() }
    const e = await keoTrangThai('TK-1', 'doi-may', ds, dong)!.luu().catch((x: unknown) => x)
    expect(dong.mo).toHaveBeenCalledWith('TK-1', ds[1], { thieu: [{ id: 'r2', lan: 2, khachBao: null }], conMo: 1 })
    expect(e instanceof DOMException && e.name === 'AbortError').toBe(true)
    expect(doiTrangThai).not.toHaveBeenCalled()
  })
  test('đóng qua hộp (đóng luôn lần mở) rồi kéo về cột Open (Hoàn tác) → trả trạng thái cũ các lần trong cùng RPC, rồi quên', async () => {
    vi.mocked(doiTrangThai).mockClear()
    const LD: LanDong[] = [{ id: '11111111-1111-4111-8111-111111111111', status: 'cho_xu_ly' }]
    const dong = { mo: vi.fn(async (): Promise<LanDong[] | false> => LD), daDong: new Map<string, LanDong[]>() }
    await keoTrangThai('TK-1', 'doi-may', ds, dong)!.luu()
    expect(doiTrangThai).not.toHaveBeenCalled() // hộp tự ghi + đóng
    expect(dong.daDong.get('TK-1')).toEqual(LD)
    await keoTrangThai('TK-1', 'cho-khach', ds, dong)!.luu()
    expect(doiTrangThai).toHaveBeenCalledWith('TK-1', 'cho-khach', { traLan: LD })
    expect(dong.daDong.has('TK-1')).toBe(false)
  })
  test('mở lại (đổi nhóm sang Open) → nhớ trong phiên để dải gợi ý đóng không hiện ngay', async () => {
    vi.mocked(doiTrangThai).mockResolvedValueOnce({ ok: true, lanDong: [], doiNhom: true })
    await keoTrangThai('TK-8', 'cho-khach', ds)!.luu()
    expect(moLaiTrongPhien.has('TK-8')).toBe(true)
  })
  test('lỗi lưu → ném để thẻ về cột cũ', async () => {
    vi.mocked(doiTrangThai).mockResolvedValueOnce({ ok: false, error: 'Trạng thái không dùng được' })
    await expect(keoTrangThai('TK-1', 'cho-khach', ds)!.luu()).rejects.toThrow('Trạng thái không dùng được')
  })
})

describe('ghiTrangThaiSauTao — tạo ticket md', () => {
  const ds2 = [{ ...o('moi', 'Open'), macDinh: true }, o('cho-khach', 'Open')]
  test('option không mặc định → doiTrangThai (RPC set_ticket_status) với đúng id; mặc định → không gọi', async () => {
    vi.mocked(doiTrangThai).mockClear()
    expect(await ghiTrangThaiSauTao('TK-9', 'cho-khach', ds2)).toBe(true)
    expect(doiTrangThai).toHaveBeenCalledWith('TK-9', 'cho-khach')
    vi.mocked(doiTrangThai).mockClear()
    expect(await ghiTrangThaiSauTao('TK-9', 'moi', ds2)).toBe(true)
    expect(doiTrangThai).not.toHaveBeenCalled()
  })
  test('RPC lỗi (ticket chưa có ở MD) → false để form báo cảnh báo', async () => {
    vi.mocked(doiTrangThai).mockResolvedValueOnce({ ok: false, error: 'Không thấy ticket' })
    expect(await ghiTrangThaiSauTao('TK-9', 'cho-khach', ds2)).toBe(false)
  })
})

