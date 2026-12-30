/**
 * Kiểm phần Kế toán bằng số thật (T8: bản Python cũ; T9: kỳ đã chạy trên app). Repo công khai → dữ liệu nằm NGOÀI git, ở thư mục
 * `KE_TOAN_DU_LIEU` (t8/, t9/). Mặc định bỏ qua; chạy: KE_TOAN_DU_LIEU=../../data/ke-toan/kiem npx vitest run lib/ke-toan/so-that.local.test.ts
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { hard, norm, sd } from './chuan-hoa'
import { taoEngineDauRa } from './dau-ra'
import { taoEngineDauVao } from './dau-vao'
import { docThuMuc } from './doc-thu-muc'
import type { DuLieuEngine, Luat } from './kieu'
import { chuoiO, moWorkbook } from './nexia'
import { dienExcelHoaDon, type DongXuat } from './xuat-excel'

const goc = process.env.KE_TOAN_DU_LIEU ?? ''
const J = (f: string) => JSON.parse(readFileSync(join(goc, f), 'utf8'))

describe.skipIf(!goc || !existsSync(join(goc, 't8')))('T8: khớp bản Python', () => {
  /** Luật gốc từ file SQL seed (dòng `(kind, pattern, target, condition, priority, origin)`). */
  const luat = (): Luat[] => [...readFileSync(join(goc, 't8/luat-seed.sql'), 'utf8')
    .matchAll(/^\s*\('(supplier|keyword|product_name)', '((?:[^']|'')*)', '((?:[^']|'')*)', (null|'(?:[^']|'')*'), (\d+), '(\w+)'\)/gm)].map((m) => {
    const un = (s: string) => s.replace(/''/g, "'")
    return { kind: m[1] as Luat['kind'], pattern: un(m[2]), targetCode: un(m[3]), condition: m[4] === 'null' ? null : un(m[4].slice(1, -1)), priority: +m[5], origin: m[6] as Luat['origin'], active: true }
  })
  it('chuẩn hoá chữ', () => {
    const c = J('t8/chuan-hoa-cases.json') as Record<'norm' | 'sd' | 'hard', [string, string][]>
    for (const [k, f] of [['norm', norm], ['sd', sd], ['hard', hard]] as const) for (const [i, o] of c[k]) expect(f(i), i).toBe(o)
  })
  it('mua vào: mọi dòng Python gán bằng luật', () => {
    const eng = taoEngineDauVao({ luat: luat(), catalog: J('t8/catalog-t8.json'), kmcp: J('t8/kmcp.json') })
    const rows = (J('t8/t8-dau-vao.json').rows as { seller: string; desc: string; thue: number; expected: Record<string, string> }[])
      .filter((r) => ['override_ncc', 'override_kw', 'rule_ncc', 'rule_kw', 'goods'].includes(r.expected.nguon))
    const lech = rows.filter((r) => { const k = eng.phanLoai(r.seller, r.desc, r.thue), e = r.expected; return [k.code, k.tkNo, k.tkCo, k.vat1331, k.kind].join('|') !== [e.kmcp, e.tkno, e.tkco, e.vat, e.kind].join('|') })
    console.log(`T8 mua vào: so ${rows.length} dòng`)
    expect(rows.length).toBeGreaterThanOrEqual(250)
    expect(lech.map((r) => r.desc)).toEqual([])
  })
  it('bán ra: mã hàng + mã khách', () => {
    const eng = taoEngineDauRa({ luat: luat(), catalog: J('t8/catalog-t8.json'), kenh: [] })
    const lech = (J('t8/t8-dau-ra.json').rows as { desc: string; mst: string; buyer: string; expected: { ma: string; makh: string } }[])
      .filter((r) => { const k = eng.phanLoaiRa(r.desc, r.mst, r.buyer); return (r.expected.ma && k.code !== r.expected.ma) || k.customerCode !== r.expected.makh })
    expect(lech.map((r) => r.desc)).toEqual([])
  })
})

