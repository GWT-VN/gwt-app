'use client'

// Báo cáo lỗi "Theo nhóm lỗi" / "Theo máy": bảng mở chi tiết NGAY DƯỚI DÒNG (khuôn tab Đơn hàng / Máy của hồ sơ khách —
// `BangMoRong`). Đang xem nhóm / máy nào giữ ở state (mở tức thì), ghi theo lên URL (?n=&s= / ?m=&mn=) để gửi link được.
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { AN_HEP, AN_RAT_HEP, BangMoRong, DAU, DauCotMo, DongMoRong } from '@/components/khach/dong-mo-rong'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { StatCard, StatGrid } from '@/components/ui/stat-card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { Tabs, TabsCount, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TheGap } from '@/components/ui/the-gap'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { mayDungDau, theoMay, theoSerial, theoSku, tenNhom, tomTatNhom, type CaBaoCao, type NhomBaoCao } from '@/lib/loi/baoCaoNhom'
import { MUC_TT_CU } from '@/lib/tuy-bien/trang-thai'
import { cn } from '@/lib/utils'

/** replaceState: không gọi lại server, `useSearchParams` của thanh lọc vẫn thấy giá trị mới. */
function ghiUrl(doi: Record<string, string | null>) {
  const u = new URL(window.location.href)
  for (const [k, v] of Object.entries(doi)) if (v) u.searchParams.set(k, v)
  else u.searchParams.delete(k)
  window.history.replaceState(null, '', u)
}

const ngayVN = (d: string) => hienNgay(d.slice(0, 10))
function TrangThai({ st }: { st: string }) {
  const m = MUC_TT_CU.find((x) => x.gt === st)
  return <Badge variant="soft" color={m?.color ?? 'secondary'}>{m?.nhan ?? st}</Badge>
}
const LinkTicket = ({ ma }: { ma: string }) => (
  <Link href={`/ticket/${encodeURIComponent(ma)}`} prefetch={false} className="font-medium whitespace-nowrap text-foreground tabular-nums hover:underline">{ma}</Link>
)
const BangCon = ({ nhan, children }: { nhan: string; children: ReactNode }) => (
  <TableWrap vien><Table variant="thuong" aria-label={nhan}>{children}</Table></TableWrap>
)
/** Ô chữ dài: một dòng, cắt …, rê thấy đủ. */
const OCat = ({ chu, ke }: { chu: string; ke?: string }) => (
  <TableCell className={cn('max-w-0 text-muted-foreground', AN_HEP, ke)}><span className="block truncate" title={chu}>{chu}</span></TableCell>
)

