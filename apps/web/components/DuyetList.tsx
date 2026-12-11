'use client'

// Ba hàng chờ của màn "Chờ duyệt" /duyet — khuôn bảng 08/12 (docs/rework/2026-12-08-khuon-bang-panel.md) trên vỏ chung
// BangDanhSachF: mỗi hàng chờ là một TAB cố định (`hang`, app/duyet/truong-duyet.ts) với bảng riêng cột — như tab "chờ
// serial" của BH chờ kích hoạt. Bấm cột chính → panel Xem nhanh; ô "Duyệt" (Duyệt / Từ chối) hiện cả ở dòng lẫn ở panel;
// yêu cầu sửa/xoá còn duyệt hàng loạt ở thanh khi chọn dòng (`DuyetHangLoat` cắm vào ThanhDaChon).
import { useState, useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  duyetExport, duyetKhach, duyetNhieuYeuCau, duyetYeuCau, tuChoiExport, tuChoiYeuCau,
  type KhachTom, type TabView, type YeuCauExport, type YeuCauThayDoi,
} from '@/app/actions'
import { dongThayDoi, NHAN_BANG, NHAN_LOAI, tomTat, TRUONG_DUYET_SUA, TRUONG_DUYET_XUAT } from '@/app/duyet/truong-duyet'
import type { TabCoDinh } from '@/components/HangTab'
import { useDaChon, type SapXep } from '@/bang'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { TAB_KHACH_MAC_DINH, tabXemNhanhKhach } from '@/components/khach/TabXemNhanhKhach'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ContextMenuItem } from '@/components/ui/context-menu'
import { CheckCircle, ListBullets, XCircle } from '@phosphor-icons/react/ssr'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { thongBao } from '@/components/ui/sonner'
import { hienNgay } from '@/lib/dinh-dang-ngay'

/** Trang của bản ghi bị yêu cầu đụng tới (⤢ / "Mở bản ghi") — chỉ khách và máy có trang; SĐT phụ / lịch thay lõi thì không. */
const hrefYeuCau = (y: YeuCauThayDoi) =>
  y.doi_tuong === 'cs_customers' ? `/khach/${y.ban_ghi_id}`
    : y.doi_tuong === 'installed_base' ? `/may/${encodeURIComponent(y.ban_ghi_id)}`
      : null

type KetQua = { ok: true } | { ok: false; error: string }

/**
 * Ô "Duyệt" của một dòng (bảng + panel Xem nhanh dùng chung ô này): Duyệt (+ Từ chối nếu hàng chờ có). Lỗi server → thông
 * báo lỗi; xong → làm mới, dòng tự rời hàng chờ. `ten` = tên đọc của dòng ("Duyệt khách An").
 */
// Một yêu cầu có tới 3 chỗ bấm (ô dòng, panel Xem nhanh, menu chuột phải) → trạng thái "đang chạy" CHUNG theo id: một chỗ
// đang chạy thì mọi chỗ khác của cùng id khoá (như bản cũ khoá mọi nút khi một nút chạy). Server không khoá giữa đọc và áp
// (`duyetYeuCau`), nên chặn bấm trùng ở đây là lớp chặn duy nhất.
const dangChay = new Map<string, 'duyet' | 'tu-choi'>()
const nghe = new Set<() => void>()
const bao = () => nghe.forEach((f) => f())
const dangKy = (f: () => void) => {
  nghe.add(f)
  return () => void nghe.delete(f)
}

/** Duyệt / Từ chối một dòng: lỗi server → thông báo lỗi; xong → làm mới, dòng tự rời hàng chờ. */
function useDuyet(id: string) {
  const router = useRouter()
  const dang = useSyncExternalStore(dangKy, () => dangChay.get(id) ?? null, () => null)
  async function lam(kieu: 'duyet' | 'tu-choi', f: () => Promise<KetQua>) {
    if (dangChay.has(id)) return
    dangChay.set(id, kieu)
    bao()
    try {
      const r = await f()
      if (!r.ok) thongBao.loi(r.error)
      else router.refresh()
    } finally {
      dangChay.delete(id)
      bao()
    }
  }
  return { dang, lam }
}

