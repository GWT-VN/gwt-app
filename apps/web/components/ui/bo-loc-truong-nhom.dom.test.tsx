// @vitest-environment jsdom
// Lọc kiểu multi-select Notion (CEO 30/11, vòng 2): đầu pop một dòng (tên trường · phép ⌄ · ⋯), ô token (chip Badge màu có
// ×, gõ để tìm, ⊗ xoá hết, Backspace bỏ chip cuối), danh sách Checkbox + Badge; trạng thái chọn 2 tầng (nhóm → loại).
import { useState } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import type { DieuKienLoc } from '@/bang/locTruong'
import { tuyChonLocTT, type OptionTT } from '@/lib/tuy-bien/trang-thai'
import { ChipLoc, NutLoc, type TruongLoc } from './bo-loc-truong'
import { DsRoot } from './ds-root'

const o = (id: string, nhan: string, nhom: OptionTT['nhom'], mau: OptionTT['mau'] = 'gray', macDinh = false): OptionTT =>
  ({ id, nhan, mau, nhom, macDinh, nguongNgay: null, an: false, khachThay: null, baoKhach: false })
const DS = [
  o('o1', 'Mới tiếp nhận', 'Open', 'gray', true), o('o2', 'CSKH đang xử lý', 'Open', 'blue'), o('o3', 'Chờ kỹ thuật', 'Open', 'orange'),
  o('o4', 'Máy tại trung tâm BH', 'Open', 'purple'), o('o5', 'Chờ linh kiện / hãng', 'Open', 'yellow'), o('o6', 'Chờ khách', 'Open', 'pink'),
  o('o7', 'Theo dõi sau sửa', 'Open', 'brown'), o('d1', 'Đã sửa xong', 'Done', 'green', true), o('c1', 'Đã huỷ', 'Cancel', 'gray', true),
]
const TT: TruongLoc = { id: 'tt', ten: 'Trạng thái', kieu: 'chon', ...tuyChonLocTT(DS) }
const TINH: TruongLoc = { id: 'tinh', ten: 'Tỉnh/TP', kieu: 'chon', tuyChon: ['Hà Nội', 'Huế'].map((x) => ({ giaTri: x, nhan: x })) }

function Man({ dau = [], onDoi = () => {} }: { dau?: DieuKienLoc[]; onDoi?: (id: string, d: DieuKienLoc | null) => void }) {
  const [dk, setDk] = useState(dau)
  const doi = (id: string, d: DieuKienLoc | null) => {
    onDoi(id, d)
    setDk((x) => (d ? [...x.filter((y) => y.truong !== id), d] : x.filter((y) => y.truong !== id)))
  }
  return (
    <DsRoot>
      <NutLoc truong={[TT, TINH]} dieuKien={dk} onDoi={doi} />
      <div role="region" aria-label="Chip">
        {dk.map((d) => (
          <ChipLoc key={d.truong} truong={[TT, TINH].find((t) => t.id === d.truong)!} dieuKien={d} onDoi={doi} />
        ))}
      </div>
    </DsRoot>
  )
}
const chip = () => within(screen.getByRole('region', { name: 'Chip' })).queryAllByRole('button', { name: /^Sửa lọc/ })
async function moTruong(user: ReturnType<typeof userEvent.setup>, ten: string) {
  await user.click(screen.getByRole('button', { name: 'Lọc' }))
  const pop = await screen.findByRole('dialog', { name: 'Lọc' })
  await user.click(within(pop).getByRole('option', { name: ten }))
  await within(pop).findByRole('combobox', { name: `Tìm ${ten}` })
  return pop
}
const token = (pop: HTMLElement) => [...pop.querySelectorAll('[data-slot="token-loc"]')]

