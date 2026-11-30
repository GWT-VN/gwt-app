'use client'

// Danh sách ticket F — màn thật /ticket (docs/rework/2026-11-26-ticket-f-dung-that.md; gốc: PA F
// docs/rework/2026-11-25-nghien-cuu-cskh-ho-so-may.md mục 4b). Prototype /ticket?variant=F dựng CHÍNH component này (+ `dau`).
// L1 Bảng + thẻ Xem nhanh (bố cục Twenty, xem-nhanh-f.tsx) · L3 tab view có số đếm · L2 Kanban là dạng xem phụ.
// Dữ liệu: server (page.tsx → searchTickets) đã lọc theo tab + trường + tìm, sắp, cắt trang; số tab đếm ở DB.
// Sửa tại chỗ (Xem nhanh, kéo thẻ, hàng loạt) CHƯA nối mutation — chỉ đổi state trên màn (bước 4 của kế hoạch).
import { Suspense, useRef, useState, type ReactNode } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowSquareOut,
  ArrowsClockwise,
  CalendarPlus,
  Copy,
  SidebarSimple,
  LinkSimple,
  Cube,
  ShieldCheck,
  User,
  UserPlus,
  Wrench,
} from '@phosphor-icons/react/ssr'
import type { Ticket } from '@/app/actions'
import { KhungChon, OChonDong, OChonTatCa, OTimKiem, PhanTrang, ThanhDaChon, useDaChon } from '@/bang'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { Button } from '@/components/ui/button'
import { CaiDatHienThi, DataViewToolbar, TrangDuLieu, type CaiDatRef, type DangXem } from '@/components/ui/data-view-toolbar'
import { EmptyState } from '@/components/ui/empty-state'
import { OSuaChon, OSuaNguoi, type MucTrangThai } from '@/components/ui/inline-edit'
import { ChipTT, mucCuaTicket, OTrangThai } from '@/components/ticket/TrangThaiTicket'
import { useHopDong } from '@/components/ticket/HopDongTicket'
import type { MucChon } from '@/bang/OChonGoiY'
import { CHUA_PHAN_LOAI } from '@/lib/loi/dongMay'
import { MUC_TT_CU, mucTrangThai, tuyChonLocTT, type OptionTT } from '@/lib/tuy-bien/trang-thai'
import { keoTrangThai, luuLoi, luuMay, luuTicket, taoLoiMoi } from './sua-ticket'
import type { MayKhach } from '@/app/ticket/loi-actions'
import { KanbanBoard, NoiDungTheTruong, type CotKanban, type TruongThe } from '@/components/ui/kanban-board'
import { ListView, NutMoMa, NutMoTen, type CotDanhSach } from '@/components/ui/list-view'
import { nutMoTen } from '@/components/ui/list-view-styles'
import { ContextMenuItem, ContextMenuSeparator } from '@/components/ui/context-menu'
import { Table, TableBody, TableCell, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { CHON_BANG_GHIM, phanTrangLuoi } from '@/components/ui/table-styles'
import { ColCotBang, KeoCot, TieuDeCot } from '@/components/ui/tieu-de-cot'
import { ThemCot } from '@/components/ui/them-cot'
import { laGhim, RONG_O_CHON, RONG_THEM_COT, useCotBang, type CotBang } from '@/components/ui/use-cot-bang'
import { XemNhanh } from '@/components/ui/xem-nhanh'
import { cn } from '@/lib/utils'
import { tenLoiNgan } from '@/lib/may/ten-ngan'
import { docTatCa, ghiDieuKien, nhanChip, type DieuKienLoc } from '@/bang/locTruong'
import { moLocCot, NutLoc, tenGiaTriLoc, useMoLoc, type TruongLoc } from '@/components/ui/bo-loc-truong'
import { hienNgay, type KieuNgay } from '@/lib/dinh-dang-ngay'
import { chuaLuu, laDemo, mayLoi, mucLoai, NutTaoTicket, tenKhach, useDatUrl, type DuLieuTicket } from './chung'
import { HopGanViec } from './the-tab'
import { BH_F, CHUA_GIAO, docViewF, dongDau, KHAN_CO, KHAN_KHONG, loiHopVoiMay, maCuaMay, maMayDong, maMayNgan, soDongThem, TRUONG_F } from './truong-f'
import { useTabTicket } from './tab-ticket'
import { RONG_BANG_TOI_THIEU, useRongKhung } from '@/components/ui/use-rong-khung'
import { TAB_XEM, theXemNhanhF, type TabXem } from './xem-nhanh-f'
import { saoChep } from '@/lib/sao-chep'

/** Giá trị lạc quan khi kéo thẻ Kanban (đang lưu DB) — bỏ khi lưu xong (dữ liệu server mới về) hoặc trả lại khi lỗi. */
type Sua = Partial<Ticket>
export type DongF = Ticket
type Dong = DongF

// ── Nhãn ────────────────────────────────────────────────────────────────────────────────────────────────────────────
// CEO 26/11: "trạng thái đang mở là màu vàng vì là ticket support KH" — 3 trạng thái cũ (st) lấy từ nguồn chung.
export const TT: MucTrangThai[] = MUC_TT_CU

// Bảng/danh sách: MỘT nhãn màu mỗi hàng (Trạng thái) — CEO 26/11 "quá nhiều dạng label rối mắt". Bảo hành = chữ;
// màu chữ chỉ cho ngoại lệ (hết BH, khẩn). Xem nhanh cũng vậy (xem-nhanh-f.tsx).
export const CHU_DO = 'text-(--color-text-danger)'

/** Khẩn (đang mở) = CHỮ tên/tiêu đề màu đỏ — CEO 26/11: "bỏ dấu chấm than đỏ ở đầu tên, cho hiện chữ tiêu đề màu đỏ là
 *  được". Không truyền nghĩa chỉ bằng màu: kèm `<SrKhan />` trước tên cho trình đọc màn hình. */
export const laKhan = (t: Ticket) => t.khan && t.state === 'Open'
export function SrKhan() {
  return <span className="sr-only">Khẩn: </span>
}

/** Bảo hành dạng chữ cho bảng/danh sách; `ngan` (ô bảng hẹp): "Còn BH" / "Hết BH". */
export function ChuBaoHanh({ t, ngan }: { t: Ticket; ngan?: boolean }) {
  if (!t.serial) return ngan ? null : <span className="text-muted-foreground">—</span>
  if (!t.warranty_activated) return <span className="text-muted-foreground">Chưa kích hoạt</span>
  return t.con_han_may ? (
    <span className="text-muted-foreground">{ngan ? 'Còn BH' : 'Còn bảo hành'}</span>
  ) : (
    <span className={CHU_DO}>{ngan ? 'Hết BH' : 'Hết bảo hành'}</span>
  )
}

const chuDau = (ten: string) =>
  ten
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

function NguoiPhuTrach({ ten }: { ten: string | null }) {
  return ten ? (
    <Avatar title={ten}>
      <AvatarFallback>{chuDau(ten)}</AvatarFallback>
    </Avatar>
  ) : (
    <span className="text-muted-foreground">—</span>
  )
}

/** Mục pop Loại lỗi: lỗi còn dùng (không "ngưng") của máy cùng hàng + "Chưa phân loại" (luôn có). */
function mucLoi(ds: DuLieuTicket['dsLoi'], t: Ticket): MucChon[] {
  const may = maCuaMay(t)
  const co = ds
    .filter((d) => !d.ngung && loiHopVoiMay(d, may))
    .map((d) => ({ gt: d.code, nhan: d.ten, ...(d.choDuyet ? { phu: 'chờ duyệt' } : {}) }))
  return co.some((m) => m.gt === CHUA_PHAN_LOAI) ? co : [...co, { gt: CHUA_PHAN_LOAI, nhan: 'Chưa phân loại' }]
}

/** Chữ cặp Máy · Loại lỗi: đậm hơn một bậc (500) nhưng nhạt màu (muted, không tertiary — tương phản ≥ 4,5) — CEO 26/11
 *  "Mã máy và lỗi tăng thêm 1 weight nhưng cho giảm sắc độ xuống". "+N" / "Chưa phân loại" giữ chữ thường. */
const CHU_CAP = 'font-medium text-muted-foreground'

/**
 * Dòng máy khác của ticket ở cột Máy / Loại lỗi: ô CHỈ hiện dòng đầu, không còn "+N" (CEO 30/11 — mọi bảng); đủ danh
 * sách ở title của ô (`dsDong`) + sr-only ở đây cho trình đọc màn hình.
 */
function ThemDong({ t }: { t: Ticket }) {
  const khac = soDongThem(t) ? t.dong_may!.slice(1).map((d) => d.nhan) : []
  return khac.length ? <span className="sr-only">, thêm {khac.join(' · ')}</span> : null
}
/** "Máy · lỗi" ngắn cho ListView: mã máy ngắn · tên lỗi bỏ tiền tố máy (CEO 30/11); tên đủ ở title (`mayLoi`). */
const mayLoiNgan = (t: Ticket) => {
  const d = dongDau(t)
  return d ? `${maMayDong(t)} · ${tenLoiNgan(d.loi_ten)}` : mayLoi(t)
}
/** Title của ô Máy / Loại lỗi khi ticket có > 1 dòng máy: mọi dòng "MÃ · lỗi". */
const dsDong = (t: Ticket) => (soDongThem(t) ? t.dong_may!.map((d) => d.nhan).join(' · ') : undefined)

/** Thanh hàng loạt: Gắn việc cho các ticket đang chọn (trên trang này; ticket Demo bỏ qua). */
function NutGanViecHangLoat({ rows, onMo }: { rows: Ticket[]; onMo: (ds: Ticket[]) => void }) {
  const { daChon } = useDaChon()
  const ds = rows.filter((x) => daChon.includes(x.ticket_code) && !laDemo(x.ticket_code))
  return (
    <Button variant="ghost" size="sm" disabled={!ds.length} onClick={() => onMo(ds)}>
      <LinkSimple aria-hidden="true" />
      Gắn việc
    </Button>
  )
}

/** Dạng xem cho người dùng chọn ở F (CEO 26/11 "giữ 2 dạng"). */
// 4 dạng xem như Work (CEO 27/11 "chưa cho hiển thị 4 icon để chỉnh loại view"): Danh sách = bảng khuôn F · Gọn = ListView ·
// Bảng = kẻ viền đủ · Kanban.
const XEM_F = ['danh-sach', 'gon', 'bang', 'kanban'] as const satisfies readonly DangXem[]


// ── Bảng (L1) ───────────────────────────────────────────────────────────────────────────────────────────────────────
// Cột theo DS (`CotBang`, useCotBang): thứ tự / độ rộng / ẩn ghi lên URL (`cot_thu_tu`, `cot_rong`, `cot_an`). Cột đầu
// "Ticket · khách" khoá (không kéo, không ẩn) nhưng co dãn được như mọi cột; phần dư của khung do cột "+" cuối ăn
// (`ColCotBang`, học Twenty) — kéo tay co cột nào chỉ cột đó đổi.
// Mã gộp vào ô khách (như ListView), badge bảo hành gộp đầu ô máy ("dải máy").
// Độ rộng KHÔNG gõ tay (CEO 26/11 "chiều rộng cột = chiều dài content dài nhất để tránh bị cắt thông tin"): mọi cột tự
// vừa tiêu đề + ô dài nhất của trang đang xem (`useCotBang` đo, `refBang`); cột chữ tự do có trần `rongToiDa` để một giá
// trị cực dài không kéo cột rộng vô lý — quá trần mới cắt (ô có title). Tổng vượt khung → bảng cuộn ngang.
const COT: CotBang[] = [
  // CEO 30/11 "cột chính của nội dung phải ở cột đầu": cột đầu (khoá, ghim, CHÍNH) = Khách; Mã ticket là
  // cột phụ (chữ phụ) ngay sau (thay luật 26/11 "ticket ở đầu bảng").
  { id: 'khach', ten: 'Khách', kieu: 'thuong', khoa: true, chinh: true, rongToiDa: 400 },
  { id: 'ma', ten: 'Mã ticket', kieu: 'thuong' },
  { id: 'may', ten: 'Máy', kieu: 'thuong', rongToiDa: 240 },
  { id: 'loi', ten: 'Loại lỗi', kieu: 'thuong', rongToiDa: 240 },
  { id: 'bh', ten: 'Bảo hành', kieu: 'thuong' },
  { id: 'tt', ten: 'Trạng thái', kieu: 'loc' },
  { id: 'cs', ten: 'Phụ trách', kieu: 'loc' },
  { id: 'loai', ten: 'Loại', kieu: 'thuong', anMacDinh: true, rongToiDa: 240 },
  { id: 'tinh', ten: 'Tỉnh/TP', kieu: 'thuong', anMacDinh: true, rongToiDa: 240 },
  { id: 'tao', ten: 'Ngày tạo', kieu: 'sap', anMacDinh: true, ngay: true, nghia: { tang: 'Cũ nhất trước', giam: 'Mới tạo trước' } },
]
const COT_SAP = ['tao']
const TEN_COT = { tao: 'Ngày tạo' }
const NGHIA = { tao: { asc: 'cũ nhất trước', desc: 'mới tạo trước' } }
type Sap = { cot: string; tang: boolean }

/** Ngữ cảnh ô: mở Xem nhanh + dữ liệu chọn của ô sửa được (null = chỉ đọc: không quyền cs.ticket.tao_sua). */
type NgCanhO = {
  mo: (ma: string) => void
  kieuNgay: (id: string) => KieuNgay
  sua: {
    nhanVien: MucChon[]
    loai: MucChon[]
    dsLoi: DuLieuTicket['dsLoi']
    mayKhach: Record<string, MayKhach[]>
    /** Đổi máy: lạc quan cả cặp Máy + Bảo hành (+ Loại lỗi về Chưa phân loại), lỗi thì trả cả cặp. */
    doiMay: (t: Ticket, serial: string) => Promise<void>
  } | null
  /** CSKH_NGUON=md: option trạng thái kiểu Notion (ô hiện option của `Ticket.trang_thai`). Không có → 3 trạng thái cũ (TT). */
  ttDs?: OptionTT[]
}

const O: Record<string, (t: Dong, ng: NgCanhO) => React.ReactNode> = {
  // CEO 26/11 "Tách cột mã ticket ra riêng cho dễ xem": ô Khách chỉ tên (nút mở Xem nhanh; khẩn = chữ đỏ, kể cả lúc
  // rê/focus) — mã ở cột "Mã ticket" riêng.
  // Mã = nút mở Xem nhanh, chữ MỜ (CEO 27/11 "cho mờ mã ticket xuống" — như mã việc ở Work); khẩn đang mở → MÃ chữ đỏ
  // (kể cả lúc rê/focus) + sr-only.
  ma: (t, { mo }) => (
    <button
      type="button"
      className={cn(nutMoTen, 'block max-w-full tabular-nums', laKhan(t) ? CHU_DO : 'text-muted-foreground')}
      onClick={() => mo(t.ticket_code)}
    >
      {laKhan(t) && <SrKhan />}
      {t.ticket_code}
    </button>
  ),
  // Bấm tên khách = mở ticket như bấm mã (CEO 27/11 "Cho phép ấn vào ticket hoặc tên khách để vào ticket").
  // Ticket khẩn (đang mở): badge "Khẩn" (Badge DS soft danger) ngay sau tên khách (CEO 27/11).
  khach: (t, { mo }) => (
    <span className="flex min-w-0 items-center gap-2 border-none border-current">
      <button type="button" className={cn(nutMoTen, 'block min-w-0 truncate text-left')} title={tenKhach(t)} onClick={() => mo(t.ticket_code)}>
        {tenKhach(t)}
      </button>
      {laKhan(t) && (
        <Badge variant="soft" color="danger" className="shrink-0">
          Khẩn
        </Badge>
      )}
    </span>
  ),
  // CEO 26/11 "Chỉ cần 1 cột mã máy -> cột lỗi -> bảo hành": chỉ mã máy ngắn CỦA DÒNG MÁY ĐẦU (cặp với Loại lỗi cùng
  // hàng); tên đầy đủ + serial ở title.
  may: (t, { sua }) => {
    // CEO 26/11 "Cho sửa Máy": bấm ô → chọn trong máy của khách (mã ngắn + serial). Chưa gắn khách / khách chưa có máy
    // trong hệ thống / không quyền → chỉ đọc.
    const ds = sua && t.customer_id ? sua.mayKhach[t.customer_id] : undefined
    const dangChon = dongDau(t)?.serial ?? t.serial
    return (
      <span className="flex min-w-0 items-center gap-2 border-none border-current" title={dsDong(t)}>
        {sua && ds?.length ? (
          <span className={cn('contents', CHU_CAP)}>
            <OSuaChon
              ma={t.ticket_code}
              truong="máy"
              value={dangChon}
              mucDangChon={dangChon ? { gt: dangChon, nhan: maMayDong(t) } : undefined}
              chuaGiao="—"
              options={ds.map((m) => ({ gt: m.serial, nhan: maMayNgan(m), phu: m.serial, anMa: true }))}
              onLuu={(v) => (v ? sua.doiMay(t, v) : Promise.reject(new Error('Chọn một máy.')))}
            />
          </span>
        ) : (
          <span className={cn('min-w-0 truncate', CHU_CAP)} title={dsDong(t) ?? ([t.product_name, t.source_serial].filter(Boolean).join(' · ') || undefined)}>
            {maMayDong(t)}
          </span>
        )}
        <ThemDong t={t} />
      </span>
    )
  },
  // Chỉ TÊN lỗi (không lặp mã máy — CEO 26/11 "tách loại lỗi ra khỏi mã máy"); chưa phân loại = chữ mờ.
  loi: (t, { sua }) => {
    const d = dongDau(t)
    if (sua)
      // Bấm ô → chọn lỗi CỦA MÁY cùng hàng (danh mục ma_may, như DB) + "Chưa phân loại"; lưu vào dòng máy đầu.
      return (
        <span className="flex min-w-0 items-center gap-2 border-none border-current" title={dsDong(t) ?? d?.loi_ten}>
          <span className={cn('contents', d && !d.chuaPhanLoai && CHU_CAP)}>
          <OSuaChon
            ma={t.ticket_code}
            truong="loại lỗi"
            value={d?.loi_code ?? null}
            // Ô hiện tên NGẮN (bỏ tiền tố máy — cột Máy đã có, CEO 30/11); danh sách chọn giữ tên đủ (hai máy có thể trùng câu).
            mucDangChon={d ? { gt: d.loi_code, nhan: d.loi_ten } : undefined}
            hienNhan={tenLoiNgan}
            chuaGiao="—"
            options={mucLoi(sua.dsLoi, t)}
            onLuu={(v) => luuLoi(t, v ?? CHUA_PHAN_LOAI)}
            // Lỗi chưa có → gõ rồi "＋ Thêm loại lỗi": vào danh mục CHỜ DUYỆT (CEO 27/11, phương án A).
            onTaoMoi={(q) => taoLoiMoi(t, q)}
          />
          </span>
          {d && sua.dsLoi.some((x) => x.code === d.loi_code && x.choDuyet) && (
            <span className="shrink-0 text-[12px] text-muted-foreground">chờ duyệt</span>
          )}
          <ThemDong t={t} />
        </span>
      )
    return (
      <span className="flex min-w-0 items-center gap-2 border-none border-current" title={dsDong(t) ?? d?.loi_ten}>
        <span className={cn('min-w-0 truncate', !d || d.chuaPhanLoai ? 'text-muted-foreground' : CHU_CAP)}>{d ? tenLoiNgan(d.loi_ten) : '—'}</span>
        <ThemDong t={t} />
      </span>
    )
  },
  // Bảo hành dạng CHỮ (một nhãn màu mỗi hàng là Trạng thái); hết BH chữ đỏ, chưa kích hoạt mờ, không serial "—".
  bh: (t) => (t.serial ? <span className="whitespace-nowrap"><ChuBaoHanh t={t} ngan /></span> : <span className="text-muted-foreground">—</span>),
  // md: option kiểu Notion (Ruling 2; Demo → mặc định nhóm); st: 3 trạng thái cũ — TrangThaiTicket.tsx.
  tt: (t, { sua, ttDs }) => (sua ? <OTrangThai t={t} ds={ttDs} /> : <ChipTT t={t} ds={ttDs} />),
  cs: (t, { sua }) =>
    sua ? (
      <OSuaNguoi
        gon
        ma={t.ticket_code}
        truong="người phụ trách"
        value={t.cs_phu_trach}
        mucDangChon={t.cs_phu_trach ? { gt: t.cs_phu_trach, nhan: t.cs_ten ?? '—' } : undefined}
        options={sua.nhanVien}
        onLuu={(v) => luuTicket(t.ticket_code, { cs_phu_trach: v })}
      />
    ) : (
      <NguoiPhuTrach ten={t.cs_ten} />
    ),
  loai: (t, { sua }) =>
    sua ? (
      <OSuaChon
        ma={t.ticket_code}
        truong="loại"
        value={t.ticket_type}
        chuaGiao="—"
        options={sua.loai}
        onLuu={(v) => (v ? luuTicket(t.ticket_code, { ticket_type: v }) : Promise.reject(new Error('Loại không được trống.')))}
      />
    ) : (
      <span className="block truncate">{t.ticket_type ?? '—'}</span>
    ),
  tinh: (t) => <span className="block truncate">{t.province ?? '—'}</span>,
  // Định dạng chọn ở menu tiêu đề cột ("Định dạng ngày", CEO 26/11), mặc định dd/MM.
  tao: (t, ng) => <span className="tabular-nums text-muted-foreground">{hienNgay(t.created_at, ng.kieuNgay('tao'))}</span>,
}

function DongBang({ t, hien, ng, menu }: { t: Dong; hien: CotBang[]; ng: NgCanhO; menu: ReactNode }) {
  const { daChon } = useDaChon()
  // Chuột phải vào dòng → menu thao tác của ticket (CEO 27/11 "thêm bảng action khi chuột phải vào một row") — ContextMenu
  // DS như `ListView menuDong`.
  return (
    <TableRow chon={daChon.includes(t.ticket_code)} menu={menu} tenMenu={`Thao tác ${t.ticket_code}`}>
      <OChonDong khoa={t.ticket_code} moTa={`ticket ${t.ticket_code}`} />
      {hien.map((c, i) => (
        <TableCell key={c.id} cot={c.id} phai={c.phai} ghim={laGhim(c, i)}>
          {O[c.id](t, ng)}
        </TableCell>
      ))}
      {/* Ô dưới cột "+" (ThemCot). */}
      <TableCell aria-hidden="true" />
    </TableRow>
  )
}


// ── Danh sách (điện thoại + dạng xem Danh sách) ────────────────────────────────────────────────────────────────────
// Mã ticket trong dòng tên = chữ phụ (520 13/18 --color-text-cot-phu) thay chữ mã 12 tertiary của `NutMoMa`.
const MA_CHU_PHU = '[&_[data-slot=list-view-ma]>span]:[font:var(--text-cot-phu)]'
const MA_MAU_PHU = '[&_[data-slot=list-view-ma]>span]:text-(--color-text-cot-phu)'

export const COT_DS: CotDanhSach<Dong>[] = [
  {
    id: 'ticket',
    ten: 'Ticket · khách',
    rong: 'minmax(0,2fr)',
    dienThoai: 'tren',
    chinh: true,
    // NGOẠI LỆ thứ tự của riêng ListView ticket: "MÃ · Tên khách" (CEO 26/11, xác nhận lại 30/11 "Mã trước như 26/11").
    // Bảng desktop vẫn Khách là cột đầu; vai chữ giữ luật: mã chữ phụ, tên khách chữ chính. Khẩn → MÃ đỏ.
    o: (t) => (
      <>
        <span className={cn('contents', MA_CHU_PHU, laKhan(t) ? '[&_span]:text-(--color-text-danger)' : MA_MAU_PHU)}>
          {laKhan(t) && <SrKhan />}
          <NutMoMa ma={t.ticket_code} luonHien />
        </span>
        <NutMoTen ten={tenKhach(t)} />
      </>
    ),
  },
  {
    id: 'may', ten: 'Máy · lỗi', rong: 'minmax(0,1.2fr)', anKhiHep: true, dienThoai: 'duoi',
    o: (t) => (
      <span className={cn('min-w-0 truncate', CHU_CAP)} title={mayLoi(t)}>
        {mayLoiNgan(t)}
      </span>
    ),
  },
  { id: 'bh', ten: 'Bảo hành', rong: '132px', dienThoai: 'trenPhai', o: (t) => <ChuBaoHanh t={t} /> },
  { id: 'cs', ten: 'Phụ trách', rong: '72px', anKhiHep: true, o: (t) => <NguoiPhuTrach ten={t.cs_ten} /> },
]

// ── Kanban theo khâu (L2) ───────────────────────────────────────────────────────────────────────────────────────────
const KHAU: CotKanban[] = [
  { id: 'moi', nhan: 'Mới', color: 'discovery' },
  { id: 'cho-hen', nhan: 'Chờ hẹn', color: 'warning' },
  { id: 'da-hen', nhan: 'Đã hẹn KTV', color: 'info' },
  { id: 'xong', nhan: 'Xong', color: 'success' },
]
// Khâu = SUY RA (không có trường DB) → chỉ xem, không kéo (kế hoạch bước 4). CEO 26/11 bỏ "Chờ vật tư" (không có dữ liệu).
const khauCua = (t: Dong) => (t.state === 'Done' ? 'xong' : !t.cs_phu_trach ? 'moi' : t.ky_thuat ? 'da-hen' : 'cho-hen')
/**
 * Nhóm cột Kanban (⚙ "Nhóm theo", URL `nhom`; mặc định Trạng thái không ghi). Twenty chỉ nhóm theo trường chọn / quan hệ
 * một — ở đây Trạng thái (kéo = đổi trạng thái), Phụ trách (kéo = giao lại), Khâu (suy ra, chỉ xem). Nhóm đang ẩn: URL `nhom_an` (id cột, phẩy), đổi nhóm theo thì bỏ.
 */
const NHOM_KB = [
  { giaTri: 'tt', nhan: 'Trạng thái' },
  { giaTri: 'cs', nhan: 'Phụ trách' },
  // CEO 27/11 "Kanban có setup được phân loại theo nhóm cột nào ko" — thêm Kỹ thuật + Loại; mỗi nhóm có cột "Chưa có".
  { giaTri: 'kt', nhan: 'Kỹ thuật' },
  { giaTri: 'loai', nhan: 'Loại' },
  { giaTri: 'khau', nhan: 'Khâu (chỉ xem)' },
] as const
type NhomKb = (typeof NHOM_KB)[number]['giaTri']
/** Cột "Chưa có" (Twenty "No Value") khi nhóm theo trường để trống được (Phụ trách, Kỹ thuật, Loại). */
const KHONG_GT = '__trong'

/** Thẻ Kanban dạng trường (Twenty): rỗng hiện tên trường mờ; một nhãn màu tối đa — ở đây 0 badge, ngoại lệ tô màu chữ. */
const truongThe = (d: Dong): TruongThe[] => [
  {
    id: 'may',
    icon: <Cube />,
    ten: 'Máy',
    giaTri: d.product_name && (
      <>
        {d.product_name}
        {d.source_serial && <span className="tabular-nums text-muted-foreground"> · {d.source_serial}</span>}
      </>
    ),
  },
  { id: 'loi', icon: <Wrench />, ten: 'Loại lỗi', giaTri: dongDau(d) && <span title={dongDau(d)!.loi_ten}>{tenLoiNgan(dongDau(d)!.loi_ten)}</span> },
  { id: 'bh', icon: <ShieldCheck />, ten: 'Bảo hành', giaTri: d.serial ? <ChuBaoHanh t={d} /> : null },
  { id: 'cs', icon: <User />, ten: 'Phụ trách', giaTri: d.cs_ten },
]

export function TicketF({
  rows: goc,
  tong,
  trang,
  soTrang,
  dsLoi,
  tuyChonLoc = {},
  tabRieng,
  quyenTabChung,
  quyenSua = false,
  nhanVien = [],
  mayKhach = {},
  trangThai,
  dau,
}: DuLieuTicket & { dau?: ReactNode }) {
  const spRo = useSearchParams()
  const sp = new URLSearchParams(spRo.toString())
  const dat = useDatUrl()
  const [sua, setSua] = useState<Record<string, Sua>>({})
  const [kbTam, setKbTam] = useState<Record<string, string | null>>({})
  // Kéo thẻ sang cột option nhóm Done khi còn lần lỗi chưa ghi xử lý → hộp đóng ticket; Huỷ → thẻ về cột cũ (AbortError).
  const { dong: dongTk, hop: hopDong } = useHopDong()
  const c = useCotBang(COT, { url: true })
  // Tách sẵn: luật react-hooks/refs coi cả `c` là ref nếu `c.refBang` gắn thẳng vào `ref=`.
  const { refBang } = c
  const caiDat = useRef<CaiDatRef>(null)
  // Dạng xem ở URL (`bo_cuc` = mục "Bố cục" của ⚙; mặc định Bảng không ghi) — chép link mở lại đúng dạng xem. CEO 26/11
  // "giữ 2 dạng": chỉ Bảng + Kanban cho chọn; `bo_cuc=danh-sach` cũ → Bảng. Danh sách (ListView) chỉ còn là cách hiện tự
  // động khi khung < RONG_BANG_TOI_THIEU (điện thoại).
  const dangXem: DangXem = XEM_F.find((x) => x === sp.get('bo_cuc')) ?? 'danh-sach'
  // `?bang=luoi` cũ = dạng Bảng.
  const luoi = dangXem === 'bang' || sp.get('bang') === 'luoi'
  const doiXem = (v: DangXem) => dat({ bo_cuc: v === 'danh-sach' ? null : v, bang: null }, true)

  // ── Lọc theo trường (bang/locTruong, URL = tham số mang tên trường): server lọc ở DB (searchTickets) — ở đây chỉ đọc
  // điều kiện để dựng chip. Sửa tại chỗ (chưa lưu) đè lên dòng server gửi.
  const dk = docTatCa(sp, TRUONG_F)
  const rows: Dong[] = goc.map((t) => {
    const s = sua[t.ticket_code]
    return s ? { ...t, ...s } : t
  })
  const ttCo = TT.filter((m) => tuyChonLoc.tt?.includes(m.gt))
  // md: Trạng thái chọn 2 tầng kiểu Notion (nhóm → option, màu option); st: 3 trạng thái có trong dữ liệu như cũ.
  const locTT = trangThai ? tuyChonLocTT(trangThai.ds, dk.find((d) => d.truong === 'tt')?.giaTri) : null
  const truongLoc: TruongLoc[] = TRUONG_F.map((x) => ({
    id: x.id,
    ten: x.ten,
    kieu: x.kieu,
    ...(x.id === 'tt' && locTT ? { nhom: locTT.nhom } : {}),
    tuyChon:
      x.id === 'tt'
        ? (locTT?.tuyChon ?? ttCo.map((m) => ({ giaTri: m.gt, nhan: m.nhan })))
        : x.id === 'loi'
          ? // Loại lỗi = mã danh mục lỗi (DB lọc theo mã), nhãn = tên lỗi.
            dsLoi.map((d) => ({ giaTri: d.code, nhan: d.ten }))
          : x.id === 'bh'
            ? BH_F.map((b) => ({ giaTri: b.gt, nhan: b.nhan }))
            : x.id === 'khan'
            ? [
                { giaTri: KHAN_CO, nhan: 'Có' },
                { giaTri: KHAN_KHONG, nhan: 'Không' },
              ]
            : tuyChonLoc[x.id]?.map((g) => ({ giaTri: g, nhan: x.id === 'cs' && g === CHUA_GIAO ? 'Chưa giao' : g })),
  }))
  const datLoc = (id: string, d: DieuKienLoc | null) => dat({ [id]: ghiDieuKien(d, TRUONG_F.find((x) => x.id === id)!.kieu) })
  // Menu tiêu đề cột → "Lọc…" mở pop lọc của đúng trường (đủ phép + "Tôi"); đã có chip → mở chip đó (học Twenty).
  const { nut: refNutLoc, mo: moLocTruong } = useMoLoc()

  // ── URL → sắp (`cot`/`chieu`, CHUAN-FILTER) ──
  const cotUrl = COT_SAP.includes(sp.get('cot') ?? '') ? sp.get('cot')! : null
  const sap: Sap | null = cotUrl ? { cot: cotUrl, tang: sp.get('chieu') !== 'desc' } : null
  const datSap = (s: Sap | null) => dat({ cot: s?.cot ?? null, chieu: s ? (s.tang ? 'asc' : 'desc') : null })
  const view = docViewF(sp.get('view'))
  // Server đã lọc theo tab + sắp (cột "Ngày tạo" ↔ created_at).
  const dong = rows

  // ── Kanban: nhóm theo + nhóm ẩn (URL) ──
  const docKb = (k: string) => (k in kbTam ? kbTam[k] : sp.get(k))
  const nhomTheo: NhomKb = NHOM_KB.find((x) => x.giaTri === docKb('nhom'))?.giaTri ?? 'tt'
  const nhomAn = (docKb('nhom_an') ?? '').split(',').filter(Boolean)
  // Trường người của nhóm: id + tên của ticket.
  const nguoiCua = (d: Dong) => (nhomTheo === 'kt' ? { id: d.ky_thuat, ten: d.ky_thuat_ten } : { id: d.cs_phu_trach, ten: d.cs_ten })
  const loaiCo = tuyChonLoc.loai ?? []
  const cotNhom: CotKanban[] =
    nhomTheo === 'khau'
      ? KHAU
      : nhomTheo === 'tt'
        ? // md: cột = option chưa ẩn (nhóm rồi thứ tự option); st: 3 trạng thái cũ.
          (trangThai ? mucTrangThai(trangThai.ds) : TT).map((m) => ({ id: m.gt, nhan: m.nhan, color: m.color }))
        : nhomTheo === 'loai'
          ? [
              ...loaiCo.map((g) => ({ id: g, nhan: g })),
              ...[...new Set(rows.map((d) => d.ticket_type).filter((g): g is string => !!g && !loaiCo.includes(g)))].map((g) => ({ id: g, nhan: g })),
              { id: KHONG_GT, nhan: 'Chưa có' },
            ]
          : // Nhân viên đang hoạt động + người đang mang ticket mà đã nghỉ (vẫn thấy thẻ của họ) + "Chưa có".
            [
              ...nhanVien.map((n) => ({ id: n.gt, nhan: n.nhan })),
              ...[
                ...new Map(
                  rows
                    .map(nguoiCua)
                    .filter((x) => x.id && !nhanVien.some((n) => n.gt === x.id))
                    .map((x) => [x.id!, x.ten ?? '—']),
                ).entries(),
              ].map(([id, nhan]) => ({ id, nhan })),
              { id: KHONG_GT, nhan: 'Chưa có' },
            ]
  const cotKb = cotNhom.filter((x) => !nhomAn.includes(x.id))
  const cotCuaThe = (d: Dong) =>
    nhomTheo === 'khau'
      ? khauCua(d)
      : nhomTheo === 'tt'
        ? (mucCuaTicket(d, trangThai?.ds)?.gt ?? d.state)
        : nhomTheo === 'loai'
          ? (d.ticket_type ?? KHONG_GT)
          : (nguoiCua(d).id ?? KHONG_GT)
  // Nhóm theo Trạng thái có cột "Đã huỷ"; Khâu / Phụ trách bỏ ticket huỷ (như trước). Thẻ ở nhóm ẩn không tính.
  const theKanban = rows.filter((d) => (nhomTheo === 'tt' || d.state !== 'Cancel') && cotKb.some((x) => x.id === cotCuaThe(d)))
  // `nhom` / `nhom_an` chỉ màn dùng: router.replace (gọi lại server) mất 3–5s ở dev (đo 26/11); history.replaceState đổi URL
  // nhưng useSearchParams không theo → giữ bản tạm trên màn (có hiệu lực ngay, như Twenty "lưu ngay") + ghi URL chạy nền.
  const datNgay = (sua: Record<string, string | null>) => {
    setKbTam((m) => ({ ...m, ...sua }))
    dat(sua, true)
  }
  const datNhomAn = (ds: string[]) => datNgay({ nhom_an: ds.length ? ds.join(',') : null })
  /**
   * Kéo thẻ / "Chuyển sang…" → lưu DB thật (updateTicket): Trạng thái = đổi trạng thái, Phụ trách = giao lại. Lạc quan:
   * thẻ sang cột mới ngay; lỗi → về cột cũ + KanbanBoard báo (Thử lại). Khâu suy ra → không kéo được.
   */
  const chuyenThe = async (id: string, cot: string) => {
    if (nhomTheo === 'khau') throw new Error('Khâu chỉ xem — kéo thẻ ở nhóm Trạng thái, Phụ trách, Kỹ thuật hoặc Loại')
    const gt = cot === KHONG_GT ? null : cot
    if (nhomTheo === 'loai' && !gt) throw new Error('Loại không được để trống')
    const ten = cotNhom.find((x) => x.id === cot && gt)?.nhan ?? null
    // md: cột Trạng thái = option → nhóm của option thành state (lạc quan), lưu doiTrangThai (vào Done qua kiểm xử lý).
    const keo = nhomTheo === 'tt' && trangThai ? keoTrangThai(id, cot, trangThai.ds, dongTk, rows.find((x) => x.ticket_code === id)?.state) : null
    const moi: Sua =
      keo
        ? keo.moi
        : nhomTheo === 'tt'
        ? { state: cot as Ticket['state'] }
        : nhomTheo === 'loai'
          ? { ticket_type: gt! }
          : nhomTheo === 'kt'
            ? { ky_thuat: gt, ky_thuat_ten: ten }
            : { cs_phu_trach: gt, cs_ten: ten }
    const bo = () =>
      setSua((m) => {
        const n = { ...m }
        delete n[id]
        return n
      })
    setSua((m) => ({ ...m, [id]: moi }))
    try {
      if (keo) await keo.luu()
      else await luuTicket(
        id,
        nhomTheo === 'tt'
          ? { state: moi.state }
          : nhomTheo === 'loai'
            ? { ticket_type: gt! }
            : nhomTheo === 'kt'
              ? { ky_thuat: gt }
              : { cs_phu_trach: gt },
      )
    } finally {
      bo()
    }
  }
  const xem = sp.get('xem')
  const nguon = dangXem === 'kanban' ? theKanban : dong
  const i = xem ? nguon.findIndex((t) => t.ticket_code === xem) : -1
  const t = i >= 0 ? nguon[i] : null
  // Tab của thẻ (`xem_tab`): như `nhom` — bản tạm trên màn có hiệu lực ngay, URL ghi chạy nền (router.replace chậm ở dev).
  // Đóng thẻ (✕, Esc, nút xem nhanh) → bỏ tab; lật / mở bản ghi khác → giữ tab.
  const [tabTam, setTabTam] = useState<TabXem | null>(null)
  // Gắn việc (Xem nhanh / thanh hàng loạt): ticket đang gắn; `lanViec` tăng → khối "Việc đã gắn" đọc lại.
  const [ganViec, setGanViec] = useState<Ticket[] | null>(null)
  const [lanViec, setLanViec] = useState(0)
  const mo = (ma: string | null) => {
    if (!ma) setTabTam(null)
    dat({ xem: ma, ...(ma ? {} : { xem_tab: null }) }, true)
  }
  // Bấm ticket (mã ở bảng, dòng ListView, thẻ Kanban) → mở THẲNG trang chi tiết (CEO 27/11 "click vào ticket sẽ mở ra màn
  // chi tiết luôn"). Đang bật thẻ Xem nhanh (nút ở thanh công cụ) thì bấm chỉ đổi bản ghi trong thẻ — README DataViewToolbar
  // "tắt → bấm bản ghi mở trang chi tiết". Ticket demo (không có trang chi tiết) vẫn mở Xem nhanh.
  const router = useRouter()
  const bam = (ma: string) => (xem || laDemo(ma) ? mo(ma) : router.push(`/ticket/${encodeURIComponent(ma)}`))
  const tabXem: TabXem = tabTam ?? TAB_XEM.find((x) => x === sp.get('xem_tab')) ?? 'tong'
  const doiTab = (v: TabXem) => {
    setTabTam(v)
    dat({ xem_tab: v === 'tong' ? null : v }, true)
  }

  // Lọc hiện ngay ở nhãn cột thành chip (tieu-de-cot) — KHÔNG còn hàng chip lọc phía trên (CEO 27/11 "Bỏ hết chip filter
  // cũ nhé. chốt bản filter hiện ở label"). Sửa/gỡ điều kiện qua menu tiêu đề cột hoặc nút Lọc.
  const thamSoLoc = TRUONG_F.map((x) => x.id)
  // Tab: 4 cố định (bộ lọc chọn sẵn) + tab tự tạo — tab tự tạo tự lưu bộ lọc đang xem (tab-ticket.tsx).
  const hangTab = useTabTicket({
    tabRieng,
    quyenTabChung,
    dieuKien: [
      ...(sp.get('q') ? [{ nhan: 'Tìm', giaTri: sp.get('q')! }] : []),
      ...dk.map((d) => {
        const x = truongLoc.find((y) => y.id === d.truong)!
        const n = nhanChip(d, x.ten, tenGiaTriLoc(x))
        return { nhan: n.truoc.replace(/:$/, ''), giaTri: n.giaTri }
      }),
    ],
  })

  /** Đổi máy ở ô: lạc quan Máy + Bảo hành (+ lỗi dòng đầu nếu không hợp máy mới); xong mà lỗi về Chưa phân loại → mở pop
   *  Loại lỗi của hàng để chọn tiếp (CEO 26/11 "mã máy thay đổi thì loại lỗi của cột lỗi trong hàng cũng thay đổi"). */
  const doiMay = async (t: Ticket, serial: string) => {
    const m = t.customer_id ? mayKhach[t.customer_id]?.find((x) => x.serial === serial) : undefined
    const ma = t.ticket_code
    if (m) {
      const d = dongDau(t)
      const veCpl = !!d && !d.chuaPhanLoai && !loiHopVoiMay(dsLoi.find((x) => x.code === d.loi_code) ?? { code: d.loi_code }, m.internal_code)
      const homNay = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)
      setSua((s) => ({
        ...s,
        [ma]: {
          serial,
          source_serial: serial,
          product_name: m.product_name,
          internal_code: m.internal_code,
          warranty_activated: m.warranty_activated,
          warranty_full_end: m.warranty_full_end,
          con_han_may: m.warranty_full_end ? m.warranty_full_end >= homNay : null,
          ...(d && {
            dong_may: [
              { ...d, serial, internal_code: m.internal_code, ...(veCpl && { loi_code: CHUA_PHAN_LOAI, loi_ten: 'Chưa phân loại', chuaPhanLoai: true }) },
              ...t.dong_may!.slice(1),
            ],
          }),
        },
      }))
    }
    // Ticket demo: chỉ đổi trên màn (giữ bản lạc quan), không gọi action — xem thử chọn máy khi DB local chưa có khách+máy.
    if (laDemo(ma)) return
    try {
      if (await luuMay(ma, serial))
        // Dữ liệu mới về rồi mới mở pop Loại lỗi của hàng (ô tìm tự focus).
        setTimeout(() => document.querySelector<HTMLElement>(`[aria-label="Sửa loại lỗi ${CSS.escape(ma)}"]`)?.click(), 300)
    } finally {
      setSua((s) => {
        const n = { ...s }
        delete n[ma]
        return n
      })
    }
  }
  // Ô sửa được (CEO 26/11 "Mở chọn giá trị" — học hành vi Twenty): Trạng thái, Phụ trách, Loại, Loại lỗi. Máy và Tỉnh/TP
  // chỉ đọc (Tỉnh/TP đọc từ KHÁCH; đổi máy cần đọc máy của khách + DB local chưa có ticket_may — báo phiên chính).
  const ng: NgCanhO = {
    mo: bam,
    kieuNgay: c.kieuNgay,
    sua: quyenSua
      ? { nhanVien, loai: mucLoai(tuyChonLoc.loai ?? []), dsLoi, mayKhach, doiMay }
      : null,
    ttDs: trangThai?.ds,
  }
  const duongDan = (ma: string) => `/ticket/${encodeURIComponent(ma)}`
  const menuDong = (d: Dong) => (
    <>
      {!laDemo(d.ticket_code) && (
        <ContextMenuItem onSelect={() => router.push(duongDan(d.ticket_code))}>
          <ArrowSquareOut aria-hidden="true" />
          Mở chi tiết
        </ContextMenuItem>
      )}
      <ContextMenuItem onSelect={() => mo(d.ticket_code)}>
        <SidebarSimple aria-hidden="true" />
        Xem nhanh
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => void saoChep(d.ticket_code)}>
        <Copy aria-hidden="true" />
        Sao chép mã ticket
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => void saoChep(location.origin + duongDan(d.ticket_code))}>
        <LinkSimple aria-hidden="true" />
        Sao chép đường dẫn
      </ContextMenuItem>
      {quyenSua && (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem onSelect={() => setGanViec([d])}>
            <UserPlus aria-hidden="true" />
            Giao việc…
          </ContextMenuItem>
        </>
      )}
    </>
  )
  const tongRong = RONG_O_CHON + c.tongRong + RONG_THEM_COT
  const [khungRef, rongKhung] = useRongKhung()
  const bang = (
    // `?bang=luoi`: bản thử bảng có viền cột, bo 24 (CEO 27/11) — mặc định giữ bảng dạng dòng.
    <TableWrap luoi={luoi}>
      <KeoCot cot={c.hien} doiCho={c.doiCho}>
        <Table ref={refBang} layout="fixed" cotChinh={c.chinh} style={{ minWidth: tongRong }}>
          {/* Cột cuối (dưới ô "+") ăn phần dư của khung. */}
          <ColCotBang hien={c.hien} doRong={c.doRong} choDo={c.choDo} />
          <TableHeader>
            <TableRow>
              <OChonTatCa nhan="ticket" />
              {c.hien.map((x, j) => (
                <TieuDeCot
                  key={x.id}
                  cot={x}
                  viTri={j}
                  menuPhai={j === c.hien.length - 1}
                  // Cột cuối vẫn co dãn được: cột "+" phía sau đỡ tay co (không thò qua mép phải bảng).
                  coDan={{ rong: c.doRong[x.id], onDoi: (px) => c.coDan(x.id, px) }}
                  menuCot={c.menuCot(x.id)}
                  ngay={c.ngayCot(x.id)}
                  sap={
                    x.kieu === 'sap'
                      ? {
                          chieu: sap?.cot === x.id ? (sap.tang ? 'tang' : 'giam') : null,
                          onDoi: (ch) => datSap(ch ? { cot: x.id, tang: ch === 'tang' } : null),
                        }
                      : undefined
                  }
                  moLoc={moLocCot(x.id, dk, truongLoc, moLocTruong)}
                />
              ))}
              <ThemCot cot={COT} an={c.an} onHien={c.themCot} onTuyChinh={() => caiDat.current?.mo('cot')} />
            </TableRow>
          </TableHeader>
          <TableBody>
            {dong.map((d) => (
              <DongBang key={d.ticket_code} t={d} hien={c.hien} ng={ng} menu={menuDong(d)} />
            ))}
          </TableBody>
        </Table>
      </KeoCot>
    </TableWrap>
  )
  const ds = (
    <ListView
      aria-label="Ticket CSKH"
      cot={COT_DS}
      dong={dong}
      khoa={(d) => d.ticket_code}
      onMo={(d) => bam(d.ticket_code)}
      dangMo={xem}
      moKhi="ten"
      menuDong={menuDong}
    />
  )

  return (
    <XemNhanh
      coDinh
      the={
        t &&
        theXemNhanhF({
          t,
          rows,
          nhanVien,
          loai: mucLoai(tuyChonLoc.loai ?? []),
          luu: quyenSua ? (patch) => luuTicket(t.ticket_code, patch) : null,
          lanViec,
          moGanViec: () => setGanViec([t]),
          tab: tabXem,
          onTab: doiTab,
          moDuoc: (ma) => nguon.some((x) => x.ticket_code === ma),
          onMo: mo,
          ttDs: trangThai?.ds,
        })
      }
      onDong={() => mo(null)}
      onTruoc={i > 0 ? () => mo(nguon[i - 1].ticket_code) : undefined}
      onSau={i >= 0 && i < nguon.length - 1 ? () => mo(nguon[i + 1].ticket_code) : undefined}
    >
      <TrangDuLieu>
        {dau}
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM, ...(luoi ? { phanTrang_khung: phanTrangLuoi } : {}) }} thanhHangLoat="surface" tenCot={TEN_COT} nghiaSapXep={NGHIA}>
          <DataViewToolbar
            tieuDe="Ticket CSKH"
            timKiem={
              <Suspense>
                <OTimKiem placeholder="Mã ticket, serial, khách, SĐT…" aria-label="Tìm ticket" />
              </Suspense>
            }
            nutChinh={<NutTaoTicket />}
            // Hàng tab (Tất cả · Khẩn · Đã xong…) giữ ở MỌI dạng xem, kể cả Kanban (CEO 27/11).
            tabs={hangTab.tabs}
            loc={
              // "Xoá bộ lọc" xoá mọi điều kiện lọc trường (giữ tìm, sắp, cột).
              <NutLoc
                ref={refNutLoc}
                truong={truongLoc}
                dieuKien={dk}
                onDoi={datLoc}
                onXoaHet={() => dat(Object.fromEntries(thamSoLoc.map((k) => [k, null])))}
                coCot={(id) =>
                  dangXem !== 'kanban' && dangXem !== 'gon' && dong.length > 0 &&
                  (rongKhung === null || rongKhung >= RONG_BANG_TOI_THIEU) &&
                  c.hien.some((x) => x.id === id)
                }
              />
            }
            caiDat={
              <CaiDatHienThi
                ref={caiDat}
                dangXem={dangXem}
                onDoiXem={doiXem}
                dangXemCo={XEM_F}
                cot={c.thuTu.map((id) => COT.find((x) => x.id === id)!)}
                onDoiChoCot={c.doiCho}
                cotAn={c.an}
                onCotAn={(an) => COT.forEach((x) => c.anHien(x.id, !an.includes(x.id)))}
                sapXep={sap ?? undefined}
                onSapXep={datSap}
                nhom={{
                  kanban: true,
                  tuyChon: [...NHOM_KB],
                  giaTri: nhomTheo,
                  onDoi: (v) => datNgay({ nhom: v === 'tt' ? null : v, nhom_an: null }),
                }}
                nhomAn={{
                  ds: cotNhom.filter((x) => nhomAn.includes(x.id)).map((x) => ({ giaTri: x.id, nhan: x.nhan })),
                  onHien: (id) => datNhomAn(nhomAn.filter((x) => x !== id)),
                }}
              />
            }
            dangXem={dangXem}
            onDoiXem={doiXem}
            dangXemCo={XEM_F}
            xemNhanh={t != null}
            onXemNhanh={(bat) => mo(bat ? (nguon[0]?.ticket_code ?? null) : null)}
          />
          <KhungChon
            khoaTrang={dong.map((d) => d.ticket_code)}
            tong={dong.length}
            bat={dangXem !== 'kanban'}
            thamSo={{
              view,
              q: sp.get('q') ?? '',
              ...Object.fromEntries(thamSoLoc.map((k) => [k, sp.get(k) ?? ''])),
              cot: cotUrl ?? '',
              chieu: sp.get('chieu') ?? '',
            }}
          >
            {hopDong}
            {dangXem === 'kanban' ? (
              <KanbanBoard
                cot={cotKb}
                the={theKanban.map((d) => ({
                  id: d.ticket_code,
                  cot: cotCuaThe(d),
                  ten: `${d.ticket_code} · ${tenKhach(d)}`,
                  noiDung: (
                    <NoiDungTheTruong
                      dau={
                        // Mã rồi tên khách (CEO 26/11 "đổi lại ticket ở đầu"); khẩn → MÃ đỏ như ô bảng.
                        <>
                          <span className={cn('shrink-0', laKhan(d) && CHU_DO)}>
                            {laKhan(d) && <SrKhan />}
                            {d.ticket_code}
                          </span>
                          <span title={tenKhach(d)} className="min-w-0 truncate font-normal text-muted-foreground">
                            {tenKhach(d)}
                          </span>
                        </>
                      }
                      truong={truongThe(d)}
                    />
                  ),
                }))}
                onChuyen={chuyenThe}
                onMo={(ma) => bam(ma)}
                menuCot={{
                  them: { nhan: 'Thêm ticket', onThem: chuaLuu },
                  onAn: (c) => datNhomAn([...nhomAn, c.id]),
                }}
              />
            ) : !dong.length ? (
              <EmptyState size="sm" kieu="loc" tieuDe="Không có ticket nào trong view này" moTa="Thử view khác hoặc bỏ bớt từ khoá, điều kiện lọc." />
            ) : (
              // Bảng là dạng xem chính; hết chỗ thì CUỘN NGANG (Twenty) — không đổi sang ListView khi vừa thêm/giãn cột
              // (cột vừa thêm biến mất, mất focus: đo 26/11). Chỉ vùng chứa < 640 (điện thoại) mới dùng ListView 1–2 dòng.
              // Đo bằng ResizeObserver; mốc container cố định 952 cũ giấu Bảng ở 1440 (vùng 927).
              <div ref={khungRef} className="border-none border-current">
                {dangXem !== 'gon' && (rongKhung === null || rongKhung >= RONG_BANG_TOI_THIEU) ? bang : ds}
              </div>
            )}
            <ThanhDaChon nhan="ticket">
              {quyenSua && <NutGanViecHangLoat rows={dong} onMo={setGanViec} />}
              <Button variant="ghost" size="sm" onClick={chuaLuu}>
                <UserPlus aria-hidden="true" />
                Giao cho…
              </Button>
              <Button variant="ghost" size="sm" onClick={chuaLuu}>
                <ArrowsClockwise aria-hidden="true" />
                Đổi trạng thái
              </Button>
              <Button variant="ghost" size="sm" onClick={chuaLuu}>
                <CalendarPlus aria-hidden="true" />
                Hẹn KTV
              </Button>
            </ThanhDaChon>
          </KhungChon>
          <Suspense>
            <PhanTrang trang={trang} soTrang={soTrang} tong={tong} nhan="ticket" luonHien />
          </Suspense>
        </CauHinhBangDs>
      </TrangDuLieu>
      {ganViec && (
        <HopGanViec
          key={ganViec.map((x) => x.ticket_code).join()}
          ds={ganViec}
          nhanVien={nhanVien}
          open
          onOpenChange={(o) => !o && setGanViec(null)}
          onXong={() => setLanViec((n) => n + 1)}
        />
      )}
    </XemNhanh>
  )
}
