// @vitest-environment jsdom
// Lọc Trạng thái kiểu Notion (CSKH_NGUON=md): giá trị chia 3 nhóm — tiêu đề nhóm chọn được (= cả nhóm), option có màu;
// chip ghi tên option / tên nhóm, không ghi id.
import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import type { DieuKienLoc } from '@/bang/locTruong'
import { tuyChonLocTT, type OptionTT } from '@/lib/tuy-bien/trang-thai'
import { ChipLoc, NutLoc, type TruongLoc } from './bo-loc-truong'
import { DsRoot } from './ds-root'

const o = (id: string, nhan: string, nhom: OptionTT['nhom'], macDinh = false): OptionTT => ({ id, nhan, mau: 'pink', nhom, macDinh, nguongNgay: null, an: false })
const DS = [o('m', 'Mới tiếp nhận', 'Open', true), o('k', 'Chờ khách', 'Open'), o('d', 'Đã sửa xong', 'Done', true), o('c', 'Đã huỷ', 'Cancel', true)]
const TRUONG: TruongLoc[] = [{ id: 'tt', ten: 'Trạng thái', kieu: 'chon', tuyChon: tuyChonLocTT(DS) }]

function Man({ onDoi }: { onDoi: (id: string, d: DieuKienLoc | null) => void }) {
  const [dk, setDk] = useState<DieuKienLoc[]>([])
  const doi = (id: string, d: DieuKienLoc | null) => {
    onDoi(id, d)
    setDk(d ? [d] : [])
  }
  return (
    <DsRoot>
      <NutLoc truong={TRUONG} dieuKien={dk} onDoi={doi} />
      <div role="region" aria-label="Chip">
        {dk.map((d) => (
          <ChipLoc key={d.truong} truong={TRUONG[0]} dieuKien={d} onDoi={doi} />
        ))}
      </div>
    </DsRoot>
  )
}

test('giá trị chia nhóm (tiêu đề nhóm + option), chọn tiêu đề = cả nhóm, chip ghi tên option', async () => {
  const user = userEvent.setup()
  const onDoi = vi.fn()
  render(<Man onDoi={onDoi} />)
  await user.click(screen.getByRole('button', { name: 'Lọc' }))
  const pop = await screen.findByRole('dialog', { name: 'Lọc' })
  await user.click(within(pop).getByRole('option', { name: 'Trạng thái' }))
  await within(pop).findByRole('combobox', { name: 'Tìm Trạng thái' })
  expect(within(pop).getAllByRole('option').map((x) => x.textContent)).toEqual([
    'Đang mở', 'Mới tiếp nhận', 'Chờ khách', 'Đã xong', 'Đã sửa xong', 'Đã huỷ', 'Đã huỷ',
  ])
  // Option hiện thành Badge màu option; tiêu đề nhóm là chữ (không badge).
  expect(within(pop).getByRole('option', { name: 'Chờ khách' }).querySelector('[data-slot="badge"]')).not.toBeNull()
  expect(within(pop).getByRole('option', { name: 'Đã xong' }).querySelector('[data-slot="badge"]')).toBeNull()
  // Giữ Shift: chọn tiêu đề nhóm Đã xong (= cả nhóm) rồi option Chờ khách.
  await user.keyboard('{Shift>}')
  await user.click(within(pop).getByRole('option', { name: 'Đã xong' }))
  await user.click(within(pop).getByRole('option', { name: 'Chờ khách' }))
  await user.keyboard('{/Shift}')
  expect(onDoi).toHaveBeenLastCalledWith('tt', { truong: 'tt', phep: 'la', giaTri: ['Done', 'k'] })
  expect(within(screen.getByRole('region', { name: 'Chip' })).getByRole('button', { name: /^Sửa lọc/ }).textContent).toBe('Trạng thái: Đã xong, Chờ khách')
})
