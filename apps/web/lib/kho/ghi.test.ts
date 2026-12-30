import { describe, expect, it, vi } from 'vitest'
import { HAM_GHI, NGUON_APP, doiLoiGhi, taoKhoGhi } from './ghi'
import { HAM_DOC, type GoiHam } from './doc'

/** Lời gọi hàm giả: ghi lại tên hàm + tham số (qua JSON như khi gửi thật → khoá undefined tự rơi), trả kết quả dựng sẵn theo tên hàm. `hong` = lỗi DB ném ra ở mọi lần gọi. */
function gia(traVe: Record<string, unknown>, hong?: Error) {
  const goi: { fn: string; p?: Record<string, unknown> }[] = []
  const rpc: GoiHam = async (fn, p) => { goi.push({ fn, p: JSON.parse(JSON.stringify(p)) }); if (hong) throw hong; return traVe[fn] }
  return { rpc, goi }
}

const loiDB = (message: string, code: string) => Object.assign(new Error(message), { code })

describe('lib/kho/ghi — ghi sổ kho qua 5 hàm wh_*', () => {
  it('danh sách hàm ghi: đúng 7 hàm, không lẫn với hàm đọc', () => {
    expect([...HAM_GHI].sort()).toEqual(['wh_bo_qua_dong', 'wh_cap_nhat_bao_cao', 'wh_duyet_dong', 'wh_huy_dong', 'wh_kiem_ke', 'wh_kiem_ke_kim_giang', 'wh_sua_dong'])
    for (const f of HAM_GHI) expect(HAM_DOC.has(f as never)).toBe(false)
  })

  it('suaDong: gọi một lần, kèm nguon app + email', async () => {
    const g = gia({ wh_sua_dong: { doi: 2, id: 42 } })
    const r = await taoKhoGhi(g.rpc, { nguoi: ' ai@gwt.vn ' }).suaDong(42, { qty: '5', internal_code: ' abc-1 ' }, 'nhắn nhầm')
    expect(r).toEqual({ doi: 2, id: 42 })
    expect(g.goi).toEqual([{ fn: 'wh_sua_dong', p: { id: 42, sua: { qty: 5, internal_code: 'ABC-1' }, ly_do: 'nhắn nhầm', nguon: NGUON_APP, nguoi: 'ai@gwt.vn' } }])
  })

  it('capNhatBaoCao: xem trước không ghi, ghi thì kèm ghi + email; số trong kết quả về number', async () => {
    const tra = { moc: false, truoc_luc: '2026-12-29T11:07:05+00:00', so_ma: 2, dong: [{ sp: 'A', ten: 'x', ma: 'A', truoc: '84', sau: '82', cach: 'da_dem', dem_luc: '2026-12-30T10:00:00+00:00' }] }
    const g = gia({ wh_cap_nhat_bao_cao: tra })
    const bc = { tep: 'a.xlsx', xuat_luc: '2026-12-30T18:00:00+07:00', items: [{ sp: 'A', ten: 'x', ton: 82 }] }
    const k = taoKhoGhi(g.rpc, { nguoi: 'ai@gwt.vn' })
    expect((await k.capNhatBaoCao('KG', bc)).dong[0]).toMatchObject({ truoc: 84, sau: 82, cach: 'da_dem', demLuc: '2026-12-30T10:00:00+00:00' })
    await k.capNhatBaoCao('KG', bc, true)
    expect(g.goi.map((x) => x.p)).toEqual([
      { kho: 'KG', ...bc, nguon: NGUON_APP, nguoi: 'ai@gwt.vn' }, { kho: 'KG', ...bc, ghi: true, nguon: NGUON_APP, nguoi: 'ai@gwt.vn' }])
  })

  it('lỗi nghiệp vụ (raise exception, P0001): hiện NGUYÊN câu tiếng Việt', async () => {
    const g = gia({}, loiDB('Dòng #9 đã huỷ / bỏ qua rồi', 'P0001'))
    await expect(taoKhoGhi(g.rpc, { nguoi: 'ai@gwt.vn' }).huyDong(9, 'trùng')).rejects.toThrow(/^Dòng #9 đã huỷ \/ bỏ qua rồi$/)
  })

  it('mất mạng giữa chừng: câu chung, KHÔNG tự gọi lại (tránh ghi hai lần)', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const g = gia({}, new Error('fetch failed'))
      await expect(taoKhoGhi(g.rpc, { nguoi: 'ai@gwt.vn' }).boQuaDong(3)).rejects.toThrow(/^Chưa ghi được sổ kho/)
      expect(g.goi).toHaveLength(1)
    } finally { log.mockRestore() }
  })

  it('kiểm dữ liệu TRƯỚC khi gọi: không người sửa, id hỏng, huỷ thiếu lý do, sửa rỗng → không chạm DB', async () => {
    const g = gia({})
    await expect(taoKhoGhi(g.rpc, { nguoi: '  ' }).boQuaDong(1)).rejects.toThrow(/Thiếu người sửa/)
    await expect(taoKhoGhi(g.rpc, { nguoi: 'a@gwt.vn' }).boQuaDong('1; drop')).rejects.toThrow(/Mã dòng sổ không hợp lệ/)
    await expect(taoKhoGhi(g.rpc, { nguoi: 'a@gwt.vn' }).huyDong(1, '   ')).rejects.toThrow(/cần ghi lý do/)
    await expect(taoKhoGhi(g.rpc, { nguoi: 'a@gwt.vn' }).suaDong(1, {})).rejects.toThrow(/Chưa đổi gì/)
    await expect(taoKhoGhi(g.rpc, { nguoi: 'a@gwt.vn' }).duyetDong(1, ' ')).rejects.toThrow(/Chưa chọn mã/)
    expect(g.goi).toEqual([])
  })

  it('duyetDong: mã viết hoa, có raw_norm thì gửi; không có thì bỏ khoá', async () => {
    const g = gia({ wh_duyet_dong: { id: 5, ma: 'LOI-RO-3' } })
    const kg = taoKhoGhi(g.rpc, { nguoi: 'ai@gwt.vn' })
    expect(await kg.duyetDong(5, 'loi-ro-3', 'loi loc ro so 3')).toEqual({ id: 5, ma: 'LOI-RO-3' })
    expect(g.goi[0].p).toEqual({ id: 5, ma: 'LOI-RO-3', raw_norm: 'loi loc ro so 3', nguon: 'app', nguoi: 'ai@gwt.vn' })
    await kg.duyetDong(5, 'LOI-RO-3')
    expect(g.goi[1].p).not.toHaveProperty('raw_norm')
  })

  it('kiemKe: bỏ ô trống, số "1,5" → 1.5, kho mặc định NX; kết quả numeric → number', async () => {
    const g = gia({ wh_kiem_ke: [{ internal_code: 'A', ton_truoc: '3', so_dem: '1.5', chenh: '-1.5', id: 77 }, { internal_code: 'B', ton_truoc: '2', so_dem: '2', chenh: '0', id: null }] })
    const r = await taoKhoGhi(g.rpc, { nguoi: 'ai@gwt.vn' }).kiemKe([{ internal_code: 'a', so_dem: '1,5' }, { internal_code: 'C', so_dem: '' }, { internal_code: 'b', so_dem: 2 }])
    expect(g.goi[0].p).toEqual({ kho: 'NX', items: [{ internal_code: 'A', so_dem: 1.5 }, { internal_code: 'B', so_dem: 2 }], nguon: 'app', nguoi: 'ai@gwt.vn' })
    expect(r).toEqual([{ internal_code: 'A', ton_truoc: 3, so_dem: 1.5, chenh: -1.5, id: 77 }, { internal_code: 'B', ton_truoc: 2, so_dem: 2, chenh: 0, id: null }])
  })

  it('kiemKe Kim Giang: đi hàm riêng, bắt buộc có giờ đếm xong', async () => {
    const g = gia({ wh_kiem_ke_kim_giang: [] })
    const k = taoKhoGhi(g.rpc, { nguoi: 'ai@gwt.vn' })
    await expect(k.kiemKe([{ internal_code: 'A', so_dem: 1 }], 'KG', '2026-12-30')).rejects.toThrow(/giờ đếm xong/)
    expect(g.goi).toEqual([])
    await k.kiemKe([{ internal_code: 'A', so_dem: 1 }], 'KG', '2026-12-30T17:00:00+07:00')
    expect(g.goi).toEqual([{ fn: 'wh_kiem_ke_kim_giang', p: { luc: '2026-12-30T17:00:00+07:00', items: [{ internal_code: 'A', so_dem: 1 }], nguon: 'app', nguoi: 'ai@gwt.vn' } }])
  })

  it('lỗi ràng buộc chỉ hiện hướng kiểm tra cho người dùng', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const e = doiLoiGhi(loiDB('violates check constraint wh_kiemke_nguon_check', '23514'))
      expect(e.message).toContain('Lịch sử sửa')
      expect(e.message).not.toContain('wh_kiemke_nguon_check')
    } finally {
      log.mockRestore()
    }
  })

  it('doiLoiGhi: thiếu hàm (chưa áp migration) / thiếu quyền EXECUTE → câu dễ hiểu', () => {
    expect(doiLoiGhi(loiDB('Could not find the function public.wh_sua_dong(p) in the schema cache', 'PGRST202')).message).toMatch(/chưa áp migration/)
    expect(doiLoiGhi(loiDB('permission denied for function wh_sua_dong', '42501')).message).toMatch(/chưa được cấp quyền ghi/)
  })

  it('thiếu khoá Masterdata (lỗi cấu hình) → câu rõ cho quản trị, không bảo "kiểm tra Lịch sử sửa"', async () => {
    const p = taoKhoGhi(async () => { throw new Error('Thiếu MD_SUPABASE_URL / MD_SUPABASE_SERVICE_ROLE_KEY') }, { nguoi: 'ai@gwt.vn' }).huyDong(1, 'trùng')
    await expect(p).rejects.toThrow(/thiếu MD_SUPABASE_URL.*chưa ghi gì/)
    await expect(p).rejects.not.toThrow(/Lịch sử sửa/)
  })
})