export function TheoNhom({ ca, nhom: dsNhom, n, s }: { ca: CaBaoCao[]; nhom: readonly NhomBaoCao[]; n: string | null; s: string | null }) {
  const [nhom, setNhom] = useState(n)
  const [mo, setMo] = useState(s)
  const t = tomTatNhom(ca, dsNhom)
  if (!t.nhom.length) return <EmptyState tieuDe="Chưa có nhóm lỗi nào đang dùng" />
  // Chưa chọn (hoặc mã lạ trên URL) → nhóm nhiều ticket nhất, vào trang là thấy số ngay.
  const g = t.nhom.find((x) => x.code === nhom) ?? t.nhom.reduce((a, b) => (b.ticket > a.ticket ? b : a))
  const a = ca.filter((c) => c.nhom === g.code)
  const may = theoSku(a)
  const dau = mayDungDau(may)
  return (
    <div className="space-y-4">
      {/* 2 cột ở khổ hẹp: 4 thẻ xếp dọc đẩy bảng ra khỏi màn. */}
      <StatGrid className="grid-cols-2 lg:grid-cols-4">
        {t.nhom.map((x) => (
          <StatCard
            key={x.code} nhan={x.ten} giaTri={x.ticket} donVi="ticket" chan={`${x.dangMo} đang mở`}
            href={`/bao-cao-loi?tab=nhom&n=${x.code}`} aria-current={x.code === g.code ? 'true' : undefined}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return // mở tab mới như link thường
              e.preventDefault()
              setNhom(x.code)
              setMo(null)
              ghiUrl({ n: x.code, s: null })
            }}
          />
        ))}
      </StatGrid>

      <TheGap coDinh khit={may.length > 0} tieuDe={<h2 className="[font:inherit]">{dau ? `${dau.sku} nhiều nhất, ${dau.ticket} ticket` : `${g.ten}: ${may.length} máy`}</h2>}>
        {!may.length ? <EmptyState kieu="loc" size="sm" tieuDe="Không có ticket nào trong khoảng này" /> : (
          <BangMoRong aria-label={`${g.ten} theo máy`}>
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className={DAU}>Máy</TableHead>
                <TableHead scope="col" phai>Ticket</TableHead>
                <TableHead scope="col" phai className={AN_RAT_HEP}>Đang mở</TableHead>
                <TableHead scope="col" phai className={AN_HEP}>Máy từng lỗi</TableHead>
                <TableHead scope="col" className={cn('w-full', AN_HEP)}>Lỗi hay gặp</TableHead>
                <DauCotMo />
              </TableRow>
            </TableHeader>
            <TableBody>
              {may.map((m) => (
                <DongMoRong
                  key={m.sku} mo={mo === m.sku} soCot={6} nut={m.sku} dong={{ 'data-may': m.sku }}
                  doi={() => {
                    const moi = mo === m.sku ? null : m.sku
                    setMo(moi)
                    ghiUrl({ n: g.code, s: moi })
                  }}
                  o={(ke) => (
                    <>
                      <TableCell phai className={ke}>{m.ticket}</TableCell>
                      <TableCell phai className={cn(AN_RAT_HEP, ke)}>{m.dangMo || null}</TableCell>
                      <TableCell phai className={cn(AN_HEP, ke)}>{m.may || null}</TableCell>
                      <OCat ke={ke} chu={m.con.map((c) => `${c.ten} ${c.so}`).join(' · ')} />
                    </>
                  )}
                >
                  <BangCon nhan={`Ticket ${g.ten} của ${m.sku}`}>
                    <TableHeader>
                      <TableRow>
                        <TableHead scope="col">Ticket</TableHead>
                        <TableHead scope="col" className={cn('w-full', AN_HEP)}>Lỗi</TableHead>
                        <TableHead scope="col" className={AN_HEP}>Serial</TableHead>
                        <TableHead scope="col" className={AN_RAT_HEP}>Ngày báo</TableHead>
                        <TableHead scope="col">Trạng thái</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {a.filter((c) => c.internal_code === m.sku).sort((x, y) => y.ngay_bao.localeCompare(x.ngay_bao)).map((c, i) => (
                        <TableRow key={`${c.ticket_code}-${i}`}>
                          <TableCell><LinkTicket ma={c.ticket_code} /></TableCell>
                          <OCat chu={c.loi_ten} />
                          <TableCell className={cn('tabular-nums', AN_HEP)}>{c.may}</TableCell>
                          <TableCell className={cn('tabular-nums', AN_RAT_HEP)}>{ngayVN(c.ngay_bao)}</TableCell>
                          <TableCell><TrangThai st={c.state} /></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </BangCon>
                </DongMoRong>
              ))}
            </TableBody>
          </BangMoRong>
        )}
      </TheGap>
      <p className="text-xs text-muted-foreground">
        Không tính vào lỗi: {t.khongPhaiLoi} ticket “Không phải lỗi” (bảo trì, thay lõi, hướng dẫn) và {t.chuaPhanLoai} ticket chưa xếp nhóm.
      </p>
    </div>
  )
}

export function TheoMay({ ca, nhom: dsNhom, dangChay, m, mn }: { ca: CaBaoCao[]; nhom: readonly NhomBaoCao[]; dangChay: Record<string, number>; m: string | null; mn: string | null }) {
  const [mo, setMo] = useState(m)
  const [nhom, setNhom] = useState(mn)
  const rows = theoMay(ca, dangChay, dsNhom)
  const dau = mayDungDau(rows)
  return (
    <div className="space-y-4">
      <TheGap coDinh khit={rows.length > 0} tieuDe={<h2 className="[font:inherit]">{dau ? `${dau.sku} nhiều nhất, ${dau.ticket} ticket` : `${rows.length} máy có ticket lỗi`}</h2>}>
        {!rows.length ? <EmptyState kieu="loc" size="sm" tieuDe="Không có ticket lỗi nào trong khoảng này" /> : (
          <BangMoRong aria-label="Lỗi theo máy">
            <TableHeader>
              <TableRow>
                <TableHead scope="col" className={DAU}>Máy</TableHead>
                <TableHead scope="col" phai>Ticket</TableHead>
                <TableHead scope="col" phai className={AN_HEP}>Máy từng lỗi</TableHead>
                <TableHead scope="col" phai className={AN_HEP}>Máy đang chạy</TableHead>
                <TableHead scope="col" phai>Tỷ lệ</TableHead>
                <TableHead scope="col" className={cn('w-full', AN_HEP)}>Nhóm lỗi</TableHead>
                <DauCotMo />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const nhomCua = Object.entries(r.theoNhom).sort((a, b) => b[1] - a[1])
                const chon = nhom && r.theoNhom[nhom] ? nhom : nhomCua[0][0]
                return (
                  <DongMoRong
                    key={r.sku} mo={mo === r.sku} soCot={7} nut={r.sku} dong={{ 'data-may': r.sku }}
                    doi={() => {
                      const moi = mo === r.sku ? null : r.sku
                      setMo(moi)
                      setNhom(null)
                      ghiUrl({ m: moi, mn: null })
                    }}
                    o={(ke) => (
                      <>
                        <TableCell phai className={ke}>{r.ticket}</TableCell>
                        <TableCell phai className={cn(AN_HEP, ke)}>{r.mayLoi || null}</TableCell>
                        <TableCell phai className={cn(AN_HEP, ke)}>{r.dangChay || null}</TableCell>
                        <TableCell phai className={ke}>{r.tyLe == null ? null : `${Math.round(r.tyLe * 100)}%`}</TableCell>
                        <OCat ke={ke} chu={nhomCua.map(([k, v]) => `${tenNhom(k, dsNhom)} ${v}`).join(' · ')} />
                      </>
                    )}
                  >
                    <Tabs value={chon} onValueChange={(v) => { setNhom(v); ghiUrl({ m: r.sku, mn: v }) }}>
                      <TabsList variant="pill" aria-label={`Nhóm lỗi của ${r.sku}`}>
                        {nhomCua.map(([k, v]) => <TabsTrigger key={k} value={k}>{tenNhom(k, dsNhom)}<TabsCount>{v}</TabsCount></TabsTrigger>)}
                      </TabsList>
                    </Tabs>
                    <BangCon nhan={`Serial ${r.sku} lỗi ${tenNhom(chon, dsNhom)}`}>
                      <TableHeader>
                        <TableRow>
                          <TableHead scope="col">Serial</TableHead>
                          <TableHead scope="col" className={cn('w-full', AN_HEP)}>Lỗi</TableHead>
                          <TableHead scope="col">Ticket</TableHead>
                          <TableHead scope="col" className={AN_HEP}>Báo gần nhất</TableHead>
                          <TableHead scope="col" className={AN_RAT_HEP}>Trạng thái</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {/* Chỉ gom serial cho dòng đang mở. */}
                        {mo === r.sku && theoSerial(ca.filter((c) => c.internal_code === r.sku && c.nhom === chon)).map((x) => (
                          <TableRow key={x.serial ?? '-'}>
                            {/* Serial 20 ký tự: khổ rất hẹp cho gãy dòng, không đẩy cột Ticket ra ngoài khung. */}
                            <TableCell className={cn('py-2 @max-[420px]:whitespace-normal @max-[420px]:break-all', x.serial ? 'tabular-nums' : 'text-muted-foreground')}>{x.serial ?? 'Chưa có serial'}</TableCell>
                            <OCat chu={x.loi.join(' · ')} />
                            <TableCell className="py-2"><span className="flex flex-col gap-1">{x.ticket.map((k) => <LinkTicket key={k} ma={k} />)}</span></TableCell>
                            <TableCell className={cn('tabular-nums', AN_HEP)}>{ngayVN(x.moiNhat.ngay)}</TableCell>
                            <TableCell className={AN_RAT_HEP}><TrangThai st={x.moiNhat.state} /></TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </BangCon>
                  </DongMoRong>
                )
              })}
            </TableBody>
          </BangMoRong>
        )}
      </TheGap>
      <p className="text-xs text-muted-foreground">Tỷ lệ = máy từng báo lỗi ÷ máy đang chạy. Để trống khi chưa có số máy đang chạy.</p>
    </div>
  )
}
