'use client'

import { useState, useTransition, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { dangXuat } from '@/app/auth/actions'
import { DsRoot } from '@/components/ui/ds-root'
import { DropdownMenuItem } from '@/components/ui/dropdown-menu'
import { KhungApp, type Khu } from '@/components/ui/sidebar'
import { danhDauDangO, khuCuaDuong, type IdKhu, type KhuBanDo } from '@/lib/khung/ban-do-menu'
import { useThemeMay } from './ManV2'
import { TheoDoiTrangTruoc } from './DuongVe'
import { ICON_KHU, ICON_MUC } from './icon-menu'

/**
 * Khung điều hướng v2 của cả app (phương án F, CEO duyệt 23/11): KhungApp DS trong DsRoot, theme theo máy.
 * - Khu đang chọn = khu chứa trang đang mở; bấm icon khu chỉ đổi panel menu (chưa đi trang), đi trang thì về khu của trang.
 * - Trang cũ nằm trong `[data-man-cu]` (app/globals.css): trả lại font, cỡ chữ, khoảng cách, bo góc, viền của app cũ mà
 *   vùng DS `[data-ds="v2"]` khai đè — bỏ lớp này là mọi màn cũ đổi giao diện.
 */
export function KhungGwt({ khu, ten, email, children }: { khu: KhuBanDo[]; ten: string; email: string | null; children: ReactNode }) {
  const pathname = usePathname()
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

  // THỬ (CEO 01/12 "cho màu nền bằng tông với màu ở sidebar để mọi thẻ đều được nổi lên"): vùng nội dung `.pD-main` phủ
  // đúng lớp alpha-02 của panel menu (`.pD-panel`) → panel + nội dung liền một mặt, thẻ nền card trắng nổi lên — như bản cũ
  // (trang bg-slate-50, thẻ bg-white rounded-xl border). Hai lớp bọc trang — `[data-man-cu]` (globals.css, nền trắng, không
  // nằm trong @layer nên ghi đè bằng style) và DsRoot của ManV2 (bg-background) — để trong suốt, không thì phủ trắng lại.
  // CEO 01/12 lượt sau "bỏ border, chỉ có màu nền trắng ở thẻ; các loại bảng thì bỏ nền": thẻ (Card / TheGap) viền trong suốt
  // (giữ 1px, không xô bố cục); ô bảng nền đục `bg-background` (tiêu đề dính, cột ghim, ô chọn) phủ thêm lớp alpha-02 dưới
  // màu dòng (`--nen-dong`) → cùng tông nền trang mà vẫn đục khi cuộn ngang. Chưa sửa DS — chốt thì đưa vào DS.
  // CEO 01/12 "cho màu nền xám sáng hơn": lớp phủ `--nen-trang` = nửa alpha-02 (1%, DS chưa có token nhạt hơn alpha-02) cho
  // CẢ panel menu lẫn nội dung — hai bên vẫn liền một mặt.
  return (
    <DsRoot
      theme={theme}
      className={[
        'h-dvh [--nen-trang:color-mix(in_srgb,var(--alpha-02)_50%,transparent)]',
        '[&_:is([data-slot=khung-main],[data-slot=khung-panel])]:bg-[image:linear-gradient(var(--nen-trang),var(--nen-trang))] [&_[data-slot=khung-main]_[data-ds=v2]]:bg-transparent',
        '[&_[data-slot=khung-main]_:is([data-slot=card],[data-slot=the-gap])]:border-transparent',
        '[&_[data-slot=khung-main]_table_[class*=bg-background]]:bg-[image:linear-gradient(var(--nen-dong,transparent),var(--nen-dong,transparent)),linear-gradient(var(--nen-trang),var(--nen-trang))]!',
      ].join(' ')}
    >
      <KhungApp
        khu={dsKhu}
        khuDangChon={chon}
        onChonKhu={(id) => setChon(id as IdKhu)}
        menu={k ? danhDauDangO(k.menu, pathname).map((m) => ({ ...m, icon: ICON_MUC[m.id] })) : []}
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
