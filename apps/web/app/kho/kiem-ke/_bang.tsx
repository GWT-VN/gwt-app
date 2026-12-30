'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { boDau } from '@/bang'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Combobox } from '@/components/ui/combobox'
import { DataViewToolbar } from '@/components/ui/data-view-toolbar'
import { DateTimePicker } from '@/components/ui/date-time-picker'
import { EmptyState } from '@/components/ui/empty-state'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import type { MucDanhMuc } from '@/lib/kho/doc'
import type { KetQuaKiemKe } from '@/lib/kho/ghi'
import { LINK_SHEET_KIEM_KG, tenKho } from '@/lib/kho/nhan'
import { chuanHoaKiemKe } from '@/lib/kho/sua'
import { docSheetKiem, gopKiem } from '@/lib/kho/tep'
import { cn } from '@/lib/utils'
import { ChonKho } from '../_chon-kho'
import { NutBaoCaoVtp } from '../_bao-cao-vtp'
import { HopThaTep } from '../_tha-tep'
import { ghepMaKho, kiemKeKho } from '../actions'

type DongKiem = { ma: string; ten: string | null; don_vi: string | null; ton: number | null }

const so = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n)

function OChenh({ n }: { n: number | null }) {
  return (
    <TableCell phai className={cn(n ? (n > 0 ? 'text-(--color-text-success)' : 'text-(--color-text-danger)') : 'text-muted-foreground')}>
      {n === null ? '' : n === 0 ? 'khớp' : (n > 0 ? '+' : '') + so(n)}
    </TableCell>
  )
}

