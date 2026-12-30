'use client'

import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { ArrowsClockwise, DownloadSimple, FileXls, ListChecks, PaperPlaneTilt, Pulse } from '@phosphor-icons/react/ssr'
import { ThaoTacChiTiet } from '@/components/khung/ThaoTacChiTiet'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { thongBao } from '@/components/ui/sonner'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ThuocTinhCot } from '@/components/ui/thuoc-tinh-cot'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import type { Huong } from '@/lib/ke-toan/khoa-dong'
import type { KyHoaDon } from '../../_gac'
import { CHI_TRINH_DUYET, HopNhapKy } from '../../_nhap'
import { TrangThaiKy } from '../../_ui'
import { danhDauDaGui, duLieuXuat } from '../../actions'
import { tenKy } from '../../truong-ke-toan'

const TRUONG = [
  { id: 'tt', ten: 'Trạng thái', kieu: 'thuong' as const, icon: <Pulse /> },
  { id: 'can_xem', ten: 'Cần xem', kieu: 'thuong' as const, icon: <ListChecks /> },
  { id: 'tep', ten: 'Tệp kế toán gửi', kieu: 'thuong' as const, icon: <FileXls /> },
  { id: 'gui', ten: 'Đã gửi lúc', kieu: 'thuong' as const, icon: <PaperPlaneTilt /> },
]

export function ThuocTinhKy({ ky, tep }: { ky: KyHoaDon; tep: { ten: string; luc: string } | null }) {
  const o: Record<string, React.ReactNode> = {
    tt: <TrangThaiKy status={ky.status} suaThem={ky.edits_after_sent} />,
    can_xem: ky.so_canh_bao ? `${ky.so_canh_bao} dòng` : 'Đã xem hết',
    tep: tep && <span>{tep.ten}<span className="text-muted-foreground"> · {hienNgay(tep.luc, 'gio')}</span></span>,
    gui: hienNgay(ky.sent_at, 'gio'),
  }
  return <ThuocTinhCot cot={TRUONG} boQua={ky.sent_at ? [] : ['gui']} o={(id) => o[id]} />
}

/** Tab Mua vào · Bán ra đứng ở chỗ tiêu đề bảng; đổi tab bỏ bộ lọc của tab kia. */
export function TabHuong({ huong }: { huong: Huong }) {
  const router = useRouter()
  const duong = usePathname()
  return (
    <Tabs value={huong} onValueChange={(v) => router.push(v === 'ra' ? `${duong}?huong=ra` : duong, { scroll: false })}>
      <TabsList variant="line" aria-label="Loại hoá đơn">
        <TabsTrigger value="vao">Mua vào</TabsTrigger>
        <TabsTrigger value="ra">Bán ra</TabsTrigger>
      </TabsList>
    </Tabs>
  )
}

/** Điền mã vào chính tệp kế toán gửi, ngay trong trình duyệt. */
async function taiExcel(ky: string) {
  const d = await duLieuXuat(ky)
  if (!d.ok) throw new Error(d.error)
  const [tep, { dienExcelHoaDon }] = await Promise.all([fetch(d.goc), typeof window === 'undefined' ? CHI_TRINH_DUYET() : import('@/lib/ke-toan/xuat-excel')])
  if (!tep.ok) throw new Error('Chưa tải được tệp kế toán gửi. Thử lại.')
  const { vao, ra, danhMucRa, danhMucVao } = d
  const buf = await dienExcelHoaDon({ goc: new Uint8Array(await tep.arrayBuffer()), vao, ra, danhMucRa, danhMucVao })
  const url = URL.createObjectURL(new Blob([buf as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${ky.slice(5)}.${ky.slice(0, 4)} - GWT - NEXIA_DAXULY.xlsx`
  a.click()
  URL.revokeObjectURL(url)
}

export function ThaoTacKy({ ky }: { ky: KyHoaDon }) {
  const router = useRouter()
  const [nhap, setNhap] = useState(false)
  const [gui, setGui] = useState(false)
  const [dangTai, setDangTai] = useState(false)
  const tai = async () => {
    setDangTai(true)
    await taiExcel(ky.ky).catch((e) => thongBao.loi(e instanceof Error ? e.message : 'Chưa tạo được Excel. Thử lại.', { thuLai: () => void tai() }))
    setDangTai(false)
  }
  return (
    <>
      <ThaoTacChiTiet
        them={<Button size="sm" loading={dangTai} onClick={() => void tai()}><DownloadSimple aria-hidden="true" />Tải Excel</Button>}
        menu={
          <>
            <DropdownMenuItem onSelect={() => setNhap(true)}><ArrowsClockwise aria-hidden="true" />Nhập lại thư mục</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setGui(true)}><PaperPlaneTilt aria-hidden="true" />Đánh dấu đã gửi</DropdownMenuItem>
          </>
        }
      />
      <HopNhapKy ky={ky.ky} open={nhap} onOpenChange={setNhap} />
      <ConfirmDialog
        open={gui}
        onOpenChange={setGui}
        tieuDe={`Đánh dấu ${tenKy(ky.ky).toLowerCase()} đã gửi kế toán?`}
        moTa={ky.so_canh_bao
          ? `Còn ${ky.so_canh_bao} dòng cần xem lại mã. Gửi rồi vẫn sửa được, app đếm số lần sửa thêm.`
          : 'Gửi rồi vẫn sửa được, app đếm số lần sửa thêm.'}
        nutXacNhan="Đánh dấu đã gửi"
        onXacNhan={async () => {
          const r = await danhDauDaGui(ky.ky)
          if (!r.ok) return thongBao.loi(r.error)
          thongBao.xong('Đã đánh dấu đã gửi')
          router.refresh()
        }}
      />
    </>
  )
}
