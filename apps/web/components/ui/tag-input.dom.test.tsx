// @vitest-environment jsdom
import { useState, type ComponentProps } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { DsRoot } from './ds-root'
import { TagInput } from './tag-input'

type Them = Partial<ComponentProps<typeof TagInput>>

/** TagInput có điều khiển như màn thật; `doi` ghi lại mọi lần đổi. */
function Mau({ dau = [], doi, ...them }: Them & { dau?: string[]; doi?: (v: string[]) => void }) {
  const [v, setV] = useState(dau)
  return (
    <DsRoot>
      <TagInput
        aria-label="Email nhận báo cáo"
        value={v}
        onValueChange={(x) => {
          doi?.(x)
          setV(x)
        }}
        placeholder="Gõ rồi Enter"
        {...them}
      />
      <button type="button">Sau</button>
    </DsRoot>
  )
}

const o = () => screen.getByRole('textbox', { name: 'Email nhận báo cáo' }) as HTMLInputElement
const chip = () => [...document.querySelectorAll('[data-slot="tag-input-tag"]')].map((x) => x.textContent)

test('Enter, dấu phẩy, Tab, blur đều chốt giá trị; bỏ khoảng trắng hai đầu; ô gõ trống lại', async () => {
  const user = userEvent.setup()
  render(<Mau />)
  await user.type(o(), '  an  {Enter}')
  await user.type(o(), 'binh,')
  await user.type(o(), 'chi')
  await user.tab()
  expect(document.activeElement?.textContent).toBe('Sau')
  await user.click(o())
  await user.type(o(), 'dung')
  await user.click(screen.getByRole('button', { name: 'Sau' }))
  expect(chip()).toEqual(['an', 'binh', 'chi', 'dung'])
  expect(o().value).toBe('')
})

test('dán chuỗi có phẩy / xuống dòng → tách nhiều chip, bỏ trùng và mảnh trống', async () => {
  const user = userEvent.setup()
  const doi = vi.fn()
  render(<Mau dau={['an']} doi={doi} />)
  await user.click(o())
  await user.paste('binh, an\nchi,,\nbinh')
  expect(chip()).toEqual(['an', 'binh', 'chi'])
  expect(doi).toHaveBeenCalledTimes(1)
  expect(o().value).toBe('')
})

test('giá trị trùng bị bỏ qua, không gọi onValueChange', async () => {
  const user = userEvent.setup()
  const doi = vi.fn()
  render(<Mau dau={['an']} doi={doi} />)
  await user.type(o(), 'an{Enter}')
  expect(doi).not.toHaveBeenCalled()
  expect(chip()).toEqual(['an'])
})

test('toiDa: đủ số thì không nhận thêm, báo lỗi, chữ ở lại ô', async () => {
  const user = userEvent.setup()
  render(<Mau dau={['an', 'binh']} toiDa={2} />)
  await user.type(o(), 'chi{Enter}')
  expect(chip()).toEqual(['an', 'binh'])
  expect(o().value).toBe('chi')
  expect(document.getElementById(o().getAttribute('aria-describedby')!)?.textContent).toBe('Tối đa 2 giá trị.')
})

test('kiemTra: giá trị sai ở lại ô + aria-invalid + câu lỗi; sửa đúng thì lỗi mất', async () => {
  const user = userEvent.setup()
  render(<Mau kiemTra={(v) => (v.includes('@') ? null : 'Email phải có @.')} />)
  await user.type(o(), 'an{Enter}')
  expect(chip()).toEqual([])
  expect(o().value).toBe('an')
  expect(o().getAttribute('aria-invalid')).toBe('true')
  expect(document.getElementById(o().getAttribute('aria-describedby')!)?.textContent).toBe('Email phải có @.')
  await user.type(o(), '@gwt.vn{Enter}')
  expect(chip()).toEqual(['an@gwt.vn'])
  expect(o().getAttribute('aria-invalid')).toBeNull()
  expect(document.querySelector('[data-slot="field-error"]')).toBeNull()
})

test('Backspace khi ô trống bỏ chip cuối; × bỏ đúng chip và trả focus về ô gõ', async () => {
  const user = userEvent.setup()
  render(<Mau dau={['an', 'binh', 'chi']} />)
  await user.click(o())
  await user.keyboard('x{Backspace}')
  expect(chip()).toEqual(['an', 'binh', 'chi'])
  await user.keyboard('{Backspace}')
  expect(chip()).toEqual(['an', 'binh'])
  await user.click(screen.getByRole('button', { name: 'Bỏ an' }))
  expect(chip()).toEqual(['binh'])
  expect(document.activeElement).toBe(o())
})

test('chiDoc: không có ×, không gõ, Backspace không bỏ chip', async () => {
  const user = userEvent.setup()
  const doi = vi.fn()
  render(<Mau dau={['an', 'binh']} chiDoc doi={doi} />)
  expect(screen.queryByRole('button', { name: /^Bỏ / })).toBeNull()
  expect(o().readOnly).toBe(true)
  await user.click(o())
  await user.keyboard('chi{Enter}{Backspace}')
  expect(chip()).toEqual(['an', 'binh'])
  expect(doi).not.toHaveBeenCalled()
})

test('khung dùng controlOutlineWithin (focus-within 2px màu chữ chính), chip = Badge soft', () => {
  render(<Mau dau={['an']} />)
  const khung = document.querySelector('[data-slot="tag-input"]')!
  expect(khung.className).toContain('focus-within:[box-shadow:inset_0_0_0_2px_var(--foreground)]')
  expect(khung.querySelector('[data-slot="badge"]')?.getAttribute('data-variant')).toBe('soft')
})

test('trùng khác hoa/thường bị bỏ ("CSKH" = "cskh")', async () => {
  const user = userEvent.setup()
  render(<Mau dau={['CSKH']} />)
  await user.type(o(), 'cskh{Enter}')
  expect(chip()).toEqual(['CSKH'])
})
