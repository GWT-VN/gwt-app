// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/ds',
  useSearchParams: () => new URLSearchParams(''),
}))
// Ô sửa gọi toast khi lưu — ở đây chỉ kiểm dòng/menu, không kiểm toast.
vi.mock('./sonner', () => ({ thongBao: { xong: vi.fn(), loi: vi.fn(), dangChay: vi.fn(), dong: vi.fn() } }))

import { Badge } from './badge'
import { ContextMenuItem, ContextMenuLabel } from './context-menu'
import { DsRoot } from './ds-root'
import { OSuaNhan } from './inline-edit'
import { ListView, NhanDau, NutMoMa, NutMoTen, TieuDeGop, type CotDanhSach, type KhoaSap } from './list-view'
import type { MucLoc } from './tieu-de-cot'

type Ve = { ma: string; uu: string; loai: string; khach: string }
const VE: Ve[] = [
  { ma: 'TK-D101', uu: 'P1', loai: 'ro-ri', khach: 'Công ty Demo An Phát' },
  { ma: 'TK-D102', uu: 'P2', loai: 'main', khach: 'Khách sạn Demo Sen' },
  { ma: 'TK-D103', uu: 'P2', loai: 'ro-ri', khach: 'Khách lẻ demo 01' },
]
const UU = [
  { gt: 'P1', nhan: <Badge variant="solid" color="danger">P1</Badge>, chu: 'P1' },
  { gt: 'P2', nhan: <Badge color="warning">P2</Badge>, chu: 'P2' },
]
const KHOA: KhoaSap[] = [
  { id: 'uu', ten: 'Ưu tiên', kieu: 'sap', nghia: { tang: 'Gấp trước', giam: 'Ít gấp trước' } },
  { id: 'tao', ten: 'Thứ tự tạo', kieu: 'sap', nghia: { tang: 'Cũ nhất trước', giam: 'Mới tạo trước' } },
]
const LOC_UU: MucLoc[] = [
  { giaTri: 'P1', nhan: 'P1', color: 'danger' },
  { giaTri: 'P2', nhan: 'P2', color: 'warning' },
]
const LOC_LOAI: MucLoc[] = [
  { giaTri: 'ro-ri', nhan: 'Rò rỉ nước', color: 'info' },
  { giaTri: 'main', nhan: 'Main', color: 'discovery' },
]

function Mau({
  onMo = () => {},
  nhom,
  onLocLoai = () => {},
}: {
  onMo?: (v: Ve) => void
  nhom?: boolean
  onLocLoai?: (gt: string[]) => void
}) {
  const [sap, setSap] = useState<{ id: string; chieu: 'tang' | 'giam' } | null>({ id: 'uu', chieu: 'tang' })
  const [locLoai, setLocLoai] = useState<string[]>([])
  const cot: CotDanhSach<Ve>[] = [
    {
      id: 'ticket',
      ten: 'Ticket',
      rong: 'minmax(0,2.4fr)',
      dienThoai: 'tren',
      tieuDe: (
        <TieuDeGop
          ten="Ticket"
          sap={{ khoa: KHOA, dang: sap, onDoi: setSap }}
          loc={[
            { id: 'uu', ten: 'Ưu tiên', tuyChon: LOC_UU, daChon: [], onDoi: () => {} },
            {
              id: 'loai',
              ten: 'Loại lỗi',
              tuyChon: LOC_LOAI,
              daChon: locLoai,
              onDoi: (gt) => (setLocLoai(gt), onLocLoai(gt)),
            },
          ]}
        />
      ),
      o: (v) => (
        <>
          <OSuaNhan ma={v.ma} truong="ưu tiên" value={v.uu} muc={UU} onLuu={() => {}} />
          <NutMoMa ma={v.ma} />
          <span>{v.khach}</span>
        </>
      ),
    },
    { id: 'khach', ten: 'Khách', rong: '140px', anKhiHep: true, o: (v) => v.khach },
  ]
  return (
    <DsRoot>
      <ListView
        aria-label="Ticket"
        cot={cot}
        dong={VE}
        khoa={(v) => v.ma}
        onMo={onMo}
        nhom={
          nhom
            ? {
                theo: (v) => v.uu,
                muc: [
                  { gt: 'P1', nhan: <Badge variant="solid" color="danger">P1</Badge> },
                  { gt: 'P2', nhan: <Badge color="warning">P2</Badge> },
                  { gt: 'P3', nhan: <Badge>P3</Badge> },
                ],
              }
            : undefined
        }
        menuDong={(v) => (
          <>
            <ContextMenuLabel>{v.ma}</ContextMenuLabel>
            <ContextMenuItem onSelect={() => onMo(v)}>Mở ticket</ContextMenuItem>
            <ContextMenuItem>Sao chép mã</ContextMenuItem>
          </>
        )}
      />
    </DsRoot>
  )
}

