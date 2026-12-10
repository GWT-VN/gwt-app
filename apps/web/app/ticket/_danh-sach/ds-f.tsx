'use client'

// Danh sách ticket F — màn thật /ticket (docs/rework/2026-11-26-ticket-f-dung-that.md; gốc: PA F
// docs/rework/2026-11-25-nghien-cuu-cskh-ho-so-may.md mục 4b).
// L1 Bảng + thẻ Xem nhanh (bố cục Twenty, xem-nhanh-f.tsx) · L3 tab view có số đếm · L2 Kanban là dạng xem phụ.
// Dữ liệu: server (page.tsx → searchTickets) đã lọc theo tab + trường + tìm, sắp, cắt trang; số tab đếm ở DB.
// Sửa tại chỗ (Xem nhanh, kéo thẻ, hàng loạt) CHƯA nối mutation — chỉ đổi state trên màn (bước 4 của kế hoạch).
import { useCheDoXemNhanh } from '@/components/ui/use-xem-nhanh'
import { ghiDsVuaMo } from '@/components/khung/DuongVe'
import { Suspense, useRef, useState, type ReactNode } from 'react'
import { thongBao } from '@/components/ui/sonner'
import { useTheTaoTicket } from '@/components/ticket/TaoTicketPanel'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ArrowSquareOut,
  ArrowsClockwise,
  CalendarPlus,
  Copy,
  SidebarSimple,
  LinkSimple,
  UserPlus,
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
import { tenLoiNgan } from '@/lib/may/ten-ngan'
import type { MayKhach } from '@/app/ticket/loi-actions'
import { KanbanBoard, NoiDungTheTruong, type CotKanban, type TruongThe } from '@/components/ui/kanban-board'
import { ListView, NutMoMa, NutMoTen, type CotDanhSach } from '@/components/ui/list-view'
import { cotDanhSachTu, giaTri, truong, truongTheTu, type VeO } from '@/components/ui/truong-man'
import { ContextMenuItem, ContextMenuSeparator } from '@/components/ui/context-menu'
import { Table, TableBody, TableCell, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { CHON_BANG_GHIM, phanTrangLuoi } from '@/components/ui/table-styles'
import { ColCotBang, KeoCot, TieuDeCot } from '@/components/ui/tieu-de-cot'
import { ThemCot } from '@/components/ui/them-cot'
import { laGhim, RONG_O_CHON, RONG_THEM_COT, useCotBang, type CotBang } from '@/components/ui/use-cot-bang'
import { XemNhanh } from '@/components/ui/xem-nhanh'
import { cn } from '@/lib/utils'
import { docTatCa, ghiDieuKien, nhanChip, type DieuKienLoc } from '@/bang/locTruong'
import { moLocCot, NutLoc, tenGiaTriLoc, useMoLoc, type TruongLoc } from '@/components/ui/bo-loc-truong'
import { hienNgay, type KieuNgay } from '@/lib/dinh-dang-ngay'
import { chuaLuu, laDemo, mucLoai, NutTaoTicket, tenKhach, useDatUrl, type DuLieuTicket } from './chung'
import { HopGanViec } from './the-tab'
import {
  BH_F,
  CHU_DO,
  CHUA_GIAO,
  ChuBaoHanh,
  COT_F,
  docViewF,
  dongDau,
  KHAN_CO,
  KHAN_KHONG,
  loiHopVoiMay,
  maCuaMay,
  maMayDong,
  maMayNgan,
  SO_TRUONG_F,
  soDongThem,
  TRUONG_F,
} from './truong-f'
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

// Chữ đỏ ngoại lệ + Bảo hành dạng chữ sống cạnh sổ trường (truong-f.tsx) — re-export cho bên gọi cũ.
export { CHU_DO, ChuBaoHanh }

/** Khẩn (đang mở) = CHỮ tên/tiêu đề màu đỏ — CEO 26/11: "bỏ dấu chấm than đỏ ở đầu tên, cho hiện chữ tiêu đề màu đỏ là
 *  được". Không truyền nghĩa chỉ bằng màu: kèm `<SrKhan />` trước tên cho trình đọc màn hình. */
export const laKhan = (t: Ticket) => t.khan && t.state === 'Open'
export function SrKhan() {
  return <span className="sr-only">Khẩn: </span>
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
  ) : null // ô trống không "—" (CEO 02/12, nhắc lại 03/12)
}

