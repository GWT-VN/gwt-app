// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import * as XLSX from 'xlsx'
import { beforeEach, expect, it, vi } from 'vitest'
import { DsRoot } from '@/components/ui/ds-root'
import type { KetQuaBaoCao } from '@/lib/kho/ghi'
import { NutBaoCaoVtp } from './_bao-cao-vtp'

const baoCaoVtp = vi.hoisted(() => vi.fn())
const refresh = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
vi.mock('./actions', () => ({ baoCaoVtp }))
beforeEach(() => { baoCaoVtp.mockReset(); refresh.mockReset() })

const TEN = 'VTP_bao_cao_ton_kho_partner_05_01_2027_18_07_05.xlsx'
function tep(ten = TEN) {
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['VIETTEL'], ['NO.', 'Product code\n(Mã)', 'Partner product code', 'Product name', 'Product condition', 'Inventory\n(Tồn)'], [1, 'CTD50NG', '', 'CTD50', 'NEW', 80]]), 'List')
  const f = new File([XLSX.write(wb, { type: 'array', bookType: 'xlsx' })], ten)
  return f
}
const kq = (dong: Partial<KetQuaBaoCao['dong'][number]>[], moc = false): { ok: true; ketQua: KetQuaBaoCao } => ({ ok: true, ketQua: { moc, truocLuc: moc ? null : '2026-12-30T11:00:00Z', soMa: 1,
  dong: dong.map((d) => ({ sp: 'CTD50NG', ten: 'CTD50', ma: 'CTD50NG', truoc: 82, sau: 80, cach: 'ghi', demLuc: null, ...d })) as KetQuaBaoCao['dong'] } })
async function tha(f: File) {
  render(<DsRoot><NutBaoCaoVtp kho="KG" /></DsRoot>)
  fireEvent.click(screen.getByRole('button', { name: 'Cập nhật từ báo cáo VTP' }))
  fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [f] } })
}

it('thả báo cáo → chỉ xem trước; bấm Ghi mới ghi, xong thì làm mới trang', async () => {
  baoCaoVtp.mockResolvedValue(kq([{}, { sp: 'PET_Bottle', ma: null, cach: 'chua_co_ma', truoc: 42, sau: 40 }]))
  await tha(tep())
  expect(await screen.findByText('Xuất 2', { exact: false })).toBeTruthy()
  expect(screen.getByText(/Chưa có mã nội bộ/)).toBeTruthy()
  expect(baoCaoVtp.mock.calls).toEqual([['KG', expect.objectContaining({ tep: TEN, items: [{ sp: 'CTD50NG', ten: 'CTD50', ton: 80 }] }), false]])
  fireEvent.click(screen.getByRole('button', { name: 'Ghi 1 dòng vào sổ' }))
  await waitFor(() => expect(refresh).toHaveBeenCalled())
  expect(baoCaoVtp.mock.calls[1][2]).toBe(true)
})

it('báo cáo đầu tiên: nói rõ chỉ làm mốc, không ghi sổ', async () => {
  baoCaoVtp.mockResolvedValue(kq([], true))
  await tha(tep())
  expect(await screen.findByRole('button', { name: 'Lưu làm mốc' })).toBeTruthy()
})

it('tệp đổi tên mất giờ xuất → báo cách sửa, không gọi máy chủ', async () => {
  await tha(tep('ton.xlsx'))
  expect(await screen.findByText(/Tên tệp thiếu ngày giờ xuất/)).toBeTruthy()
  expect(baoCaoVtp).not.toHaveBeenCalled()
})

it('máy chủ từ chối (báo cáo cũ hơn) → hiện nguyên câu, không có nút ghi', async () => {
  baoCaoVtp.mockResolvedValue({ ok: false, error: 'Đã có báo cáo xuất lúc 18:07 29/12/2026 rồi, tệp này cũ hơn hoặc trùng' })
  await tha(tep())
  expect(await screen.findByText(/cũ hơn hoặc trùng/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: /^Ghi|^Lưu/ })).toBeNull()
})

it('đang ghi thì không đóng được hộp; mất mạng thì báo, nút ghi mở lại', async () => {
  baoCaoVtp.mockResolvedValueOnce(kq([{}]))
  await tha(tep())
  let hong!: (e: Error) => void
  baoCaoVtp.mockReturnValueOnce(new Promise((_, r) => { hong = r }))
  fireEvent.click(await screen.findByRole('button', { name: 'Ghi 1 dòng vào sổ' }))
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  expect(screen.getByRole('dialog')).toBeTruthy()
  hong(new Error('Failed to fetch'))
  expect(await screen.findByText(/Chưa ghi được/)).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Ghi 1 dòng vào sổ' }).getAttribute('aria-disabled')).not.toBe('true')
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})
