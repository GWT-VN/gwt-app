'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Plus, Trash } from '@phosphor-icons/react/ssr'
import type { TabView } from '@/app/actions'
import { TAB_CS } from '@/app/danh-sach-nguoi/truong-danh-sach-nguoi'
import { themNguoi, xoaNguoi, type NguoiQuanTri } from '@/app/ticket/nguoi-actions'
import { KhungChon, boDau } from '@/bang'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { CotDanhSach } from '@/components/ui/list-view'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { chuanTenNguoi, DAI_TOI_DA_TEN } from '@/lib/loi/nguoiTicket'
import { XacNhanXoa } from './XacNhanXoa'

const COT: CotF<NguoiQuanTri>[] = [
  { id: 'ten', ten: 'Tên', kieu: 'thuong', khoa: true, chinh: true, rongToiDa: 260, title: (r) => r.ten, o: (r) => r.ten },
  { id: 'so_ticket', ten: 'Ticket đang mở', kieu: 'thuong', o: (r) => <span className="tabular-nums">{r.so_ticket}</span> },
]
const COT_DS: CotDanhSach<NguoiQuanTri>[] = [
  { id: 'ten', ten: 'Tên', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: (r) => r.ten },
  { id: 'so_ticket', ten: 'Ticket đang mở', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (r) => `${r.so_ticket} ticket đang mở` },
]

/** Nút chính "Thêm CS": ô tên trong pop. Gõ lại đúng tên người đã xoá → KHÔI PHỤC thay vì tạo trùng. */
function ThemCs({ ds }: { ds: NguoiQuanTri[] }) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [ten, setTen] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const kiem = ten ? chuanTenNguoi(ten, ds) : null
  const trung = kiem?.ok ? kiem.trung : null
  const khoiPhuc = !!trung && !trung.hoat_dong
  const duoc = !!kiem?.ok && (!trung || khoiPhuc)

  async function them() {
    setBusy(true); setErr(null)
    const r = await themNguoi('cs', ten)
    setBusy(false)
    if (!r.ok) { setErr(r.error); return }
    setTen(''); setMo(false); router.refresh()
  }

  return (
    <Popover open={mo} onOpenChange={setMo}>
      <PopoverTrigger asChild>
        <Button><Plus aria-hidden="true" />Thêm CS</Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Thêm CS theo dõi" className="flex w-80 flex-col gap-2">
        <div className="flex gap-2 border-none border-current">
          <Input aria-label="Tên CS mới" value={ten} onChange={(e) => setTen(e.target.value)} maxLength={DAI_TOI_DA_TEN + 10}
            disabled={busy} placeholder="Tên CS mới, vd: Thanh Hiền" className="min-w-0 flex-1"
            onKeyDown={(e) => { if (e.key === 'Enter' && duoc) void them() }} />
          <Button type="button" disabled={busy || !duoc} onClick={them}>{khoiPhuc ? 'Khôi phục' : 'Thêm'}</Button>
        </div>
        {kiem && !kiem.ok && <p className="text-xs text-(--color-text-danger)">{kiem.error}</p>}
        {trung && !khoiPhuc && <p className="text-xs text-(--color-text-warning)">Đã có <strong>{trung.ten}</strong> trong danh sách.</p>}
        {khoiPhuc && <p className="text-xs text-muted-foreground"><strong>{trung.ten}</strong> đã xoá trước đây. Bấm Khôi phục để đưa lại vào danh sách.</p>}
        {err && <p className="text-xs text-(--color-text-danger)">{err}</p>}
      </PopoverContent>
    </Popover>
  )
}

/**
 * Tab CS theo dõi của /danh-sach-nguoi (Hiệp 19/11/2026) — khuôn bảng 08/12 (docs/rework/2026-12-08-khuon-bang-panel.md) trên
 * vỏ `BangDanhSachF`: cột chính = Tên; bấm tên → thẻ Xem nhanh (thuộc tính = cột, tab Thao tác có Xoá — hỏi lại trong hộp,
 * nêu số ticket đang gán và cho chuyển sang người khác). Không đổi tên, không có trang chi tiết → thẻ không ⤢.
 * `ds` gồm cả người đã xoá (hoat_dong false) để gõ lại đúng tên thì KHÔI PHỤC thay vì tạo trùng. Lọc tìm chạy ở client.
 */
export function DanhSachCs({ ds, tabRieng = [], quyenTabChung = false }: { ds: NguoiQuanTri[]; tabRieng?: TabView[]; quyenTabChung?: boolean }) {
  const router = useRouter()
  const q = boDau((useSearchParams().get('q') ?? '').trim()).toLowerCase()
  const dangDung = ds.filter((x) => x.hoat_dong)
  const rows = dangDung.filter((x) => !q || boDau(x.ten).toLowerCase().includes(q))
  const [xoa, setXoa] = useState<NguoiQuanTri | null>(null)
  const [loi, setLoi] = useState<string | null>(null)

  return (
    <KhungChon khoaTrang={[]} tong={rows.length} bat={false} thamSo={{}}>
      <BangDanhSachF
        tieuDe="CS theo dõi"
        nhan="CS"
        timKiem={{ placeholder: 'Tên CS…', nhan: 'Tìm CS' }}
        rows={rows}
        khoa={(r) => r.id}
        moTa={(r) => r.ten}
        cot={COT}
        cotDs={COT_DS}
        tong={rows.length}
        tab={{ bang: 'ds_cs_tab', coDinh: TAB_CS, rieng: tabRieng, quyenChung: quyenTabChung, khu: 'CSKH', viDuTen: 'VD: CS miền Bắc' }}
        nutChinh={<ThemCs ds={ds} />}
        xemNhanh={{
          tab: (r) => ({
            macDinh: 'thao_tac',
            ds: [{
              gt: 'thao_tac', nhan: 'Thao tác',
              noiDung: (
                <Button type="button" variant="ghost" size="sm" className="self-start text-(--color-text-danger-ghost)"
                  onClick={() => { setLoi(null); setXoa(r) }}>
                  <Trash aria-hidden="true" />Xoá khỏi danh sách
                </Button>
              ),
            }],
          }),
        }}
        rong={{ tieuDe: 'Chưa có ai', moTa: 'Bấm "Thêm CS" để thêm người theo dõi ticket.' }}
      />
      {xoa && (
        <XacNhanXoa
          key={xoa.id}
          open
          onOpenChange={(m) => { if (!m) setXoa(null) }}
          ten={xoa.ten}
          soTicket={xoa.so_ticket}
          nguoiNhan={dangDung.filter((y) => y.id !== xoa.id)}
          loi={loi}
          onXoa={async (nhan) => {
            setLoi(null)
            const r = await xoaNguoi('cs', xoa.id, nhan)
            if (!r.ok) { setLoi(r.error); throw new Error(r.error) }
            router.refresh()
          }}
        />
      )}
    </KhungChon>
  )
}
