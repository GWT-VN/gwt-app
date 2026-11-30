import { describe, expect, test, vi } from 'vitest'

vi.mock('@/app/actions', () => ({ updateTicket: vi.fn(async () => ({ ok: true })) }))
vi.mock('@/app/ticket/loi-actions', () => ({}))
vi.mock('@/app/ticket/trang-thai-actions', () => ({ doiTrangThai: vi.fn(async () => ({ ok: true })) }))

import { updateTicket } from '@/app/actions'
import { doiTrangThai } from '@/app/ticket/trang-thai-actions'
import { keoTrangThai } from './sua-ticket'
import { ghiTrangThaiSauTao } from './luu-ticket'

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