type ThaoTacDuyet = { id: string; ten: string; duyet: () => Promise<KetQua>; tuChoi?: () => Promise<KetQua> }

/** Ô "Duyệt" của một dòng (bảng + panel Xem nhanh dùng chung ô này). `ten` = tên đọc của dòng ("Duyệt khách An"). */
export function NutDuyet({ id, ten, duyet, tuChoi }: ThaoTacDuyet) {
  const { dang, lam } = useDuyet(id)
  return (
    <span className="inline-flex gap-2">
      <Button size="sm" loading={dang === 'duyet'} disabled={dang !== null} aria-label={`Duyệt ${ten}`} onClick={() => lam('duyet', duyet)}>
        Duyệt
      </Button>
      {tuChoi && (
        <Button size="sm" variant="outline" loading={dang === 'tu-choi'} disabled={dang !== null} aria-label={`Từ chối ${ten}`} onClick={() => lam('tu-choi', tuChoi)}>
          Từ chối
        </Button>
      )}
    </span>
  )
}

/** Cùng thao tác ở menu chuột phải dòng (`menuThem` của vỏ). */
function MenuDuyet({ id, duyet, tuChoi }: ThaoTacDuyet) {
  const { dang, lam } = useDuyet(id)
  return (
    <>
      <ContextMenuItem disabled={dang !== null} onSelect={() => void lam('duyet', duyet)}>
        <CheckCircle aria-hidden="true" />
        Duyệt
      </ContextMenuItem>
      {tuChoi && (
        <ContextMenuItem disabled={dang !== null} onSelect={() => void lam('tu-choi', tuChoi)}>
          <XCircle aria-hidden="true" />
          Từ chối
        </ContextMenuItem>
      )}
    </>
  )
}

/** Tab chung của ba bảng (một màn, một bộ tab tự lưu `duyet_tab`). Tab cố định đã lọc theo quyền ở page. */
export type TabDuyet = { coDinh: readonly TabCoDinh[]; rieng: TabView[]; quyenChung: boolean }
const tabCua = (t: TabDuyet) => ({
  bang: 'duyet_tab' as const, coDinh: t.coDinh, rieng: t.rieng, quyenChung: t.quyenChung, khu: 'CSKH', viDuTen: 'VD: Yêu cầu của Lan',
})

/** Lọc + sắp: page (server) đã áp lên `items`; bảng chỉ dựng nút Lọc / ⇅ từ đây. */
export type LocDuyet = { sapXep: SapXep; tuyChonLoc?: Record<string, { giaTri: string; nhan: string }[]> }

const COT_NGAY = {
  id: 'luc', ten: 'Gửi lúc', kieu: 'sap', ngay: true, ngayMacDinh: 'gio', nghia: { tang: 'Cũ nhất trước', giam: 'Mới nhất trước' },
} as const
const COT_NGUOI_GUI = {
  id: 'nguoi_gui', ten: 'Người gửi', kieu: 'sap', nghia: { tang: 'Người gửi từ A đến Z', giam: 'Người gửi từ Z đến A' },
} as const

// ---- Sửa / xoá
const mauLoai = (loai: string) => (loai === 'xoa' || loai === 'gop' ? 'danger' : loai === 'doi_serial' ? 'warning' : 'info')

const tieuDeYeuCau = (y: YeuCauThayDoi) => {
  const loai = (NHAN_LOAI[y.loai] ?? y.loai).toLocaleLowerCase('vi')
  return `${loai.charAt(0).toLocaleUpperCase('vi')}${loai.slice(1)} ${(NHAN_BANG[y.doi_tuong] ?? y.doi_tuong).toLocaleLowerCase('vi')}`
}

