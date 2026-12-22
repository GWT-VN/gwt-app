// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TheoMay, TheoNhom } from './BaoCaoNhom'
import type { CaBaoCao } from '@/lib/loi/baoCaoNhom'

const ca = (p: Partial<CaBaoCao>): CaBaoCao => ({
  ticket_code: 'GWT-1', loi_code: 'CTS20-RO-DAY', loi_ten: 'CTS20 rò đáy', nhom: 'RO-RI-NUOC', nhom_ten: 'Rò rỉ nước',
  internal_code: 'CTS20NG', may: 'S1', ngay_bao: '2026-09-13', thang: '2026-09', install_date: null, state: 'Open', ...p,
})
const DS = [ca({}), ca({ ticket_code: 'GWT-2', may: 'S2', state: 'Done' }), ca({ ticket_code: 'GWT-3', nhom: 'MAIN', loi_ten: 'E4', internal_code: 'CTD50NG' })]
afterEach(() => { cleanup(); window.history.replaceState(null, '', '/bao-cao-loi') })

describe('TheoNhom', () => {
  it('chưa chọn nhóm: đủ 4 thẻ, chọn sẵn nhóm nhiều ticket nhất, tiêu đề nói kết luận', () => {
    render(<TheoNhom ca={DS} n={null} s={null} />)
    const the = screen.getAllByRole('link').filter((a) => a.getAttribute('data-slot') === 'stat-card')
    expect(the).toHaveLength(4)
    expect(the.find((a) => a.getAttribute('aria-current') === 'true')?.textContent).toContain('Rò rỉ nước')
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('CTS20NG nhiều nhất, 2 ticket')
  })
  it('bấm dòng máy: ticket mở ngay dưới dòng, ghi URL; bấm nhóm khác thì đóng', () => {
    render(<TheoNhom ca={DS} n={null} s={null} />)
    fireEvent.click(screen.getByRole('button', { name: 'CTS20NG' }))
    const con = screen.getByRole('table', { name: 'Ticket Rò rỉ nước của CTS20NG' })
    expect(within(con).getByRole('link', { name: 'GWT-2' }).getAttribute('href')).toBe('/ticket/GWT-2')
    expect(within(con).getByText('Đã xong')).toBeTruthy()
    expect(within(con).queryByText('GWT-3')).toBeNull()
    expect(window.location.search).toBe('?n=RO-RI-NUOC&s=CTS20NG')
    fireEvent.click(screen.getByRole('link', { name: /Main/ }))
    expect(screen.queryByRole('table', { name: /Ticket Rò rỉ nước/ })).toBeNull()
    expect(window.location.search).toBe('?n=MAIN')
  })
})

describe('TheoMay', () => {
  it('tỷ lệ máy lỗi / đang chạy; mở sẵn máy trên URL (link từ Tổng quan) → serial', () => {
    render(<TheoMay ca={DS} dangChay={{ CTS20NG: 47 }} m="CTS20NG" mn={null} />)
    const dong = screen.getByRole('button', { name: 'CTS20NG' }).closest('tr')!
    expect(dong.textContent).toContain('47')
    expect(dong.textContent).toContain('4%')
    const con = screen.getByRole('table', { name: 'Serial CTS20NG lỗi Rò rỉ nước' })
    expect(within(con).getByText('S1')).toBeTruthy()
    expect(within(con).getByRole('link', { name: 'GWT-1' }).getAttribute('href')).toBe('/ticket/GWT-1')
  })
  it('đồng hạng thì tiêu đề không kết luận', () => {
    render(<TheoMay ca={DS.slice(1)} dangChay={{}} m={null} mn={null} />)
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('2 máy có ticket lỗi')
  })
})
