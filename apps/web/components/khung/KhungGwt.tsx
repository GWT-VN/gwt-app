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
  // CEO 01/12 "cho thêm shadow để nổi khối subtle": thẻ (Card / TheGap / ô số liệu) bóng token --shadow-100 + --shadow-200
  // (bóng mép sát + bóng rơi nhẹ, không viền) — thay bóng thử riêng ở HoSoKhach (chỉ --shadow-100, gần như không thấy).
  return (
    <DsRoot
      theme={theme}
      className={[
        // CEO 01/12 sau đó "đậm hơn 5%" (--alpha-05) → "nhiều quá, nhạt hơn 3%": phủ xám 2% = token --alpha-02 (≈#FAFAFA,
        // đúng lớp phủ gốc của panel menu DS).
        'h-dvh [--nen-trang:var(--alpha-02)] [--vien-the:color-mix(in_srgb,var(--alpha-06)_90%,transparent)]',
        '[&_:is([data-slot=khung-main],[data-slot=khung-panel])]:bg-[image:linear-gradient(var(--nen-trang),var(--nen-trang))] [&_[data-slot=khung-main]_[data-ds=v2]]:bg-transparent',
        // + "thêm border subtle": tô màu mờ (--alpha-06 × 90%, nhạt hơn viền thẻ DS 0.1) lên CHÍNH viền 1px của thẻ. KHÔNG vẽ bằng
        // bóng inset: viền trong suốt để nền trắng tràn dưới nó → vệt trắng 1px ngoài kẻ + góc bo kẻ (11) lệch góc thẻ (12) —
        // CEO 01/12 "border đang hơi kì lạ". Màu để ở biến `--vien-the` — kẻ dưới dải tab hồ sơ khách dùng chung (CEO 01/12).
        '[&_[data-slot=khung-main]_:is([data-slot=card],[data-slot=the-gap])]:[border-color:var(--vien-the)]',
        // + "các đường line gray cho mờ đi 10%" → CEO 01/12 "lấy màu border thẻ … dùng cho các thứ liên quan đến border và đường
        // line luôn": MỌI kẻ trang trí = `--vien-the` — token --border (vạch ngăn, kẻ trong thẻ, dưới tab, khung mốc lần lỗi; đặt ở
        // khung nội dung VÀ DsRoot lồng của màn vì ManV2 khai lại token), kẻ bảng + kẻ giữa mốc lần lỗi (viết thẳng token alpha),
        // kẻ khung app (đỉnh vùng nội dung, viền panel menu); CEO 01/12 "đổi theo luôn": cả viền ô nhập / ô chọn / nút outline
        // (token --input). Rê / focus / lỗi giữ màu riêng (--ctl-hover, ring, --ctl-invalid) — vẫn thấy rõ khi tương tác.
        // + "cho đậm thêm 2% đối với các loại button viền nút": --input = alpha-08 × 90% (7,2%) — đậm hơn kẻ trang trí (5,4%) ~2 điểm.
        '[&_:is([data-slot=khung-main],[data-slot=khung-main]_[data-ds=v2],[data-slot=khung-trai])]:[--border:var(--vien-the)] [&_:is([data-slot=khung-main],[data-slot=khung-main]_[data-ds=v2],[data-slot=khung-trai])]:[--input:color-mix(in_srgb,var(--alpha-08)_90%,transparent)]',
        // + "làm trạng thái hover rõ ràng hơn, stroke 1,5 hoặc 2px" → "border dày nhưng màu vẫn phải đậm… check airbnb": rê ô
        // nhập / ô chọn / nút outline → kẻ inset 1,5px MÀU CHỮ CHÍNH (--foreground). Đo CSS Airbnb DLS 01/12: thường inset 1px
        // #DDDDDD, rê inset 1,5px --palette-border-secondary-hover = #222222 (= màu chữ chính), focus inset 2px #222222.
        // Không đè focus / lỗi / tắt (thứ tự ưu tiên DS).
        '[&_[data-slot=khung-main]_:is([data-slot=input],[data-slot=textarea],[data-slot=native-select],[data-slot=combobox-trigger],[data-slot=select-trigger],[data-slot=button][data-variant=outline]):hover:not(:disabled,[aria-disabled=true],:focus-visible,[aria-invalid=true])]:[box-shadow:inset_0_0_0_1.5px_var(--foreground)]',
        // + CEO 01/12 "làm luôn" (focus như Airbnb): ô nhập / ô chọn đang focus → kẻ inset 2px màu chữ chính. Nút giữ vòng focus
        // (outline ring) của DS. Lỗi vẫn thắng (ô aria-invalid giữ kẻ đỏ).
        '[&_[data-slot=khung-main]_:is([data-slot=input],[data-slot=textarea],[data-slot=native-select],[data-slot=combobox-trigger],[data-slot=select-trigger]):focus-visible:not([aria-invalid=true])]:[box-shadow:inset_0_0_0_2px_var(--foreground)]',
        '[&_[data-slot=khung-main]_:is(table_th,table_td,li[class*=border-current])]:[border-color:var(--vien-the)]',
        '[&_:is([data-slot=khung-main],[data-slot=khung-panel])]:[border-color:var(--vien-the)]',
        '[&_[data-slot=khung-trai]]:[--sidebar-border:var(--vien-the)]', // vạch dọc mục con của menu
        // + "thử bỏ luôn shadow": thẻ chỉ còn kẻ viền mờ (bỏ --shadow-100/200, kể cả bóng thử riêng ở HoSoKhach — `!` đè).
        '[&_[data-slot=khung-main]_:is([data-slot=card],[data-slot=the-gap])]:shadow-none!',
        // Ô số liệu (stat-card) không có viền thật — HoSoKhach vẽ viền bằng bóng inset → giữ cách đó, chỉ đổi màu cho cùng mức.
        '[&_[data-slot=khung-main]_[data-slot=stat-card]]:[box-shadow:inset_0_0_0_1px_var(--vien-the)]!',
        // + CEO 01/12 "chỉnh padding tổng thể của các thẻ thành tầm 24px": thẻ (Card, ô số liệu) đệm 24; TheGap + khối trong thẻ
        // ở hồ sơ khách (viết px-4 / mx-4 thẳng). CEO 01/12 thử 24 → 20 → chốt "về như cũ + thêm 2px": mọi đệm DS cũ +2 — ngang
        // 16→18, thân trên 12→14, thân dưới 16→18, đầu thẻ 48→52.
        '[&_[data-slot=khung-main]_:is([data-slot=card],[data-slot=stat-card])]:p-4.5',
        '[&_[data-slot=khung-main]_[data-slot=the-gap]_[class~=px-4]]:px-4.5 [&_[data-slot=khung-main]_[data-slot=the-gap]_[class~=mx-4]]:mx-4.5',
        '[&_[data-slot=khung-main]_[data-slot=the-gap]>div:first-child]:min-h-13',
        '[&_[data-slot=khung-main]_[data-slot=the-gap]_[class~=px-4][class~=pb-4]]:pb-4.5 [&_[data-slot=khung-main]_[data-slot=the-gap]_[class~=px-4][class~=pt-3]]:pt-3.5',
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
