'use client'

import { useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowSquareOut, Copy, LinkSimple, SidebarSimple } from '@phosphor-icons/react/ssr'
import type { Kenh, TabView } from '@/app/actions'
import { hrefGop } from '@/app/khach/gop/truong-gop'
import type { CapNghiTrung } from '@/lib/nghiTrung'
import { Button } from '@/components/ui/button'
import { SuaKenhNhanh } from '@/components/SuaKenhNhanh'
import { TAB_KHACH, TRUONG_KHACH } from '@/app/khach-hang/truong-khach'
import { OChonDong, OChonTatCa, OTimKiem, PhanTrang, useDaChon, type SapXep } from '@/bang'
import { docTatCa, ghiDieuKien, nhanChip, type DieuKienLoc } from '@/bang/locTruong'
import { useHangTab } from '@/components/HangTab'
import { moLocCot, NutLoc, useMoLoc, type TruongLoc } from '@/components/ui/bo-loc-truong'
import { ContextMenuItem, ContextMenuSeparator } from '@/components/ui/context-menu'
import { CaiDatHienThi, DataViewToolbar, type CaiDatRef } from '@/components/ui/data-view-toolbar'
import { EmptyState } from '@/components/ui/empty-state'
import { InlineCopy } from '@/components/ui/inline-copy'
import { ListView, NutMoTen, type CotDanhSach } from '@/components/ui/list-view'
import { Table, TableBody, TableCell, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { ThemCot } from '@/components/ui/them-cot'
import { ColCotBang, KeoCot, TieuDeCot } from '@/components/ui/tieu-de-cot'
import { laGhim, RONG_O_CHON, RONG_THEM_COT, useCotBang, type CotBang } from '@/components/ui/use-cot-bang'
import { RONG_BANG_TOI_THIEU, useRongKhung } from '@/components/ui/use-rong-khung'
import { saoChep } from '@/lib/sao-chep'
import { Khe } from '@/components/ui/khe'
import { OTrong } from '@/components/ui/o-trong'
import { OSuaChon, OSuaChu } from '@/components/ui/inline-edit'
import { TINH_VN } from '@/lib/tinh'
import { thongBao } from '@/components/ui/sonner'
import { suaSdtChinh, suaTruongKhach } from '@/app/khach/[id]/sdt-actions'
import { OLoaiKhach } from '@/components/khach/LoaiKhach'
import { TT_KHACH } from '@/lib/khach/loai-khach'
import { TAB_KHACH_MAC_DINH, tabXemNhanhKhach } from '@/components/khach/TabXemNhanhKhach'
import { KhungXemNhanh } from '@/components/ui/thuoc-tinh-cot'
import { useXemNhanh } from '@/components/ui/use-xem-nhanh'
import { useBoCuc } from '@/components/ui/use-bo-cuc'

const TINH_OPT = TINH_VN.map((t) => ({ gt: t, nhan: t }))

/** Chữ "Thêm …" của ô trống theo cột (CEO 02/12 — ô trống không "—", rê hiện "+ Thêm <loại>"). */
const NHAN_THEM: Record<string, string> = {
  trang_thai: 'trạng thái', ma_kh: 'mã KH', primary_phone: 'SĐT', address: 'địa chỉ', province: 'tỉnh/TP',
  customer_code: 'mã Sales', source: 'nguồn', notes: 'ghi chú',
}

type Khach = {
  id: string; full_name: string; primary_phone: string | null; address: string | null
  province: string | null; source: string | null; notes: string | null; machines: number
  /** Đơn có máy đã giao — chưa có máy trong hệ thống thì Trạng thái = "Chờ kích hoạt". */
  da_nhan_may?: boolean
  ma_kh: string | null; customer_code: string | null
  channel_id?: number | null; channel_tu_dong?: boolean | null
  /** Cột ảo "Trạng thái" = loại khách + lượt bán, suy y trang chi tiết (`OLoaiKhach`); không đọc giá trị riêng. */
  trang_thai?: never
  /** Cột ảo của tab soát dữ liệu (CEO 15/12): Kênh (tên kênh) · Trùng với (hồ sơ giữ của cặp) · Thao tác (nút cuối dòng). */
  kenh?: never; trung_voi?: never; thao_tac?: never
}

const COT: (CotBang & { id: Exclude<keyof Khach, 'id' | 'channel_id' | 'channel_tu_dong'> })[] = [
  { id: 'full_name', ten: 'Khách', kieu: 'sap', khoa: true, chinh: true, toiThieu: 128, rongToiDa: 260, nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' } },
  // Hai cột của tab soát (ẩn mặc định, tab tự bật — `COT_TAB`): đứng ngay sau Khách để 1440 không phải cuộn ngang mới thấy.
  { id: 'trung_voi', ten: 'Trùng với', kieu: 'thuong', anMacDinh: true, toiThieu: 128, rongToiDa: 240 },
  { id: 'kenh', ten: 'Kênh', kieu: 'thuong', anMacDinh: true, toiThieu: 120, rongToiDa: 240 },
  // CEO 02/12: Mã KH + Máy "thừa" ở bảng → ẩn mặc định (vẫn bật lại được ở Hiển thị), thay bằng Trạng thái bán hàng.
  { id: 'trang_thai', ten: 'Trạng thái', kieu: 'thuong', toiThieu: 120, rongToiDa: 280 },
  { id: 'ma_kh', ten: 'Mã KH', kieu: 'sap', anMacDinh: true, toiThieu: 100, nghia: { tang: 'Mã nhỏ trước', giam: 'Mã lớn trước' } },
  { id: 'primary_phone', ten: 'SĐT', kieu: 'thuong', batBuoc: true, toiThieu: 112 },
  { id: 'address', ten: 'Địa chỉ', kieu: 'thuong', toiThieu: 124, rongToiDa: 320 },
  { id: 'province', ten: 'Tỉnh/TP', kieu: 'sap', toiThieu: 92, nghia: { tang: 'Tỉnh/TP từ A đến Z', giam: 'Tỉnh/TP từ Z đến A' } },
  { id: 'machines', ten: 'Máy', kieu: 'thuong', anMacDinh: true },
  { id: 'customer_code', ten: 'Mã Sales', kieu: 'thuong', anMacDinh: true },
  { id: 'source', ten: 'Nguồn', kieu: 'thuong', anMacDinh: true, rongToiDa: 180 },
  { id: 'notes', ten: 'Ghi chú', kieu: 'thuong', anMacDinh: true, rongToiDa: 320 },
  // Nút cuối dòng (CEO 14/12 "cho action ở cuối"): Kênh cần soát → Đúng rồi / Đổi; Nghi trùng → So sánh.
  { id: 'thao_tac', ten: 'Thao tác', kieu: 'thuong', anMacDinh: true },
]
/**
 * Cột mỗi tab soát tự bật / tự ẩn (rời tab thì trả về như trước khi vào). Ẩn Trạng thái · Địa chỉ · Tỉnh để cột Thao tác cuối dòng
 * nằm trong khung 1440 (đo 15/12: đủ cột = 1504px trong khung 926px, nút So sánh bị đẩy ra ngoài).
 */
const AN_KHI_SOAT = ['trang_thai', 'address', 'province']
const COT_TAB = (p: URLSearchParams): Record<string, boolean> => {
  const bat = p.get('nghi_trung') === '1' ? ['trung_voi', 'thao_tac'] : p.get('kenh_tu_dong') === '1' ? ['kenh', 'thao_tac'] : []
  return bat.length ? Object.fromEntries([...bat.map((id) => [id, true]), ...AN_KHI_SOAT.map((id) => [id, false])]) : {}
}
const tenKenh = (k: Kenh) => [k.channel_l1, k.channel_l2].filter(Boolean).join(' › ')
const THEO_ID = new Map(COT.map((cot) => [String(cot.id), cot]))
/** Cột bảng → trường lọc (TRUONG_KHACH): bấm tiêu đề cột mở thẳng pop lọc của trường đó (khuôn F). */
const LOC_COT: Record<string, string> = { trang_thai: 'tt', province: 'tinh', source: 'nguon', kenh: 'kenh' }

/** Menu chuột phải một khách (bảng + ListView): mở chi tiết, xem nhanh, sao chép mã, sao chép đường dẫn. */
function MenuKhach({ k, mo, xem }: { k: Khach; mo: (k: Khach) => void; xem: (k: Khach) => void }) {
  const ma = k.ma_kh ?? k.customer_code
  return (
    <>
      <ContextMenuItem onSelect={() => mo(k)}>
        <ArrowSquareOut aria-hidden="true" />
        Mở chi tiết
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => xem(k)}>
        <SidebarSimple aria-hidden="true" />
        Xem nhanh
      </ContextMenuItem>
      <ContextMenuSeparator />
      {ma && (
        <ContextMenuItem onSelect={() => void saoChep(ma)}>
          <Copy aria-hidden="true" />
          Sao chép mã khách
        </ContextMenuItem>
      )}
      <ContextMenuItem onSelect={() => void saoChep(`${location.origin}/khach/${k.id}`)}>
        <LinkSimple aria-hidden="true" />
        Sao chép đường dẫn
      </ContextMenuItem>
    </>
  )
}

/** Màn hẹp (< 640): ListView 1–2 dòng như Ticket F. */
const COT_DS: CotDanhSach<Khach>[] = [
  {
    id: 'ten',
    ten: 'Khách',
    rong: 'minmax(0,2fr)',
    dienThoai: 'tren',
    // ListView `moKhi="ten"` chỉ mở khi bấm NutMoTen (data-slot list-view-ten) — span trần thì bấm tên không mở gì.
    o: (k) => <NutMoTen ten={k.full_name} />,
  },
  { id: 'sdt', ten: 'SĐT', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (k) => k.primary_phone },
  { id: 'tinh', ten: 'Tỉnh/TP', rong: 'minmax(0,1fr)', dienThoai: 'duoiPhai', o: (k) => k.province },
]

/** Danh sách khách CSKH — khuôn bảng Ticket F (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). */
export function BangKhach({
  rows, tong, trang, soTrang, sapXep, choChon, tabRieng, quyenTabChung, tuyChonLoc,
  taoKhach, xuatExcel, thanhDaChon, kenh = [], capTrung,
}: {
  rows: Khach[]
  tong: number
  trang: number
  soTrang: number
  sapXep: SapXep
  choChon: boolean
  tabRieng: TabView[]
  quyenTabChung: boolean
  /** Giá trị có trong dữ liệu cho Lọc ▸ trường (`tinh`, `nguon`). */
  tuyChonLoc: Record<string, string[]>
  taoKhach: ReactNode
  xuatExcel: ReactNode
  thanhDaChon?: ReactNode
  /** Danh mục kênh (tên cột Kênh + ô đổi kênh của tab Kênh cần soát). */
  kenh?: Kenh[]
  /** Tab Nghi trùng: cặp theo id hồ sơ sẽ bị gộp. */
  capTrung?: Record<string, CapNghiTrung>
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const cotBang = useCotBang(COT, { url: true })
  const { refBang } = cotBang
  const caiDat = useRef<CaiDatRef>(null)
  const { daChon } = useDaChon()
  const khoaDaChon = new Set(daChon)
  const [khungRef, rongKhung] = useRongKhung()
  // Tab soát bật/ẩn cột của nó (đổi state cột NGAY TRONG render khi tab đổi — mẫu "điều chỉnh state khi props đổi" của
  // React, không useEffect). `goc` = trạng thái hiện của cột trước khi tab đổi nó → rời tab thì trả lại đúng như cũ.
  const canTab = COT_TAB(params)
  const khoaTab = JSON.stringify(canTab)
  const [tab, setTab] = useState<{ khoa: string | null; goc: Record<string, boolean> }>({ khoa: null, goc: {} })
  if (tab.khoa !== khoaTab) {
    const goc: Record<string, boolean> = {}
    for (const [id, hien] of Object.entries(tab.goc)) {
      if (id in canTab) goc[id] = hien
      else cotBang.anHien(id, hien)
    }
    for (const [id, hien] of Object.entries(canTab)) {
      const dangHien = !cotBang.an.includes(id)
      if (dangHien === hien) continue
      if (!(id in goc)) goc[id] = dangHien
      cotBang.anHien(id, hien)
    }
    setTab({ khoa: khoaTab, goc })
  }
  const theoKenh = new Map(kenh.map((k) => [k.id, k]))

  const q = params.get('q')
  // Hai cờ soát dữ liệu = điều kiện của tab cố định "Cần xin SĐT" / "Kênh cần soát" — tab đang chọn đã nói, không chip (khuôn F).
  const co = [
    { id: 'can_don', nhan: 'Dữ liệu', giaTri: 'Thiếu SĐT hoặc địa chỉ' },
    { id: 'nghi_trung', nhan: 'Hồ sơ', giaTri: 'Nghi trùng' },
    { id: 'thieu_sdt', nhan: 'SĐT', giaTri: 'Cần xin lại' },
    { id: 'kenh_tu_dong', nhan: 'Kênh', giaTri: 'Máy tự điền' },
  ].filter((x) => params.get(x.id) === '1')
  // Lọc ▸ trường: server lọc ở DB (listKhachHang) — ở đây chỉ đọc điều kiện để dựng nút Lọc + chip.
  const dk = docTatCa(params, TRUONG_KHACH)
  const truongLoc: TruongLoc[] = TRUONG_KHACH.map((x) => ({
    id: x.id,
    ten: x.ten,
    kieu: x.kieu,
    tuyChon: x.id === 'tt' ? TT_KHACH
      : x.id === 'kenh' ? kenh.map((k) => ({ giaTri: String(k.id), nhan: tenKenh(k) }))
      : (tuyChonLoc[x.id] ?? []).map((g) => ({ giaTri: g, nhan: g })),
  }))
  const { nut: refNutLoc, mo: moLocTruong } = useMoLoc()
  const dieuKienTat = [
    ...(q ? [{ nhan: 'Tìm', giaTri: q }] : []),
    ...co.map(({ nhan, giaTri }) => ({ nhan, giaTri })),
    ...dk.map((d) => {
      const x = truongLoc.find((y) => y.id === d.truong)!
      const n = nhanChip(d, x.ten, (g) => g)
      return { nhan: n.truoc.replace(/:$/, ''), giaTri: n.giaTri }
    }),
  ]
  const dangLoc = dieuKienTat.length > 0
  const hangTab = useHangTab({
    bang: 'khach_tab',
    coDinh: TAB_KHACH,
    tabRieng,
    quyenTabChung,
    nhan: 'khách',
    khu: 'CSKH',
    viDuTen: 'VD: Khách Hà Nội',
    dieuKien: dieuKienTat,
  })

  function doiUrl(thayDoi: Record<string, string | null>) {
    const tiep = new URLSearchParams(params.toString())
    for (const [id, giaTri] of Object.entries(thayDoi)) {
      if (giaTri == null) tiep.delete(id)
      else tiep.set(id, giaTri)
    }
    tiep.delete('trang')
    const query = tiep.toString()
    router.push(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  function doiSapXep(sap: { cot: string; tang: boolean } | null) {
    doiUrl({ cot: sap?.cot ?? null, chieu: sap ? (sap.tang ? 'asc' : 'desc') : null })
  }

  const datLoc = (id: string, d: DieuKienLoc | null) => doiUrl({ [id]: ghiDieuKien(d, TRUONG_KHACH.find((x) => x.id === id)!.kieu) })
  const moKhach = (k: Khach) => router.push(`/khach/${k.id}`)
  /** Lưu ô trống gõ / chọn tại chỗ. Chưa áp (chờ quản lý duyệt) → ô về trống (AbortError) + báo riêng thay câu "đã lưu". */
  const luuTruong = async (k: Khach, truong: 'primary_phone' | 'address' | 'province' | 'notes', v: string) => {
    const r = truong === 'primary_phone' ? await suaSdtChinh(k.id, v) : await suaTruongKhach(k.id, truong, v)
    if (!r.ok) throw new Error(r.error)
    if ('applied' in r && r.applied === false) {
      thongBao.xong(`${k.full_name ?? 'Khách'}: đã gửi ${NHAN_THEM[truong]} — chờ quản lý duyệt`)
      throw new DOMException('cho-duyet', 'AbortError')
    }
    router.refresh()
  }
  // Dạng xem chung (CEO 09/12): Danh sách / Trơn → ListView; Bảng chỉ khi chọn Bảng VÀ khung đủ rộng.
  const boCuc = useBoCuc()
  const rongDu = rongKhung === null || rongKhung >= RONG_BANG_TOI_THIEU
  const laBang = boCuc.laBang && rongDu
  // Bấm tên khách → panel Xem nhanh ngay trên bảng (khuôn 08/12 A3); trang đầy đủ qua ⤢ / menu "Mở chi tiết".
  const xn = useXemNhanh(rows, (k) => k.id)

  /** Ô của một cột — dùng chung bảng + panel (khuôn 08/12 B4: thuộc tính = cột, cùng cách hiện / sửa). */
  const veO = (khach: Khach, id: string, panel = false): ReactNode => {
    const giaTri = khach[THEO_ID.get(id)!.id]
    const trong = id !== 'full_name' && (giaTri == null || giaTri === '')
    if (id === 'full_name')
      return (
        <NutMoTen ten={khach.full_name} className="block text-left" onClick={() => xn.mo(khach.id)} />
      )
    if (id === 'trang_thai') return <OLoaiKhach khachId={khach.id} soMay={khach.machines} daNhanMay={khach.da_nhan_may} demo={khach.id.startsWith('DEMO-')} />
    if (id === 'kenh') {
      const k = khach.channel_id == null ? null : theoKenh.get(khach.channel_id)
      return k ? tenKenh(k) : <span className="text-muted-foreground">Chưa có</span>
    }
    if (id === 'trung_voi') {
      const c = capTrung?.[khach.id]
      return c ? <Link href={`/khach/${c.giu.id}`} prefetch={false} className="hover:underline">{c.giu.full_name}</Link> : null
    }
    if (id === 'thao_tac') {
      const c = capTrung?.[khach.id]
      if (c)
        return (
          <Button asChild size="sm" variant="secondary">
            <Link href={hrefGop(c.giu.id, c.gop.id)} prefetch={false}>So sánh</Link>
          </Button>
        )
      if (khach.id.startsWith('DEMO-')) return null
      return <SuaKenhNhanh customerId={khach.id} channelId={khach.channel_id ?? null} tuDong={!!khach.channel_tu_dong} kenh={kenh} />
    }
    // Tỉnh/TP = chọn trong danh mục (CEO 02/12 "tỉnh thành là cho chọn dropdown"), > 10 mục → có ô tìm.
    if (trong && id === 'province')
      return (
        <OSuaChon
          ma={khach.full_name ?? khach.id}
          truong="tỉnh/TP"
          value={null}
          options={TINH_OPT}
          {...(panel ? { chuaGiao: 'Chưa có' } : { them: NHAN_THEM.province })}
          onLuu={(v) => luuTruong(khach, 'province', v ?? '')}
        />
      )
    if (trong && (id === 'primary_phone' || id === 'address' || id === 'notes'))
      return (
        <OSuaChu
          ma={khach.full_name ?? khach.id}
          truong={NHAN_THEM[id]}
          value=""
          // Panel: trống = "Chưa có" mờ, bấm để gõ (khuôn B5); bảng: rê hiện "+ Thêm …" (A4).
          {...(panel ? { placeholder: 'Chưa có' } : { them: NHAN_THEM[id] })}
          onLuu={(v) => luuTruong(khach, id, v)}
        />
      )
    // Cột không sửa tại chỗ được (mã KH, mã Sales, nguồn) → bảng: mở trang khách; panel: "Chưa có".
    if (trong) return panel ? null : <OTrong nhan={NHAN_THEM[id] ?? THEO_ID.get(id)!.ten.toLocaleLowerCase('vi')} onClick={() => moKhach(khach)} />
    if (id === 'primary_phone') return <InlineCopy nhan="SĐT">{String(giaTri)}</InlineCopy>
    return giaTri
  }

  return (
    <KhungXemNhanh
      xn={xn}
      cot={COT}
      cotBang={cotBang}
      ban={(k) => ({
        ma: k.ma_kh ?? k.customer_code ?? 'Khách hàng',
        tieuDe: k.full_name,
        o: (id) => veO(k, id, true),
        boQua: ['ma_kh', 'trung_voi', 'thao_tac'],
        moTrang: `/khach/${k.id}`,
        tab: { macDinh: TAB_KHACH_MAC_DINH, ds: tabXemNhanhKhach(k.id) },
      })}
    >
      {/* Đầu + thanh lọc + bảng là MỘT khối (Ticket F: bảng sát thanh công cụ) — khoảng cách 16 của KhungChon chỉ áp
          giữa bảng và phần dưới (trạng thái rỗng, phân trang, thanh hàng loạt). */}
      <div className="border-none border-current">
      <DataViewToolbar
        tieuDe="Khách hàng"
        timKiem={<OTimKiem placeholder="Tên, SĐT, mã khách, mã ticket, serial…" aria-label="Tìm khách hàng" />}
        nutChinh={taoKhach}
        tabs={hangTab.tabs}
        {...boCuc.xem}
        xemNhanh={xn.cheDo}
        onXemNhanh={xn.doiCheDo}
        loc={
          <>
            <Khe>{xuatExcel}</Khe>
            {/* "Xoá bộ lọc" xoá điều kiện lọc trường (giữ tìm, tab, sắp, cột). */}
            <NutLoc
              ref={refNutLoc}
              truong={truongLoc}
              dieuKien={dk}
              onDoi={datLoc}
              onXoaHet={() => doiUrl(Object.fromEntries(TRUONG_KHACH.map((x) => [x.id, null])))}
              coCot={(id) => laBang && rows.length > 0 && cotBang.hien.some((c) => LOC_COT[c.id] === id)}
            />
          </>
        }
        caiDat={
          <CaiDatHienThi
            ref={caiDat}
            {...boCuc.xem}
            cot={cotBang.thuTu.map((id) => THEO_ID.get(id)!)}
            cotAn={cotBang.an}
            onCotAn={(an) => COT.forEach((cot) => cotBang.anHien(cot.id, !an.includes(cot.id)))}
            onDoiChoCot={cotBang.doiCho}
            sapXep={sapXep}
            onSapXep={doiSapXep}
          />
        }
      />
      {/* Khung < 640 (điện thoại) → ListView; còn lại Bảng, hết chỗ thì cuộn ngang (khuôn Ticket F). */}
      <div ref={khungRef} className="border-none border-current">
      {!laBang ? (
        rows.length > 0 && (
          <ListView tron={boCuc.dangXem === 'tron'}
            aria-label="Khách hàng"
            cot={COT_DS}
            dong={rows}
            khoa={(k) => k.id}
            onMo={(k) => xn.mo(k.id)}
            dangMo={xn.xem}
            moKhi="ten"
            menuDong={(k) => <MenuKhach k={k} mo={moKhach} xem={(x) => xn.mo(x.id)} />}
          />
        )
      ) : (
      <TableWrap luoi={boCuc.luoi} tabIndex={0} role="region" aria-label="Vùng cuộn bảng khách hàng">
        <KeoCot cot={cotBang.hien} doiCho={cotBang.doiCho}>
          <Table
            ref={refBang}
            aria-label="Khách hàng"
            layout="fixed"
            cotChinh={cotBang.chinh}
            style={{ minWidth: cotBang.tongRong + RONG_THEM_COT + (choChon ? RONG_O_CHON : 0) }}
          >
            <ColCotBang hien={cotBang.hien} doRong={cotBang.doRong} choDo={cotBang.choDo} chon={choChon} />
            <TableHeader>
              <TableRow>
                <OChonTatCa nhan="khách" />
                {cotBang.hien.map((cot, i) => (
                  <TieuDeCot
                    key={cot.id}
                    cot={cot}
                    viTri={i}
                    menuPhai={i === cotBang.hien.length - 1}
                    menuCot={cotBang.menuCot(cot.id)}
                    coDan={{ rong: cotBang.doRong[cot.id], onDoi: (px) => cotBang.coDan(cot.id, px) }}
                    sap={cot.kieu === 'sap' ? {
                      chieu: sapXep.cot === cot.id ? (sapXep.tang ? 'tang' : 'giam') : null,
                      macDinh: sapXep.macDinh,
                      onDoi: (chieu) => doiSapXep(chieu ? { cot: cot.id, tang: chieu === 'tang' } : null),
                    } : undefined}
                    moLoc={LOC_COT[cot.id] ? moLocCot(LOC_COT[cot.id], dk, truongLoc, moLocTruong) : undefined}
                  />
                ))}
                <ThemCot cot={COT} an={cotBang.an} onHien={cotBang.themCot} onTuyChinh={() => caiDat.current?.mo('cot')} />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((khach) => (
                <TableRow
                  key={khach.id}
                  chon={khoaDaChon.has(khach.id)}
                  menu={<MenuKhach k={khach} mo={moKhach} xem={(x) => xn.mo(x.id)} />}
                  tenMenu={`Thao tác ${khach.full_name}`}
                >
                  <OChonDong khoa={khach.id} moTa={`khách ${khach.full_name}`} />
                  {cotBang.hien.map((cot, i) => {
                    const giaTri = khach[THEO_ID.get(cot.id)!.id]
                    const trong = cot.id !== 'full_name' && (giaTri == null || giaTri === '')
                    // Ô trống: cả ô bấm được (OTrong phủ kín → ô cần `relative`).
                    return (
                      <TableCell
                        key={cot.id}
                        cot={cot.id}
                        phai={cot.phai}
                        ghim={laGhim(cot, i)}
                        title={trong ? undefined : giaTri?.toString()}
                        className={trong || cot.id === 'trang_thai' ? 'relative' : undefined}
                      >
                        {veO(khach, cot.id)}
                      </TableCell>
                    )
                  })}
                  <TableCell />
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </KeoCot>
      </TableWrap>
      )}
      </div>
      </div>
      {!rows.length && (
        <EmptyState
          size="sm"
          kieu={dangLoc ? 'loc' : 'that'}
          tieuDe={dangLoc ? 'Không tìm thấy khách nào' : 'Chưa có khách hàng'}
          moTa={dangLoc ? 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' : 'Tạo khách hàng để bắt đầu theo dõi liên hệ và máy đã lắp.'}
        />
      )}
      {/* Bộ đếm DUY NHẤT của màn (khuôn F): tổng khách khớp lọc. */}
      <PhanTrang trang={trang} soTrang={soTrang} tong={tong} nhan="khách" />
      <Khe>{thanhDaChon}</Khe>
    </KhungXemNhanh>
  )
}