const dong = (ma: string) => screen.getAllByRole('row').find((r) => r.getAttribute('data-khoa') === ma)!

afterEach(() => vi.restoreAllMocks())

describe('ListView — vai trò + bàn phím', () => {
  test('role table / row / columnheader / cell; dòng dữ liệu tabIndex 0', () => {
    render(<Mau />)
    const bang = screen.getByRole('table', { name: 'Ticket' })
    expect(within(bang).getAllByRole('columnheader')).toHaveLength(2)
    const d = dong('TK-D101')
    expect(d.tabIndex).toBe(0)
    expect(within(d).getAllByRole('cell')).toHaveLength(2)
  })

  test('Enter trên dòng → onMo; Enter trong ô sửa → không mở bản ghi', async () => {
    const user = userEvent.setup()
    const onMo = vi.fn()
    render(<Mau onMo={onMo} />)
    dong('TK-D102').focus()
    await user.keyboard('{Enter}')
    expect(onMo).toHaveBeenCalledTimes(1)
    expect(onMo.mock.calls[0][0].ma).toBe('TK-D102')
    onMo.mockClear()
    screen.getByRole('button', { name: 'Sửa ưu tiên TK-D101' }).focus()
    await user.keyboard('{Enter}')
    expect(onMo).not.toHaveBeenCalled()
  })

  test('bấm ô sửa → mở menu ô, KHÔNG mở bản ghi; bấm chỗ trống dòng / mã → mở bản ghi (một lần)', async () => {
    const user = userEvent.setup()
    const onMo = vi.fn()
    render(<Mau onMo={onMo} />)
    await user.click(screen.getByRole('button', { name: 'Sửa ưu tiên TK-D101' }))
    expect(await screen.findByRole('menu')).toBeTruthy()
    expect(onMo).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())

    await user.click(dong('TK-D103'))
    expect(onMo).toHaveBeenCalledTimes(1)
    expect(onMo.mock.calls[0][0].ma).toBe('TK-D103')

    await user.click(screen.getByRole('button', { name: 'Mở TK-D102' }))
    expect(onMo).toHaveBeenCalledTimes(2)
    expect(onMo.mock.calls[1][0].ma).toBe('TK-D102')
  })

  test('Shift+F10 trên dòng đang focus → mở menu thao tác của đúng dòng, focus mục đầu', async () => {
    const user = userEvent.setup()
    render(<Mau />)
    dong('TK-D102').focus()
    await user.keyboard('{Shift>}{F10}{/Shift}')
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByText('TK-D102')).toBeTruthy()
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Mở ticket'))
    expect(dong('TK-D102').getAttribute('data-state')).toBe('open')
  })
})