/** Tên đọc của nút (aria-label): ngắn — loại + đối tượng + người gửi, không đọc cả payload. */
const tenDoc = (y: YeuCauThayDoi) => `yêu cầu ${tieuDeYeuCau(y).toLocaleLowerCase('vi')}${y.nguoi_gui ? ` của ${y.nguoi_gui}` : ''}`

/** Tab "Thay đổi" của panel: mỗi trường một dòng (gộp / xoá không có trường → câu tóm tắt). */
function ThayDoi({ y }: { y: YeuCauThayDoi }) {
  const ds = y.loai === 'sua' || y.loai === 'doi_serial' ? dongThayDoi(y) : []
  if (!ds.length) return <p className="text-sm">{tomTat(y)}</p>
  return (
    <PropertyList>
      {ds.map(([k, v], i) => (
        <PropertyRow key={i} nhan={k}>{v}</PropertyRow>
      ))}
    </PropertyList>
  )
}

const COT_SUA_XOA: CotF<YeuCauThayDoi>[] = [
  {
    // Cột chính = nội dung yêu cầu (thứ người duyệt cần đọc); có trang bản ghi → link (bấm thường mở panel, ⤢ mở trang).
    // `title` (= tiêu đề panel) ngắn "Sửa khách"; từng trường đổi nằm ở tab "Thay đổi" của panel, mỗi trường một dòng.
    id: 'noi_dung', ten: 'Nội dung', kieu: 'thuong', khoa: true, chinh: true, toiThieu: 200, rongToiDa: 420, title: tieuDeYeuCau,
    o: (y) => {
      const h = hrefYeuCau(y)
      return h ? <Link href={h} prefetch={false} className="hover:underline">{tomTat(y)}</Link> : tomTat(y)
    },
  },
  { id: 'loai', ten: 'Loại', kieu: 'thuong', o: (y) => <Badge variant="soft" color={mauLoai(y.loai)}>{NHAN_LOAI[y.loai] ?? y.loai}</Badge> },
  { id: 'doi_tuong', ten: 'Đối tượng', kieu: 'thuong', o: (y) => NHAN_BANG[y.doi_tuong] ?? y.doi_tuong },
  // Gộp: ly_do đã là nội dung (cột chính) — không lặp.
  {
    id: 'ly_do', ten: 'Lý do', kieu: 'thuong', rongToiDa: 280,
    title: (y) => (y.loai === 'gop' ? null : y.ly_do), o: (y) => (y.loai === 'gop' ? null : y.ly_do),
  },
  { ...COT_NGUOI_GUI, o: (y) => y.nguoi_gui },
  { ...COT_NGAY, o: (y, kieu) => <span className="tabular-nums">{hienNgay(y.created_at, kieu)}</span> },
  {
    id: 'duyet', ten: 'Duyệt', kieu: 'thuong', batBuoc: true,
    o: (y) => <NutDuyet id={y.id} ten={tenDoc(y)} duyet={() => duyetYeuCau(y.id)} tuChoi={() => tuChoiYeuCau(y.id)} />,
  },
]