/** Mục pop Loại lỗi: lỗi còn dùng (không "ngưng") của máy cùng hàng + "Chưa phân loại" (luôn có). */
export function mucLoi(ds: DuLieuTicket['dsLoi'], t: Ticket): MucChon[] {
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
 * sách ở title của ô (`du` của sổ) + sr-only ở đây cho trình đọc màn hình.
 */
function ThemDong({ t }: { t: Ticket }) {
  const khac = soDongThem(t) ? t.dong_may!.slice(1).map((d) => d.nhan) : []
  return khac.length ? <span className="sr-only">, thêm {khac.join(' · ')}</span> : null
}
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
const XEM_F = ['danh-sach', 'gon', 'tron', 'bang', 'kanban'] as const satisfies readonly DangXem[]


// ── Bảng (L1) ───────────────────────────────────────────────────────────────────────────────────────────────────────
// Cột theo DS (`CotBang`, useCotBang): thứ tự / độ rộng / ẩn ghi lên URL (`cot_thu_tu`, `cot_rong`, `cot_an`). Cột đầu
// "Ticket · khách" khoá (không kéo, không ẩn) nhưng co dãn được như mọi cột; phần dư của khung do cột "+" cuối ăn
// (`ColCotBang`, học Twenty) — kéo tay co cột nào chỉ cột đó đổi.
// Mã gộp vào ô khách (như ListView), badge bảo hành gộp đầu ô máy ("dải máy").
// Độ rộng KHÔNG gõ tay (CEO 26/11 "chiều rộng cột = chiều dài content dài nhất để tránh bị cắt thông tin"): mọi cột tự
// vừa tiêu đề + ô dài nhất của trang đang xem (`useCotBang` đo, `refBang`); cột chữ tự do có trần `rongToiDa` để một giá
// trị cực dài không kéo cột rộng vô lý — quá trần mới cắt (ô có title). Tổng vượt khung → bảng cuộn ngang.
// Cột = sổ trường (truong-f.tsx `SO_TRUONG_F`): CEO 08/12 Mã (khoá, ghim) · Loại lỗi (CHÍNH) · Khách · Máy…
export const COT: CotBang[] = COT_F
// Cột sắp (kieu 'sap') + tên + nghĩa sắp của thanh sắp xếp: sinh từ sổ (không khai lại).
const COT_SAP_SO = COT.flatMap((c) => (c.kieu === 'sap' ? [c] : []))
const COT_SAP = COT_SAP_SO.map((c) => c.id)
const TEN_COT = Object.fromEntries(COT_SAP_SO.map((c) => [c.id, c.ten]))
const NGHIA = Object.fromEntries(
  COT_SAP_SO.map((c) => [c.id, { asc: c.nghia.tang.toLocaleLowerCase('vi'), desc: c.nghia.giam.toLocaleLowerCase('vi') }]),
)
type Sap = { cot: string; tang: boolean }
/** Ngày hôm nay giờ VN (yyyy-mm-dd). Hàm ngoài component: `doiMay` đi qua theXemNhanhF (gọi lúc render) nên lint React
 *  (purity) chặn `Date.now()` viết thẳng trong thân nó — dù chỉ chạy khi người dùng đổi máy. */
const homNayVN = () => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)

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
    /** Mã ticket vừa đổi máy Ở BẢNG: ô Loại lỗi của hàng đó tạm thành ô chọn lỗi (pop tự mở), đóng pop → về nút mở ticket. */
    chonLoi: string | null
    xongChonLoi: () => void
    /** Chọn lỗi ở ô bảng: lạc quan tên lỗi của hàng rồi lưu. */
    doiLoi: (t: Ticket, loiCode: string) => Promise<void>
  } | null
  /** CSKH_NGUON=md: option trạng thái kiểu Notion (ô hiện option của `Ticket.trang_thai`). Không có → 3 trạng thái cũ (TT). */
  ttDs?: OptionTT[]
}

