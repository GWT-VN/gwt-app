'use client'

import { useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { ganKenh, type Kenh } from '@/app/actions'
import { ChipThuocTinh } from '@/components/ui/chip-thuoc-tinh'
import { ComboboxPanel } from '@/components/ui/combobox'
import { menuContent } from '@/components/ui/menu-styles'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { thongBao } from '@/components/ui/sonner'
import { Globe, Handshake, Megaphone, Phone, Ruler, Storefront } from '@phosphor-icons/react/ssr'

/**
 * Nguồn khách = MỘT giá trị kèm logo cho dễ nhận (CEO 30/11 "hiển thị một nguồn… dùng bộ logo cho trực quan").
 * Logo nền tảng: SVG Simple Icons 13.21.0 (CC0-1.0), màu thương hiệu chính hãng — màu brand, KHÔNG phải token DS.
 * TikTok màu thương hiệu là đen → dùng currentColor để thấy được ở nền tối. Kênh không có logo (Đại lý, KTS, KOL,
 * Giới thiệu, Website, Hotline) → icon Phosphor của DS. Không khớp gì → chỉ chữ.
 */
// `o`: logo là chữ (Zalo) — ở 16px quá mảnh → đặt chữ trắng trong ô vuông màu thương hiệu, như icon app.
const BRAND: { khop: RegExp; ten: string; mau: string; d: string; o?: true }[] = [
  {
    khop: /facebook|\bfb\b/,
    ten: 'Facebook',
    mau: '#0866FF',
    d: 'M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z',
  },
  {
    khop: /zalo/,
    ten: 'Zalo',
    mau: '#0068FF',
    o: true,
    d: 'M12.49 10.2722v-.4496h1.3467v6.3218h-.7704a.576.576 0 01-.5763-.5729l-.0006.0005a3.273 3.273 0 01-1.9372.6321c-1.8138 0-3.2844-1.4697-3.2844-3.2823 0-1.8125 1.4706-3.2822 3.2844-3.2822a3.273 3.273 0 011.9372.6321l.0006.0005zM6.9188 7.7896v.205c0 .3823-.051.6944-.2995 1.0605l-.03.0343c-.0542.0615-.1815.206-.2421.2843L2.024 14.8h4.8948v.7682a.5764.5764 0 01-.5767.5761H0v-.3622c0-.4436.1102-.6414.2495-.8476L4.8582 9.23H.1922V7.7896h6.7266zm8.5513 8.3548a.4805.4805 0 01-.4803-.4798v-7.875h1.4416v8.3548H15.47zM20.6934 9.6C22.52 9.6 24 11.0807 24 12.9044c0 1.8252-1.4801 3.306-3.3066 3.306-1.8264 0-3.3066-1.4808-3.3066-3.306 0-1.8237 1.4802-3.3044 3.3066-3.3044zm-10.1412 5.253c1.0675 0 1.9324-.8645 1.9324-1.9312 0-1.065-.865-1.9295-1.9324-1.9295s-1.9324.8644-1.9324 1.9295c0 1.0667.865 1.9312 1.9324 1.9312zm10.1412-.0033c1.0737 0 1.945-.8707 1.945-1.9453 0-1.073-.8713-1.9436-1.945-1.9436-1.0753 0-1.945.8706-1.945 1.9436 0 1.0746.8697 1.9453 1.945 1.9453z',
  },
  {
    khop: /shopee/,
    ten: 'Shopee',
    mau: '#EE4D2D',
    d: 'M15.9414 17.9633c.229-1.879-.981-3.077-4.1758-4.0969-1.548-.528-2.277-1.22-2.26-2.1719.065-1.056 1.048-1.825 2.352-1.85a5.2898 5.2898 0 0 1 2.8838.89c.116.072.197.06.263-.039.09-.145.315-.494.39-.62.051-.081.061-.187-.068-.281-.185-.1369-.704-.4149-.983-.5319a6.4697 6.4697 0 0 0-2.5118-.514c-1.909.008-3.4129 1.215-3.5389 2.826-.082 1.1629.494 2.1078 1.73 2.8278.262.152 1.6799.716 2.2438.892 1.774.552 2.695 1.5419 2.478 2.6969-.197 1.047-1.299 1.7239-2.818 1.7439-1.2039-.046-2.2878-.537-3.1278-1.19l-.141-.11c-.104-.08-.218-.075-.287.03-.05.077-.376.547-.458.67-.077.108-.035.168.045.234.35.293.817.613 1.134.775a6.7097 6.7097 0 0 0 2.8289.727 4.9048 4.9048 0 0 0 2.0759-.354c1.095-.465 1.8029-1.394 1.9449-2.554zM11.9986 1.4009c-2.068 0-3.7539 1.95-3.8329 4.3899h7.6657c-.08-2.44-1.765-4.3899-3.8328-4.3899zm7.8516 22.5981-.08.001-15.7843-.002c-1.074-.04-1.863-.91-1.971-1.991l-.01-.195L1.298 6.2858a.459.459 0 0 1 .45-.494h4.9748C6.8448 2.568 9.1607 0 11.9996 0c2.8388 0 5.1537 2.5689 5.2757 5.7898h4.9678a.459.459 0 0 1 .458.483l-.773 15.5883-.007.131c-.094 1.094-.979 1.9769-2.0709 2.0059z',
  },
  {
    khop: /tik ?tok/,
    ten: 'TikTok',
    mau: 'currentColor',
    d: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
  },
]

const ICON: { khop: RegExp; I: typeof Globe }[] = [
  { khop: /website|\bweb\b/, I: Globe },
  { khop: /hotline|điện thoại|gọi/, I: Phone },
  { khop: /đại lý|trực tiếp|showroom|cửa hàng/, I: Storefront },
  { khop: /kts|kiến trúc/, I: Ruler },
  { khop: /\bkol\b/, I: Megaphone },
  { khop: /giới thiệu/, I: Handshake },
]

/** Tên nền tảng ngắn ("Facebook") khi `ten` là tên trang cụ thể; null = không nhận ra. */
export const tenNenTang = (ten: string) => BRAND.find((x) => x.khop.test(ten.toLowerCase()))?.ten ?? null

/** Logo / icon (16px) cho tên nguồn; null = không nhận ra. */
export function logoNguon(ten: string): ReactNode {
  const t = ten.toLowerCase()
  const b = BRAND.find((x) => x.khop.test(t))
  if (b)
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0" fill={b.mau} data-logo={b.ten}>
        {b.o ? (
          <>
            <rect width="24" height="24" rx="6" />
            <path d={b.d} fill="#fff" transform="translate(3 3) scale(.75)" />
          </>
        ) : (
          <path d={b.d} />
        )}
      </svg>
    )
  const i = ICON.find((x) => x.khop.test(t))
  return i ? <i.I aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" /> : null
}