/** Yêu cầu SỬA/XOÁ do CS gửi (khách · SĐT phụ · lịch thay lõi · máy đã lắp) — duyệt là áp thật. */
export function DuyetList({
  items, tab, choChon = false, thanhDaChon, sapXep, tuyChonLoc,
}: LocDuyet & {
  items: YeuCauThayDoi[]
  tab: TabDuyet
  choChon?: boolean
  thanhDaChon?: ReactNode
}) {
  return (
    <BangDanhSachF
      tieuDe="Chờ duyệt"
      nhan="yêu cầu"
      timKiem={{ placeholder: 'Nội dung, lý do, người gửi…', nhan: 'Tìm yêu cầu sửa/xoá' }}
      rows={items}
      khoa={(y) => y.id}
      moTa={(y) => `yêu cầu ${NHAN_LOAI[y.loai] ?? y.loai} ${NHAN_BANG[y.doi_tuong] ?? y.doi_tuong} của ${y.nguoi_gui ?? 'người gửi không rõ'}`}
      cot={COT_SUA_XOA}
      menuThem={(y) => <MenuDuyet id={y.id} ten={tenDoc(y)} duyet={() => duyetYeuCau(y.id)} tuChoi={() => tuChoiYeuCau(y.id)} />}
      hrefDong={hrefYeuCau}
      xemNhanh={{ boQua: ['loai', 'doi_tuong'], tab: (y) => ({ macDinh: 'thay_doi', ds: [{ gt: 'thay_doi', nhan: 'Thay đổi', icon: <ListBullets aria-hidden="true" />, noiDung: <ThayDoi y={y} /> }] }) }}
      tenMo="Mở bản ghi"
      tong={items.length}
      sapXep={sapXep}
      truong={TRUONG_DUYET_SUA}
      tuyChonLoc={tuyChonLoc}
      choChon={choChon}
      tab={tabCua(tab)}
      thanhDaChon={thanhDaChon}
      ghiChuLoc="CS đề xuất sửa/xoá khách · SĐT phụ · lịch thay lõi · máy đã lắp. Duyệt là áp thật lên dữ liệu."
      rong={{ tieuDe: 'Không có yêu cầu sửa/xoá nào chờ duyệt' }}
    />
  )
}

/** Thanh hàng loạt của tab Sửa / xoá: duyệt mọi yêu cầu đã chọn sau một hộp xác nhận ghi rõ số dòng. */
export function DuyetHangLoat() {
  const { daChon, soDong, boChonHet } = useDaChon()
  const router = useRouter()
  const [hoi, setHoi] = useState(false)
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setHoi(true)}>
        Duyệt {soDong} yêu cầu
      </Button>
      <ConfirmDialog
        open={hoi}
        onOpenChange={setHoi}
        tieuDe={`Duyệt ${soDong} yêu cầu đã chọn?`}
        moTa="Thao tác này áp thay đổi thật lên dữ liệu."
        nutXacNhan="Duyệt yêu cầu"
        khoaXacNhan={soDong === 0}
        onXacNhan={async () => {
          const ids = [...daChon]
          const r = await duyetNhieuYeuCau(ids)
          // Server không trả id nào lỗi → bỏ hết lựa chọn: mục xong rời bảng, mục lỗi còn ở bảng để duyệt lẻ / chọn lại.
          boChonHet()
          router.refresh()
          const cau = `Đã duyệt ${r.da_duyet}/${ids.length} yêu cầu.`
          if (r.loi.length) thongBao.loi(`${cau} ${r.loi.length} yêu cầu lỗi: ${r.loi.join(' · ')}`)
          else thongBao.xong(cau)
        }}
      />
    </>
  )
}

// ---- Khách mới
const hrefKhach = (k: KhachTom) => `/khach/${k.id}`

const COT_KHACH: CotF<KhachTom>[] = [
  {
    id: 'full_name', ten: 'Khách', kieu: 'sap', khoa: true, chinh: true, toiThieu: 140, rongToiDa: 280, title: (k) => k.full_name,
    nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' },
    o: (k) => <Link href={hrefKhach(k)} prefetch={false} className="font-medium hover:underline">{k.full_name}</Link>,
  },
  { id: 'primary_phone', ten: 'SĐT', kieu: 'thuong', o: (k) => <span className="tabular-nums">{k.primary_phone}</span> },
  { id: 'duyet', ten: 'Duyệt', kieu: 'thuong', batBuoc: true, o: (k) => <NutDuyet id={k.id} ten={`khách ${k.full_name}`} duyet={() => duyetKhach(k.id)} /> },
]