describe('ListView — tiêu đề gộp', () => {
  test('nhãn nói đang sắp theo gì; aria-sort theo khoá đang sắp', () => {
    render(<Mau />)
    const nut = screen.getByRole('button', { name: /^Ticket/ })
    expect(nut.textContent).toContain('· ưu tiên gấp trước')
    expect(nut.closest('[role="columnheader"]')!.getAttribute('aria-sort')).toBe('ascending')
  })

  test('menu: sắp theo ưu tiên / thứ tự tạo, lọc ưu tiên + loại lỗi — KHÔNG có mục sắp theo loại lỗi', async () => {
    const user = userEvent.setup()
    render(<Mau />)
    await user.click(screen.getByRole('button', { name: /^Ticket/ }))
    const menu = await screen.findByRole('menu')
    const sap = within(menu)
      .getAllByRole('menuitemradio')
      .map((m) => m.textContent)
    expect(sap).toEqual(['Ưu tiên · gấp trước', 'Ưu tiên · ít gấp trước', 'Thứ tự tạo · cũ nhất trước', 'Thứ tự tạo · mới tạo trước'])
    expect(sap.some((t) => /lỗi/i.test(t ?? ''))).toBe(false)
    const loc = within(menu)
      .getAllByRole('menuitemcheckbox')
      .map((m) => m.textContent)
    expect(loc).toEqual(['P1', 'P2', 'Rò rỉ nước', 'Main'])
  })

  test('đổi khoá sắp → nhãn đổi; tick lọc loại lỗi giữ menu mở + đếm; "Bỏ lọc cột này" xoá', async () => {
    const user = userEvent.setup()
    const onLocLoai = vi.fn()
    render(<Mau onLocLoai={onLocLoai} />)
    await user.click(screen.getByRole('button', { name: /^Ticket/ }))
    await user.click(await screen.findByRole('menuitemradio', { name: 'Thứ tự tạo · mới tạo trước' }))
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(screen.getByRole('button', { name: /^Ticket/ }).textContent).toContain('· thứ tự tạo mới tạo trước')

    await user.click(screen.getByRole('button', { name: /^Ticket/ }))
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Main' }))
    expect(onLocLoai).toHaveBeenLastCalledWith(['main'])
    expect(screen.getByRole('menu')).toBeTruthy()
    // Menu modal → phần còn lại aria-hidden khi đang mở.
    expect(screen.getByRole('button', { name: /^Ticket/, hidden: true }).textContent).toContain('đang lọc 1')
    await user.click(screen.getByRole('menuitem', { name: 'Bỏ lọc cột này' }))
    expect(onLocLoai).toHaveBeenLastCalledWith([])
  })

  test('khoá sắp không phải kiểu "sap" (vd loại lỗi) → lỗi kiểu + ném lỗi lúc chạy', () => {
    const loi = vi.spyOn(console, 'error').mockImplementation(() => {})
    // @ts-expect-error loại lỗi là cột nhãn — không bao giờ là khoá sắp xếp
    const sai: KhoaSap = { id: 'loai', ten: 'Loại lỗi', kieu: 'loc' }
    expect(() =>
      render(
        <DsRoot>
          <div role="table">
            <div role="row">
              <TieuDeGop ten="Ticket" sap={{ khoa: [sai], dang: null, onDoi: () => {} }} />
            </div>
          </div>
        </DsRoot>,
      ),
    ).toThrow(/không sắp được/)
    loi.mockRestore()
  })
})

describe('ListView — nhóm theo', () => {
  test('tiêu đề nhóm = nhãn + số lượng; nhóm rỗng không hiện; dòng nằm đúng nhóm', () => {
    render(<Mau nhom />)
    const nhom = screen.getAllByRole('rowgroup').filter((g) => g.hasAttribute('data-nhom'))
    expect(nhom.map((g) => g.getAttribute('data-nhom'))).toEqual(['P1', 'P2'])
    const dau = within(nhom[1]).getAllByRole('row')[0]
    expect(dau.textContent).toBe('P22')
    expect(within(nhom[1]).getAllByRole('row').slice(1).map((r) => r.getAttribute('data-khoa'))).toEqual(['TK-D102', 'TK-D103'])
  })

  test('bấm tiêu đề nhóm không mở bản ghi', () => {
    const onMo = vi.fn()
    render(<Mau nhom onMo={onMo} />)
    const nhom = screen.getAllByRole('rowgroup').find((g) => g.getAttribute('data-nhom') === 'P1')!
    fireEvent.click(within(nhom).getAllByRole('row')[0])
    expect(onMo).not.toHaveBeenCalled()
  })
})

test('NhanDau gon → data-gon + khung ôm chữ (w-auto thắng w-[190px])', () => {
  const { container } = render(<><NhanDau gon>a</NhanDau><NhanDau>b</NhanDau></>)
  const [gon, thuong] = container.querySelectorAll('[data-slot="list-view-nhan"]')
  expect(gon.hasAttribute('data-gon')).toBe(true)
  expect(gon.className).toContain('w-auto')
  expect(gon.className).not.toMatch(/(^| )w-\[190px\]/)
  expect(thuong.hasAttribute('data-gon')).toBe(false)
  expect(thuong.className).toMatch(/(^| )w-\[190px\]/)
})

