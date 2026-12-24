import { beforeEach, expect, it, vi } from 'vitest'

// Mỗi request một đối tượng headers riêng (Next trả đúng đối tượng đó cho mọi lần gọi headers() trong request).
let yeuCau: Headers | null
vi.mock('next/headers', () => ({
  headers: async () => {
    if (!yeuCau) throw new Error('ngoài request')
    return yeuCau
  },
}))
import { gopTheoYeuCau } from './moi-yeu-cau'

beforeEach(() => {
  yeuCau = new Headers()
})

it('cùng request: gọi song song hay nối tiếp vẫn chỉ đọc một lượt', async () => {
  const doc = vi.fn(async () => ({}))
  const gop = gopTheoYeuCau(doc)
  const [a, b] = await Promise.all([gop(), gop()])
  expect(await gop()).toBe(a)
  expect(b).toBe(a)
  expect(doc).toHaveBeenCalledTimes(1)
})

it('request khác KHÔNG dùng chung — không lẫn người đăng nhập', async () => {
  let ai = 'nguoi-1'
  const gop = gopTheoYeuCau(async () => ai)
  expect(await gop()).toBe('nguoi-1')
  yeuCau = new Headers()
  ai = 'nguoi-2'
  expect(await gop()).toBe('nguoi-2')
})

it('tham số khác nhau đọc riêng; hai hàm không lẫn kết quả của nhau', async () => {
  const doc = vi.fn(async (x: string) => x)
  const gop = gopTheoYeuCau(doc)
  const khac = gopTheoYeuCau(async (x: string) => `khac-${x}`)
  expect([await gop('a'), await gop('b'), await gop('a'), await khac('a')]).toEqual(['a', 'b', 'a', 'khac-a'])
  expect(doc).toHaveBeenCalledTimes(2)
})

it('ngoài request: chạy thẳng, không giữ lại', async () => {
  yeuCau = null
  const doc = vi.fn(async () => 1)
  const gop = gopTheoYeuCau(doc)
  await gop()
  await gop()
  expect(doc).toHaveBeenCalledTimes(2)
})