describe('đầu pop + ô token', () => {
  test('đầu pop một dòng: tên trường · nút phép · ⋯; KHÔNG có ← Quay lại; Esc về danh sách trường', async () => {
    const user = userEvent.setup()
    render(<Man />)
    const pop = await moTruong(user, 'Tỉnh/TP')
    expect(within(pop).queryByRole('button', { name: 'Quay lại' })).toBeNull()
    expect(within(pop).getByRole('button', { name: 'Điều kiện lọc Tỉnh/TP' }).textContent).toContain('là')
    expect(within(pop).getByRole('button', { name: 'Tuỳ chọn lọc Tỉnh/TP' })).toBeTruthy()
    // Danh sách: Checkbox + chữ (trường không màu).
    expect(within(pop).getByRole('option', { name: 'Huế' }).querySelector('[data-slot="checkbox"]')).not.toBeNull()
    await user.keyboard('{Escape}')
    expect(await within(pop).findByRole('combobox', { name: 'Tìm trường' })).toBeTruthy()
  })

  test('2 option → ô token 2 Badge đúng màu; × bỏ một; Backspace khi trống bỏ chip cuối; ⊗ bỏ hết', async () => {
    const user = userEvent.setup()
    render(<Man />)
    const pop = await moTruong(user, 'Trạng thái')
    await user.keyboard('chờ')
    await user.click(within(pop).getByRole('option', { name: /Chờ khách/ }))
    await user.click(within(pop).getByRole('option', { name: /Chờ kỹ thuật/ }))
    expect(token(pop).map((t) => [t.textContent, t.querySelector('[data-slot="badge"]')?.getAttribute('data-color')])).toEqual([
      ['Chờ khách', 'pink'], ['Chờ kỹ thuật', 'orange'],
    ])
    // × = BadgeX của DS (re-review: không chỉnh tay chipX).
    expect(within(pop).getByRole('button', { name: 'Bỏ Chờ khách' }).getAttribute('data-slot')).toBe('badge-x')
    await user.click(within(pop).getByRole('button', { name: 'Bỏ Chờ khách' }))
    expect(token(pop).map((t) => t.textContent)).toEqual(['Chờ kỹ thuật'])
    await user.click(within(pop).getByRole('option', { name: /Chờ khách/ }))
    // Xoá chữ tìm → ô trống: Backspace bỏ chip cuối.
    await user.clear(within(pop).getByRole('combobox', { name: 'Tìm Trạng thái' }))
    await user.keyboard('{Backspace}')
    expect(token(pop).map((t) => t.textContent)).toEqual(['Chờ kỹ thuật'])
    await user.click(within(pop).getByRole('button', { name: 'Xoá hết' }))
    expect(token(pop)).toHaveLength(0)
    expect(within(pop).queryByRole('button', { name: 'Xoá hết' })).toBeNull()
  })

  test('ô token lộ rõ gõ được: có chip vẫn còn placeholder; mở pop → focus ô gõ; bấm chỗ trống ô token → focus ô gõ; focus không đổi viền', async () => {
    const user = userEvent.setup()
    render(<Man dau={[{ truong: 'tinh', phep: 'la', giaTri: ['Huế'] }]} />)
    await user.click(chip()[0])
    const pop = await screen.findByRole('dialog', { name: 'Lọc Tỉnh/TP' })
    const go = within(pop).getByRole('combobox', { name: 'Tìm Tỉnh/TP' })
    expect(token(pop).map((t) => t.textContent)).toEqual(['Huế'])
    // CEO 03/12: chip ở HÀNG RIÊNG dưới ô Tìm, không nằm trong ô gõ (ô Tìm giữ vị trí gốc).
    expect(token(pop)[0].closest('[data-slot="command-input-wrapper"]')).toBeNull()
    expect(within(pop).getByRole('group', { name: 'Đang chọn' }).contains(token(pop)[0])).toBe(true)
    expect(go.getAttribute('placeholder')).toBe('Tìm…')
    // Caret không bị ẩn khi ô trống (riêng ô token; ô tìm menu thường ẩn caret lúc còn placeholder).
    expect(go.className).toContain('placeholder-shown:caret-auto')
    expect(go.className).not.toContain('placeholder-shown:caret-transparent')
    await waitFor(() => expect(document.activeElement).toBe(go))
    const hop = go.closest('[data-slot="command-input-wrapper"]') as HTMLElement
    const kieu = () => { const c = getComputedStyle(hop); return [c.borderTop, c.borderBottom, c.boxShadow, c.outline].join('|') }
    const truocFocus = kieu()
    // Rời ô gõ (Tab sang nút ⊗), rồi bấm vùng trống của ô token (chính hàng bọc) → focus về ô gõ.
    await user.tab()
    expect(document.activeElement).not.toBe(go)
    await user.pointer({ keys: '[MouseLeft]', target: hop })
    expect(document.activeElement).toBe(go)
    expect(kieu()).toBe(truocFocus)
    // Không lớp focus-within/focus nào đổi viền hàng bọc.
    expect(hop.className).not.toMatch(/focus(-within|-visible)?:/)
    // Bấm chữ trong chip (không phải ×) cũng về ô gõ.
    await user.tab()
    await user.pointer({ keys: '[MouseLeft]', target: token(pop)[0].querySelector('.truncate')! })
    expect(document.activeElement).toBe(go)
  })
})

