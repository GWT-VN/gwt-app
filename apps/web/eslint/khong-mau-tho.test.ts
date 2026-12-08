/* eslint-disable gwt/khong-mau-tho -- test cố ý chứa màu thô làm mẫu */
import { Linter, type ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'
import plugin, { timMauTho } from './khong-mau-tho.mjs'

const loi = (ma: string) => {
  const linter = new Linter({ configType: 'flat' })
  return linter
    .verify(ma, [{ plugins: { gwt: plugin as unknown as ESLint.Plugin }, rules: { 'gwt/khong-mau-tho': 'error' }, languageOptions: { ecmaVersion: 2022, sourceType: 'module' } }])
    .map((m) => m.message)
}

describe('timMauTho', () => {
  it('bắt màu thô kể cả biến thể, độ mờ, !important', () => {
    expect(timMauTho('px-2 bg-slate-100 hover:text-amber-700 dark:border-red-500/40 !ring-blue-500 text-emerald-600!')).toEqual([
      'bg-slate-100',
      'text-amber-700',
      'border-red-500/40',
      'ring-blue-500',
      'text-emerald-600',
    ])
  })
  it('không bắt token DS, cỡ chữ, màu tuỳ ý', () => {
    expect(timMauTho('text-muted-foreground bg-(--alpha-05) text-sm text-[12px] bg-card border-input text-foreground')).toEqual([])
  })
})

describe('luật gwt/khong-mau-tho', () => {
  it('báo lỗi chuỗi thường và template', () => {
    expect(loi("const a = 'p-2 text-slate-500'; const b = `x ${a} bg-red-50`")).toHaveLength(2)
  })
  it('im lặng khi dùng token', () => {
    expect(loi("const a = 'text-muted-foreground bg-(--color-background-warning-soft)'")).toEqual([])
  })
})
