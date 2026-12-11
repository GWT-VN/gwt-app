// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DsRoot } from '@/components/ui/ds-root'
import { XacNhanXoa } from './XacNhanXoa'

const nhan = [{ id: 'c3', ten: 'Hiền', hoat_dong: true }]
const mo = (p: Partial<Parameters<typeof XacNhanXoa>[0]> = {}) => {
  const onXoa = vi.fn(async () => {})
  render(
    <DsRoot>
      <XacNhanXoa open onOpenChange={() => {}} ten="Hiệp" soTicket={3} nguoiNhan={nhan} onXoa={onXoa} {...p} />
    </DsRoot>,
  )
  return { hop: screen.getByRole('alertdialog'), onXoa }
}

describe('XacNhanXoa (hộp DS ConfirmDialog)', () => {
  it('nói rõ ticket đã xong giữ tên; có ô chuyển ticket đang mở (mặc định chưa gán) → Xoá gửi null', async () => {
    const { hop, onXoa } = mo()
    for (const t of ['Xoá Hiệp khỏi danh sách?', 'Ticket đã xong vẫn giữ tên Hiệp', 'Chuyển 3 ticket đang mở sang', 'Chưa gán']) {
      expect(hop.textContent).toContain(t)
    }
    expect(screen.getByRole('button', { name: 'Huỷ' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Xoá' }))
    expect(onXoa).toHaveBeenCalledWith(null)
  })
  it('chọn người nhận (gõ để tìm) → Xoá gửi id người đó', async () => {
    const user = userEvent.setup()
    const { onXoa } = mo()
    await user.click(screen.getByRole('button', { name: /^Chuyển ticket đang mở sang/ }))
    await user.click(await screen.findByRole('option', { name: /Hiền/ }))
    await user.click(screen.getByRole('button', { name: 'Xoá' }))
    expect(onXoa).toHaveBeenCalledWith('c3')
  })
  it('không có ticket đang mở → không hiện ô chuyển', () => {
    const { hop } = mo({ soTicket: 0 })
    expect(hop.textContent).not.toContain('Chuyển')
  })
  it('thợ còn chuyến hẹn / còn tài khoản → nhắc', () => {
    const { hop } = mo({ ten: 'Sơn', soTicket: 0, soLichHen: 2, coTaiKhoan: true, nguoiNhan: [] })
    expect(hop.textContent).toContain('Còn 2 chuyến hẹn sắp tới')
    expect(hop.textContent).toContain('Thu quyền')
  })
})