const F = (id: string) => truong(SO_TRUONG_F, id)
// ponytail: tên lỗi vừa "＋ Thêm" ở ô bảng (chưa có trong dsLoi tới lần tải sau) — chỉ để hiện tên lạc quan, không xoá.
const tenLoiMoi = new Map<string, string>()

/** Ô Bảng vẽ riêng (nút mở, ô sửa tại chỗ, avatar) theo id trường; trường không có ở đây → `giaTri` của sổ (trống → để trống, không "—").
 *  Chữ hiện (mã máy ngắn, tên lỗi bỏ tiền tố…) vẫn đọc `hien` / `du` của sổ. */
const O: Partial<Record<string, (t: Dong, ng: NgCanhO) => React.ReactNode>> = {
  // CEO 26/11 "Tách cột mã ticket ra riêng cho dễ xem": ô Khách chỉ tên (nút mở Xem nhanh; khẩn = chữ đỏ, kể cả lúc
  // rê/focus) — mã ở cột "Mã ticket" riêng.
  // Mã = nút mở Xem nhanh, chữ MỜ (CEO 27/11 "cho mờ mã ticket xuống" — như mã việc ở Work); khẩn đang mở → MÃ chữ đỏ
  // (kể cả lúc rê/focus) + sr-only.
  ma: (t, { mo }) => (
    <NutMoTen
      ngu={laKhan(t) ? 'Khẩn:' : undefined}
      className={cn('block max-w-full tabular-nums', laKhan(t) ? CHU_DO : 'text-muted-foreground')}
      onClick={() => mo(t.ticket_code)}
    >
      {F('ma').hien(t)}
    </NutMoTen>
  ),
  // Bấm tên khách = mở ticket như bấm mã (CEO 27/11 "Cho phép ấn vào ticket hoặc tên khách để vào ticket").
  // Ticket khẩn (đang mở): badge "Khẩn" (Badge DS soft danger) ngay sau tên khách (CEO 27/11).
  khach: (t, { mo }) => (
    <span className="flex min-w-0 items-center gap-2 border-none border-current">
      <NutMoTen ten={tenKhach(t)} title={tenKhach(t)} className="block text-left" onClick={() => mo(t.ticket_code)} />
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
      <span className="flex min-w-0 items-center gap-2 border-none border-current" title={F('may').du?.(t)}>
        {sua && ds?.length ? (
          <span className={cn('contents', CHU_CAP)}>
            <OSuaChon
              ma={t.ticket_code}
              truong="máy"
              value={dangChon}
              mucDangChon={dangChon ? { gt: dangChon, nhan: maMayDong(t) } : undefined}
              them="máy"
              options={ds.map((m) => ({ gt: m.serial, nhan: maMayNgan(m), phu: m.serial, anMa: true }))}
              onLuu={(v) => (v ? sua.doiMay(t, v) : Promise.reject(new Error('Chọn một máy.')))}
            />
          </span>
        ) : (
          giaTri(F('may'), t, cn('min-w-0 truncate', CHU_CAP))
        )}
        <ThemDong t={t} />
      </span>
    )
  },
  // Loại lỗi = cột CHÍNH (tên ticket): bấm tên lỗi = mở ticket như bấm mã (CEO 08/12 "bấm vào loại lỗi là ra ticket lỗi");
  // chữ CHÍNH, không mờ (CEO 08/12 "thông tin quan trọng luôn cho đậm"); chưa phân loại = chữ mờ. Sửa / tạo lỗi: bấm tiêu đề
  // Xem nhanh (xem-nhanh-f.tsx `TieuDeLoi`). Chỉ TÊN lỗi, không lặp mã máy (CEO 26/11).
  loi: (t, { mo, sua }) => {
    const d = dongDau(t)
    const ten = F('loi').hien(t)
    // Vừa đổi máy ở ô Máy cùng hàng (CEO 08/12 "đổi máy ở… table thì phần chọn lỗi lại đi nhảy vào side view") → ô chọn lỗi
    // ngay tại hàng; pop đóng (chọn xong / Esc / bấm ngoài) → về nút mở ticket như cũ.
    if (sua?.chonLoi === t.ticket_code)
      return (
        <OSuaChon
          ma={t.ticket_code}
          truong="loại lỗi"
          value={d?.loi_code ?? null}
          mucDangChon={d?.loi_code ? { gt: d.loi_code, nhan: d.loi_ten ?? d.loi_code } : undefined}
          hienNhan={tenLoiNgan}
          chuaGiao="Chưa phân loại"
          options={mucLoi(sua.dsLoi, t)}
          onLuu={(v) => sua.doiLoi(t, v ?? CHUA_PHAN_LOAI)}
          onTaoMoi={async (q) => {
            const m = await taoLoiMoi(t, q)
            tenLoiMoi.set(m.gt, m.nhan)
            return m
          }}
          onMoDoi={(v) => !v && sua.xongChonLoi()}
        />
      )
    return (
      <span className="flex min-w-0 items-center gap-2 border-none border-current">
        {ten && (
          <NutMoTen
            ten={String(ten)}
            title={F('loi').du?.(t) ?? String(ten)}
            className={cn('block text-left', d?.chuaPhanLoai && 'text-muted-foreground')}
            onClick={() => mo(t.ticket_code)}
          />
        )}
        {d && sua?.dsLoi.some((x) => x.code === d.loi_code && x.choDuyet) && (
          <span className="shrink-0 text-[12px] text-muted-foreground">chờ duyệt</span>
        )}
        <ThemDong t={t} />
      </span>
    )
  },
  // Bảo hành dạng CHỮ (một nhãn màu mỗi hàng là Trạng thái); hết BH chữ đỏ, chưa kích hoạt mờ, không serial → trống.
  bh: (t) => (t.serial ? <span className="whitespace-nowrap"><ChuBaoHanh t={t} ngan /></span> : null),
  // md: option kiểu Notion (Ruling 2; Demo → mặc định nhóm); st: 3 trạng thái cũ — TrangThaiTicket.tsx.
  tt: (t, { sua, ttDs }) => (sua ? <OTrangThai t={t} ds={ttDs} /> : <ChipTT t={t} ds={ttDs} />),
  cs: (t, { sua }) =>
    sua ? (
      <OSuaNguoi
        gon
        ma={t.ticket_code}
        truong="người phụ trách"
        them="người phụ trách"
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
        them="loại"
        options={sua.loai}
        onLuu={(v) => (v ? luuTicket(t.ticket_code, { ticket_type: v }) : Promise.reject(new Error('Loại không được trống.')))}
      />
    ) : (
      <span className="block truncate">{t.ticket_type}</span>
    ),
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
          {O[c.id]?.(t, ng) ?? giaTri(F(c.id), t, 'block truncate')}
        </TableCell>
      ))}
      {/* Ô dưới cột "+" (ThemCot). */}
      <TableCell aria-hidden="true" />
    </TableRow>
  )
}