type DongDb = Record<string, string | number | boolean | null> & { line_key: string; row_order: number; thanh_tien: number }
describe.skipIf(!goc || !existsSync(join(goc, 't9')))('T9: thư mục cổng thuế thật', () => {
  const tep = (dau: string) => readdirSync(join(goc, 't9')).filter((f) => f.startsWith(dau)).map((f) => ({ ten: f, buf: new Uint8Array(readFileSync(join(goc, 't9', f))) }))
  const engine = (): DuLieuEngine => ({
    luat: J('t9/luat.json').map((l: Record<string, unknown>) => ({ ...l, targetCode: l.target_code })),
    catalog: J('t9/catalog.json').map((c: Record<string, string | null>) => ({ ma: c['Mã nội bộ'], ten: c['Tên ngắn gọn (đề xuất)'] ?? '', tinhChat: c['Tính chất'] ?? '', capHai: c['Danh mục cấp 2'] ?? undefined, capBa: c['Danh mục cấp 3'] ?? undefined })).filter((c: { ma: string; ten: string }) => c.ma && c.ten),
    kmcp: J('t9/kmcp.json').map((k: Record<string, string | null>) => ({ ma: k.ma, ten: k.ten ?? '', tkNoDefault: k.tk_no_default ?? '' })),
    kenh: [], thongKe: J('t9/hoc.json'),
  })
  const db = (h: 'vao' | 'ra') => J(`t9/dong-${h}.json`) as DongDb[]

  it('408 dòng: khoá, thứ tự, số tiền trùng dòng đã có trong DB', async () => {
    const kq = await docThuMuc(tep('2026-09_goc__'), { ky: null, bia: tep('_mau__')[0].buf, engine: engine() })
    if (!kq.ok) throw new Error(kq.loi.join('; '))
    expect([kq.ky, kq.tomTat.doiChieu, kq.rows.length]).toEqual(['2026-09', 'khop', 408])
    const cu = new Map([...db('vao'), ...db('ra')].map((d) => [d.line_key, d]))
    const khac = kq.rows.filter((r) => { const c = cu.get(r.line_key); return !c || c.row_order !== r.row_order || c.thanh_tien !== r.thanh_tien || c.so_hd !== r.so_hd })
    expect(khac).toHaveLength(0)
    const tong = (h: string) => Math.round(kq.rows.filter((r) => r.direction === h).reduce((s, r) => s + r.thanh_tien, 0))
    console.log('T9 tổng trước thuế', tong('vao'), tong('ra'), '| cần xem', kq.canXem, '| mã máy khác lần trước', kq.rows.filter((r) => (cu.get(r.line_key)!.engine_code || null) !== r.engine_code).length)
    expect([tong('vao'), tong('ra')]).toEqual((['vao', 'ra'] as const).map((h) => Math.round(db(h).reduce((s, d) => s + d.thanh_tien, 0))))
  }, 60_000)

  it('xuất Excel: mã trên từng dòng đúng DB, giữ bìa', async () => {
    const dong = (h: 'vao' | 'ra') => db(h).filter((d) => !d.missing_in_last_upload).map((d) => ({
      rowOrder: d.row_order, soHd: d.so_hd, code: d.code, codeName: d.code_name, tkNo: d.tk_no, tkCo: d.tk_co, vat1331: d.vat_1331, note: d.note_for_accountant, engineKind: d.engine_kind,
      customerCode: d.customer_code, productGroup: d.product_group, channelL1: d.channel_l1, channelL2: d.channel_l2, dealerName: d.dealer_name,
    }) as DongXuat)
    const wb = await moWorkbook(await dienExcelHoaDon({ goc: tep('2026-09__')[0].buf, vao: dong('vao'), ra: dong('ra') }))
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Sheet1', 'HĐ đầu vào', 'HĐ Đầu ra'])
    for (const [h, ten, cot] of [['vao', 'HĐ đầu vào', 'Mã KMCP (đề xuất)'], ['ra', 'HĐ Đầu ra', 'Mã hàng']] as const) {
      const ws = wb.getWorksheet(ten)!, tieuDe = (ws.getRow(1).values as unknown[]).map(String), c = tieuDe.indexOf(cot), so = tieuDe.findIndex((x) => sd(x) === sd('Số hóa đơn'))
      const ds = [...db(h)].sort((a, b) => a.row_order - b.row_order)
      expect(ds.filter((d, i) => chuoiO(ws.getRow(i + 2).getCell(c).value) !== (d.code ?? '') || chuoiO(ws.getRow(i + 2).getCell(so).value) !== d.so_hd)).toHaveLength(0)
    }
  }, 60_000)
})
