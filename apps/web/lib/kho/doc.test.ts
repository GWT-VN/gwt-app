import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { rpcMd } = vi.hoisted(() => ({ rpcMd: vi.fn() }))
vi.mock('@/lib/nen-tang/db', () => ({ mdClient: () => ({ rpc: rpcMd }) }))

import { daCauHinhKho, HAM_DOC, kho, MOI_TRANG, rpcKho, taoKho } from './doc'
import { nhanCanhBao, nhanTrangThai, linkTinDiscord } from './nhan'

/** Lời gọi hàm giả: ghi lại tên hàm + tham số, trả kết quả dựng sẵn theo tên hàm. */
function gia(traVe: Record<string, unknown>) {
  const goi: { fn: string; p?: Record<string, unknown> }[] = []
  const rpc = async (fn: string, p?: Record<string, unknown>) => { goi.push({ fn, p }); return traVe[fn] }
  return { rpc, goi }
}

describe('lib/kho/doc — sổ số lượng kho v2, CHỈ gọi hàm đọc wh_app_*', () => {
  it('danh sách hàm đọc: đúng 7 hàm wh_app_*, không có hàm ghi', () => {
    expect([...HAM_DOC].sort()).toEqual(['wh_app_bao_cao', 'wh_app_cho_duyet', 'wh_app_danh_muc', 'wh_app_lich_su_sua', 'wh_app_nhat_ky', 'wh_app_the_kho', 'wh_app_ton'])
    for (const f of HAM_DOC) expect(f).toMatch(/^wh_app_/)
    for (const f of HAM_DOC) expect(f).not.toMatch(/ghi|approve|reject|kiemke|kiem_ke|sua_dong|huy|duyet_dong|_ap$/)
  })

  it('nhatKy: trả kèm cờ sửa tay (sua_tay_luc / sua_tay_boi), thiếu thì null', async () => {
    const { rpc } = gia({ wh_app_nhat_ky: { tong: 2, dong: [
      { id: 1, qty: '2', sua_tay_luc: '2026-11-04T03:00:00Z', sua_tay_boi: 'ai@gwt.vn' },
      { id: 2, qty: '1' },
    ] } })
    const r = await taoKho(rpc).nhatKy()
    expect(r.dong[0]).toMatchObject({ qty: 2, sua_tay_luc: '2026-11-04T03:00:00Z', sua_tay_boi: 'ai@gwt.vn' })
    expect(r.dong[1]).toMatchObject({ sua_tay_luc: null, sua_tay_boi: null })
  })

  it('lichSuSua: lọc nguồn / hành động, phân trang; dong_id số → chuỗi', async () => {
    const { rpc, goi } = gia({ wh_app_lich_su_sua: { tong: 120, dong: [{ id: '7', dong_id: 42, hanh_dong: 'sua', nguon: 'app', truoc: { qty: 1 }, sau: { qty: 2 } }] } })
    const r = await taoKho(rpc).lichSuSua({ nguon: 'app', hanhDong: '', trang: 2 })
    expect(goi[0]).toEqual({ fn: 'wh_app_lich_su_sua', p: { nguon: 'app', gioi_han: MOI_TRANG, bo_qua: MOI_TRANG } })
    expect(r.tong).toBe(120)
    expect(r.dong[0]).toMatchObject({ id: 7, dong_id: '42', truoc: { qty: 1 }, sau: { qty: 2 } })
  })

  it('danhMuc: hàm KHÔNG tham số → không gửi p; bỏ mục thiếu mã', async () => {
    const { rpc, goi } = gia({ wh_app_danh_muc: [{ ma: 'A1', ten: 'Lõi A' }, { ma: null, ten: 'x' }, { ma: 'B2', ten: null }] })
    expect(await taoKho(rpc).danhMuc()).toEqual([{ ma: 'A1', ten: 'Lõi A' }, { ma: 'B2', ten: null }])
    expect(goi[0]).toEqual({ fn: 'wh_app_danh_muc', p: undefined })
  })

  it('nhatKy: bộ lọc trang → tham số hàm, bỏ ô trống, phân trang', async () => {
    const { rpc, goi } = gia({ wh_app_nhat_ky: { tong: 250, dong: [{ id: 1 }] } })
    const r = await taoKho(rpc).nhatKy({ kho: 'NX', loai: 'Xuất', trangThai: '', tuNgay: '2026-11-01', trang: 3 })
    expect(goi[0].p).toEqual({ kho: 'NX', loai: 'Xuất', tu_ngay: '2026-11-01', gioi_han: MOI_TRANG, bo_qua: 2 * MOI_TRANG })
    expect(r.tong).toBe(250)
  })

  it('ton: số dạng chuỗi (numeric của Postgres) → number; tổng hợp số mã / sắp hết / âm', async () => {
    const { rpc } = gia({ wh_app_ton: { kho: 'NX', cho_duyet: 3, ghi_gan_nhat: '2026-11-03T10:00:00Z', dong: [
      { internal_code: 'A', ten: 'Aa', danh_muc: 'POU', don_vi: 'Cái', tong_nhap: '6', tong_xuat: '3', dieu_chinh: '-1', ton: '2', ton_toi_thieu: '5', cap_nhat: '2026-11-02', canh_bao: 'sap_het' },
      { internal_code: 'B', ten: 'Bb', danh_muc: 'POU', don_vi: null, tong_nhap: '1', tong_xuat: '2', dieu_chinh: '0', ton: '-1', ton_toi_thieu: null, cap_nhat: '2026-11-02', canh_bao: 'am' },
    ] } })
    const r = await taoKho(rpc).ton()
    expect(r.dong[0].ton).toBe(2); expect(r.dong[0].dieu_chinh).toBe(-1); expect(r.dong[1].ton_toi_thieu).toBeNull()
    expect(r.tom).toEqual({ soMa: 2, sapHet: 1, am: 1, choDuyet: 3 })
  })

  it('theKho: mã rỗng → không gọi DB', async () => {
    const { rpc, goi } = gia({})
    expect(await taoKho(rpc).theKho('  ')).toBeNull()
    expect(goi).toHaveLength(0)
  })

  it('lỗi DB → câu chung kèm lý do', async () => {
    const rpc = async () => { throw new Error('fetch failed') }
    await expect(taoKho(rpc).choDuyet()).rejects.toThrow(/^Chưa đọc được dữ liệu kho \(fetch failed\)/)
  })
})

