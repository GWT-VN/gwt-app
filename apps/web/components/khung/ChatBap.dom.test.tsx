// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ChatBap } from './ChatBap'
import type { HopBap, TinBap } from '@/lib/bap/hoi-thoai'

const hop = (v: Partial<HopBap>): HopBap => ({ duocDung: true, chuaBat: false, ds: [], id: null, tin: [], ...v })
const tin = (v: Partial<TinBap>): TinBap => ({ id: 'x', minh: false, chu: '', tt: 'done', loi: null, tep: [], ...v })
let tra: HopBap[]
const goi = vi.fn<typeof fetch>(async () => Response.json(tra.length > 1 ? tra.shift() : tra[0]))
beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', goi)
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  Element.prototype.scrollTo ??= () => {}
})
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); goi.mockClear() })
const cho = (ms = 0) => act(() => vi.advanceTimersByTimeAsync(ms))

it('hỏi → hỏi lại tới khi xong → thôi hỏi', async () => {
  const cau = tin({ id: 'a', minh: true, chu: 'CTS20?' })
  tra = [hop({}), hop({ id: 'c', tin: [cau, tin({ id: 'b', tt: 'answering' })] }), hop({ id: 'c', tin: [cau, tin({ id: 'b', chu: 'Dạ **12 tháng**' })] })]
  render(<ChatBap />)
  await cho()
  const o = screen.getByLabelText('Câu hỏi cho Bắp')
  fireEvent.change(o, { target: { value: 'CTS20?' } })
  fireEvent.keyDown(o, { key: 'Enter', shiftKey: true })
  expect(goi).toHaveBeenCalledTimes(1)
  fireEvent.keyDown(o, { key: 'Enter' })
  await cho()
  expect(JSON.parse(String(goi.mock.calls[1][1]?.body))).toEqual({ id: null, chu: 'CTS20?', trang: '/' })
  expect(screen.getByText('Bắp đang tìm')).toBeTruthy()
  await cho(1000)
  expect(screen.getByText('12 tháng').tagName).toBe('STRONG')
  await cho(5000)
  expect(goi).toHaveBeenCalledTimes(3)
})

it('máy chủ thiếu khoá → nói rõ, khoá ô gõ; tài khoản lạ → nói rõ', async () => {
  tra = [hop({ chuaBat: true })]
  render(<ChatBap />)
  await cho()
  expect((screen.getByLabelText('Câu hỏi cho Bắp') as HTMLTextAreaElement).disabled).toBe(true)
  expect(screen.getByText(/thiếu khoá Claude API/)).toBeTruthy()
  cleanup()
  tra = [hop({ duocDung: false })]
  render(<ChatBap />)
  await cho()
  expect(screen.getByText('Tài khoản chưa dùng được Bắp')).toBeTruthy()
})

it('trang chủ Wiki: mở ra là cuộc mới, bấm gợi ý là hỏi, ô tìm luôn còn; thiếu khoá thì khoá gợi ý', async () => {
  tra = [hop({ ds: [{ id: 'cu', ten: 'Cuộc cũ' }] }), hop({ id: 'c', tin: [tin({ id: 'a', minh: true, chu: 'hỏi' }), tin({ id: 'b', chu: 'đáp' })] })]
  render(<ChatBap phai={<span>ô tìm</span>} />)
  expect(screen.getByText('ô tìm')).toBeTruthy()
  await cho()
  expect(goi.mock.calls[0][0]).toBe('/bap?id=')
  fireEvent.click(screen.getByRole('button', { name: 'WH30A bảo hành mấy năm?' }))
  await cho()
  expect(JSON.parse(String(goi.mock.calls[1][1]?.body))).toMatchObject({ id: null, chu: 'WH30A bảo hành mấy năm?' })
  expect(screen.getByText('đáp')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Hỏi Bắp' })).toBeNull()
  cleanup()
  tra = [hop({ chuaBat: true })]
  render(<ChatBap phai={<span>ô tìm</span>} />)
  await cho()
  expect((screen.getByRole('button', { name: 'WH30A bảo hành mấy năm?' }) as HTMLButtonElement).disabled).toBe(true)
})

it('câu trả lời không nhúng ảnh, không ra link ngoài; link trong app bấm được', async () => {
  const chu = '![x](https://xau.example/?d=bi-mat) [ngoài](https://xau.example/a) [lẩn](//xau.example) [TK-1](/ticket/TK-1)'
  tra = [hop({ id: 'c', tin: [tin({ id: 'b', chu })] })]
  const { container } = render(<ChatBap />)
  await cho()
  expect(container.querySelector('img')).toBeNull()
  expect([...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['/ticket/TK-1'])
  expect(screen.getByText(/ngoài/)).toBeTruthy()
})

it('trang chủ app: lời chào, câu gợi ý, việc cần chú ý; Bắp lỗi hoặc chưa có quyền thì việc cần chú ý vẫn còn', async () => {
  const nha = <ChatBap phai={null} nha={{ chao: 'Chào An, hôm nay cần gì?', goiY: ['Tuần này bảo trì những ai?'], duoi: <p>3 việc giao cho bạn</p> }} />
  tra = [hop({}), hop({ id: 'c', tin: [tin({ id: 'a', minh: true, chu: 'hỏi' }), tin({ id: 'b', chu: 'đáp' })] })]
  render(nha)
  expect(screen.getByRole('heading', { name: 'Chào An, hôm nay cần gì?' })).toBeTruthy()
  await cho()
  expect(screen.getByText('3 việc giao cho bạn')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Tuần này bảo trì những ai?' }))
  await cho()
  expect(JSON.parse(String(goi.mock.calls[1][1]?.body))).toMatchObject({ id: null, chu: 'Tuần này bảo trì những ai?' })
  expect(screen.queryByText('3 việc giao cho bạn')).toBeNull()
  cleanup()
  tra = [hop({ duocDung: false })]
  render(nha)
  await cho()
  expect(screen.getByText('3 việc giao cho bạn')).toBeTruthy()
  cleanup()
  goi.mockImplementationOnce(async () => new Response('hỏng', { status: 500 }))
  render(nha)
  await cho()
  expect(screen.getByText('Chưa mở được Bắp')).toBeTruthy()
  expect(screen.getByText('3 việc giao cho bạn')).toBeTruthy()
})

it('bấm câu gợi ý hai lần khi máy chủ chưa kịp nhận → chỉ gửi một câu', async () => {
  tra = [hop({})]
  render(<ChatBap phai={null} nha={{ chao: 'Chào', goiY: ['Tuần này bảo trì những ai?'], duoi: null }} />)
  await cho()
  goi.mockImplementation(() => new Promise(() => {}))
  const n = goi.mock.calls.length
  const nut = screen.getByRole('button', { name: 'Tuần này bảo trì những ai?' })
  fireEvent.click(nut)
  fireEvent.click(nut)
  await cho()
  expect(goi.mock.calls.length - n).toBe(1)
  expect(nut).toHaveProperty('disabled', true)
})
