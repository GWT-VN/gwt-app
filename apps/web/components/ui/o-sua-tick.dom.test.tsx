// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { DsRoot } from './ds-root'
import { OSuaCongTac, OSuaTick } from './inline-edit'
import { KhungLuuDong } from './luu-dong'
import { Table, TableBody, TableCell, TableRow } from './table'
import { thongBao } from './sonner'

vi.mock('./sonner', () => ({ thongBao: { xong: vi.fn(), loi: vi.fn(), dangChay: vi.fn(), dong: vi.fn() } }))
const xong = vi.mocked(thongBao.xong)
const loi = vi.mocked(thongBao.loi)
beforeEach(() => {
  xong.mockClear()
  loi.mockClear()
})

/** Dòng giả: vỏ `KhungLuuDong` như TableRow / ListView; bấm dòng = mở bản ghi (ô tick không được nổi bọt lên). */
const moDong = vi.fn()
function Dong({ a, b }: { a: (v: boolean) => unknown; b: (v: boolean) => unknown }) {
  return (
    <DsRoot>
      <KhungLuuDong>
        {(nut) => (
          <div role="row" onClick={moDong}>
            <OSuaTick ma="NV-1" truong="Kho" value={false} onLuu={a} />
            <OSuaCongTac ma="NV-1" truong="Nhắc" value onLuu={b} />
            {nut}
          </div>
        )}
      </KhungLuuDong>
    </DsRoot>
  )
}

test('ngoài dòng: bấm tick là lưu ngay, toast có Hoàn tác', async () => {
  const user = userEvent.setup()
  const onLuu = vi.fn()
  render(
    <DsRoot>
      <OSuaTick ma="NV-1" truong="Kho" value={false} onLuu={onLuu} />
    </DsRoot>,
  )
  const o = screen.getByRole('checkbox', { name: 'Sửa Kho NV-1' })
  await user.click(o)
  expect(onLuu).toHaveBeenCalledWith(true)
  expect(o.getAttribute('aria-checked')).toBe('true')
  expect(xong).toHaveBeenCalledWith('NV-1: Kho → có', { hoanTac: expect.any(Function) })
})

test('trong dòng: tick + công tắc chỉ là nháp → [Lưu] ghi lần lượt theo thứ tự bấm; không mở dòng', async () => {
  const user = userEvent.setup()
  const thuTu: string[] = []
  const a = vi.fn(async () => void thuTu.push('a'))
  const b = vi.fn(async () => void thuTu.push('b'))
  render(<Dong a={a} b={b} />)
  await user.click(screen.getByRole('switch', { name: 'Sửa Nhắc NV-1' }))
  await user.click(screen.getByRole('checkbox', { name: 'Sửa Kho NV-1' }))
  expect(moDong).not.toHaveBeenCalled()
  expect(a).not.toHaveBeenCalled()
  expect(b).not.toHaveBeenCalled()
  expect(screen.getByRole('checkbox', { name: 'Sửa Kho NV-1' }).getAttribute('aria-checked')).toBe('true')
  await user.click(screen.getByRole('button', { name: 'Lưu' }))
  expect(b).toHaveBeenCalledWith(false)
  expect(a).toHaveBeenCalledWith(true)
  expect(thuTu).toEqual(['b', 'a'])
  // Lưu từ nút của dòng = người dùng đã xác nhận → toast không kèm Hoàn tác.
  expect(xong).toHaveBeenCalledWith('NV-1: Kho → có', undefined)
  expect(screen.queryByRole('button', { name: 'Lưu' })).toBeNull()
})

// jsdom không có bố cục → chỉ khẳng định cấu trúc; vị trí thật đo trên trình duyệt (24/12: nút nằm ngoài khung cuộn, x 2120 > 1806).
test('bảng rộng hơn khung: cụm nút dính mép phải khung CUỘN, lớp phủ không chặn bấm ô trong dòng', async () => {
  const user = userEvent.setup()
  render(
    <DsRoot>
      <Table>
        <TableBody>
          <TableRow>
            <TableCell>
              <OSuaTick ma="NV-1" truong="Kho" value={false} onLuu={vi.fn()} />
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </DsRoot>,
  )
  await user.click(screen.getByRole('checkbox', { name: 'Sửa Kho NV-1' }))
  const nut = document.querySelector('[data-slot=luu-dong]')!
  for (const c of ['sticky', 'right-0', 'pointer-events-auto']) expect(nut.classList.contains(c)).toBe(true)
  for (const c of ['absolute', 'inset-0', 'pointer-events-none', 'bg-transparent!']) expect(nut.parentElement!.classList.contains(c)).toBe(true)
})

test('trong dòng: Huỷ trả giá trị cũ; bấm lại về gốc = bỏ nháp', async () => {
  const user = userEvent.setup()
  const a = vi.fn()
  render(<Dong a={a} b={vi.fn()} />)
  const o = screen.getByRole('checkbox', { name: 'Sửa Kho NV-1' })
  await user.click(o)
  await user.click(screen.getByRole('button', { name: 'Huỷ' }))
  expect(o.getAttribute('aria-checked')).toBe('false')
  expect(screen.queryByRole('button', { name: 'Lưu' })).toBeNull()
  await user.click(o)
  await user.click(o)
  expect(screen.queryByRole('button', { name: 'Lưu' })).toBeNull()
  expect(a).not.toHaveBeenCalled()
})

test('lưu lỗi → ô về giá trị cũ + báo Thử lại', async () => {
  const user = userEvent.setup()
  render(
    <DsRoot>
      <OSuaCongTac ma="NV-1" truong="Nhắc" value={false} onLuu={async () => { throw new Error('mất mạng') }} />
    </DsRoot>,
  )
  const o = screen.getByRole('switch', { name: 'Sửa Nhắc NV-1' })
  await user.click(o)
  expect(o.getAttribute('aria-checked')).toBe('false')
  expect(loi).toHaveBeenCalledWith('NV-1: chưa lưu được Nhắc — mất mạng', { thuLai: expect.any(Function) })
})