// ── Danh sách (điện thoại + dạng xem Danh sách) ────────────────────────────────────────────────────────────────────
// Cột = sổ trường (`ds` của từng trường): dòng tên "MÃ · Tên khách" (gop khai trong sổ), "Máy · lỗi" ngắn một dòng (noi),
// Bảo hành chữ, Phụ trách avatar. Vai chữ theo sổ: mã là trường phụ → chữ phụ (`NutMoMa phu`); khẩn → MÃ đỏ.
const O_DS: Partial<Record<string, VeO<Dong>>> = {
  ma: (t, f) => (
    <span className={cn('contents', laKhan(t) && '[&_span]:text-(--color-text-danger)')}>
      {laKhan(t) && <SrKhan />}
      <NutMoMa ma={String(f.hien(t))} luonHien phu={f.vai !== 'chinh'} />
    </span>
  ),
  khach: (t) => <NutMoTen ten={tenKhach(t)} />,
  cs: (t) => <NguoiPhuTrach ten={t.cs_ten} />,
}
export const COT_DS: CotDanhSach<Dong>[] = cotDanhSachTu(SO_TRUONG_F, O_DS)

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
  { giaTri: 'tt', nhan: F('tt').ten },
  { giaTri: 'cs', nhan: F('cs').ten },
  // CEO 27/11 "Kanban có setup được phân loại theo nhóm cột nào ko" — thêm Kỹ thuật + Loại; mỗi nhóm có cột "Chưa có".
  { giaTri: 'kt', nhan: 'Kỹ thuật' },
  { giaTri: 'loai', nhan: F('loai').ten },
  { giaTri: 'khau', nhan: 'Khâu (chỉ xem)' },
] as const
type NhomKb = (typeof NHOM_KB)[number]['giaTri']
/** Cột "Chưa có" (Twenty "No Value") khi nhóm theo trường để trống được (Phụ trách, Kỹ thuật, Loại). */
const KHONG_GT = '__trong'

