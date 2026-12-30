'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import type { KetQuaBaoCao } from '@/lib/kho/ghi'
import { docBaoCaoVtp, type BaoCaoVtp } from '@/lib/kho/tep'
import { HopThaTep } from './_tha-tep'
import { baoCaoVtp } from './actions'

type Dong = KetQuaBaoCao['dong'][number]
const so = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n)
const GHI_CHU = {
    chua_dau_ky: 'Chưa kiểm kê lần nào, chưa ghi',
  chua_co_ma: 'Chưa có mã nội bộ, chưa ghi',
}
function ghiChu(d: Dong) {
  if (d.cach === 'da_dem') return `Đếm lúc ${hienNgay(d.demLuc, 'gio')}, giữ số đếm`
  if (d.cach !== 'ghi') return GHI_CHU[d.cach]
  if (!d.ma) return 'Hàng mới, vào Chờ duyệt mã'
  return ''
}

/** Tải báo cáo tồn kho Viettel Post: xem trước các mã đổi số, bấm một lần là ghi Nhập / Xuất. */
export function NutBaoCaoVtp({ kho, phu }: { kho: string; phu?: boolean }) {
  const router = useRouter()
  const [bc, setBc] = useState<BaoCaoVtp | null>(null)
  const [xem, setXem] = useState<KetQuaBaoCao | null>(null)
  const [xong, setXong] = useState<string | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [ban, setBan] = useState(false)
  const soGhi = xem?.dong.filter((d) => d.cach === 'ghi').length ?? 0

  function dong() { setBc(null); setXem(null); setXong(null); setLoi(null) }
  async function doc(ten: string, bang: unknown[][]) {
    const b = docBaoCaoVtp(ten, bang)
    const r = await baoCaoVtp(kho, b, false)
    if (!r.ok) throw new Error(r.error)
    setBc(b); setXem(r.ketQua)
    return 'giu' as const
  }
  async function ghi() {
    if (!bc) return
    setBan(true); setLoi(null)
    const r = await baoCaoVtp(kho, bc, true).catch(() => null)
    setBan(false)
    if (!r?.ok) { setLoi(r?.error ?? 'Chưa ghi được, kiểm tra mạng rồi bấm lại. Lỡ đã ghi rồi thì app sẽ báo trùng.'); return }
    const n = r.ketQua.dong.filter((d) => d.cach === 'ghi').length
    setXong(n ? `Đã ghi ${n} dòng vào sổ.` : 'Đã lưu báo cáo làm mốc.')
    router.refresh()
  }

  return (
    <HopThaTep nut="Cập nhật từ báo cáo VTP" phu={phu ?? false} tieuDe="Cập nhật từ báo cáo Viettel Post" tab="List" rong khoa={ban} onDoc={doc} onDong={dong}
      moTa="Tải báo cáo tồn kho (Excel) từ trang Viettel Post, giữ nguyên tên tệp. App so với báo cáo lần trước và cho xem trước khi ghi.">
      {xem && bc && (
        <>
          <p className="text-sm">
            Báo cáo xuất <b>{hienNgay(bc.xuat_luc, 'gio')}</b>, {xem.soMa} mã.{' '}
            {xem.moc ? 'Đây là báo cáo đầu tiên nên chỉ lưu làm mốc, chưa ghi dòng nào vào sổ.'
              : xem.dong.length ? `${xem.dong.length} mã đổi số so với báo cáo ${hienNgay(xem.truocLuc, 'gio')}.`
              : `Không có mã nào đổi số so với báo cáo ${hienNgay(xem.truocLuc, 'gio')}.`}
          </p>
          {xem.dong.length > 0 && (
            <TableWrap vien tabIndex={0} role="region" aria-label="Mã đổi số" className="max-h-[50vh] overflow-auto">
              <Table variant="thuong" className="min-w-[36rem]">
                <TableHeader><TableRow>
                  <TableHead scope="col">Mã</TableHead><TableHead phai scope="col">Trước</TableHead><TableHead phai scope="col">Sau</TableHead>
                  <TableHead scope="col">Ghi sổ</TableHead><TableHead scope="col">Ghi chú</TableHead>
                </TableRow></TableHeader>
                <TableBody>
                  {xem.dong.map((d) => (
                    <TableRow key={d.sp}>
                      <TableCell className="whitespace-normal"><div>{d.ma ?? d.sp}</div><div className="text-xs text-muted-foreground">{d.ten}</div></TableCell>
                      <TableCell phai>{so(d.truoc)}</TableCell>
                      <TableCell phai>{so(d.sau)}</TableCell>
                      <TableCell className="font-semibold">{d.cach === 'ghi' ? `${d.sau > d.truoc ? 'Nhập' : 'Xuất'} ${so(Math.abs(d.sau - d.truoc))}` : ''}</TableCell>
                      <TableCell className="whitespace-normal text-muted-foreground">{ghiChu(d)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
          )}
          {loi && <Alert color="danger"><AlertDescription>{loi}</AlertDescription></Alert>}
          {xong ? <p role="status" className="text-sm font-semibold text-(--color-text-success)">{xong}</p> : (
            <div className="flex justify-end"><Button type="button" onClick={ghi} disabled={ban}>
              {ban ? 'Đang ghi…' : xem.moc ? 'Lưu làm mốc' : soGhi ? `Ghi ${soGhi} dòng vào sổ` : 'Lưu báo cáo'}
            </Button></div>
          )}
        </>
      )}
    </HopThaTep>
  )
}
