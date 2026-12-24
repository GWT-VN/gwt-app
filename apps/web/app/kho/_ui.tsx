import Link from 'next/link'
import { ManV2 } from '@/components/khung/ManV2'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import type { ReactNode } from 'react'
import { linkTinDiscord, nhanTrangThai, tenKho } from '@/lib/kho/nhan'
import { ChonKho } from './_chon-kho'
import { TuLamMoi } from './_tu-lam-moi'
import { hienNgay } from '@/lib/dinh-dang-ngay'

/** Google Sheet theo dõi sổ kho NX (cùng dữ liệu) — đổi Sheet thì sửa ở gwt-discord-bot/admin/kho/nx-chay.mjs (SHEET_NX) VÀ ở đây. */
export const LINK_SHEET_KHO = 'https://docs.google.com/spreadsheets/d/1etncdbnKDQg2jIsJjc556pvT1HI0HTrKnMbNDeRr4d0'

const nutSheet = <Button asChild variant="outline"><a href={LINK_SHEET_KHO} target="_blank" rel="noreferrer">Mở Google Sheet ↗</a></Button>

function GhiChuBot() {
  return (
    <>
      Bắp ghi sổ từ tin nhắn Discord kho và cập nhật khoảng mỗi 20 giây. Người có quyền <b>Sửa sổ kho</b> sửa, huỷ dòng, duyệt mã và kiểm kê được
      ngay trên app (hoặc trên Google Sheet) — mọi thay đổi ghi vào <Link href="/kho/lich-su-sua" className="underline">Lịch sử sửa</Link>, Sheet tự
      cập nhật trong ~20 giây.
    </>
  )
}

/** Khung màn KHÔNG phải danh sách (báo cáo tháng, thẻ kho, kiểm kê): PageHeader + ghi chú + nội dung. */
export function KhungKho({ tieuDe, moTa, phai, children, kho = 'NX' }: { tieuDe: string; moTa?: ReactNode; phai?: ReactNode; children: ReactNode; kho?: string }) {
  return (
    <ManV2>
      <CauHinhBangDs>
        <TrangDuLieu className="space-y-4">
          {/* Rộng bằng màn danh sách kho (không chặn 1200). Nút phụ ở hàng riêng: đầu trang chi tiết chỉ chứa 1 nút, nhiều nút sẽ ép
              tiêu đề ở khổ 900. */}
          <PageHeader tieuDe={tieuDe} meta={[tenKho(kho), ...(moTa ? [moTa] : [])]} hanhDong={nutSheet} />
          <div className="flex flex-wrap items-center gap-2">
            <TuLamMoi />
            {phai}
          </div>
          {children}
          <Alert color="info"><AlertDescription><GhiChuBot /></AlertDescription></Alert>
        </TrangDuLieu>
      </CauHinhBangDs>
    </ManV2>
  )
}

/** Khung màn DANH SÁCH kho theo khuôn Ticket F (con = `BangDungSan`) — như `app/khach-hang/page.tsx`. */
export function KhungBangKho({ children }: { children: ReactNode }) {
  return (
    <ManV2>
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">{children}</CauHinhBangDs>
      </TrangDuLieu>
    </ManV2>
  )
}

/** `nutChinh` của bảng kho: tự cập nhật · chọn kho (màn theo kho) · mở Google Sheet. */
export function NutDauKho({ kho }: { kho?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <TuLamMoi />
      {kho && <ChonKho kho={kho} />}
      {nutSheet}
    </div>
  )
}

/** Ghi chú dưới bảng kho: số liệu của màn tính thế nào + cách Bắp ghi sổ. */
export function GhiChuKho({ moTa, children }: { moTa?: ReactNode; children?: ReactNode }) {
  return (
    <Alert color="info">
      <AlertDescription>
        {moTa && <>{moTa}. </>}
        {children}
        <GhiChuBot />
      </AlertDescription>
    </Alert>
  )
}

export function TrangThai({ ma }: { ma: string | null | undefined }) {
  if (!ma) return null
  const color = ma === 'need_review' ? 'warning' : ma === 'rejected' ? 'secondary' : 'success'
  return <Badge variant="soft" color={color}>{nhanTrangThai(ma)}</Badge>
}

/**
 * Bảng kho. `trong` → EmptyState trong khung bảng (khuôn Table DS: rỗng thì không vẽ hàng tiêu đề).
 * `dangLoc` = trang đang có bộ lọc/tìm → "không khớp lọc"; không lọc → "chưa có dữ liệu".
 */
export function Bang({ dau, children, trong, dangLoc, phai = [] }: { dau: ReactNode[]; children: ReactNode; trong?: boolean; dangLoc?: boolean; phai?: number[] }) {
  return (
    <TableWrap vien>
      {trong ? (dangLoc
        ? <EmptyState kieu="loc" capTieuDe={2} tieuDe="Không có dòng nào khớp bộ lọc" moTa="Đổi hoặc bỏ bớt điều kiện lọc để xem thêm." />
        : <EmptyState kieu="that" capTieuDe={2} tieuDe="Chưa có dữ liệu" />) : (
        <Table variant="thuong">
          <TableHeader>
            <TableRow>{dau.map((d, i) => <TableHead key={i} scope="col" phai={phai.includes(i)}>{d}</TableHead>)}</TableRow>
          </TableHeader>
          <TableBody>{children}</TableBody>
        </Table>
      )}
    </TableWrap>
  )
}