/** `logo`: tên nền tảng để chọn logo khi `ten` là tên trang cụ thể ("GWT Máy lọc nước HN" + logo Facebook). */
export function NguonKhach({ ten, logo }: { ten: string; logo?: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5 border-none border-current">
      {logoNguon(logo ?? ten)}
      <span className="truncate">{ten}</span>
    </span>
  )
}

/** Kênh bán hàng của khách (dim_channel của Sales: Ecom · Shopee, Đại lý · …, KOL · …). `tuDong` = máy / bot tự điền. */
export type KenhKhach = { ds: Kenh[]; id: number | null; tuDong: boolean }
export const tenKenh = (k: Pick<Kenh, 'channel_l1' | 'channel_l2'>) => [k.channel_l1, k.channel_l2].filter(Boolean).join(' · ')

/**
 * Chip Kênh bán hàng (hàng chip thuộc tính dưới tên khách — CEO 02/12 học Linear): bấm → pop `ComboboxPanel` của DS (26 kênh
 * > 10 → gõ để tìm, CHUAN-FILTER), mỗi mục có logo. Kênh do máy / bot điền (`tuDong`) hiện kèm "· tự nhận"; chọn tay →
 * `ganKenh` lưu + gỡ cờ tự nhận (lạc quan, lỗi → trả lại + báo). Danh mục rỗng (thiếu quyền `he_thong.kenh`) → không chip.
 */
export function ChipKenh({ khachId, ma, k }: { khachId: string; ma: string; k: KenhKhach }) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [id, setId] = useState(k.id)
  if (!k.ds.length) return null
  const options = k.ds.map((x) => ({ gt: String(x.id), nhan: tenKenh(x), anMa: true, icon: logoNguon(tenKenh(x)) ?? undefined }))
  const dang = k.ds.find((x) => x.id === id)
  return (
    <Popover open={mo} onOpenChange={setMo}>
      <PopoverTrigger asChild>
        <ChipThuocTinh
          icon={(dang && logoNguon(tenKenh(dang))) ?? <Storefront aria-hidden="true" />}
          nhan="Kênh bán hàng"
          giaTri={dang && `${tenKenh(dang)}${k.tuDong && id === k.id ? ' · tự nhận' : ''}`}
        />
      </PopoverTrigger>
      <PopoverContent aria-label="Chọn kênh bán hàng" align="start" collisionPadding={16} className={`${menuContent} w-auto min-w-[240px]`}>
        <ComboboxPanel
          value={id == null ? null : String(id)}
          options={options}
          searchPlaceholder="Gõ tên kênh…"
          onSelect={async (m) => {
            setMo(false)
            const cu = id
            setId(Number(m.gt))
            const r = await ganKenh(khachId, Number(m.gt))
            if (!r.ok) {
              setId(cu)
              thongBao.loi(`${ma}: chưa lưu được kênh bán hàng — ${r.error}`)
              return
            }
            router.refresh()
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
