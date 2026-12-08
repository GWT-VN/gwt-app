'use client'

/**
 * TAB MÁY của hồ sơ khách (CEO 03/12 "Làm detail cho các tab còn lại" → "Cả hai"): Sản phẩm đã mua · Bảo trì · Lõi lọc.
 * - Sản phẩm đã mua = CÙNG KHUÔN tab Đơn hàng (CEO 03/12 "cùng một trang mà hai kiểu là lệch"): DS Table vẻ `thuong`, bấm máy →
 *   chi tiết NGAY DƯỚI dòng (`DongMoRong` — chevron, `aria-expanded`), một máy một lúc, `?may=<serial>` (F5 vẫn mở đúng).
 * - Mọi bảng trong tab (thẻ Bảo trì, Lõi lọc, danh sách con trong chi tiết máy) cũng Table `thuong` → đầu cột cùng kiểu Đơn hàng
 *   (chữ thường kiểu câu, nền surface-secondary); bảng con trong chi tiết có khung viền như bảng dòng hàng của chi tiết đơn.
 * - Lõi lọc = dòng `v_core_forecast` trang ĐÃ nạp cho tab Insight (`chanDung.loi`) — không truy vấn lần hai. Quá hạn trước.
 * - Chi tiết máy chỉ ĐỌC; thao tác ghi (kích hoạt BH, bổ sung serial, thay lõi, quản lý máy) ở trang máy — nút "Mở trang máy".
 * - Khổ hẹp (container query trên vỏ bảng): ≤ 560 ẩn Lần thay / Bộ máy / Loại ticket, ≤ 420 ẩn thêm Ngày tạo ticket.
 */
import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { Ticket } from '@/app/actions'
import { SAP, TT_LOI } from '@/app/loi/truong-loi'
import { ChipTT } from '@/components/ticket/TrangThaiTicket'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Count } from '@/components/ui/count'
import { propsEmpty, propsTitle } from '@/components/ui/detail-styles'
import { EmptyState } from '@/components/ui/empty-state'
import { nutMoTen } from '@/components/ui/list-view-styles'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { TheGap } from '@/components/ui/the-gap'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { differenceInCalendarDays, parseISO } from 'date-fns'
import { Card } from '@/components/ui/card'
import { gomTicketTheoMay, type DongLoiMay } from '@/lib/khach/thong-ke-loi'
import { macDinhTheoBoMay } from '@/lib/lichBaoTri'
import { maLoiNgan, maMayNgan } from '@/lib/may/ten-ngan'
import { cn } from '@/lib/utils'
import type { LoiCD } from './chan-dung'
import { AN_HEP, AN_RAT_HEP, BangMoRong, CUOI, DAU, DauCotMo, DongMoRong } from './dong-mo-rong'
import type { BaoTriHoSo, MayHoSo } from './HoSoKhach'
import { useThayLoi } from './ThaoTacMay'

// Chi tiết máy: tiêu đề nhóm → bảng 8 < khối ↔ khối 16 (khung chi tiết của `DongMoRong`).
const NHOM = 'flex flex-col gap-2 border-none border-current'
const TIEU_DE_NHOM = cn(propsTitle, 'm-0')
const TRONG = cn(propsEmpty, 'm-0')
const SO_COT_MAY = 3
/** Ô viên (Badge / chip): flex → viên căn giữa hộp nội dung (inline thì ngồi trên chân chữ, thấp hơn chữ 1px). */
const Vien = ({ children, phai }: { children: ReactNode; phai?: boolean }) => (
  <span className={cn('flex border-none border-current', phai && 'justify-end')}>{children}</span>
)
/** Bảng con trong chi tiết máy — khung viền như bảng dòng hàng của chi tiết đơn. */
const BangCon = ({ nhan, children }: { nhan: string; children: ReactNode }) => (
  <TableWrap vien>
    <Table variant="thuong" aria-label={nhan}>
      {children}
    </Table>
  </TableWrap>
)

export const BH = {
  chua: { nhan: 'Chưa kích hoạt', color: 'secondary' },
  het: { nhan: 'Hết BH', color: 'danger' },
  con: { nhan: 'Còn BH', color: 'success' },
} as const
export const loaiBh = (m: MayHoSo): keyof typeof BH =>
  !m.warranty_activated ? 'chua' : m.warranty_full_end && m.warranty_full_end < new Date().toISOString().slice(0, 10) ? 'het' : 'con'