describe('moKhi="ten" + dongNhap (CEO 25/11: chỉ bấm tên mới mở; tạo = một hàng trống)', () => {
  const COT: CotDanhSach<Ve>[] = [
    { id: 'ten', ten: 'Ticket', rong: 'minmax(0,1fr)', o: (v) => <><NutMoMa ma={v.ma} /><NutMoTen ten={v.khach} /></> },
    { id: 'khach', ten: 'Khách', rong: '140px', o: (v) => v.uu },
  ]
  test('bấm chỗ trống không mở; bấm tên / mã mở; Enter trên dòng vẫn mở', async () => {
    const onMo = vi.fn()
    const user = userEvent.setup()
    render(<DsRoot><ListView aria-label="T" cot={COT} dong={VE} khoa={(v) => v.ma} onMo={onMo} moKhi="ten" /></DsRoot>)
    const dong = screen.getAllByRole('row')[1]
    await user.click(within(dong).getAllByRole('cell')[1])
    expect(onMo).not.toHaveBeenCalled()
    await user.click(within(dong).getByRole('button', { name: VE[0].khach }))
    expect(onMo).toHaveBeenLastCalledWith(VE[0])
    await user.click(within(dong).getByRole('button', { name: `Mở ${VE[0].ma}` }))
    expect(onMo).toHaveBeenCalledTimes(2)
    dong.focus()
    await user.keyboard('{Enter}')
    expect(onMo).toHaveBeenCalledTimes(3)
  })
  test('dongNhap: thêm MỘT hàng cùng số ô, nội dung theo từng cột', () => {
    render(
      <DsRoot>
        <ListView aria-label="T" cot={COT} dong={VE} khoa={(v) => v.ma} onMo={vi.fn()} dongNhap={(id) => (id === 'khach' ? <input aria-label="Việc mới" /> : null)} />
      </DsRoot>,
    )
    const hang = screen.getAllByRole('row').at(-1)!
    const o = within(hang).getAllByRole('cell')
    expect(o).toHaveLength(2)
    expect(o[0].textContent).toBe('')
    expect(within(o[1]).getByRole('textbox', { name: 'Việc mới' })).toBeTruthy()
  })
})

// Cột chính của ListView lấy từ cờ `chinh` (cùng cờ của useCotBang), KHÔNG theo vị trí — vd TuSinh: cột 0 là Switch.
describe('ListView — cột chính theo cờ, không theo vị trí', () => {
  type Luat = { key: string; ten: string }
  const DONG: Luat[] = [{ key: 'l1', ten: 'Luật demo' }]
  const vai = (cot: CotDanhSach<Luat>[]) => {
    render(<ListView aria-label="Luật" cot={cot} dong={DONG} khoa={(d) => d.key} onMo={() => {}} />)
    const o = screen.getAllByRole('cell')
    return Object.fromEntries(o.map((x) => [x.getAttribute('data-cot'), x.getAttribute('data-vai')]))
  }
  const BAT: CotDanhSach<Luat> = { id: 'bat', ten: 'Bật', rong: '40px', dienThoai: 'trenPhai', o: () => 'switch' }
  const LUAT: CotDanhSach<Luat> = { id: 'luat', ten: 'Luật', rong: '1fr', dienThoai: 'tren', o: (d) => d.ten }
  const NGUON: CotDanhSach<Luat> = { id: 'nguon', ten: 'Nguồn', rong: '1fr', dienThoai: 'duoi', o: () => 'db' }

  test('dạng TuSinh (Switch đầu, tên ở cột 1 dienThoai tren, không khai chinh) → tên là chính, Switch là phụ', () => {
    const v = vai([BAT, LUAT, NGUON])
    expect(v).toEqual({ bat: 'phu', luat: 'chinh', nguon: 'phu' })
    expect(screen.getByText('Luật demo').closest('[role=cell]')!.className).toContain('[font:var(--text-cot-chinh)]')
  })
  test('cờ `chinh` thắng dienThoai tren', () => {
    expect(vai([BAT, LUAT, { ...NGUON, chinh: true }])).toEqual({ bat: 'phu', luat: 'phu', nguon: 'chinh' })
  })
  test('không cờ, không cột tren → cột đầu', () => {
    expect(vai([{ ...BAT, dienThoai: undefined }, { ...NGUON }])).toEqual({ bat: 'chinh', nguon: 'phu' })
  })
})

