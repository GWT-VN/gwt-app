import { describe, expect, test, vi } from 'vitest'

vi.mock('@/app/actions', () => ({ updateTicket: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/app/ticket/loi-actions', () => ({}))
vi.mock('@/app/ticket/trang-thai-actions', () => ({
  doiTrangThai: vi.fn(async () => ({ ok: true })),
  lanKhiDong: vi.fn(async () => ({ thieu: [{ id: 'r2', lan: 2, khachBao: null }], conMo: 1 })),
}))

import { updateTicket } from '@/app/actions'
import { doiTrangThai, lanKhiDong, type LanDong } from '@/app/ticket/trang-thai-actions'
import { keoTrangThai } from './sua-ticket'
import { ghiTrangThaiSauTao, luuTrangThai, moLaiTrongPhien } from './luu-ticket'

const o = (id: string, nhom: 'Open' | 'Done' | 'Cancel') => ({ id, nhan: id, mau: 'gray' as const, nhom, macDinh: false, nguongNgay: null, an: false, khachThay: null, baoKhach: false })
const ds = [o('cho-khach', 'Open'), o('doi-may', 'Done'), o('khach-huy', 'Cancel')]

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
  test('đủ xử lý nhưng còn lần mở → KHÔNG mở hộp (UI không còn trạng thái từng lần): đóng thẳng kèm dongLan, nhớ để Hoàn tác', async () => {
    vi.mocked(doiTrangThai).mockClear()
    vi.mocked(lanKhiDong).mockResolvedValueOnce({ thieu: [], conMo: 2 })
    const LD: LanDong[] = [{ id: '33333333-3333-4333-8333-333333333333', status: 'cho_xu_ly' }]
    vi.mocked(doiTrangThai).mockResolvedValueOnce({ ok: true, lanDong: LD })
    const dong = { mo: vi.fn(async (): Promise<LanDong[] | false> => false), daDong: new Map<string, LanDong[]>() }
    await luuTrangThai('TK-4', ds[1], dong, 'Open')
    expect(dong.mo).not.toHaveBeenCalled()
    expect(doiTrangThai).toHaveBeenCalledWith('TK-4', 'doi-may', { dongLan: true })
    expect(dong.daDong.get('TK-4')).toEqual(LD)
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

describe('traLan — trả trạng thái lần lỗi hộp đóng vừa đóng', () => {
  const LD: LanDong[] = [{ id: '22222222-2222-4222-8222-222222222222', status: 'dang_xu_ly' }]
  const dongQuaHop = async () => {
    const dong = { mo: vi.fn(async (): Promise<LanDong[] | false> => LD), daDong: new Map<string, LanDong[]>() }
    await luuTrangThai('TK-2', ds[1], dong, 'Open')
    vi.mocked(doiTrangThai).mockClear()
    return dong
  }
  test('đóng rồi đổi sang Cancel → KHÔNG trả trạng thái lần lỗi, quên dấu', async () => {
    const dong = await dongQuaHop()
    await luuTrangThai('TK-2', ds[2], dong, 'Done')
    expect(doiTrangThai).toHaveBeenCalledWith('TK-2', 'khach-huy')
    expect(dong.daDong.has('TK-2')).toBe(false)
  })
  test('đóng rồi mở lại (sang Open) → trả', async () => {
    const dong = await dongQuaHop()
    await luuTrangThai('TK-2', ds[0], dong, 'Done')
    expect(doiTrangThai).toHaveBeenCalledWith('TK-2', 'cho-khach', { traLan: LD })
  })
  test('bấm Hoàn tác (về option cũ, kể cả Cancel) → trả', async () => {
    const dong = await dongQuaHop()
    await luuTrangThai('TK-2', ds[2], dong, 'Done', true)
    expect(doiTrangThai).toHaveBeenCalledWith('TK-2', 'khach-huy', { traLan: LD })
  })
  test('quá hạn toast (5 s) → mở lại tay (sang Open) không trả', async () => {
    vi.useFakeTimers()
    try {
      const dong = await dongQuaHop()
      vi.advanceTimersByTime(5001)
      await luuTrangThai('TK-2', ds[0], dong, 'Done')
      expect(doiTrangThai).toHaveBeenCalledWith('TK-2', 'cho-khach')
    } finally {
      vi.useRealTimers()
    }
  })
  test('Hoàn tác sau 6 s (toast bị giữ bởi rê chuột / focus) → VẪN trả — Hoàn tác không xét hạn', async () => {
    vi.useFakeTimers()
    try {
      const dong = await dongQuaHop()
      vi.advanceTimersByTime(6000)
      await luuTrangThai('TK-2', ds[0], dong, 'Done', true)
      expect(doiTrangThai).toHaveBeenCalledWith('TK-2', 'cho-khach', { traLan: LD })
    } finally {
      vi.useRealTimers()
    }
  })
  test('Kanban: kéo Cancel → Done (qua hộp) rồi Hoàn tác về Cancel → trả', async () => {
    vi.mocked(doiTrangThai).mockClear()
    const dong = { mo: vi.fn(async (): Promise<LanDong[] | false> => LD), daDong: new Map<string, LanDong[]>() }
    await keoTrangThai('TK-3', 'doi-may', ds, dong, 'Cancel')!.luu()
    await keoTrangThai('TK-3', 'khach-huy', ds, dong, 'Done', true)!.luu()
    expect(doiTrangThai).toHaveBeenCalledWith('TK-3', 'khach-huy', { traLan: LD })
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