/** Bảng tồn theo mã + ô "SL đếm". Gửi các ô đã điền → hiện bảng kết quả (tồn trước, đếm, chênh). */
export function BangKiemKe({ kho, dong, danhMuc, vtp, congCu, canhBao, ghiChu }: {
  kho: string
  dong: DongKiem[]
  danhMuc: MucDanhMuc[]
  /** Kho Kim Giang: số trên báo cáo Viettel Post mới nhất, theo mã nội bộ → thêm hai cột đối chiếu + nút lấy số từ Sheet. */
  vtp?: Record<string, number>
  congCu?: ReactNode
  canhBao?: ReactNode
  ghiChu?: ReactNode
}) {
  const [them, setThem] = useState<DongKiem[]>([])
  const [dem, setDem] = useState<Record<string, string>>({})
  const [q, setQ] = useState('')
  const [loi, setLoi] = useState<string | null>(null)
  const [ketQua, setKetQua] = useState<KetQuaKiemKe[] | null>(null)
  const [tuSheet, setTuSheet] = useState<{ so: number; chuaKhop: number; chuaCoMa: { sp: string; dem: number }[]; thieu: { ma: string; sp: string[] }[] } | null>(null)
  /** Kim Giang: giờ đếm xong, báo cáo VTP sau đó mới tính tiếp từ giờ này. */
  const [luc, setLuc] = useState<string | null>(null)
  const [xacNhan, setXacNhan] = useState<ReturnType<typeof chuanHoaKiemKe> | null>(null)

  const tatCa = useMemo(() => [...them, ...dong], [them, dong])
  const coSan = useMemo(() => new Set(tatCa.map((d) => d.ma)), [tatCa])
  const tuyChonThem = useMemo(() => danhMuc.filter((d) => !coSan.has(d.ma)).map((d) => ({ gt: d.ma, nhan: d.ten ?? d.ma })), [danhMuc, coSan])
  const s = boDau(q.trim())
  const hien = s ? tatCa.filter((d) => boDau(d.ma).includes(s) || boDau(d.ten ?? '').includes(s) || (dem[d.ma] ?? '') !== '') : tatCa
  const soDaDien = Object.values(dem).filter((v) => v.trim() !== '').length
  const soLech = ketQua?.filter((x) => x.chenh !== 0).length ?? 0

  function themMa(ma: string) {
    if (!ma || coSan.has(ma)) return
    const m = danhMuc.find((d) => d.ma === ma)
    setThem((x) => [{ ma, ten: m?.ten ?? null, don_vi: null, ton: null }, ...x])
  }

  /** Sheet kiểm kho Bắp ghi → điền các ô SL đếm; chưa ghi gì vào sổ. */
  async function laySheet(_ten: string, bang: unknown[][]) {
    const { dong: ds, chuaKhop } = docSheetKiem(bang)
    const r = await ghepMaKho(ds.map((d) => d.sp))
    if (!r.ok) throw new Error(r.error)
    const k = gopKiem(ds, r.ds)
    setThem((x) => [...Object.keys(k.dem).filter((ma) => !coSan.has(ma)).map((ma) => ({ ma, ten: k.ten[ma], don_vi: null, ton: null })), ...x])
    setDem((x) => ({ ...x, ...Object.fromEntries(Object.entries(k.dem).map(([ma, n]) => [ma, String(n)])), ...Object.fromEntries(k.thieu.map((t) => [t.ma, ''])) }))
    setTuSheet({ so: Object.keys(k.dem).length, chuaKhop, chuaCoMa: k.chuaCoMa, thieu: k.thieu })
  }

  function chuanBi() {
    setLoi(null)
    try {
      setXacNhan(chuanHoaKiemKe(Object.entries(dem).map(([internal_code, so_dem]) => ({ internal_code, so_dem }))))
    } catch (e) {
      setLoi((e as Error).message)
    }
  }

  async function gui() {
    if (!xacNhan) return
    setLoi(null)
    const r = await kiemKeKho(xacNhan, kho, luc ?? undefined)
    if (!r.ok) {
      setLoi(r.error)
      throw new Error(r.error)
    }
    setKetQua(r.ketQua)
    setDem({})
    setThem([])
    setTuSheet(null)
    setLuc(null)
  }

  const tenCua = (ma: string) => tatCa.find((d) => d.ma === ma)?.ten ?? danhMuc.find((d) => d.ma === ma)?.ten ?? ''

  return (
    <>
    <DataViewToolbar
      tieuDe="Kiểm kê"
      timKiem={<Input type="search" shape="pill" aria-label="Lọc mã hoặc tên" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Lọc mã / tên…" />}
      nutChinh={
        <>
          {/* Đang điền dở thì khoá kho: đổi kho là mất số đã điền. */}
          {soDaDien ? <span className="text-sm font-medium">{tenKho(kho)}</span> : <ChonKho kho={kho} />}
          <Button type="button" onClick={chuanBi} disabled={!soDaDien}>Ghi kiểm kê</Button>
        </>
      }
      tabs={
        <div className="flex flex-wrap items-center gap-3 pl-1">
          <div className="w-64 max-w-full">
            <Combobox aria-label="Thêm mã chưa có trong bảng" value={null} onValueChange={(ma) => { if (ma) themMa(ma) }} options={tuyChonThem}
              placeholder="+ Thêm mã chưa có…" />
          </div>
          {vtp && (
            <>
              <HopThaTep nut="Lấy số từ Sheet" tieuDe="Lấy số từ Sheet kiểm kho" tab="TONG_HOP" onDoc={laySheet}
                moTa={<>Tải Sheet về dạng Excel (<a className="underline" href={`${LINK_SHEET_KIEM_KG}/export?format=xlsx`} target="_blank" rel="noreferrer">bấm vào đây</a>) rồi thả tệp vào dưới. Số chỉ được điền vào bảng để xem lại, chưa ghi vào sổ.</>} />
              <NutBaoCaoVtp kho={kho} phu />
            </>
          )}
          <span className="text-sm text-muted-foreground">Đã điền {soDaDien} mã</span>
        </div>
      }
      dangXem="bang"
      loc={congCu}
    />
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Điền <b>SL đếm</b> cho mã đã đếm, bỏ trống mã chưa đếm. Bấm <b>Ghi kiểm kê</b> là có hiệu lực ngay: mã lệch được ghi thêm một dòng Điều chỉnh.
      </p>
      {canhBao}
      {tuSheet && (
        <Alert color={tuSheet.chuaKhop || tuSheet.chuaCoMa.length || tuSheet.thieu.length ? 'warning' : 'info'}>
          <AlertDescription>
            <p>Đã điền {tuSheet.so} mã từ Sheet. Xem lại cột Lệch VTP rồi bấm Ghi kiểm kê.</p>
            {tuSheet.chuaCoMa.length > 0 && <p>Chưa có mã nội bộ nên không vào sổ được: {tuSheet.chuaCoMa.map((x) => `${x.sp} (${so(x.dem)})`).join(', ')}.</p>}
            {tuSheet.thieu.map((t) => <p key={t.ma}>{t.ma} để trống vì còn {t.sp.join(', ')} chưa đếm (cùng một mã hàng).</p>)}
            {tuSheet.chuaKhop > 0 && <p>Trên Sheet còn {so(tuSheet.chuaKhop)} cái chưa khớp mã. Điền mã ở tab CHI_TIET của Sheet rồi lấy lại.</p>}
          </AlertDescription>
        </Alert>
      )}
      {ketQua && (
        <Card className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div role="status" className="space-y-1">
              <p className="text-sm font-semibold text-(--color-text-success)">Đã ghi kiểm kê {ketQua.length} mã</p>
              <p className="text-sm text-muted-foreground">
                {soLech ? `${soLech} mã có dòng điều chỉnh.` : 'Số đếm khớp với sổ kho.'}
              </p>
            </div>
            <Button type="button" size="sm" variant="ghost" onClick={() => setKetQua(null)}>Đóng</Button>
          </div>
          <TableWrap vien tabIndex={0} role="region" aria-label="Kết quả kiểm kê">
            <Table variant="thuong" className="min-w-[26rem]">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Hàng kiểm kê</TableHead>
                  <TableHead phai scope="col">Chênh</TableHead>
                  <TableHead phai scope="col">Tồn trước</TableHead>
                  <TableHead phai scope="col">Đếm</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ketQua.map((x) => (
                  <TableRow key={x.internal_code}>
                    <TableCell className="min-w-36 whitespace-normal">
                      <div className="tabular-nums">{x.internal_code}</div>
                      <div className="text-muted-foreground">{tenCua(x.internal_code)}</div>
                    </TableCell>
                    <TableCell phai className={cn('font-semibold', x.chenh > 0 ? 'text-(--color-text-success)' : x.chenh < 0 ? 'text-(--color-text-danger)' : 'text-muted-foreground')}>
                      {x.chenh === 0 ? 'Khớp' : (x.chenh > 0 ? '+' : '') + so(x.chenh)}
                    </TableCell>
                    <TableCell phai>{so(x.ton_truoc)}</TableCell>
                    <TableCell phai>{so(x.so_dem)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableWrap>
        </Card>
      )}

      {loi && !xacNhan && <Alert color="danger"><AlertDescription>{loi}</AlertDescription></Alert>}
      <ConfirmDialog
        open={xacNhan !== null}
        onOpenChange={(open) => { if (!open) setXacNhan(null) }}
        tieuDe={`Ghi kiểm kê ${xacNhan?.length ?? 0} mã?`}
        moTa="Các mã bị lệch sẽ có dòng Điều chỉnh trong sổ kho ngay khi ghi."
        nutXacNhan="Ghi vào sổ"
        pha
        loi={loi}
        khoaXacNhan={!!vtp && !luc?.includes('T')}
        onXacNhan={gui}
      >
        {vtp && (
          <Field>
            <FieldLabel htmlFor="kk-luc" required>Đếm xong lúc</FieldLabel>
            <DateTimePicker id="kk-luc" aria-describedby="kk-luc-mo" tuNgay="2026-01-01" value={luc} onValueChange={setLuc} placeholder="Chọn ngày và giờ" />
            <FieldDescription id="kk-luc-mo">Chọn ngày rồi bật “Có giờ” để nhập giờ. Hàng nhập xuất sau giờ này sẽ tính theo báo cáo Viettel Post.</FieldDescription>
          </Field>
        )}
      </ConfirmDialog>

      <TableWrap tabIndex={0} role="region" aria-label="Bảng nhập số đếm">
          <Table aria-label="Kiểm kê theo mã">
            <TableHeader>
              <TableRow><TableHead scope="col">Mã</TableHead><TableHead scope="col">Tên</TableHead>{!vtp && <TableHead scope="col">ĐVT</TableHead>}
                <TableHead phai scope="col">Tồn sổ</TableHead>{vtp && <TableHead phai scope="col">Sổ VTP</TableHead>}<TableHead phai scope="col">SL đếm</TableHead>{vtp && <TableHead phai scope="col">Lệch VTP</TableHead>}<TableHead phai scope="col">{vtp ? 'Chênh sổ' : 'Chênh (dự kiến)'}</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {hien.map((d) => {
                const v = dem[d.ma] ?? ''
                const n = v.trim() === '' ? null : Number(v.replace(',', '.'))
                const chenh = n !== null && Number.isFinite(n) ? n - (d.ton ?? 0) : null
                return (
                  <TableRow key={d.ma}>
                    <TableCell className="tabular-nums">{d.ma}</TableCell>
                    <TableCell className={vtp ? 'min-w-56 whitespace-normal' : 'max-w-72 truncate'}><span title={d.ten ?? undefined}>{d.ten ?? ''}</span></TableCell>
                    {!vtp && <TableCell className="text-muted-foreground">{d.don_vi ?? ''}</TableCell>}
                    <TableCell phai className={cn(d.ton !== null && d.ton < 0 && 'text-(--color-text-danger)')}>{d.ton === null ? <span className="text-muted-foreground">{vtp ? 'mới' : '0 (mới)'}</span> : so(d.ton)}</TableCell>
                    {vtp && <TableCell phai>{d.ma in vtp ? so(vtp[d.ma]) : ''}</TableCell>}
                    <TableCell phai>
                      <Input inputMode="decimal" className="ml-auto w-20 text-right" value={v} onChange={(e) => setDem((x) => ({ ...x, [d.ma]: e.target.value }))} aria-label={`SL đếm ${d.ma}`} />
                    </TableCell>
                    {vtp && <OChenh n={n !== null && Number.isFinite(n) ? n - (vtp[d.ma] ?? 0) : null} />}
                    <OChenh n={chenh} />
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
      </TableWrap>
      {!hien.length && <EmptyState size="sm" kieu={q.trim() ? 'loc' : 'that'} tieuDe={q.trim() ? 'Không có mã nào khớp' : 'Chưa có mã nào trong sổ'} moTa={q.trim() ? 'Đổi từ khoá lọc, hoặc thêm mã chưa có trong bảng.' : undefined} />}
      {ghiChu}
    </div>
    </>
  )
}
