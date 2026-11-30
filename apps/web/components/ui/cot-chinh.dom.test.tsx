// @vitest-environment jsdom
// Cột chính / phụ (CEO 30/11): cột chính đứng ĐẦU bất kể thứ tự đã lưu, không ẩn / dời; ô chính 550 14/20 gray-900, ô phụ
// 520 13/18 --color-text-cot-phu (token ds/chu-cot-bang.css). jsdom không chạy CSS Tailwind → kiểm vai ô (`data-vai`) + lớp token; số px
// thật đo trên trình duyệt (report task 1, vòng 3c).
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, test } from 'vitest'
import { DsRoot } from './ds-root'
import { Table, TableBody, TableCell, TableHeader, TableRow } from './table'
import { KeoCot, TieuDeCot } from './tieu-de-cot'
import { anDuoc, coDinh, docUrlCot, giuCotKhoa, type CotBang } from './use-cot-bang'

const COT: CotBang[] = [
  { id: 'khach', ten: 'Khách', kieu: 'thuong', khoa: true, chinh: true },
  { id: 'ma', ten: 'Mã', kieu: 'thuong' },
  { id: 'ngay', ten: 'Ngày', kieu: 'thuong' },
]

describe('cột chính luôn đứng đầu', () => {
  test('thứ tự đã lưu (URL cot_thu_tu) đẩy cột khác lên trước → cột chính vẫn về vị trí 1, phần còn lại giữ thứ tự đã lưu', () => {
    expect(docUrlCot(new URLSearchParams('cot_thu_tu=ngay,ma,khach'), COT).thuTu).toEqual(['khach', 'ngay', 'ma'])
    expect(giuCotKhoa(['ma', 'ngay', 'khach'], COT)).toEqual(['khach', 'ma', 'ngay'])
  })
  test('cột chính không có `khoa` (bảng không ghim) vẫn cố định đầu, không ẩn được', () => {
    const cot: CotBang[] = [{ id: 'viec', ten: 'Việc', kieu: 'thuong', chinh: true }, { id: 'uu', ten: 'Ưu tiên', kieu: 'thuong' }]
    expect(giuCotKhoa(['uu', 'viec'], cot)).toEqual(['viec', 'uu'])
    expect(coDinh(cot[0])).toBe(true)
    expect(anDuoc(cot[0])).toBe(false)
    expect(docUrlCot(new URLSearchParams('cot_an=viec'), cot).an).toEqual([])
  })
})

describe('ô chính / phụ', () => {
  test('Table cotChinh: ô cột chính = token --text-cot-chinh + --color-text-cot-chinh; ô khác = --text-cot-phu + --color-text-cot-phu; không cotChinh → như cũ', () => {
    render(
      <DsRoot>
        <Table aria-label="Có chính" cotChinh="khach">
          <TableBody>
            <TableRow>
              <TableCell cot="khach">An</TableCell>
              <TableCell cot="ma">TK-1</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <Table aria-label="Thường">
          <TableBody>
            <TableRow>
              <TableCell cot="ma">TK-2</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </DsRoot>,
    )
    const chinh = screen.getByText('An')
    const phu = screen.getByText('TK-1')
    expect(chinh.getAttribute('data-vai')).toBe('chinh')
    expect(chinh.className).toContain('[font:var(--text-cot-chinh)]')
    expect(chinh.className).toContain('text-(--color-text-cot-chinh)')
    expect(phu.getAttribute('data-vai')).toBe('phu')
    expect(phu.className).toContain('[font:var(--text-cot-phu)]')
    expect(phu.className).toContain('text-(--color-text-cot-phu)')
    const cu = screen.getByText('TK-2')
    expect(cu.hasAttribute('data-vai')).toBe(false)
    expect(cu.className).not.toMatch(/text-cot-|muted-foreground/)
  })
  test('token: chính 550 14px/20px màu gray-900, phụ 520 13px/18px, trong vùng [data-ds="v2"]; globals.css nạp file', () => {
    const css = readFileSync(resolve(process.cwd(), 'ds/chu-cot-bang.css'), 'utf-8')
    expect(css).toContain('[data-ds="v2"]')
    expect(css).toContain('--text-cot-chinh: 550 14px/20px var(--font-sans);')
    expect(css).toContain('--color-text-cot-chinh: var(--gray-900);')
    expect(css).toContain('--text-cot-phu: 520 13px/18px var(--font-sans);')
    expect(readFileSync(resolve(process.cwd(), 'app/globals.css'), 'utf-8')).toContain('@import "../ds/chu-cot-bang.css"')
  })
})

describe('con trỏ tiêu đề cột chính / khoá', () => {
  test('cột chính (không kéo được): tay trỏ, không lớp grab; Space không nhấc (body không bàn tay nắm)', async () => {
    const user = userEvent.setup()
    render(
      <DsRoot>
        <KeoCot cot={COT} doiCho={() => {}}>
          <Table layout="fixed" cotChinh="khach">
            <TableHeader>
              <TableRow>
                {COT.map((c, i) => (
                  <TieuDeCot key={c.id} cot={c} viTri={i} coDan={{ rong: 100, onDoi: () => {} }} moLoc={{ dang: false, onMo: () => {} }} />
                ))}
              </TableRow>
            </TableHeader>
          </Table>
        </KeoCot>
      </DsRoot>,
    )
    const nut = screen.getByRole('button', { name: /^Khách/ })
    expect(nut.className).toContain('cursor-pointer')
    expect(nut.closest('th')!.className).not.toMatch(/cursor-grab/)
    nut.focus()
    await user.keyboard(' ')
    await act(() => new Promise((r) => setTimeout(r, 30)))
    expect(document.body.hasAttribute('data-keo-cot')).toBe(false)
  })
})

