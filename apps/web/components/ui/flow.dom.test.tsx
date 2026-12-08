// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Flow, FlowList, FlowNode, FlowParallel } from './flow'

test('Flow: vùng cuộn có tên + focus được, các bước đọc theo đúng thứ tự', () => {
  render(
    <Flow aria-label="Quy trình ticket">
      <FlowNode trangThai="xong">Mới</FlowNode>
      <FlowNode trangThai="dang">Đang xử lý</FlowNode>
      <FlowNode>Chờ khách</FlowNode>
      <FlowNode>Xong</FlowNode>
    </Flow>,
  )
  const vung = screen.getByRole('region', { name: 'Quy trình ticket' })
  expect(vung.tabIndex).toBe(0)
  expect(vung.className).toContain('overflow-auto')
  const ds = within(vung).getByRole('list')
  expect(within(ds).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    'Mới, đã xong',
    'Đang xử lý',
    'Chờ khách',
    'Xong',
  ])
})

test('FlowNode: chỉ bước "dang" mang aria-current="step"; bước "tat" mang aria-disabled + data-trang-thai', () => {
  render(
    <Flow>
      <FlowNode trangThai="xong">A</FlowNode>
      <FlowNode trangThai="dang" moTa="KTV đang kiểm">B</FlowNode>
      <FlowNode trangThai="tat">C</FlowNode>
    </Flow>,
  )
  const [a, b, c] = screen.getAllByRole('listitem')
  expect(b.getAttribute('aria-current')).toBe('step')
  expect(a.hasAttribute('aria-current')).toBe(false)
  expect(c.hasAttribute('aria-current')).toBe(false)
  expect(b.textContent).toContain('KTV đang kiểm')
  expect(c.getAttribute('aria-disabled')).toBe('true')
  expect(c.getAttribute('data-trang-thai')).toBe('tat')
  expect(c.className).toContain('data-[trang-thai=tat]:before:opacity-50')
  expect(a.hasAttribute('aria-disabled')).toBe(false)
})

test('FlowParallel: danh sách lồng, mỗi nhánh một mục, có câu ẩn "Song song, N nhánh"; FlowList giữ thứ tự trong nhánh', () => {
  render(
    <Flow huong="doc">
      <FlowNode trangThai="xong">Lắp máy</FlowNode>
      <FlowParallel>
        <FlowNode>Kích hoạt BH</FlowNode>
        <FlowList>
          <FlowNode>Hẹn bảo trì</FlowNode>
          <FlowNode>Bảo trì lần 1</FlowNode>
        </FlowList>
      </FlowParallel>
    </Flow>,
  )
  expect(screen.getByRole('region').getAttribute('data-huong')).toBe('doc')
  const goc = screen.getAllByRole('list')[0]
  const mucGoc = within(goc).getAllByRole('listitem').filter((li) => li.parentElement === goc)
  expect(mucGoc).toHaveLength(2)
  const song = mucGoc[1]
  expect(song.querySelector('.sr-only')?.textContent).toBe('Song song, 2 nhánh')
  const dsNhanh = song.querySelector('ol')!
  expect(dsNhanh.getAttribute('role')).toBe('list')
  const nhanh = [...dsNhanh.children]
  expect(nhanh).toHaveLength(2)
  expect(nhanh[0].textContent).toBe('Kích hoạt BH')
  const chuoi = within(nhanh[1] as HTMLElement).getByRole('list')
  expect(within(chuoi).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Hẹn bảo trì', 'Bảo trì lần 1'])
})
