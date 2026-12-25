import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const gia = vi.hoisted(() => ({
  user: null as null | { email: string; user_metadata: Record<string, unknown> },
  nenTang: { duocVao: true } as { duocVao: boolean; lyDo?: string },
  cs: true,
  signOut: vi.fn(async () => ({})),
  ghiMoi: vi.fn(async () => {}),
}))
vi.mock('@/lib/nen-tang/db', () => ({
  authClient: async () => ({ auth: {
    getUser: async () => ({ data: { user: gia.user } }),
    exchangeCodeForSession: async () => ({ data: { user: gia.user }, error: null }),
    signOut: gia.signOut,
  } }),
}))
vi.mock('@/lib/nen-tang/phien', () => ({
  kiemTraVaoNenTang: async () => gia.nenTang,
  kiemTraVaoCua: async () => ({ duocVao: gia.cs }),
  ghiNhanNhanVienMoi: gia.ghiMoi,
}))

import { GET as googleVe } from '../callback/route'
import { GET as vaoCua } from './route'

const di = async (goi: typeof vaoCua, duong: string) => (await goi(new NextRequest('https://app.test' + duong))).headers.get('location')

beforeEach(() => {
  gia.user = { email: 'nv@gwt.test', user_metadata: {} }
  gia.nenTang = { duocVao: true }
  gia.cs = true
  gia.signOut.mockClear(); gia.ghiMoi.mockClear()
})

// Hai đường đăng nhập phải cho CÙNG kết quả. Đường mật khẩu trước đây gọi Server Action: mã action đổi theo mỗi bản đẩy nên trang
// mở từ bản cũ bị trả 409 "Không kết nối được máy chủ" dù phiên đã tạo xong (CEO gặp 24/12).
describe.each([['mật khẩu', vaoCua, '/auth/vao-cua'], ['Google', googleVe, '/auth/callback?code=x']] as const)('vào cửa sau đăng nhập — %s', (_, goi, duong) => {
  it('mọi nhân sự → trang chủ, kể cả ngoài CSKH (CEO 25/12)', async () => {
    expect(await di(goi, duong)).toBe('https://app.test/')
    gia.cs = false
    expect(await di(goi, duong)).toBe('https://app.test/')
  })
  it('mật khẩu quản trị cấp chưa đổi → màn đổi mật khẩu', async () => {
    gia.user!.user_metadata = { phai_doi_mat_khau: true }
    expect(await di(goi, duong)).toBe('https://app.test/auth/doi-mat-khau')
  })
  it('bị khoá → huỷ phiên, báo lý do, không để email trên URL', async () => {
    gia.nenTang = { duocVao: false, lyDo: 'bi_khoa' }
    expect(await di(goi, duong)).toBe('https://app.test/login?loi=bi_khoa')
    expect(gia.signOut).toHaveBeenCalledOnce()
    expect(gia.ghiMoi).not.toHaveBeenCalled()
  })
  it('@gwt.vn lần đầu → tạo hồ sơ chờ duyệt', async () => {
    gia.nenTang = { duocVao: false, lyDo: 'cho_duyet' }
    expect(await di(goi, duong)).toBe('https://app.test/login?loi=cho_duyet')
    expect(gia.ghiMoi).toHaveBeenCalledWith('nv@gwt.test')
  })
})

it('chưa có phiên → về đăng nhập, không vào được', async () => {
  gia.user = null
  expect(await di(vaoCua, '/auth/vao-cua')).toBe('https://app.test/login?loi=het_han')
})
