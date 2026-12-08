// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { InlineCopy } from './inline-copy'

const writeText = vi.fn<(chu: string) => Promise<void>>()
beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
})

test('chép chữ của children, nhãn đọc "Chép <nhan>"', async () => {
  render(<InlineCopy nhan="SĐT">0901234567</InlineCopy>) // pii-ok: số giả
  fireEvent.click(screen.getByRole('button', { name: 'Chép SĐT' }))
  expect(writeText).toHaveBeenCalledWith('0901234567') // pii-ok: số giả
  expect((await screen.findByText('Đã chép')).getAttribute('aria-live')).toBe('polite')
})

test('value thắng children (children không phải chuỗi)', () => {
  render(
    <InlineCopy value="SN-DEMO-001">
      <b>SN-DEMO-001 ↗</b>
    </InlineCopy>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Chép giá trị' }))
  expect(writeText).toHaveBeenCalledWith('SN-DEMO-001')
})

test('bấm nút không nổi lên onClick của dòng', () => {
  const moDong = vi.fn()
  render(
    <div role="row" onClick={moDong}>
      <InlineCopy nhan="serial">SN-DEMO-002</InlineCopy>
    </div>,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Chép serial' }))
  expect(moDong).not.toHaveBeenCalled()
})

test('clipboard bị chặn: không vỡ, không báo "Đã chép"', async () => {
  writeText.mockRejectedValue(new Error('chặn'))
  render(<InlineCopy>0901234567</InlineCopy>) // pii-ok: số giả
  fireEvent.click(screen.getByRole('button'))
  await Promise.resolve()
  expect(screen.queryByText('Đã chép')).toBeNull()
})