/**
 * Khách do CS tạo, chờ duyệt để chính thức (quyền `cs.khach.duyet_cho` — server cũng chặn). Dùng ở /duyet tab Khách mới và
 * trên trang Đăng ký BH (`tieuDe` riêng).
 */
export function DuyetKhachList({
  items, tab, sapXep, tieuDe = 'Chờ duyệt',
}: LocDuyet & { items: KhachTom[]; tab: TabDuyet; tieuDe?: string }) {
  return (
    <BangDanhSachF
      tieuDe={tieuDe}
      nhan="khách"
      timKiem={{ placeholder: 'Tên khách, SĐT…', nhan: 'Tìm khách chờ duyệt' }}
      rows={items}
      khoa={(k) => k.id}
      moTa={(k) => `khách ${k.full_name}`}
      cot={COT_KHACH}
      menuThem={(k) => <MenuDuyet id={k.id} ten={`khách ${k.full_name}`} duyet={() => duyetKhach(k.id)} />}
      hrefDong={hrefKhach}
      tenMo="Mở hồ sơ khách"
      tong={items.length}
      sapXep={sapXep}
      tab={tabCua(tab)}
      xemNhanh={{ tab: (k) => ({ macDinh: TAB_KHACH_MAC_DINH, ds: tabXemNhanhKhach(k.id) }) }}
      ghiChuLoc="Khách do CS tạo, chờ duyệt để thành khách chính thức."
      rong={{ tieuDe: 'Không có khách nào chờ duyệt' }}
    />
  )
}

// ---- Xuất có PII
const phamVi = (y: YeuCauExport) => (y.tieu_chi?.q ? `Khách lọc “${String(y.tieu_chi.q)}”` : 'Toàn bộ khách')

const COT_XUAT: CotF<YeuCauExport>[] = [
  { id: 'pham_vi', ten: 'Phạm vi xuất', kieu: 'thuong', khoa: true, chinh: true, toiThieu: 160, rongToiDa: 320, title: phamVi, o: phamVi },
  { ...COT_NGUOI_GUI, o: (y) => y.nguoi_gui },
  { ...COT_NGAY, o: (y, kieu) => <span className="tabular-nums">{hienNgay(y.created_at, kieu)}</span> },
  {
    id: 'duyet', ten: 'Duyệt', kieu: 'thuong', batBuoc: true,
    o: (y) => <NutDuyet id={y.id} ten={`xuất ${phamVi(y)}`} duyet={() => duyetExport(y.id)} tuChoi={() => tuChoiExport(y.id)} />,
  },
]

/** Yêu cầu xuất danh sách khách CÓ SĐT / địa chỉ (PII) — duyệt xong người gửi mới tải được bản có PII. */
export function DuyetExportList({ items, tab, sapXep, tuyChonLoc }: LocDuyet & { items: YeuCauExport[]; tab: TabDuyet }) {
  return (
    <BangDanhSachF
      tieuDe="Chờ duyệt"
      nhan="yêu cầu xuất"
      timKiem={{ placeholder: 'Người gửi, từ khoá lọc…', nhan: 'Tìm yêu cầu xuất' }}
      rows={items}
      khoa={(y) => y.id}
      moTa={(y) => `yêu cầu xuất ${phamVi(y)} của ${y.nguoi_gui ?? 'người gửi không rõ'}`}
      cot={COT_XUAT}
      menuThem={(y) => <MenuDuyet id={y.id} ten={`xuất ${phamVi(y)}`} duyet={() => duyetExport(y.id)} tuChoi={() => tuChoiExport(y.id)} />}
      tong={items.length}
      sapXep={sapXep}
      truong={TRUONG_DUYET_XUAT}
      tuyChonLoc={tuyChonLoc}
      tab={tabCua(tab)}
      ghiChuLoc="Xuất danh sách khách có SĐT / địa chỉ. Duyệt xong người gửi mới tải được bản có PII."
      rong={{ tieuDe: 'Không có yêu cầu xuất nào chờ duyệt' }}
    />
  )
}
