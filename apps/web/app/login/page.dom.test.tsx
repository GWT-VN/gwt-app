// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const gia = vi.hoisted(() => ({ dangNhap: vi.fn(), thamSo: '' }))
vi.mock('@supabase/ssr', () => ({ createBrowserClient: () => ({ auth: { signInWithPassword: gia.dangNhap, signOut: vi.fn() } }) }))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(gia.thamSo) }))

import Login from './page'

beforeEach(() => {
  gia.thamSo = ''
  gia.dangNhap.mockReset()
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

it('dựng bằng DS: ô nhập có nhãn, nút chính trong thẻ', () => {
  render(<Login />)
  expect(screen.getByLabelText('Email')).toHaveProperty('dataset.slot', 'input')
  expect(screen.getByLabelText('Mật khẩu')).toHaveProperty('dataset.slot', 'input')
  expect(screen.getByRole('button', { name: 'Đăng nhập' }).closest('[data-slot=card]')).not.toBeNull()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Đăng nhập GWT')
})

it('sai mật khẩu → báo lỗi trong Alert, bấm lại được', async () => {
  gia.dangNhap.mockResolvedValue({ error: { message: 'x' } })
  render(<Login />)
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'nv@gwt.test' } })
  fireEvent.change(screen.getByLabelText('Mật khẩu'), { target: { value: 'sai' } })
  fireEvent.submit(screen.getByLabelText('Email').closest('form')!)
  expect((await screen.findByRole('alert')).textContent).toContain('Email hoặc mật khẩu không đúng.')
  expect(screen.getByRole('button', { name: 'Đăng nhập' })).toHaveProperty('disabled', false)
})

it('bị đá về kèm ?loi= → hiện đúng lý do', () => {
  gia.thamSo = 'loi=google'
  render(<Login />)
  expect(screen.getByRole('alert').textContent).toContain('Đăng nhập Google không thành công')
})
