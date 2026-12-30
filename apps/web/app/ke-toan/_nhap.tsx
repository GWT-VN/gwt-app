'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { FileDrop } from '@/components/ui/file-upload'
import { thongBao } from '@/components/ui/sonner'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { dinhDangSo } from '@/lib/dinh-dang-so'
import type { KetQuaDocThuMuc } from '@/lib/ke-toan/doc-thu-muc'
import { linkTaiLen, napEngine, nhapKy } from './actions'
import { tenKy } from './truong-ke-toan'

const TOI_DA_MB = 8
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
type Doc = Extract<KetQuaDocThuMuc, { ok: true }> & { goc: { ten: string; buf: Uint8Array }[] }

export const CHI_TRINH_DUYET = () => Promise.reject<never>(new Error('Excel chỉ chạy trong trình duyệt.'))

/** Đọc thư mục ngay trong trình duyệt (server Cloudflare không đủ CPU cho Excel). Chưa ghi gì. */
async function docTep(teps: File[], ky: string | null): Promise<Doc | { ok: false; loi: string[] }> {
  if (teps.reduce((s, f) => s + f.size, 0) > TOI_DA_MB * 1024 * 1024) return { ok: false, loi: [`Thư mục quá ${TOI_DA_MB} MB. Chỉ thả thư mục hoá đơn của một tháng.`] }
  const [nap, files] = await Promise.all([
    napEngine(),
    Promise.all(teps.map(async (f) => ({ ten: f.name, buf: new Uint8Array(await f.arrayBuffer()) }))),
  ])
  if (!nap.ok) return { ok: false, loi: [nap.error] }
  const bia = nap.bia ? await fetch(nap.bia).then(async (r) => (r.ok ? new Uint8Array(await r.arrayBuffer()) : null)) : null
  // Nhánh `undefined` để bộ đóng gói cắt import ở bản server: không có nó, exceljs (1 MB) lọt vào gói Cloudflare.
  const { docThuMuc } = typeof window === 'undefined' ? await CHI_TRINH_DUYET() : await import('@/lib/ke-toan/doc-thu-muc')
  const kq = await docThuMuc(files, { ky, bia, engine: nap.engine })
  return kq.ok ? { ...kq, goc: files.filter((f) => !kq.tomTat.boQua.some((b) => b === f.ten || b.startsWith(`${f.ten} (`))) } : kq
}

/** Tải tệp lên kho rồi ghi cả kỳ trong một lượt. Đứt giữa chừng thì kỳ còn nguyên như trước. */
async function ghiKy(d: Doc, bao: (viec: string) => void) {
  const tenTep = `${d.ky.slice(5)}.${d.ky.slice(0, 4)} - GWT - NEXIA.xlsx`
  const teps = [{ ten: tenTep, buf: d.tep, goc: false }, ...d.goc.map((g) => ({ ...g, goc: true }))]
  const cap = await linkTaiLen(d.ky, teps.map(({ ten, goc }) => ({ ten, goc })))
  if (!cap.ok) return cap
  for (const [i, { url }] of cap.links.entries()) {
    bao(`Đang tải tệp ${i + 1}/${teps.length}…`)
    const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': XLSX }, body: teps[i].buf as BodyInit }).catch(() => null)
    if (!r?.ok) return { ok: false as const, error: `Tải "${teps[i].ten}" chưa xong. Kiểm tra mạng rồi bấm lại.` }
  }
  bao('Đang lưu…')
  return nhapKy({ ky: d.ky, tenTep, duongDan: cap.links[0].duong_dan, headers: d.headers, rows: JSON.stringify(d.rows) })
}