// CEO 30/11 "dạng list này cũng phải cho thẳng cột vào": mã dài ngắn khác nhau → tên sau mã phải bắt đầu cùng x.
describe('ListView — thẳng cột mã ↔ tên', () => {
  test('vỏ mang --lv-ma = chữ mã rộng nhất; NutMoMa lấy --lv-ma làm bề rộng tối thiểu', () => {
    const rong: Record<string, number> = { 'TK-D101': 52.5, 'SEED-TK-003': 81.25, 'GWT-260053': 74 }
    const goc = HTMLElement.prototype.getBoundingClientRect
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      return { width: rong[this.textContent ?? ''] ?? 0 } as DOMRect
    }
    try {
      const dong = Object.keys(rong).map((ma) => ({ ma, uu: 'P1', loai: 'ro-ri', khach: `Khách ${ma}` }))
      const cot: CotDanhSach<Ve>[] = [
        { id: 'ma', ten: 'Ticket', rong: '1fr', dienThoai: 'tren', o: (d) => <><NutMoMa ma={d.ma} luonHien /><NutMoTen ten={d.khach} /></> },
      ]
      const { container } = render(<ListView aria-label="Ve" cot={cot} dong={dong} khoa={(d) => d.ma} onMo={() => {}} />)
      const vo = container.querySelector<HTMLElement>('[data-slot=list-view]')!
      expect(vo.style.getPropertyValue('--lv-ma')).toBe('81.25px')
      for (const nut of container.querySelectorAll('[data-slot=list-view-ma]')) {
        expect(nut.className).toContain('min-w-[calc(var(--lv-ma,0px)+var(--spacing)*3)]')
      }
    } finally {
      HTMLElement.prototype.getBoundingClientRect = goc
    }
  })
})

describe('NutMoTen — nút mở bản ghi bằng tên (một bản dùng chung: ListView, ô Bảng, Ads TenMo)', () => {
  test('không onClick → bấm nổi lên dòng (onMo của ListView)', async () => {
    const onMo = vi.fn()
    const cot: CotDanhSach<Ve>[] = [{ id: 'ten', ten: 'Khách', rong: '1fr', o: (v) => <NutMoTen ten={v.khach} /> }]
    render(<ListView aria-label="DS" cot={cot} dong={[VE[0]]} khoa={(v) => v.ma} onMo={onMo} moKhi="ten" />)
    await userEvent.click(screen.getByRole('button', { name: VE[0].khach }))
    expect(onMo).toHaveBeenCalledOnce()
  })
  test('onClick (ô Bảng) → tự xử lý, không nổi lên; ngu = ngữ cảnh sr-only TRƯỚC chữ hiện; title', async () => {
    const onMo = vi.fn()
    const bam = vi.fn()
    const cot: CotDanhSach<Ve>[] = [
      { id: 'ten', ten: 'Khách', rong: '1fr', o: (v) => <NutMoTen ten={v.khach} ngu="Khẩn:" title="đủ" onClick={bam} /> },
    ]
    render(<ListView aria-label="DS" cot={cot} dong={[VE[0]]} khoa={(v) => v.ma} onMo={onMo} />)
    const nut = screen.getByRole('button', { name: `Khẩn: ${VE[0].khach}` })
    expect(nut.getAttribute('title')).toBe('đủ')
    expect(nut.hasAttribute('aria-label')).toBe(false)
    await userEvent.click(nut)
    expect(bam).toHaveBeenCalledOnce()
    expect(onMo).not.toHaveBeenCalled()
  })
  test('children thay ten (nội dung giàu: badge trong nút)', () => {
    render(<NutMoTen onClick={() => {}}>lên 01/11 <span>Mới</span></NutMoTen>)
    expect(screen.getByRole('button', { name: 'lên 01/11 Mới' })).toBeTruthy()
  })
})
