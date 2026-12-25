'use client'

import { useState, useTransition, type ReactNode } from 'react'
import dynamic from 'next/dynamic'
import { usePathname, useRouter } from 'next/navigation'
import { dangXuat } from '@/app/auth/actions'
import { DsRoot } from '@/components/ui/ds-root'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { KhungApp, type Khu } from '@/components/ui/sidebar'
import { danhDauDangO, khuCuaDuong, menuTrangChu, type IdKhu, type KhuBanDo } from '@/lib/khung/ban-do-menu'
import { useThemeMay } from './ManV2'
import { TheoDoiTrangTruoc } from './DuongVe'
import { ICON_KHU, ICON_MUC } from './icon-menu'

// Tải khi mở lần đầu: kéo theo react-markdown, đừng bắt mọi trang chở.
const ChatBap = dynamic(() => import('./ChatBap').then((m) => m.ChatBap), { ssr: false })

/**
 * Khung điều hướng v2 của cả app (phương án F, CEO duyệt 23/11): KhungApp DS trong DsRoot, theme theo máy.
 * - Khu đang chọn = khu chứa trang đang mở; bấm icon khu chỉ đổi panel menu (chưa đi trang; riêng Trang chủ đi luôn), đi trang thì về khu của trang.
 * - Trang cũ nằm trong `[data-man-cu]` (app/globals.css): trả lại font, cỡ chữ, khoảng cách, bo góc, viền của app cũ mà
 *   vùng DS `[data-ds="v2"]` khai đè — bỏ lớp này là mọi màn cũ đổi giao diện.
 */
export function KhungGwt({ khu, ten, email, bap = false, children }: {
  khu: KhuBanDo[]; ten: string; email: string | null
  /** Có kết nối Masterdata → hiện nút Bắp. */
  bap?: boolean
  children: ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [chon, setChon] = useState<IdKhu>(() => khuCuaDuong(pathname, khu))
  // Đi trang → panel về khu của trang (chỉnh state ngay lúc render theo đường dẫn trước, không qua effect).
  const [duongTruoc, setDuongTruoc] = useState(pathname)
  if (pathname !== duongTruoc) {
    setDuongTruoc(pathname)
    setChon(khuCuaDuong(pathname, khu))
  }
  const theme = useThemeMay()
  const [, chuyen] = useTransition()

  const dsKhu: Khu[] = khu.map((k) => ({ id: k.id, ten: k.ten, icon: ICON_KHU[k.id], mau: k.mau, sapCo: k.sapCo, day: k.day }))
  const k = khu.find((x) => x.id === chon)

  // Bộ nền · thẻ · viền CEO 01/12 đã vào DS (ds/be-mat.css + sidebar/card/table/control styles). Ở khung chỉ còn: lớp bọc
  // màn cũ `[data-man-cu]` để trong suốt (globals.css tô nền trắng, không nằm trong @layer nên ghi đè bằng style) — không thì
  // nó phủ trắng lên nền `--sidebar` của vùng nội dung.
  return (
    <DsRoot theme={theme} className="h-dvh">
      <KhungApp
        khu={dsKhu}
        khuDangChon={chon}
        onChonKhu={(id) => {
          setChon(id as IdKhu)
          // Màn hẹp: menu là ngăn kéo che trang → chỉ đổi panel như khu khác, bấm mục "Trang chủ" mới đi (mục đó tự đóng ngăn).
          if (id === 'trang-chu' && window.matchMedia('(min-width: 768px)').matches) router.push('/')
        }}
        menu={k ? danhDauDangO(k.id === 'trang-chu' ? menuTrangChu(khu) : k.menu, pathname).map((m) => ({ ...m, icon: ICON_MUC[m.id] ?? ICON_KHU[m.id as IdKhu] })) : []}
        bap={bap && pathname !== '/wiki' && pathname !== '/' ? <ChatBap /> : undefined /* hai trang đó đã là chat Bắp */}
        nguoiDung={{
          ten,
          phu: email ?? undefined,
          menu: <DropdownMenuItem onSelect={() => chuyen(() => dangXuat())}>Đăng xuất</DropdownMenuItem>,
        }}
      >
        <TheoDoiTrangTruoc khu={khu}>
          <div data-man-cu="" style={{ background: 'transparent' }}>{children}</div>
        </TheoDoiTrangTruoc>
      </KhungApp>
    </DsRoot>
  )
}