/** Ô bảng kho (báo cáo / thẻ kho): kiểu ô DS, số căn phải bằng `phai` — không đè đệm / cỡ chữ. */
export const O = ({ children, cls, phai }: { children?: ReactNode; cls?: string; phai?: boolean }) => <TableCell phai={phai} className={cls}>{children}</TableCell>

export function TheSo({ nhan, so, phu, mau = '' }: { nhan: string; so: number | string; phu?: ReactNode; mau?: string }) {
  return (
    <Card className="space-y-1">
      <div className="text-xs text-muted-foreground">{nhan}</div>
      <div className={`text-2xl font-semibold tabular-nums ${mau}`}>{so}</div>
      {phu && <div className="text-xs text-muted-foreground">{phu}</div>}
    </Card>
  )
}


export function LinkMa({ ma, kho = 'NX' }: { ma: string | null; kho?: string }) {
  if (!ma) return null
  return <Link href={`/kho/ma/${encodeURIComponent(ma)}${kho !== 'NX' ? `?kho=${kho}` : ''}`} className="tabular-nums hover:underline">{ma}</Link>
}

export function LinkTin({ id }: { id: string | null }) {
  const u = linkTinDiscord(id)
  return u ? <a href={u} target="_blank" rel="noreferrer" className="text-xs underline">tin ↗</a> : null
}

/** "sửa tay · <người> · <ngày>" — dòng đã sửa tay (app / Sheet), bot không ghi đè. */
export function NhanSuaTay({ luc, boi }: { luc: string | null; boi: string | null }) {
  if (!luc) return null
  const ten = (boi ?? '').split('@')[0] || '?'
  return <div className="mt-0.5 whitespace-nowrap text-xs text-muted-foreground" title={`Sửa tay bởi ${boi ?? '?'} lúc ${ngayVN(luc)} — bot không ghi đè dòng này`}>sửa tay · {ten} · {ngayVN(luc)}</div>
}

/** Số đẹp: 1.234; số âm có dấu. */
export const sl = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n)

/**
 * Chứng từ kho GIỮ NĂM (không theo mặc định dd/MM của app): 2026-11-03 → 03/11/26; ISO có giờ → 03/11/26 14:30 (giờ VN).
 * `hienNgay` kiểu 'gio' — ngày thuần tự ra dạng ngắn.
 */
export const ngayVN = (x: string | null | undefined): string => hienNgay(x, 'gio')

/** Khi chưa đặt MD_SUPABASE_URL / DB lỗi: báo rõ thay vì trang trắng. Không `loi` = trang gọi khi `daCauHinhKho()` sai. */
export function LoiKho({ loi }: { loi?: string }) {
  if (loi) console.error('[kho] Chưa đọc được sổ kho', loi)
  if (!loi || loi.includes('MD_SUPABASE_URL')) return (
    <Alert color="warning">
      <AlertTitle>Kho chưa được cấu hình kết nối</AlertTitle>
      <AlertDescription>
        Máy chủ app thiếu biến môi trường <code>MD_SUPABASE_URL</code> nên chưa đọc / ghi được sổ kho. Báo quản trị đặt biến này rồi
        khởi động lại app. Trong lúc chờ, xem trên <a className="underline" href={LINK_SHEET_KHO} target="_blank" rel="noreferrer">Google Sheet</a>.
      </AlertDescription>
    </Alert>
  )
  return (
    <Alert color="warning">
      <AlertTitle>Chưa đọc được sổ kho</AlertTitle>
      <AlertDescription>
        Thử tải lại trang sau ít phút. Trong lúc chờ, xem bảng theo dõi trên <a className="underline" href={LINK_SHEET_KHO} target="_blank" rel="noreferrer">Google Sheet</a>.
      </AlertDescription>
    </Alert>
  )
}


/**
 * Màn DANH SÁCH kho không đọc được sổ (thiếu MD_SUPABASE_URL / DB lỗi) → câu rỗng `kieu: 'loi'` của `BangDungSan`: thanh công cụ
 * vẫn đứng (như Khách hàng rỗng), nút "Mở Google Sheet" trên thanh là đường xem tạm. Cùng nội dung `LoiKho`.
 */
export function rongLoiKho(loi?: string) {
  if (loi) console.error('[kho] Chưa đọc được sổ kho', loi)
  return !loi || loi.includes('MD_SUPABASE_URL')
    ? { kieu: 'loi' as const, tieuDe: 'Kho chưa được cấu hình kết nối', moTa: 'Máy chủ app thiếu biến môi trường MD_SUPABASE_URL nên chưa đọc được sổ kho — báo quản trị đặt biến rồi khởi động lại app. Trong lúc chờ, bấm “Mở Google Sheet”.' }
    : { kieu: 'loi' as const, tieuDe: 'Chưa đọc được sổ kho', moTa: 'Thử tải lại trang sau ít phút. Trong lúc chờ, bấm “Mở Google Sheet”.' }
}

/** Gọi đọc kho; lỗi → trả {loi} để trang hiện LoiKho thay vì vỡ. */
export async function thu<T>(fn: () => Promise<T>): Promise<{ ok: true; v: T } | { ok: false; loi: string }> {
  try { return { ok: true, v: await fn() } } catch (e) { return { ok: false, loi: String((e as Error)?.message ?? e) } }
}

/** ?kho= hợp lệ (NX/HCM), mặc định NX. */
export const khoTu = (x?: string) => (x === 'HCM' ? 'HCM' : 'NX')