/** Thẻ Kanban dạng trường (Twenty): trường `the` của sổ (mã máy ngắn, lỗi bỏ tiền tố, tên đủ ở title); rỗng hiện tên
 *  trường mờ; một nhãn màu tối đa — ở đây 0 badge, ngoại lệ tô màu chữ. */
const truongThe = (d: Dong): TruongThe[] => truongTheTu(SO_TRUONG_F, d)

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
}: DuLieuTicket) {
  const spRo = useSearchParams()
  const sp = new URLSearchParams(spRo.toString())
  const dat = useDatUrl()
  const [sua, setSua] = useState<Record<string, Sua>>({})
  const [chonLoi, setChonLoi] = useState<string | null>(null)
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
  const luoi = dangXem === 'bang'
  const doiXem = (v: DangXem) => dat({ bo_cuc: v === 'danh-sach' ? null : v }, true)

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
  const chuyenThe = async (id: string, cot: string, _lyDo?: string, hoanTac?: boolean) => {
    if (nhomTheo === 'khau') throw new Error('Khâu chỉ xem — kéo thẻ ở nhóm Trạng thái, Phụ trách, Kỹ thuật hoặc Loại')
    const gt = cot === KHONG_GT ? null : cot
    if (nhomTheo === 'loai' && !gt) throw new Error('Loại không được để trống')
    const ten = cotNhom.find((x) => x.id === cot && gt)?.nhan ?? null
    // md: cột Trạng thái = option → nhóm của option thành state (lạc quan), lưu doiTrangThai (vào Done qua kiểm xử lý).
    const keo = nhomTheo === 'tt' && trangThai ? keoTrangThai(id, cot, trangThai.ds, dongTk, rows.find((x) => x.ticket_code === id)?.state, hoanTac) : null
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
  // Gắn việc (thanh hàng loạt): ticket đang gắn.
  const [ganViec, setGanViec] = useState<Ticket[] | null>(null)
  const mo = (ma: string | null) => {
    if (!ma) setTabTam(null)
    dat({ xem: ma, ...(ma ? {} : { xem_tab: null }) }, true)
  }
  // Bấm ticket (mã ở bảng, dòng ListView, thẻ Kanban) → mở thẻ Xem nhanh NGAY trên bảng (CEO 07/12 "hiển thị luôn ở bên
  // ngoài được" — thay luật 27/11 mở thẳng trang chi tiết). Trang đầy đủ: nút ⤢ trong thẻ hoặc menu chuột phải "Mở trang".
  const router = useRouter()
  // Công tắc Xem nhanh (CEO 08/12, chung mọi bảng — use-xem-nhanh): tắt (mặc định) → bấm ticket sang trang chi tiết; bật → panel.
  const [cheDo, datCheDo] = useCheDoXemNhanh()
  // Tắt: ghi các ticket đang hiện làm "danh sách vừa mở" (cột bên lề trang chi tiết ticket — như bảng khách).
  // Panel Tạo ticket (CEO 09/12, khuôn panel Chỉnh sửa khách): phủ bên phải, ⤢ toàn trang; ô khách để trống.
  const [moTao, setMoTao] = useState(false)
  const theTao = useTheTaoTicket({
    mo: moTao,
    dong: () => setMoTao(false),
    ve: { nhan: 'Ticket', href: '/ticket' },
    onTao: (ma) => {
      setMoTao(false)
      thongBao.xong(`Đã tạo ${ma}`)
      router.refresh()
      bam(ma)
    },
  })
  const bam = (ma: string) => {
    if (cheDo) return mo(ma)
    // Mục lục trang chi tiết: chỉ tên khách, không mã ticket (CEO 10/12); khách trống tên mới dùng mã.
    ghiDsVuaMo(nguon.map((x) => ({ href: duongDan(x.ticket_code), ten: tenKhach(x) || x.ticket_code })))
    router.push(duongDan(ma))
  }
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

  /** Đổi máy ở ô: lạc quan Máy + Bảo hành (+ lỗi dòng đầu nếu không hợp máy mới); xong → LUÔN mở pop Loại lỗi để chọn tiếp
   *  (CEO 26/11 "mã máy thay đổi thì loại lỗi… cũng thay đổi"; 08/12 "đổi tên máy thì sẽ hiện thêm dropdown mã lỗi để chọn.
   *  nếu ko có thì… bấm thêm" — pop có ô tìm + "＋ Thêm loại lỗi"). Mở ĐÚNG chỗ vừa đổi: `xem` = tiêu đề panel Xem nhanh,
   *  còn lại = ô Loại lỗi của hàng (CEO 08/12 "đổi máy ở… table thì phần chọn lỗi lại đi nhảy vào side view"). */
  const doiMay = async (t: Ticket, serial: string, noi: 'bang' | 'xem' = 'bang') => {
    const m = t.customer_id ? mayKhach[t.customer_id]?.find((x) => x.serial === serial) : undefined
    const ma = t.ticket_code
    if (m) {
      const d = dongDau(t)
      const veCpl = !!d && !d.chuaPhanLoai && !loiHopVoiMay(dsLoi.find((x) => x.code === d.loi_code) ?? { code: d.loi_code }, m.internal_code)
      const homNay = homNayVN()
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
    // Dữ liệu mới về rồi mới mở pop Loại lỗi (ô tìm tự focus); 300ms = chờ pop Máy đóng hẳn, không giành focus của nhau.
    const moLoi = () => {
      if (noi === 'bang') setChonLoi(ma)
      setTimeout(() => {
        const o = [...document.querySelectorAll<HTMLElement>(`[aria-label="Sửa loại lỗi ${CSS.escape(ma)}"]`)]
        o.find((x) => !!x.closest('[data-slot="xem-nhanh"]') === (noi === 'xem'))?.click()
      }, 300)
    }
    // Ticket demo: chỉ đổi trên màn (giữ bản lạc quan), không gọi action — xem thử chọn máy khi DB local chưa có khách+máy.
    if (laDemo(ma)) {
      moLoi()
      return
    }
    try {
      await luuMay(ma, serial)
      moLoi()
    } finally {
      setSua((s) => {
        const n = { ...s }
        delete n[ma]
        return n
      })
    }
  }
  const doiLoi = async (t: Ticket, loiCode: string) => {
    const ma = t.ticket_code
    const d = dongDau(t)
    if (d) {
      const ten = loiCode === CHUA_PHAN_LOAI ? 'Chưa phân loại' : (dsLoi.find((x) => x.code === loiCode)?.ten ?? tenLoiMoi.get(loiCode) ?? loiCode)
      setSua((s) => ({
        ...s,
        [ma]: { dong_may: [{ ...d, loi_code: loiCode, loi_ten: ten, chuaPhanLoai: loiCode === CHUA_PHAN_LOAI }, ...t.dong_may!.slice(1)] },
      }))
    }
    try {
      await luuLoi(t, loiCode)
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
      ? { nhanVien, loai: mucLoai(tuyChonLoc.loai ?? []), dsLoi, mayKhach, doiMay, chonLoi, xongChonLoi: () => setChonLoi(null), doiLoi }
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
    // Dạng Bảng (`bo_cuc=bang`): bảng có viền cột, bo 24 (CEO 27/11) — mặc định giữ bảng dạng dòng.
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
      chon={{ moTa: (d) => `ticket ${d.ticket_code}`, nhan: 'ticket' }}
      dong={dong}
      khoa={(d) => d.ticket_code}
      onMo={(d) => bam(d.ticket_code)}
      dangMo={xem}
      moKhi="ten"
      menuDong={menuDong}
      tron={dangXem === 'tron'}
    />
  )

  return (
    <XemNhanh
      coDinh
      phu={!!theTao}
      the={
        theTao ??
        (t &&
        theXemNhanhF({
          t,
          rows,
          nhanVien,
          loai: mucLoai(tuyChonLoc.loai ?? []),
          luu: quyenSua ? (patch) => luuTicket(t.ticket_code, patch) : null,
          tab: tabXem,
          onTab: doiTab,
          moDuoc: (ma) => nguon.some((x) => x.ticket_code === ma),
          onMo: mo,
          ttDs: trangThai?.ds,
          // Thuộc tính ở Xem nhanh xếp theo đúng thứ tự cột bảng đang xem (CEO 07/12).
          thuTuCot: c.thuTu,
          anCot: c.an,
          // Ẩn/hiện + kéo đổi chỗ ở panel = đổi cột bảng (cùng đường với ⚙ Cột hiển thị).
          quanLyCot: { onAn: (an) => COT.forEach((x) => c.anHien(x.id, !an.includes(x.id))), onDoiCho: c.doiCho },
          // Tiêu đề = ô chọn / tạo loại lỗi (CEO 08/12) — cùng danh mục như ô bảng cũ.
          dsLoi,
          suaMay: quyenSua && t.customer_id ? { ds: mayKhach[t.customer_id] ?? [], doi: (serial) => doiMay(t, serial, 'xem') } : undefined,
        }))
      }
      onDong={() => (theTao ? setMoTao(false) : mo(null))}
      onTruoc={!theTao && i > 0 ? () => mo(nguon[i - 1].ticket_code) : undefined}
      onSau={!theTao && i >= 0 && i < nguon.length - 1 ? () => mo(nguon[i + 1].ticket_code) : undefined}
    >
      <TrangDuLieu>
        <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM, ...(luoi ? { phanTrang_khung: phanTrangLuoi } : {}) }} thanhHangLoat="surface" tenCot={TEN_COT} nghiaSapXep={NGHIA}>
          <DataViewToolbar
            tieuDe="Ticket CSKH"
            timKiem={
              <Suspense>
                <OTimKiem placeholder="Mã ticket, serial, khách, SĐT…" aria-label="Tìm ticket" />
              </Suspense>
            }
            nutChinh={<NutTaoTicket onClick={quyenSua ? () => setMoTao(true) : undefined} />}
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
                  dangXem !== 'kanban' && dangXem !== 'gon' && dangXem !== 'tron' && dong.length > 0 &&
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
            xemNhanh={cheDo}
            onXemNhanh={(bat) => {
              datCheDo(bat)
              mo(bat ? (nguon[0]?.ticket_code ?? null) : null)
            }}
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
                            {F('ma').hien(d)}
                          </span>
                          <span title={tenKhach(d)} className="min-w-0 truncate font-normal text-muted-foreground">
                            {F('khach').hien(d)}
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
                {dangXem !== 'gon' && dangXem !== 'tron' && (rongKhung === null || rongKhung >= RONG_BANG_TOI_THIEU) ? bang : ds}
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
        />
      )}
    </XemNhanh>
  )
}