export const ChoSerial = () => (
  <Badge variant="soft" color="warning" className="shrink-0">
    Chờ serial
  </Badge>
)

const tenMay = (m: { product_name: string | null; internal_code: string | null }) => (m.product_name ? maMayNgan(m) : 'Chưa rõ tên máy')

/** Tình trạng lõi (`v_core_forecast.tinh_trang`) → nhãn TT_LOI của màn /loi + màu Badge; thứ tự = quá hạn trước. */
const MAU_LOI: Record<string, 'danger' | 'warning' | 'success'> = {
  'QUÁ HẠN': 'danger',
  [SAP]: 'warning',
  'còn hạn': 'success',
}
const THU_TU_LOI = ['QUÁ HẠN', SAP, 'còn hạn']
const hangLoi = (l: LoiCD) => (THU_TU_LOI.indexOf(l.tinh_trang) + 4) % 4 // không rõ (−1) → cuối
/** Quá hạn → sắp đến hạn → còn hạn → không rõ; cùng tình trạng thì hạn sớm trước. HÀM THUẦN. */
export const sapLoi = (ds: LoiCD[]) => [...ds].sort((a, b) => hangLoi(a) - hangLoi(b) || (a.han_som ?? '9').localeCompare(b.han_som ?? '9'))
const BadgeLoi = ({ tt }: { tt: string }) => (
  <Badge variant="soft" color={MAU_LOI[tt] ?? 'secondary'}>
    {TT_LOI.find((x) => x.giaTri === tt)?.nhan.replace(/ \(.*\)$/, '') ?? tt}
  </Badge>
)

/** Bảng lõi — thẻ Lõi lọc (`mep`: đệm 16 thẳng chữ tiêu đề thẻ, nhóm theo máy) lẫn chi tiết một máy (khung viền). */
const DauLoi = ({ mep }: { mep?: boolean }) => (
  <TableHeader>
    <TableRow>
      <TableHead className={cn('w-full', mep && DAU)}>Lõi</TableHead>
      <TableHead className={AN_HEP}>Lần thay</TableHead>
      <TableHead>Hạn thay</TableHead>
      <TableHead className={cn(mep && CUOI)}>Trạng thái</TableHead>
    </TableRow>
  </TableHeader>
)
/** `onMo` → dòng bấm được (thẻ Lõi lọc: mở máy của lõi ở thẻ Sản phẩm đã mua); tên lõi là nút cho bàn phím. */
function DongLoi({ l, mep, onMo }: { l: LoiCD; mep?: boolean; onMo?: () => void }) {
  const ten = (
    <span className="truncate" title={l.filter_code}>
      {l.filter_name || l.filter_code}
    </span>
  )
  return (
    <TableRow data-loi={l.filter_code} className={cn(onMo && 'cursor-pointer')} onClick={onMo}>
      <TableCell className={cn('max-w-0', mep && DAU)}>
        {onMo ? (
          <button type="button" className={cn(nutMoTen, 'block max-w-full')}>
            {ten}
          </button>
        ) : (
          <span className="block truncate">{ten}</span>
        )}
      </TableCell>
      <TableCell className={AN_HEP}>
        {l.lan_thay_gan_nhat ? (
          <span className="tabular-nums" title="Lần thay gần nhất">
            {hienNgay(l.lan_thay_gan_nhat)}
          </span>
        ) : (
          <span className={propsEmpty}>Chưa thay</span>
        )}
      </TableCell>
      <TableCell className="tabular-nums">{hienNgay(l.han_som)}</TableCell>
      <TableCell className={cn(mep && CUOI)}>
        <Vien>
          <BadgeLoi tt={l.tinh_trang} />
        </Vien>
      </TableCell>
    </TableRow>
  )
}