/** Hộp nhập thư mục hoá đơn. `ky` có sẵn = nhập lại đúng kỳ đó (thư mục tháng khác bị chặn). */
export function HopNhapKy({ ky = null, open, onOpenChange }: { ky?: string | null; open: boolean; onOpenChange(v: boolean): void }) {
  const router = useRouter()
  const [ban, setBan] = useState<string | null>(null)
  const [loi, setLoi] = useState<string[]>([])
  const [d, setD] = useState<Doc | null>(null)

  const dat = (v: boolean) => {
    if (ban) return
    setD(null); setLoi([])
    onOpenChange(v)
  }
  async function chon(teps: File[]) {
    setBan('Đang đọc tệp…'); setLoi([])
    const kq = await docTep(teps, ky).catch((e) => { console.error(e); return { ok: false as const, loi: ['Chưa đọc được thư mục. Tải lại trang rồi thử lại.'] } })
    if (kq.ok) setD(kq); else setLoi(kq.loi)
    setBan(null)
  }
  async function ghi() {
    if (!d) return
    setBan('Đang chuẩn bị…'); setLoi([])
    const r = await ghiKy(d, setBan).catch((e) => { console.error(e); return { ok: false as const, error: 'Chưa lưu được, kiểm tra mạng rồi bấm lại.' } })
    setBan(null)
    if (!r.ok) return setLoi([r.error])
    const { inserted, updated, missing } = r.ketQua
    thongBao.xong(`Đã nhập ${tenKy(d.ky).toLowerCase()}: ${[inserted && `${inserted} dòng mới`, updated && `${updated} dòng đã có`, missing && `${missing} dòng không còn trong tệp`].filter(Boolean).join(', ')}`)
    setD(null)
    onOpenChange(false)
    if (ky) router.refresh(); else router.push(`/ke-toan/hoa-don/${d.ky}`)
  }

  return (
    <Dialog open={open} onOpenChange={dat}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{d ? tenKy(d.ky) : ky ? `Nhập lại ${tenKy(ky).toLowerCase()}` : 'Nhập kỳ hoá đơn'}</DialogTitle>
          <DialogDescription>
            {d ? 'Xem lại trước khi nhập. Chưa có gì được lưu.' : ky ? 'Dòng đã sửa tay được giữ nguyên.' : 'Thả cả thư mục kế toán gửi: mua vào và bán ra, tệp Chi tiết và Tổng quan.'}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {d ? <XemTruoc d={d} /> : <FileDrop thuMuc onChonTep={chon} accept=".xlsx" disabled={!!ban} goiY={ban ?? `Tệp Excel của một tháng, tối đa ${TOI_DA_MB} MB`} />}
          {loi.map((x) => <Alert key={x} color="danger"><AlertDescription>{x}</AlertDescription></Alert>)}
        </DialogBody>
        {d && (
          <DialogFooter>
            <Button type="button" variant="outline" disabled={!!ban} onClick={() => { setD(null); setLoi([]) }}>Chọn lại</Button>
            <Button type="button" disabled={!!ban} onClick={ghi}>{ban ?? 'Nhập kỳ'}</Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}

function XemTruoc({ d: { tomTat: t, canXem } }: { d: Doc }) {
  return (
    <>
      <TableWrap vien>
        <Table variant="thuong">
          <TableHeader><TableRow>
            <TableHead scope="col">Hoá đơn</TableHead><TableHead phai scope="col">Số HĐ</TableHead><TableHead phai scope="col">Số dòng</TableHead><TableHead phai scope="col">Tổng tiền</TableHead>
          </TableRow></TableHeader>
          <TableBody>
            {([['Mua vào', t.vao], ['Bán ra', t.ra]] as const).map(([ten, h]) => (
              <TableRow key={ten}><TableCell>{ten}</TableCell><TableCell phai>{dinhDangSo(h.soHd)}</TableCell><TableCell phai>{dinhDangSo(h.soDong)}</TableCell><TableCell phai>{dinhDangSo(h.tong)}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
      </TableWrap>
      <p className="text-sm">{canXem ? `Máy chưa chắc mã của ${canXem} dòng.` : "Máy đã gán mã cho mọi dòng."}</p>
      {t.doiChieu !== 'khop' && (
        <Alert color="warning"><AlertDescription>{t.doiChieu === 'mot_phan' ? 'Mới đối chiếu được một nửa: thiếu một tệp Tổng quan.' : 'Chưa đối chiếu được tổng tiền: thư mục không có tệp Tổng quan.'}</AlertDescription></Alert>
      )}
      {t.boQua.length > 0 && <p className="text-sm text-muted-foreground">Bỏ qua: {t.boQua.join(', ')}</p>}
    </>
  )
}

/** Nút chính của danh sách kỳ. */
export function NutNhapKy() {
  const [mo, setMo] = useState(false)
  return (
    <>
      <Button type="button" onClick={() => setMo(true)}>Nhập kỳ</Button>
      <HopNhapKy open={mo} onOpenChange={setMo} />
    </>
  )
}
