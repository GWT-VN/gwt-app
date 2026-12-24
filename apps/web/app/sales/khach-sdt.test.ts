import { beforeEach, describe, expect, it, vi } from 'vitest'

const { tao, sua } = vi.hoisted(() => ({ tao: vi.fn(async () => ({ customer_code: 'KA00009' })), sua: vi.fn(async () => {}) }))
let sdtCu: string | null = null
let sdtChuan: string | null = null
vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
vi.mock('@/lib/nen-tang/db', () => ({
  dataClient: () => {
    const b: Record<string, unknown> = {}
    for (const m of ['from', 'select', 'eq']) b[m] = () => b
    b.maybeSingle = async () => ({ data: { phone: sdtCu, phone_chuan: sdtChuan }, error: null })
    return b
  },
}))
vi.mock('@/lib/nen-tang/gac-cong', () => ({ coTheVaoSales: () => true }))
vi.mock('@/lib/nen-tang/phien', () => ({ requireNhanSu: vi.fn(async () => ({})), layNhanVien: vi.fn(async () => ({ email: 's@gwt.vn' })) }))
vi.mock('@/lib/nen-tang/nhat-ky', () => ({ ghiAudit: vi.fn(async () => {}) }))
vi.mock('./_db', async (goc) => ({ ...(await goc<object>()), createCustomer: tao, updateCustomer: sua }))

import { suaKhach, taoKhach } from './actions'
import type { CustomerInput } from './_types'

const LOI = { ok: false, error: 'Số điện thoại phải có 10 hoặc 11 số, bắt đầu bằng 0.' }
const vao = (phone: string) => ({ name: 'A', phone }) as CustomerInput
beforeEach(() => { tao.mockClear(); sua.mockClear(); sdtCu = null; sdtChuan = null })

describe('SĐT khách Sales', () => {
  it('tạo với 12345 → chặn, không ghi', async () => {
    expect(await taoKhach(vao('12345'))).toEqual(LOI)
    expect(tao).not.toHaveBeenCalled()
  })
  it('sửa sang số sai → chặn; số cũ sai sẵn giữ nguyên → lưu', async () => {
    sdtCu = '0900000001'
    expect(await suaKhach('KA00001', vao('12345'))).toEqual(LOI)
    expect(sua).not.toHaveBeenCalled()
    sdtCu = '12345'
    expect((await suaKhach('KA00001', vao('12345'))).ok).toBe(true)
  })
  it('số cũ sai, lưu kèm dấu: form nạp phone_chuan → vẫn lưu được ô khác', async () => {
    sdtCu = '12.345'
    sdtChuan = '12345'
    expect((await suaKhach('KA00001', vao('12345'))).ok).toBe(true)
  })
  it('khách Sheet (KH…): ô SĐT không do app ghi → không chặn', async () => {
    expect((await suaKhach('KH00001', vao('12345'))).ok).toBe(true)
  })
})
