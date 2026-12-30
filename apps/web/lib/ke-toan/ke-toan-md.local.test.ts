/**
 * Khu Kế toán (đợt 7): server action THẬT trên Masterdata LOCAL, kho tệp thật ở máy. Kỳ thử 2031-xx, tự dọn.
 * Mặc định bỏ qua; chạy: set -a; . <(grep -vE "^#|^$" .env.local); set +a; CSKH_NGUON=md npx vitest run lib/ke-toan/ke-toan-md.local.test.ts
 */
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('server-only', () => ({}))
vi.mock('@/lib/nen-tang/nhat-ky', () => ({ ghiAudit: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: (u: string) => { throw new Error('CHUYỂN ' + u) } }))
const tt = vi.hoisted(() => ({ email: 'dev.admin@gwt.vn', vaiTro: ['admin'] }))
vi.mock('@/lib/nen-tang/phien', () => ({ requireNhanSu: async () => ({ email: tt.email }), layNhanVien: async () => ({ email: tt.email, vai_tro: tt.vaiTro }) }))
import * as K from '@/app/ke-toan/actions'
import { goi } from '@/app/ke-toan/_gac'
import { mdClient } from '@/lib/nen-tang/db'

const LOCAL = process.env.CSKH_NGUON === 'md' && /^http:\/\/(127\.|localhost|172\.)[^/]*:54341$/.test(process.env.MD_SUPABASE_URL ?? '')
type Ky = { id: number; ky: string; so_dong_vao: number }
const kyDangCo = async (ky: string) => (await goi<Ky[]>('ky_list')).find((k) => k.ky === ky)
const dong = (khoa: string, them: object = {}) => ({
  direction: 'vao', line_key: 'thu-' + khoa, row_order: 1, so_hd: '1', ten_ban: 'CONG TY VI DU A', ten_hang: 'Hang vi du', thanh_tien: 1000, raw: ['C26'],
  engine_code: null, engine_conf: 'khong ro', code: null, ...them,
})
const taiLen = async (ky: string) => {
  const r = await K.linkTaiLen(ky, [{ ten: 'Tháng 1 (bản cuối).xlsx' }, { ten: 'goc.xlsx', goc: true }])
  if (!r.ok) throw new Error(r.error)
  return r.links
}
const put = (url: string) => fetch(url, { method: 'PUT', headers: { 'Content-Type': K_XLSX }, body: new Uint8Array([80, 75, 3, 4]) })
const K_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

afterAll(async () => {
  if (!LOCAL) return
  const kho = mdClient().storage.from('accounting')
  for (const p of ['2031-01', '2031-01/goc', '2031-02', '2031-02/goc', '2031-03', '2031-03/goc']) {
    const { data } = await kho.list(p)
    const ds = (data ?? []).filter((f) => f.id).map((f) => `${p}/${f.name}`)
    if (ds.length) await kho.remove(ds)
  }
  const kt = mdClient().schema('accounting')
  await kt.from('corrections').delete().eq('seller_norm', 'cong ty vi du a')
  await kt.from('periods').delete().like('ky', '2031-%')
  await kt.from('rules').delete().eq('pattern', 'cong ty vi du a')
})
beforeEach(() => { tt.email = 'dev.admin@gwt.vn'; tt.vaiTro = ['admin'] })