describe('nối sổ thật: khoá Masterdata dùng chung với CSKH (mdClient)', () => {
  beforeEach(() => { rpcMd.mockReset() })
  afterEach(() => { vi.unstubAllEnvs() })

  it('gọi hàm với tham số tên p; hàm không tham số thì không gửi gì', async () => {
    rpcMd.mockResolvedValue({ data: [], error: null })
    await kho().choDuyet('HCM')
    await kho().danhMuc()
    expect(rpcMd.mock.calls).toEqual([['wh_app_cho_duyet', { p: { kho: 'HCM' } }], ['wh_app_danh_muc', undefined]])
  })

  it('lỗi trả về giữ mã lỗi DB (P0001 = lỗi nghiệp vụ) cho lớp ghi', async () => {
    rpcMd.mockResolvedValue({ data: null, error: { message: 'Dòng #9 đã huỷ', code: 'P0001' } })
    await expect(rpcKho('wh_huy_dong', {})).rejects.toMatchObject({ message: 'Dòng #9 đã huỷ', code: 'P0001' })
  })

  it('daCauHinhKho: đủ cả URL lẫn khoá Masterdata mới tính là có', () => {
    vi.stubEnv('MD_SUPABASE_URL', 'https://x.test'); vi.stubEnv('MD_SUPABASE_SERVICE_ROLE_KEY', '')
    expect(daCauHinhKho()).toBe(false)
    vi.stubEnv('MD_SUPABASE_SERVICE_ROLE_KEY', 'k')
    expect(daCauHinhKho()).toBe(true)
  })
})

describe('lib/kho/nhan', () => {
  it('trạng thái dòng sổ, cảnh báo tồn, link tin Discord kho NX', () => {
    expect(nhanTrangThai('approved')).toBe('đã vào sổ')
    expect(nhanTrangThai('need_review')).toBe('chờ duyệt mã')
    expect(nhanCanhBao('sap_het')).toBe('Sắp hết')
    expect(nhanCanhBao(null)).toBe('')
    expect(linkTinDiscord('1500000000000000001')).toMatch(/discord\.com\/channels\/\d+\/1484056527173062737\/1500000000000000001$/)
    expect(linkTinDiscord('seed-x')).toBeNull()
  })
})
