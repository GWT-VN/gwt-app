import Link from 'next/link'
import { URL_TAB_KHACH } from '@/app/khach-hang/truong-khach'
import { redirect } from 'next/navigation'
import { coTheVaoCS, laChiKyThuatVien } from '@/lib/nen-tang/gac-cong'
import { requireStaff } from '@/lib/nen-tang/phien'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { listKhachChoDuyet } from '@/app/actions'
import { duLieuDashboard, soLieuTongQuan, type SoLieuTongQuan } from './actions'
import { BieuDoCotChong } from './_bieu-do'
import { ManV2 } from '@/components/khung/ManV2'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { StatCard } from '@/components/ui/stat-card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { TooltipNhanh } from '@/components/ui/tooltip'
import { locBaoCao } from '@/lib/loi/baoCaoNhom'
import { danhSachThang, khoangMacDinh } from '@/lib/loi/tanSuatTrang'
import {
  cotBaoTri, cotLapMay, cotLoiTheoMay, cotLoiTheoThang, mayHayLoi, NHOM_DASH,
} from '@/lib/tong-quan/dashboard'

export const metadata = { title: 'Tổng quan · GWT CSKH' }
export const dynamic = 'force-dynamic'

/**
 * Bốn ô số mở đầu khu CSKH. Trước đây vào CSKH là rơi thẳng vào bảng 2.400 máy —
 * đúng dữ liệu nhưng không trả lời câu "hôm nay tôi phải làm gì".
 *
 * Mỗi ô là một LINK sang đúng trang đang đếm, để con số không thành ngõ cụt.
 */
const O: { khoa: keyof SoLieuTongQuan; nhan: string; href: string }[] = [
  { khoa: 'bhChoDuyet', nhan: 'BH chờ duyệt', href: '/dang-ky-bh' },
  { khoa: 'ticketMo', nhan: 'Ticket đang mở', href: '/ticket?state=Open' },
  { khoa: 'baoTriCanLam', nhan: 'Bảo trì cần làm', href: '/bao-tri' },
  { khoa: 'canDon', nhan: 'Data cần dọn', href: URL_TAB_KHACH.canDon },
]

/** Khoảng xem của biểu đồ + bảng (không áp cho 4 ô — 4 ô là "đang chờ ngay bây giờ"). */
const KHOANG = [
  { k: '3', nhan: '3 tháng' },
  { k: '6', nhan: '6 tháng' },
  { k: '12', nhan: '12 tháng' },
  { k: 'all', nhan: 'Từ đầu' },
] as const
const CHUOI_BAO_TRI = [
  { key: 'daLam', ten: 'Đã làm' },
  { key: 'quaHan', ten: 'Quá hạn' },
  { key: 'chuaToi', ten: 'Chưa tới hạn' },
]