describe.skipIf(!LOCAL)('khu Kế toán trên DB máy', () => {
  it('nạp danh mục gán mã: có mã chi phí, danh mục hàng', async () => {
    const e = await K.napEngine()
    if (!e.ok) throw new Error(e.error)
    expect(e.engine.kmcp.length).toBeGreaterThan(20)
    expect(e.engine.catalog.length).toBeGreaterThan(100)
    expect(e.engine.kmcp[0]).toEqual({ ma: expect.any(String), ten: expect.any(String), tkNoDefault: expect.any(String) })
    expect(e.engine.thongKe).toEqual({ ncc: expect.any(Object), prefix: expect.any(Object) })
  })

  it('tải tệp rồi nhập → có kỳ; nhập với tệp chưa tải xong hoặc của kỳ khác → lỗi, không đẻ kỳ', async () => {
    const [ghep, goc] = await taiLen('2031-01')
    expect(ghep.duong_dan).toMatch(/^2031-01\/[0-9a-f-]{36}-[\w.-]+\.xlsx$/)
    expect(goc.duong_dan).toMatch(/^2031-01\/goc\//)
    const vao = { ky: '2031-01', tenTep: 'a.xlsx', duongDan: ghep.duong_dan, headers: { vao: ['Ký hiệu'], ra: [] }, rows: JSON.stringify([dong('1'), dong('2')]) }
    expect(await K.nhapKy(vao)).toEqual({ ok: false, error: expect.stringContaining('chưa tải lên xong') })
    expect(await kyDangCo('2031-01')).toBeUndefined()
    expect((await put(ghep.url)).ok).toBe(true)
    expect(await K.nhapKy({ ...vao, ky: '2031-02' })).toEqual({ ok: false, error: expect.any(String) })
    expect(await K.nhapKy({ ...vao, rows: '[{"direction":"vao","line_key":"x","row_order":"khong phai so"}]' })).toEqual({ ok: false, error: expect.any(String) })
    expect(await kyDangCo('2031-02')).toBeUndefined()
    expect(await kyDangCo('2031-01')).toBeUndefined()
    expect(await K.nhapKy(vao)).toMatchObject({ ok: true, ketQua: { inserted: 2, updated: 0, missing: 0, canh_bao: 2 } })
    expect((await kyDangCo('2031-01'))?.so_dong_vao).toBe(2)
  })

  it('kỳ sai dạng → không cấp link; người ngoài khu → bị đưa về trang chủ', async () => {
    expect(await K.linkTaiLen('../2031-01', [{ ten: 'a.xlsx' }])).toEqual({ ok: false, error: expect.any(String) })
    tt.vaiTro = ['sales']
    await expect(K.napEngine()).rejects.toThrow('CHUYỂN /?loi=khong_du_quyen')
    await expect(K.linkTaiLen('2031-01', [{ ten: 'a.xlsx' }])).rejects.toThrow('CHUYỂN')
  })

  describe('sửa một kỳ', () => {
    const KY = '2031-03'
    type Dong = { id: number; line_key: string; code: string | null; code_name: string | null; tk_no: string | null; tk_co: string | null; note_for_accountant: string | null; can_xem: boolean }
    const ds = async (h: 'vao' | 'ra' = 'vao') => goi<Dong[]>('dong_list', { p_period_id: (await kyDangCo(KY))!.id, p_direction: h })
    const mot = async (khoa: string, h: 'vao' | 'ra' = 'vao') => (await ds(h)).find((d) => d.line_key === 'thu-' + khoa)!
    let cp: { ma: string; ten: string; tkNoDefault: string }, hang: { ma: string; ten: string }
    const nap = async () => {
      const e = await K.napEngine(); if (!e.ok) throw new Error(e.error)
      cp = e.engine.kmcp.find((k) => k.tkNoDefault)!; hang = e.engine.catalog.find((c) => !c.ma.startsWith('cp.'))!
      if (!(await kyDangCo(KY))) await goi('nhap_ky', { p_ky: KY, p_file_name: 'a.xlsx', p_storage_path: KY + '/a.xlsx', p_headers: {}, p_rows: [dong('a'), dong('b', { ten_hang: 'Phi vi du thang nay' }), dong('r', { direction: 'ra' })] })
    }

    it('ô chọn: mỗi mã một lần, mã chi phí theo danh mục chi phí (+ cp.muahang); chọn cp.muahang ghi TK 156, dịch vụ không có TK thì để trống', async () => {
      await nap()
      const r = await K.danhMucMa(); if (!r.ok) throw new Error(r.error)
      const ma = r.ma.map((m) => m.gt), kmcp = new Set((await K.napEngine() as { engine: { kmcp: { ma: string }[] } }).engine.kmcp.map((k) => k.ma))
      expect(ma.filter((m, i) => ma.indexOf(m) !== i)).toEqual([])
      expect(ma.filter((m) => m.startsWith('cp.') && !kmcp.has(m))).toEqual(['cp.muahang'])
      const b = await mot('b')
      expect(await K.suaDong({ lineId: b.id, code: 'cp.muahang' })).toEqual({ ok: true })
      expect(await mot('b')).toMatchObject({ code: 'cp.muahang', tk_no: '156', tk_co: '331' })
      expect(await K.suaDong({ lineId: b.id, code: 'DVLD' })).toEqual({ ok: true })
      expect(await mot('b')).toMatchObject({ code: 'DVLD', tk_no: null, tk_co: '331' })
      await K.suaDong({ lineId: b.id, code: null })
    })
    it('đổi mã → tên + TK theo danh mục, TK Có 331; bán ra không ghi TK, không nhận mã chi phí; mã lạ → lỗi, dòng không đổi', async () => {
      await nap()
      const a = await mot('a'), r = await mot('r', 'ra')
      expect(await K.suaDong({ lineId: a.id, code: cp.ma })).toEqual({ ok: true })
      expect(await mot('a')).toMatchObject({ code: cp.ma, code_name: cp.ten, tk_no: cp.tkNoDefault, tk_co: '331', can_xem: false })
      expect(await K.suaDong({ lineId: a.id, note: 'Xem lại' })).toEqual({ ok: true })
      expect(await mot('a')).toMatchObject({ code: cp.ma, tk_no: cp.tkNoDefault, note_for_accountant: 'Xem lại' })
      expect(await K.suaDong({ lineId: a.id, code: 'ma-khong-co' })).toEqual({ ok: false, error: expect.stringContaining('ma-khong-co') })
      expect(await mot('a')).toMatchObject({ code: cp.ma })
      expect(await K.suaDong({ lineId: r.id, code: cp.ma })).toEqual({ ok: false, error: expect.any(String) })
      expect(await K.suaDong({ lineId: r.id, code: hang.ma })).toEqual({ ok: true })
      expect(await mot('r', 'ra')).toMatchObject({ code: hang.ma, code_name: hang.ten, tk_no: null, tk_co: null })
      expect(await K.suaDong({ lineId: -1, code: cp.ma })).toEqual({ ok: false, error: expect.stringContaining('không còn') })
    })

    it('đặt luật từ một dòng rồi gỡ → danh sách luật như cũ; dòng chưa có mã thì không đặt được', async () => {
      await nap()
      const luat = async () => (await goi<{ id: number; pattern: string }[]>('luat_list')).map((l) => l.pattern).sort()
      const truoc = await luat(), a = await mot('a'), b = await mot('b')
      const d = await K.datLuat({ lineId: a.id, kind: 'supplier' })
      if (!d.ok) throw new Error(d.error)
      expect(d.moi).toBe(true)
      expect(await luat()).toEqual([...truoc, 'cong ty vi du a'].sort())
      expect(await K.datLuat({ lineId: a.id, kind: 'supplier' })).toEqual({ ok: true, id: d.id, moi: false })
      expect(await K.tatLuat(d.id)).toEqual({ ok: true })
      expect(await luat()).toEqual(truoc)
      expect(await K.datLuat({ lineId: b.id, kind: 'keyword' })).toEqual({ ok: false, error: expect.stringContaining('Chọn mã') })
    })

    it('đánh dấu đã gửi, sửa tiếp → đếm "sửa thêm"; xem lại không đổi mã thì không tính', async () => {
      await nap()
      expect(await K.danhDauDaGui(KY)).toEqual({ ok: true })
      const k = async () => (await kyDangCo(KY)) as unknown as { status: string; edits_after_sent: number }
      expect(await k()).toMatchObject({ status: 'da_gui', edits_after_sent: 0 })
      const b = await mot('b')
      await K.suaDong({ lineId: b.id, code: cp.ma })
      expect((await k()).edits_after_sent).toBe(1)
      await K.suaDong({ lineId: b.id })
      expect((await k()).edits_after_sent).toBe(1)
      expect(await K.danhDauDaGui('2031-11')).toEqual({ ok: false, error: expect.any(String) })
    })

    it('dữ liệu xuất: chưa có tệp trên kho → câu lỗi; có tệp → link + dòng hai hướng + danh mục, bỏ dòng không còn trong tệp', async () => {
      await nap()
      expect(await K.duLieuXuat(KY)).toEqual({ ok: false, error: expect.stringContaining('Nhập lại thư mục') })
      const [{ duong_dan, url }] = await taiLen(KY)
      await put(url)
      await goi('nhap_ky', { p_ky: KY, p_file_name: 'b.xlsx', p_storage_path: duong_dan, p_headers: {}, p_rows: [dong('a'), dong('r', { direction: 'ra' })] })
      const x = await K.duLieuXuat(KY)
      if (!x.ok) throw new Error(x.error)
      expect((await fetch(x.goc)).ok).toBe(true)
      expect([x.vao.length, x.ra.length]).toEqual([1, 1])
      expect(x.vao[0]).toMatchObject({ rowOrder: 1, soHd: '1', code: cp.ma, tkCo: '331', note: 'Xem lại' })
      expect(x.danhMucVao[0]).toEqual({ ma: expect.any(String), ten: expect.any(String), tkNo: expect.any(String) })
      expect(x.danhMucRa.some((m) => m.ma.startsWith('cp.'))).toBe(false)
    })
    it('ghi chú và mã sửa độc lập; bán ra đổi mã thì nhóm theo mã mới; Excel nhận loại dòng theo mã đang chốt', async () => {
      await nap()
      const a = await mot('a'), r = await mot('r', 'ra')
      await Promise.all([K.suaDong({ lineId: a.id, code: hang.ma }), K.suaDong({ lineId: a.id, note: 'Hỏi lại' })])
      expect(await mot('a')).toMatchObject({ code: hang.ma, note_for_accountant: 'Hỏi lại' })
      const may = (await K.napEngine() as { engine: { catalog: { ma: string; capHai?: string; capBa?: string }[] } }).engine.catalog.find((c) => c.capHai === 'POU')!
      await K.suaDong({ lineId: r.id, code: may.ma })
      expect(await mot('r', 'ra')).toMatchObject({ code: may.ma, product_group: expect.stringMatching(/^POU/) })
      const [{ duong_dan, url }] = await taiLen(KY); await put(url)
      await goi('nhap_ky', { p_ky: KY, p_file_name: 'a.xlsx', p_storage_path: duong_dan, p_headers: {}, p_rows: [dong('a'), dong('b', { ten_hang: 'Phi vi du thang nay' }), dong('r', { direction: 'ra' })] })
      const loai = async () => { const x = await K.duLieuXuat(KY); if (!x.ok) throw new Error(x.error); return x.vao[0].engineKind }
      expect(await loai()).toBe('goods')
      await K.suaDong({ lineId: a.id, code: cp.ma }); expect(await loai()).toBe('kmcp')
      await K.suaDong({ lineId: a.id, code: 'cp.muahang' }); expect(await loai()).toBe('muahang')
    })
  })
})
