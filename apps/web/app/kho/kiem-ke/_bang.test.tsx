// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as XLSX from 'xlsx'
import { expect, it, vi } from 'vitest'
import { DsRoot } from '@/components/ui/ds-root'
import { BangKiemKe } from './_bang'

const kiemKeKho = vi.hoisted(() => vi.fn(async (): Promise<{ ok: true; ketQua: import('@/lib/kho/ghi').KetQuaKiemKe[] }> => ({ ok: true, ketQua: [] })))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => '/kho', useSearchParams: () => new URLSearchParams() }))
const ghepMaKho = vi.hoisted(() => vi.fn())
vi.mock('../actions', () => ({ kiemKeKho, ghepMaKho }))

it('requires confirmation before saving a decimal count to the selected warehouse', async () => {
  const nativeConfirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  try {
    render(<DsRoot><BangKiemKe kho="HCM" dong={[{ ma: 'A1', ten: null, don_vi: null, ton: 1 }]} danhMuc={[]} /></DsRoot>)
    fireEvent.change(screen.getByLabelText('SL đếm A1'), { target: { value: '2,5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Ghi kiểm kê' }))
    expect(await screen.findByRole('alertdialog')).toBeTruthy()
    expect(kiemKeKho).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Ghi vào sổ' }))
    await waitFor(() => expect(kiemKeKho).toHaveBeenCalledWith([{ internal_code: 'A1', so_dem: 2.5 }], 'HCM', undefined))
  } finally {
    nativeConfirm.mockRestore()
  }
})

it('báo số đếm khớp khi kiểm kê không tạo điều chỉnh', async () => {
  kiemKeKho.mockResolvedValueOnce({
    ok: true, ketQua: [{ internal_code: 'A1', ton_truoc: 1, so_dem: 1, chenh: 0, id: null }],
  })
  render(<DsRoot><BangKiemKe kho="NX" dong={[{ ma: 'A1', ten: 'Lõi lọc QA', don_vi: null, ton: 1 }]} danhMuc={[]} /></DsRoot>)
  fireEvent.change(screen.getByLabelText('SL đếm A1'), { target: { value: '1' } })
  fireEvent.click(screen.getByRole('button', { name: 'Ghi kiểm kê' }))
  await screen.findByRole('alertdialog')
  fireEvent.click(screen.getByRole('button', { name: 'Ghi vào sổ' }))
  expect(await screen.findByText('Số đếm khớp với sổ kho.')).toBeTruthy()
  expect(screen.queryByText(/mã có dòng điều chỉnh/)).toBeNull()
})

it('đang điền dở thì không cho đổi kho (đổi là mất số đã điền)', () => {
  render(<DsRoot><BangKiemKe kho="NX" dong={[{ ma: 'A1', ten: null, don_vi: null, ton: 1 }]} danhMuc={[]} /></DsRoot>)
  expect(screen.getByRole('combobox', { name: 'Kho' })).toBeTruthy()
  fireEvent.change(screen.getByLabelText('SL đếm A1'), { target: { value: '1' } })
  expect(screen.queryByRole('combobox', { name: 'Kho' })).toBeNull()
  expect(screen.getByText('Kho Nguyễn Xiển')).toBeTruthy()
})

it('Kim Giang: lấy số từ Sheet → điền ô đếm, so với sổ VTP, mã chưa đếm để trống, mã chưa có mã nội bộ thì nêu ra', async () => {
  ghepMaKho.mockResolvedValueOnce({ ok: true, ds: [{ sp: 'CTD50NG', ma: 'CTD50NG', ten: 'Máy CTD50' }, { sp: 'PET_Bottle', ma: null, ten: null }, { sp: 'MOI', ma: 'MOI-1', ten: 'Hàng mới' }] })
  render(<DsRoot><BangKiemKe kho="KG" danhMuc={[]} vtp={{ CTD50NG: 82, CTS20NG: 76 }}
    dong={[{ ma: 'CTD50NG', ten: 'Máy CTD50', don_vi: null, ton: null }, { ma: 'CTS20NG', ten: 'Máy CTS20', don_vi: null, ton: null }]} /></DsRoot>)
  const wb = XLSX.utils.book_new()
  const h = (stt: unknown, ma: string, ton: unknown) => [stt, ma, '', '', '', ton]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['KIỂM KHO'], h('STT', 'Mã hàng', 'Tồn kho'), h(1, 'CTD50NG', 80), h(2, 'CTS20NG', ''), h(3, 'PET_Bottle', 42), h(4, 'MOI', 6), h('', 'Đã đếm nhưng chưa khớp mã (phải = 0)', 3)]), 'TONG_HOP')
  fireEvent.click(screen.getByRole('button', { name: 'Lấy số từ Sheet' }))
  fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], 'kk.xlsx')] } })
  await waitFor(() => expect((screen.getByLabelText('SL đếm CTD50NG') as HTMLInputElement).value).toBe('80'))
  expect((screen.getByLabelText('SL đếm CTS20NG') as HTMLInputElement).value).toBe('')
  expect((screen.getByLabelText('SL đếm MOI-1') as HTMLInputElement).value).toBe('6')
  expect(screen.getByLabelText('SL đếm CTD50NG').closest('tr')!.textContent).toMatch(/82.*-2|82.*−2/)
  expect(screen.getByText(/PET_Bottle \(42\)/)).toBeTruthy()
  expect(screen.getByText(/3 cái chưa khớp mã/)).toBeTruthy()
  expect(kiemKeKho).not.toHaveBeenCalledWith(expect.anything(), 'KG', expect.anything())
})

it('Kim Giang: phải chọn giờ đếm xong mới ghi được', async () => {
  render(<DsRoot><BangKiemKe kho="KG" danhMuc={[]} vtp={{ A1: 5 }} dong={[{ ma: 'A1', ten: null, don_vi: null, ton: null }]} /></DsRoot>)
  fireEvent.change(screen.getByLabelText('SL đếm A1'), { target: { value: '5' } })
  fireEvent.click(screen.getByRole('button', { name: 'Ghi kiểm kê' }))
  await screen.findByRole('alertdialog')
  expect(screen.getByText('Đếm xong lúc')).toBeTruthy()
  expect((screen.getByRole('button', { name: 'Ghi vào sổ' }) as HTMLButtonElement).disabled).toBe(true)
})