export default async function TongQuanPage({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const { k: kRaw } = await searchParams
  const k = KHOANG.find((x) => x.k === kRaw)?.k ?? '12'
  await requireStaff()
  if (await laChiKyThuatVien()) redirect('/ky-thuat/cua-toi')
  if (!(await coTheVaoCS())) redirect('/work')

  // Xem chú thích trong ./actions.ts: đọc hàng chờ duyệt mà không có quyền là bị
  // đá khỏi trang, chứ không phải chỉ thiếu dữ liệu.
  const quyen = await hoiQuyen({ duyetKhach: ['cs.khach.duyet_cho', 'QUANLY'] })
  const [so, choDuyet, dash] = await Promise.all([
    soLieuTongQuan(),
    quyen.duyetKhach ? listKhachChoDuyet() : Promise.resolve(null),
    duLieuDashboard(),
  ])

  const den = khoangMacDinh(new Date(), 1).den
  const thangDauTien = [
    ...(dash.loi?.ca.map((c) => c.thang) ?? []),
    ...(dash.loi?.may.map((m) => m.install_date?.slice(0, 7) ?? den) ?? []),
    ...(dash.baoTri?.map((l) => l.due_date?.slice(0, 7) ?? den) ?? []),
  ].reduce((m, t) => (t < m ? t : m), den)
  const tu = k === 'all' ? thangDauTien : khoangMacDinh(new Date(), Number(k)).tu
  const thang = danhSachThang(tu, den)
  const ca = dash.loi ? locBaoCao(dash.loi.ca, { tu, den }) : []
  const qBc = `tu=${tu}&den=${den}`
  const bang = dash.loi ? mayHayLoi(ca, dash.loi.danhMuc, dash.loi.ghiChu) : []

  return (
    <ManV2>
      <TrangDuLieu className="max-w-6xl">
        <div className="min-w-0 space-y-4">
          <PageHeader
            tieuDe="Tổng quan CSKH"
            meta={['Việc cần chạm hôm nay', `Biểu đồ: ${KHOANG.find((x) => x.k === k)!.nhan}`]}
            hanhDong={
              <nav className="flex flex-wrap gap-1" aria-label="Khoảng xem biểu đồ">
                {KHOANG.map((x) => (
                  <Button key={x.k} asChild variant={k === x.k ? 'secondary' : 'ghost'} size="sm">
                    <Link href={`/tong-quan?k=${x.k}`} prefetch={false} aria-current={k === x.k ? 'page' : undefined}>
                      {x.nhan}
                    </Link>
                  </Button>
                ))}
              </nav>
            }
          />

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {O.filter((o) => so[o.khoa] !== null).map((o) => (
              <StatCard key={o.khoa} nhan={o.nhan} giaTri={so[o.khoa]} href={o.href} />
            ))}
          </div>


          {dash.loi && (
            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle aria-level={2}>Lỗi theo mã máy</CardTitle>
                  <CardDescription>10 máy nhiều ticket lỗi nhất · bấm cột để xem chi tiết</CardDescription>
                </CardHeader>
                <CardContent>
                  {ca.length ? (
                    <BieuDoCotChong
                      nhan="Số ticket lỗi theo mã máy, chia theo nhóm lỗi"
                      data={cotLoiTheoMay(ca)} truc="sku" chuoi={NHOM_DASH.map((n) => ({ key: n.code, ten: n.ten }))} ngang
                      hrefMau={`/bao-cao-loi?tab=may&${qBc}&m={x}`}
                    />
                  ) : <EmptyState kieu="loc" size="sm" tieuDe="Không có ticket lỗi nào trong khoảng này." />}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle aria-level={2}>Ticket lỗi mỗi tháng</CardTitle>
                  <CardDescription>Theo nhóm lỗi · bấm cột để xem tháng đó</CardDescription>
                </CardHeader>
                <CardContent>
                  <BieuDoCotChong
                    nhan="Số ticket lỗi mỗi tháng, chia theo nhóm lỗi"
                    data={cotLoiTheoThang(ca, thang)} truc="thang" laThang chuoi={NHOM_DASH.map((n) => ({ key: n.code, ten: n.ten }))}
                    hrefMau="/bao-cao-loi?tab=nhom&tu={x}&den={x}"
                  />
                </CardContent>
              </Card>
            </div>
          )}

          {dash.loi && (
            <Card>
              <CardHeader>
                <CardTitle aria-level={2}>Máy hay lỗi</CardTitle>
                <CardDescription>Mỗi máy: lỗi gặp nhiều nhất, hướng xử lý chuẩn trong Danh mục lỗi, số ca đã xử lý</CardDescription>
              </CardHeader>
              <CardContent>
                {!bang.length ? (
                  <EmptyState kieu="loc" size="sm" tieuDe="Không có ticket lỗi nào trong khoảng này." />
                ) : (
                  <Table variant="thuong">
                    <TableHeader>
                      <TableRow>
                        <TableHead scope="col">Máy</TableHead>
                        <TableHead scope="col" phai>Ticket</TableHead>
                        <TableHead scope="col">Lỗi nhiều nhất</TableHead>
                        <TableHead scope="col" phai>Lần</TableHead>
                        <TableHead scope="col">Hướng xử lý chuẩn</TableHead>
                        <TableHead scope="col" phai>Đã xử lý</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bang.map((r) => (
                        <TableRow key={r.sku}>
                          <TableCell>
                            <Link href={`/bao-cao-loi?tab=may&${qBc}&m=${encodeURIComponent(r.sku)}`} prefetch={false} className="font-medium text-foreground hover:underline">
                              {r.sku}
                            </Link>
                          </TableCell>
                          <TableCell phai className="tabular-nums">{r.tongTicket}</TableCell>
                          <TableCell className="min-w-40 whitespace-normal">{r.loiTen}</TableCell>
                          <TableCell phai className="tabular-nums">{r.lan}</TableCell>
                          <TableCell className="min-w-64 whitespace-normal">
                            {r.huong ? (
                              <span className="flex flex-wrap items-center gap-2">
                                <TooltipNhanh content={r.huong}>
                                  <span tabIndex={0} className="line-clamp-2">{r.huong}</span>
                                </TooltipNhanh>
                                {!r.huongDuyet && <Badge variant="soft" color="warning" size="sm">Chờ duyệt</Badge>}
                              </span>
                            ) : (
                              <Badge asChild variant="soft" color="warning" size="sm">
                                <Link href={`/danh-muc-loi?q=${encodeURIComponent(r.loiCode)}`} prefetch={false}>Chưa có hướng</Link>
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell phai className="tabular-nums whitespace-nowrap">
                            {r.ghiChu.length ? (
                              <TooltipNhanh content={r.ghiChu.join(' · ')}>
                                <span tabIndex={0} className="underline decoration-dotted underline-offset-4">{r.daXuLy}/{r.lan}</span>
                              </TooltipNhanh>
                            ) : `${r.daXuLy}/${r.lan}`}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}

          {(dash.baoTri || dash.loi) && (
            <div className="grid gap-4 lg:grid-cols-2">
              {dash.baoTri && (
                <Card>
                  <CardHeader>
                    <CardTitle aria-level={2}>Bảo trì mỗi tháng</CardTitle>
                    <CardDescription>Theo tháng hẹn: đã làm, quá hạn, chưa tới hạn</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <BieuDoCotChong
                      nhan="Số lượt bảo trì mỗi tháng theo tình trạng"
                      data={cotBaoTri(dash.baoTri, thang)} truc="thang" laThang chuoi={CHUOI_BAO_TRI}
                    />
                  </CardContent>
                </Card>
              )}
              {dash.loi && (
                <Card>
                  <CardHeader>
                    <CardTitle aria-level={2}>Máy lắp mới mỗi tháng</CardTitle>
                    <CardDescription>Theo ngày lắp</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <BieuDoCotChong
                      nhan="Số máy lắp mới mỗi tháng"
                      data={cotLapMay(dash.loi.may, thang)} truc="thang" laThang chuoi={[{ key: 'so', ten: 'Máy lắp mới' }]}
                    />
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Hàng chờ duyệt để CUỐI: biểu đồ là phần chính của dashboard (CEO 17/12). */}
          {choDuyet !== null && (
          <section className="rounded-(--radius-xl) border border-border bg-card  overflow-hidden">
            <h2 className="px-4 py-3 border-b border-border text-sm font-semibold text-foreground">
              Bảo hành chờ duyệt ({choDuyet.length})
            </h2>
            {choDuyet.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">Không có hồ sơ nào chờ duyệt.</p>
            ) : (
              <ul className="divide-y divide-border">
                {choDuyet.slice(0, 5).map((k) => (
                  <li key={k.id} className="px-4 py-3 text-sm text-foreground">
                    <span className="font-medium">{k.full_name}</span>
                    {k.primary_phone && (
                      <span className="tabular-nums text-xs text-muted-foreground"> · {k.primary_phone}</span>
                    )}
                    {k.province && <span className="text-xs text-muted-foreground"> · {k.province}</span>}
                  </li>
                ))}
              </ul>
            )}
            <div className="px-4 py-2.5 border-t border-border bg-muted">
              <Link
                href="/dang-ky-bh"
                prefetch={false}
                className="text-sm font-medium text-[#0a6771] hover:underline"
              >
                Xem tất cả →
              </Link>
            </div>
          </section>
          )}
        </div>
      </TrangDuLieu>
    </ManV2>
  )
}