describe('trạng thái 2 tầng (nhóm → loại)', () => {
  test('giữ mở như Notion: tick ở tầng 1 / tầng 2 / kết quả gõ tìm (chuột hay Enter) không đóng pop; Esc đóng, focus về nút Lọc', async () => {
    const user = userEvent.setup()
    render(<Man />)
    const pop = await moTruong(user, 'Trạng thái')
    const mo = () => expect(screen.getByRole('dialog', { name: 'Lọc' })).toBeTruthy()
    await user.click(within(pop).getByRole('option', { name: /Đã xong/ }))
    mo()
    await user.keyboard('{Enter}')
    mo()
    within(pop).getByRole('option', { name: /Đang mở/ }).focus()
    await user.click(within(pop).getByRole('option', { name: /Đang mở/ }))
    await user.keyboard('{ArrowRight}')
    const pop2 = await screen.findByRole('dialog', { name: 'Đang mở' })
    await user.click(within(pop2).getByRole('option', { name: 'Chờ khách' }))
    mo()
    await user.keyboard('{ArrowLeft}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Đang mở' })).toBeNull())
    await user.keyboard('huỷ')
    await user.click(within(pop).getByRole('option', { name: /Đã huỷ/ }))
    mo()
    await user.keyboard('{Enter}')
    mo()
    // Esc: về danh sách trường (vào từ danh sách) rồi đóng.
    await user.keyboard('{Escape}')
    await within(pop).findByRole('combobox', { name: 'Tìm trường' })
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Lọc' })).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Lọc' })))
  })

  test('tầng 1 = 3 nhóm; tick "Đang mở" = cả nhóm (tt=Open); tầng 2 bỏ 1 → nhóm mixed, 6 id', async () => {
    const user = userEvent.setup()
    const onDoi = vi.fn()
    render(<Man onDoi={onDoi} />)
    const pop = await moTruong(user, 'Trạng thái')
    expect(within(pop).getAllByRole('option').map((x) => x.querySelector('[data-slot="nhom-ten"]')?.textContent)).toEqual([
      'Đang mở', 'Đã xong', 'Đã huỷ',
    ])
    await user.click(within(pop).getByRole('option', { name: /Đang mở/ }))
    expect(onDoi).toHaveBeenLastCalledWith('tt', { truong: 'tt', phep: 'la', giaTri: ['Open'] })
    const nhomMo = () => within(pop).getByRole('option', { name: /Đang mở/ })
    expect(nhomMo().querySelector('[data-slot="checkbox"]')?.getAttribute('data-state')).toBe('checked')
    // role=option không mang aria-haspopup/expanded (ARIA không hỗ trợ) — gợi ý phím → qua aria-describedby.
    expect(nhomMo().hasAttribute('aria-haspopup')).toBe(false)
    expect(document.getElementById(nhomMo().getAttribute('aria-describedby')!)?.textContent).toBe('Nhấn mũi tên phải để chọn từng loại trong nhóm')
    // Tầng 2: → trên dòng nhóm đang sáng (dòng vừa bấm).
    await user.keyboard('{ArrowRight}')
    const pop2 = await screen.findByRole('dialog', { name: 'Đang mở' })
    expect(within(pop2).getAllByRole('option').map((x) => x.textContent)).toEqual(DS.filter((x) => x.nhom === 'Open').map((x) => x.nhan))
    await user.click(within(pop2).getByRole('option', { name: 'Chờ khách' }))
    expect(onDoi).toHaveBeenLastCalledWith('tt', { truong: 'tt', phep: 'la', giaTri: ['o1', 'o2', 'o3', 'o4', 'o5', 'o7'] })
    expect(nhomMo().querySelector('[data-slot="checkbox"]')?.getAttribute('data-state')).toBe('indeterminate')
    expect(nhomMo().textContent).toContain('6/7')
    // ← đóng tầng 2.
    await user.keyboard('{ArrowLeft}')
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Đang mở' })).toBeNull())
  })

  // CEO 30/11 "hover không hiện ra cái gì à": cmdk nuốt onPointerMove của dòng → rê không mở tầng 2. Nay pointerenter + hẹn giờ.
  test('rê chuột: vào dòng nhóm → mở tầng 2; đi sang tầng 2 không đóng; sang nhóm khác → đổi; rời ra ô tìm → đóng', async () => {
    const user = userEvent.setup()
    render(<Man />)
    const pop = await moTruong(user, 'Trạng thái')
    const dong = (ten: RegExp) => within(pop).getByRole('option', { name: ten })
    await user.hover(dong(/Đang mở/))
    const pop2 = await screen.findByRole('dialog', { name: 'Đang mở' })
    // Rời dòng → vào tầng 2: quá hạn đóng (300ms) vẫn mở.
    await user.hover(within(pop2).getByRole('option', { name: 'Chờ khách' }))
    await new Promise((r) => setTimeout(r, 450))
    expect(screen.getByRole('dialog', { name: 'Đang mở' })).toBeTruthy()
    // Sang dòng nhóm khác → đổi tầng 2.
    await user.hover(dong(/Đã xong/))
    expect(await screen.findByRole('dialog', { name: 'Đã xong' })).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Đang mở' })).toBeNull()
    // Rời sang ô tìm (không phải nhóm) → đóng sau hạn.
    await user.hover(within(pop).getByRole('combobox', { name: 'Tìm Trạng thái' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Đã xong' })).toBeNull())
  })

  test('phím ↑/↓ chỉ đổi dòng sáng, KHÔNG tự mở tầng 2; bấm vùng tick của dòng nhóm vẫn tick cả nhóm, pop giữ mở', async () => {
    const user = userEvent.setup()
    const onDoi = vi.fn()
    render(<Man onDoi={onDoi} />)
    const pop = await moTruong(user, 'Trạng thái')
    await user.keyboard('{ArrowDown}')
    await new Promise((r) => setTimeout(r, 250))
    expect(screen.queryByRole('dialog', { name: 'Đã xong' })).toBeNull()
    expect(screen.queryByRole('dialog', { name: 'Đang mở' })).toBeNull()
    await user.click(within(pop).getByRole('option', { name: /Đã huỷ/ }).querySelector('[data-slot="checkbox"]')!.parentElement!)
    expect(onDoi).toHaveBeenLastCalledWith('tt', { truong: 'tt', phep: 'la', giaTri: ['Cancel'] })
    expect(screen.getByRole('dialog', { name: 'Lọc' })).toBeTruthy()
  })

  test('gõ "khách" → bỏ tầng, hiện thẳng "Chờ khách" kèm tên nhóm "Đang mở"', async () => {
    const user = userEvent.setup()
    render(<Man />)
    const pop = await moTruong(user, 'Trạng thái')
    await user.keyboard('khách')
    const ds = within(pop).getAllByRole('option')
    expect(ds.map((x) => x.textContent)).toEqual(['Chờ kháchĐang mở'])
    expect(ds[0].querySelector('[data-slot="badge"]')?.getAttribute('data-color')).toBe('pink')
  })
})

describe('chip lọc chỉ nhãn trường (CEO 30/11 "chip chỉ cần chữ label")', () => {
  test('tt=Open → "Trạng thái"; aria-label đủ câu', () => {
    render(<Man dau={[{ truong: 'tt', phep: 'la', giaTri: ['Open'] }]} />)
    expect(chip().map((c) => c.textContent)).toEqual(['Trạng thái'])
    expect(chip()[0].getAttribute('aria-label')).toBe('Sửa lọc Trạng thái là Đang mở')
  })
  test('2 option / "không là" → chữ chip chỉ nhãn trường (không ":" / giá trị / phép); aria-label đủ câu', () => {
    render(<Man dau={[{ truong: 'tt', phep: 'la', giaTri: ['o6', 'o3'] }, { truong: 'tinh', phep: 'khong-la', giaTri: ['Huế'] }]} />)
    expect(chip().map((c) => c.textContent)).toEqual(['Trạng thái', 'Tỉnh/TP'])
    expect(chip().map((c) => c.textContent).join()).not.toMatch(/:|Chờ|Huế|≠|là/)
    expect(chip()[0].getAttribute('aria-label')).toBe('Sửa lọc Trạng thái là Chờ khách, Chờ kỹ thuật')
    expect(chip()[1].getAttribute('aria-label')).toBe('Sửa lọc Tỉnh/TP không là Huế')
    expect(chip()[0].getAttribute('title')).toBe('Trạng thái là Chờ khách, Chờ kỹ thuật')
  })
})