function BangBaoTri({ ds, nhan, mep }: { ds: BaoTriHoSo[]; nhan: string; mep?: boolean }) {
  const bang = (
    <>
      <TableHeader>
        <TableRow>
          <TableHead className={cn(mep && DAU)}>Lượt</TableHead>
          <TableHead>Ngày hẹn</TableHead>
          <TableHead className={cn('w-full', AN_HEP)}>Bộ máy</TableHead>
          <TableHead className={cn(mep && CUOI)}>Trạng thái</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ds.map((v) => (
          <TableRow key={v.id} data-bao-tri={v.id}>
            <TableCell className={cn(mep && DAU)}>Lần {v.lan ?? '?'}</TableCell>
            <TableCell className="tabular-nums">{hienNgay(v.ngay)}</TableCell>
            <TableCell className={cn('max-w-0', AN_HEP)}>
              <span className="block truncate">{v.boMay}</span>
            </TableCell>
            <TableCell className={cn(mep && CUOI)}>
              <Vien>
                <Badge variant="soft" color={v.xong ? 'success' : 'warning'}>
                  {v.xong ? 'Đã làm' : 'Chưa làm'}
                </Badge>
              </Vien>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </>
  )
  return mep ? <BangMoRong aria-label={nhan}>{bang}</BangMoRong> : <BangCon nhan={nhan}>{bang}</BangCon>
}

/**
 * Lượt bảo trì của MỘT máy. ponytail: `maintenance_plan` có cột `serial` nhưng `baoTriCuaKhach` (app/actions.ts) chưa đọc →
 * khách một máy: mọi lượt; nhiều máy: khớp `bo_may` (chữ tự do) với mã máy ngắn / mã nội bộ. Đọc `serial` thì lọc thẳng.
 */
const gon = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '')
export function baoTriCuaMay(bt: BaoTriHoSo[], m: MayHoSo, soMay: number) {
  if (soMay === 1) return bt
  const ma = [maMayNgan(m), m.internal_code]
    .filter((x): x is string => !!x)
    .map(gon)
    .filter(Boolean)
  return bt.filter((v) => v.boMay && ma.some((x) => gon(v.boMay!).includes(x)))
}

export function TabMay({
  may,
  baoTri,
  tickets,
  dongLoi,
  loi,
  demo,
  moTicket,
}: {
  may: MayHoSo[]
  baoTri: BaoTriHoSo[]
  tickets: Ticket[]
  dongLoi: DongLoiMay[]
  /** `chanDung.loi` — null = không đọc được (thiếu quyền `cs.may.thay_loi` / lỗi) ≠ rỗng. */
  loi: LoiCD[] | null
  demo: boolean
  moTicket: (ma?: string) => void
}) {
  const sp = useSearchParams()
  const router = useRouter()
  const duong = usePathname()
  // Giữ ở state: bấm là mở/gập ngay, URL cập nhật sau. Serial lạ trên URL → không máy nào mở.
  const [chon, setChon] = useState(() => sp.get('may'))
  const doiMay = (serial: string | null) => {
    setChon(serial)
    const u = new URLSearchParams(sp.toString())
    if (serial) u.set('may', serial)
    else u.delete('may')
    router.replace(`${duong}?${u}`, { scroll: false })
  }
  const loiSap = sapLoi(loi ?? [])
  const trongLoi = loi === null ? 'Chưa đọc được lịch lõi' : 'Chưa có lịch thay lõi'
  // Nhóm theo máy; máy có lõi quá hạn lên trước (thứ tự lần đầu gặp trong loiSap).
  const nhomLoi = [...new Set(loiSap.map((l) => l.serial))].map((serial) => ({
    serial,
    ds: loiSap.filter((l) => l.serial === serial),
  }))

  return (
    <>
      <TheGap
        coDinh
        tieuDe={
          <>
            Sản phẩm đã mua <Count so={may.length} kieu="dong" />
          </>
        }
        data-module="may"
        khit={may.length > 0}
      >
        {may.length === 0 ? (
          <EmptyState size="sm" tieuDe="Chưa có máy nào" />
        ) : (
          // Cột Máy · Serial (CEO 03/12 "mã máy + Serial là đủ"); bấm dòng = mở / gập chi tiết ngay dưới dòng.
          <BangMoRong aria-label="Sản phẩm đã mua">
            <TableHeader>
              <TableRow>
                <TableHead className={cn('w-full', DAU)}>Máy</TableHead>
                <TableHead phai>Serial</TableHead>
                <DauCotMo />
              </TableRow>
            </TableHeader>
            <TableBody>
              {may.map((m) => (
                <DongMoRong
                  key={m.serial}
                  mo={chon === m.serial}
                  doi={() => doiMay(chon === m.serial ? null : m.serial)}
                  soCot={SO_COT_MAY}
                  nut={<span title={m.product_name ?? undefined}>{tenMay(m)}</span>}
                  lopNut="block max-w-full"
                  dong={{ 'data-may': m.serial }}
                  chiTiet={{ 'data-chi-tiet-may': m.serial }}
                  o={(ke) => (
                    <TableCell phai className={ke}>
                      {m.cho_serial ? (
                        <span title={`mã tạm ${m.serial}`} className="flex justify-end border-none border-current">
                          <ChoSerial />
                        </span>
                      ) : (
                        <span className="tabular-nums text-muted-foreground">{m.serial}</span>
                      )}
                    </TableCell>
                  )}
                >
                  {/* Chỉ dựng khi mở — gom ticket theo máy không chạy cho dòng đang gập. */}
                  {chon === m.serial && (
                    <ChiTietMay
                      m={m}
                      loi={loi === null ? null : loiSap.filter((l) => l.serial === m.serial)}
                      baoTri={baoTriCuaMay(baoTri, m, may.length)}
                      tickets={gomTicketTheoMay(tickets, dongLoi, may, null).find((n) => n.serial === m.serial)?.tickets ?? []}
                      demo={demo}
                      moTicket={moTicket}
                    />
                  )}
                </DongMoRong>
              ))}
            </TableBody>
          </BangMoRong>
        )}
      </TheGap>
      <TheGap
        coDinh
        tieuDe={
          <>
            Bảo trì{' '}
            {baoTri.length ? (
              <span className="font-normal tabular-nums text-muted-foreground">
                · {baoTri.filter((v) => v.xong).length}/{baoTri.length} đã làm
              </span>
            ) : (
              <Count so={0} kieu="dong" />
            )}
          </>
        }
        data-module="baotri"
        khit={baoTri.length > 0}
      >
        {baoTri.length === 0 ? <EmptyState size="sm" tieuDe="Chưa có lịch bảo trì" /> : <BangBaoTri ds={baoTri} nhan="Bảo trì" mep />}
      </TheGap>
      <TheGap
        coDinh
        tieuDe={
          <>
            Lõi lọc <Count so={loiSap.length} kieu="dong" />
          </>
        }
        data-module="loi-loc"
        khit={loiSap.length > 0}
      >
        {loiSap.length === 0 ? (
          <EmptyState size="sm" tieuDe={trongLoi} />
        ) : (
          <BangMoRong aria-label="Lõi lọc">
            <DauLoi mep />
            {/* Mỗi máy một tbody: dòng nhóm (mã máy + serial + số lõi) rồi các lõi. Bấm dòng lõi → mở máy đó ở thẻ Sản phẩm đã mua. */}
            {nhomLoi.map(({ serial, ds }) => {
              const m = may.find((x) => x.serial === serial)
              const l0 = ds[0]
              return (
                <TableBody key={serial} data-nhom={serial}>
                  <tr data-slot="table-row">
                    <TableCell colSpan={4} className={cn(DAU, CUOI, 'font-medium')}>
                      <span className="flex min-w-0 items-center gap-2 border-none border-current" title={l0.product_name ?? undefined}>
                        {tenMay(l0)}{' '}
                        {m?.cho_serial ? <ChoSerial /> : <span className="font-normal tabular-nums text-muted-foreground">{serial}</span>}
                        <span className="font-normal tabular-nums text-(--color-text-tertiary)">{ds.length}</span>
                      </span>
                    </TableCell>
                  </tr>
                  {ds.map((l) => (
                    <DongLoi
                      key={l.filter_code}
                      l={l}
                      mep
                      onMo={() => {
                        doiMay(l.serial)
                        document.querySelector('[data-module="may"]')?.scrollIntoView?.({
                          block: 'start',
                          behavior: 'smooth',
                        })
                      }}
                    />
                  ))}
                </TableBody>
              )
            })}
          </BangMoRong>
        )}
      </TheGap>
    </>
  )
}

/** Chi tiết MỘT máy (khung = dòng mở rộng của `DongMoRong`): thông số · bảo hành · lõi · bảo trì · ticket · link trang máy. */
function ChiTietMay({
  m,
  loi,
  baoTri,
  tickets,
  demo,
  moTicket,
}: {
  m: MayHoSo
  loi: LoiCD[] | null
  baoTri: BaoTriHoSo[]
  tickets: Ticket[]
  demo: boolean
  moTicket: (ma?: string) => void
}) {
  const bh = BH[loaiBh(m)]
  const ten = tenMay(m)
  return (
    <>
      <PropertyList>
        <PropertyRow nhan="Model">{m.product_name}</PropertyRow>
        <PropertyRow nhan="Mã nội bộ">{m.internal_code && <span className="tabular-nums">{m.internal_code}</span>}</PropertyRow>
        <PropertyRow nhan="Serial">
          {m.cho_serial ? (
            <span className="flex min-w-0 items-center gap-2 border-none border-current">
              <ChoSerial />
              <span className="tabular-nums text-muted-foreground">mã tạm {m.serial}</span>
            </span>
          ) : (
            <span className="tabular-nums">{m.serial}</span>
          )}
        </PropertyRow>
        <PropertyRow nhan="Ngày lắp">{m.install_date && <span className="tabular-nums">{hienNgay(m.install_date)}</span>}</PropertyRow>
        <PropertyRow nhan="Địa chỉ lắp">{m.install_address}</PropertyRow>
        <PropertyRow nhan="Bảo hành">
          <span className="flex min-w-0 flex-wrap items-center gap-2 border-none border-current">
            <Badge variant="soft" color={bh.color}>
              {bh.nhan}
            </Badge>
            {m.warranty_activated && m.warranty_full_end && (
              <span className="tabular-nums text-muted-foreground">đến {hienNgay(m.warranty_full_end)}</span>
            )}
          </span>
        </PropertyRow>
      </PropertyList>

      <LoiBaoTriMay m={m} loi={loi} baoTri={baoTri} />

      <div className={NHOM}>
        <h4 className={TIEU_DE_NHOM}>Ticket</h4>
        {tickets.length ? (
          <BangCon nhan={`Ticket của ${ten}`}>
            <TableHeader>
              <TableRow>
                <TableHead>Mã</TableHead>
                <TableHead className={cn('w-full', AN_HEP)}>Loại</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead phai className={AN_RAT_HEP}>
                  Ngày tạo
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((t) => (
                // Bấm ticket → tab Ticket, mở đúng ticket đó (`?ticket=`). Mã là nút cho bàn phím; bấm nổi lên dòng.
                <TableRow key={t.ticket_code} data-ticket={t.ticket_code} className="cursor-pointer" onClick={() => moTicket(t.ticket_code)}>
                  <TableCell>
                    <button type="button" className={cn(nutMoTen, 'font-semibold tabular-nums')}>
                      {t.ticket_code}
                    </button>
                  </TableCell>
                  <TableCell className={cn('max-w-0', AN_HEP)}>
                    <span className="block truncate">{t.ticket_type ?? 'Ticket'}</span>
                  </TableCell>
                  <TableCell>
                    <Vien>
                      <ChipTT t={t} />
                    </Vien>
                  </TableCell>
                  <TableCell phai className={cn('tabular-nums', AN_RAT_HEP)}>
                    {hienNgay(t.created_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </BangCon>
        ) : (
          <p className={TRONG}>Chưa có ticket</p>
        )}
      </div>

      {/* Khách demo: máy demo không có trang máy thật. Thao tác ghi (BH, serial, lõi) nằm ở trang máy. */}
      {!demo && (
        <Button variant="outline" size="sm" className="self-start" asChild>
          <Link href={`/may/${encodeURIComponent(m.serial)}`} prefetch={false}>
            Mở trang máy
          </Link>
        </Button>
      )}
    </>
  )
}

/** Bảo trì định kỳ chỉ có ở HỆ LỌC TỔNG WH15A / WH30A (±ECO) — CEO 04/12. */
export const laHeLocTong = (m: MayHoSo) => macDinhTheoBoMay(`${m.internal_code ?? ''} ${m.product_name ?? ''}`) !== null

/** Lõi lọc + Bảo trì của MỘT máy — chi tiết máy (TabMay): bảng lõi + bảng bảo trì (hệ lọc tổng). */
export function LoiBaoTriMay({ m, loi, baoTri }: { m: MayHoSo; loi: LoiCD[] | null; baoTri: BaoTriHoSo[] }) {
  const ten = tenMay(m)
  return (
    <>
      <div className={NHOM}>
        <h4 className={TIEU_DE_NHOM}>Lõi lọc</h4>
        {loi?.length ? (
          <BangCon nhan={`Lõi lọc của ${ten}`}>
            <DauLoi />
            <TableBody>
              {loi.map((l) => (
                <DongLoi key={l.filter_code} l={l} />
              ))}
            </TableBody>
          </BangCon>
        ) : (
          <p className={TRONG}>{loi === null ? 'Chưa đọc được lịch lõi' : 'Chưa có lịch thay lõi'}</p>
        )}
      </div>

      {laHeLocTong(m) && (
        <div className={NHOM}>
          <h4 className={TIEU_DE_NHOM}>Bảo trì</h4>
          {baoTri.length ? <BangBaoTri ds={baoTri} nhan={`Bảo trì của ${ten}`} /> : <p className={TRONG}>Chưa có lượt bảo trì</p>}
        </div>
      )}
    </>
  )
}

/** "còn 20 ngày" / "còn 3 tháng" / "quá 12 ngày" / "hôm nay" tới hạn thay (≤ 30 ngày đếm ngày, xa hơn đếm tháng). HÀM THUẦN. */
export function thoiGianToiHan(han: string | null, homNay = new Date()) {
  if (!han) return null
  const d = differenceInCalendarDays(parseISO(han), homNay)
  if (d === 0) return 'hôm nay'
  const n = Math.abs(d)
  const lo = n <= 30 ? `${n} ngày` : `${Math.round(n / 30)} tháng`
  return d > 0 ? `còn ${lo}` : `quá ${lo}`
}

/**
 * THẺ một lõi (CEO 08/12 "máy không nhiều lõi — mỗi lõi một thẻ"; "lõi chỉ cần mã PCF… là đủ"): mã lõi ngắn (tên đủ ở
 * `title`) · trạng thái · ⋯ ghi thay lõi; thân Ngày thay | Thời gian — cùng khuôn đầu + lưới 2 cột của thẻ máy bên trái.
 */
function TheLoi({ l, menu }: { l: LoiCD; menu?: ReactNode }) {
  return (
    <Card data-module="the-loi" data-loi={l.filter_code} className="overflow-hidden p-0">
      <div className="flex items-center gap-2 border-none border-current px-4 pt-4 pb-2">
        <span className="truncate text-[16px] leading-6 font-semibold" title={l.filter_name ?? l.filter_code}>
          {maLoiNgan(l)}
        </span>
        <span className="ml-auto flex shrink-0 items-center border-none border-current">
          <BadgeLoi tt={l.tinh_trang} />
        </span>
        {menu && <span className="-my-1 -mr-1.5 flex shrink-0 border-none border-current">{menu}</span>}
      </div>
      {/* pb 10: chữ dòng cuối → đáy thẻ 19 = đỉnh thẻ → chữ tiêu đề (đo 08/12). */}
      <div className="grid grid-cols-2 gap-x-3 border-none border-current px-4 pt-1 pb-2.5">
        <PropertyList layout="stack">
          <PropertyRow nhan="Ngày thay">{l.han_som && <span className="tabular-nums">{hienNgay(l.han_som, 'ngan')}</span>}</PropertyRow>
        </PropertyList>
        <PropertyList layout="stack">
          <PropertyRow nhan="Thời gian">{thoiGianToiHan(l.han_som)}</PropertyRow>
        </PropertyList>
      </div>
    </Card>
  )
}

/** Cột phải tab "Máy & ticket" của hồ sơ khách: một thẻ mỗi lõi (+ thẻ Bảo trì nếu hệ lọc tổng). */
export function CotLoiMay({ m, loi, baoTri, thayLoi = false }: { m: MayHoSo; loi: LoiCD[] | null; baoTri: BaoTriHoSo[]; thayLoi?: boolean }) {
  const tl = useThayLoi(m.serial, thayLoi)
  return (
    <div data-module="loi-bao-tri-may" className="flex min-w-0 flex-col gap-3 border-none border-current">
      {loi?.length ? (
        loi.map((l) => <TheLoi key={l.filter_code} l={l} menu={tl.menu(l)} />)
      ) : (
        <TheGap coDinh tieuDe="Lõi lọc">
          <p className={TRONG}>{loi === null ? 'Chưa đọc được lịch lõi' : 'Chưa có lịch thay lõi'}</p>
        </TheGap>
      )}
      {laHeLocTong(m) && (
        <TheGap coDinh tieuDe="Bảo trì">
          {baoTri.length ? <BangBaoTri ds={baoTri} nhan={`Bảo trì của ${tenMay(m)}`} /> : <p className={TRONG}>Chưa có lượt bảo trì</p>}
        </TheGap>
      )}
      {thayLoi && tl.hop}
    </div>
  )
}
