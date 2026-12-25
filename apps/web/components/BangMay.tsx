'use client'

import { useRef, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowSquareOut, Copy, LinkSimple, SidebarSimple } from '@phosphor-icons/react/ssr'
import type { Machine, TabView } from '@/app/actions'
import { BH_MAY, TAB_MAY, TRUONG_MAY } from '@/app/may/truong-may'
import { OChonDong, OChonTatCa, OTimKiem, PhanTrang, useDaChon, type SapXep } from '@/bang'
import { docTatCa, ghiDieuKien, nhanChip, type DieuKienLoc } from '@/bang/locTruong'
import { useHangTab, type TabCoDinh } from '@/components/HangTab'
import type { BangTab } from '@/lib/tab-view'
import { Badge } from '@/components/ui/badge'
import { moLocCot, NutLoc, useMoLoc, type TruongLoc } from '@/components/ui/bo-loc-truong'
import { ContextMenuItem, ContextMenuSeparator } from '@/components/ui/context-menu'
import { CaiDatHienThi, DataViewToolbar, type CaiDatRef } from '@/components/ui/data-view-toolbar'
import { EmptyState } from '@/components/ui/empty-state'
import { InlineCopy } from '@/components/ui/inline-copy'
import { ListView, NutMoTen, type CotDanhSach } from '@/components/ui/list-view'
import { cotBangTu, cotDanhSachTu, giaTri, truong, type TruongMan, type VeO } from '@/components/ui/truong-man'
import { Table, TableBody, TableCell, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { ThemCot } from '@/components/ui/them-cot'
import { ColCotBang, KeoCot, TieuDeCot } from '@/components/ui/tieu-de-cot'
import { laGhim, RONG_O_CHON, RONG_THEM_COT, useCotBang, type CotBang } from '@/components/ui/use-cot-bang'
import { RONG_BANG_TOI_THIEU, useRongKhung } from '@/components/ui/use-rong-khung'
import { maMayNgan } from '@/lib/may/ten-ngan'
import { laMaBo } from '@/lib/danhSach'
import { hienNgay, type KieuNgay } from '@/lib/dinh-dang-ngay'
import { saoChep } from '@/lib/sao-chep'
import { cn } from '@/lib/utils'
import { Khe } from '@/components/ui/khe'
import { duongMayTrongKhach, XemNhanhMay } from '@/components/khach/TabXemNhanhKhach'
import { KhungXemNhanh } from '@/components/ui/thuoc-tinh-cot'
import { bamMoPanel, useXemNhanh } from '@/components/ui/use-xem-nhanh'
import { useBoCuc } from '@/components/ui/use-bo-cuc'

/** Bảo hành — cùng nhánh WarrantyBadge (components/Badge.tsx), kiểu Badge DS soft. */
export function BaoHanhMay({ m, className }: { m: Machine; className?: string }) {
  if (laMaBo(m.internal_code) && !m.warranty_activated)
    return <Badge className={className} variant="soft" color="discovery" title="Bộ hệ thống — bảo hành ở từng thiết bị con">Bộ (đầu hệ)</Badge>
  if (!m.warranty_activated) return <Badge className={className} variant="soft" color="secondary">Chưa kích hoạt</Badge>
  if (!m.co_chinh_sach_bh)
    return <Badge className={className} variant="soft" color="warning" title="Máy chưa có số năm bảo hành trong product_warranty">Không rõ hạn</Badge>
  if (m.con_han_may) return <Badge className={className} variant="soft" color="success">Còn BH máy</Badge>
  if (m.con_han_loi) return <Badge className={className} variant="soft" color="info">Hết BH máy · còn BH linh kiện</Badge>
  return <Badge className={className} variant="soft" color="danger">Hết bảo hành</Badge>
}

/**
 * SỔ TRƯỜNG máy đã lắp (CEO 30/11 "phải gom" — khuôn sổ ticket, components/ui/truong-man): mỗi trường khai MỘT lần, cột
 * Bảng + cột ListView sinh từ đây. `id` = khoá sắp xếp của searchMachines (COT_MAY) cho cột `sap`. Lọc giữ TRUONG_MAY
 * (truong-may.ts, id URL cũ `sp`/`bh`/`lap` — server dùng), nối cột qua LOC_COT.
 */
export const SO_MAY: TruongMan<Machine>[] = [
  // CEO 30/11: cột chính (đầu, ghim, chữ chính) = Mã máy — chỉ mã ngắn "CTS20" ("CTS20 là đủ hiểu"), tên đủ ở title;
  // Serial thành cột phụ (chữ phụ). ListView: dòng tên = cột chính.
  {
    id: 'product_name', ten: 'Máy', vai: 'chinh', hien: (m) => maMayNgan(m), du: (m) => m.product_name ?? undefined,
    bang: { kieu: 'sap', khoa: true, toiThieu: 96, rongToiDa: 280, nghia: { tang: 'Tên máy từ A đến Z', giam: 'Tên máy từ Z đến A' } },
    ds: { rong: 'minmax(0,1fr)', dienThoai: 'tren' },
  },
  {
    id: 'serial', ten: 'Serial', hien: (m) => m.serial,
    bang: { kieu: 'sap', toiThieu: 112, nghia: { tang: 'Serial từ A đến Z', giam: 'Serial từ Z đến A' } },
    ds: { rong: 'minmax(0,1.4fr)', anKhiHep: true },
  },
  {
    id: 'customer_name', ten: 'Khách', hien: (m) => m.customer_name,
    bang: { kieu: 'sap', toiThieu: 128, rongToiDa: 260, nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' } },
    ds: { rong: 'minmax(0,1.4fr)', dienThoai: 'duoi' },
  },
  { id: 'primary_phone', ten: 'SĐT', hien: (m) => m.primary_phone, bang: { kieu: 'thuong', toiThieu: 112 } },
  {
    id: 'install_date', ten: 'Ngày lắp', hien: (m) => hienNgay(m.install_date),
    bang: { kieu: 'sap', ngay: true, nghia: { tang: 'Lắp lâu nhất trước', giam: 'Lắp gần nhất trước' } },
  },
  {
    id: 'warranty_full_end', ten: 'Bảo hành', hien: (m) => <BaoHanhMay m={m} />,
    bang: { kieu: 'sap', nghia: { tang: 'Hết hạn BH sớm nhất trước', giam: 'Hết hạn BH muộn nhất trước' } },
    ds: { rong: 'minmax(0,1fr)', dienThoai: 'duoiPhai' },
  },
]
export const COT_MAY: CotBang[] = cotBangTu(SO_MAY)
const COT = COT_MAY
const THEO_ID = new Map(COT.map((cot) => [cot.id, cot]))
/** Cột bảng → trường lọc (TRUONG_MAY): bấm tiêu đề mở thẳng pop lọc (khuôn F; pop có chân "Định dạng ngày" cho cột ngày). */
const LOC_COT: Record<string, string> = { product_name: 'sp', install_date: 'lap', warranty_full_end: 'bh' }

// Chi tiết máy = khối máy trong hồ sơ khách (CEO 08/12 "máy đi theo phần KH"); máy chưa gắn khách → trang máy cũ.
const duongDanMay = (m: Machine) => (m.customer_id ? duongMayTrongKhach(m.customer_id, m.serial) : `/may/${encodeURIComponent(m.serial)}`)

/** Menu chuột phải một máy (bảng + ListView). */
function MenuMay({ m, mo, xem }: { m: Machine; mo: (m: Machine) => void; xem: (m: Machine) => void }) {
  return (
    <>
      <ContextMenuItem onSelect={() => mo(m)}>
        <ArrowSquareOut aria-hidden="true" />
        Mở chi tiết
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => xem(m)}>
        <SidebarSimple aria-hidden="true" />
        Xem nhanh
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => void saoChep(m.serial)}>
        <Copy aria-hidden="true" />
        Sao chép serial
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => void saoChep(location.origin + duongDanMay(m))}>
        <LinkSimple aria-hidden="true" />
        Sao chép đường dẫn
      </ContextMenuItem>
    </>
  )
}

/** Ô Bảng vẽ riêng (link mở máy / khách, SĐT thiếu, định dạng ngày) theo id; chữ hiện lấy `hien` / `du` của sổ. */
const O: Partial<Record<string, (m: Machine, kieuNgay: KieuNgay) => { o: ReactNode; title?: string }>> = {
  serial: (m) => ({
    o: (
      <InlineCopy nhan="serial" value={m.serial}>
        <Link href={duongDanMay(m)} prefetch={false} className="tabular-nums hover:underline">
          {m.serial}
        </Link>
      </InlineCopy>
    ),
    title: m.serial,
  }),
  // Cột chính: mã máy ngắn (maMayNgan — "Máy lọc nước GE CTS20" → "CTS20"), bấm mở máy như serial. Tên đủ ở title của
  // LINK (title của ô bị doVuaNoiDung gỡ khi chữ vừa cột có trần).
  product_name: (m) => ({ o: <LinkMay m={m} /> }),
  customer_name: (m) => ({
    o: m.customer_id ? (
      <Link href={`/khach/${m.customer_id}`} prefetch={false} className="hover:underline">
        {m.customer_name}
      </Link>
    ) : null,
    title: m.customer_name ?? undefined,
  }),
  primary_phone: (m) => ({
    o: m.primary_phone ? (
      <span className="tabular-nums">{m.primary_phone}</span>
    ) : null,
  }),
  install_date: (m, k) => ({ o: <span className="tabular-nums">{hienNgay(m.install_date, k)}</span> }),
}
const MAY = truong(SO_MAY, 'product_name')
/** Mã máy ngắn = link mở máy; tên đủ ở title của LINK (title của ô bị doVuaNoiDung gỡ khi chữ vừa cột có trần). */
function LinkMay({ m, className }: { m: Machine; className?: string }) {
  return (
    <Link href={duongDanMay(m)} prefetch={false} className={cn('hover:underline', className)} title={MAY.du?.(m)}>
      {MAY.hien(m)}
    </Link>
  )
}

/** Màn hẹp (< 640): ListView 1–2 dòng như Ticket F — cột sinh từ sổ; dòng tên = cột chính (mã máy ngắn, link). */
const O_DS: Partial<Record<string, VeO<Machine>>> = {
  // NutMoTen (không link): bấm nổi lên `onMo` → `xn.mo` theo công tắc Xem nhanh (tắt = trang, bật = panel).
  product_name: (m) => <NutMoTen title={MAY.du?.(m)} className="min-w-0 truncate">{MAY.hien(m)}</NutMoTen>,
  serial: (m) => <span className="min-w-0 truncate tabular-nums">{m.serial}</span>,
}
export const COT_DS_MAY: CotDanhSach<Machine>[] = cotDanhSachTu(SO_MAY, O_DS)
const COT_DS = COT_DS_MAY

/**
 * Máy đã lắp — khuôn bảng Ticket F (docs/rework/2026-11-27-dong-bo-bang-khuon-f.md). Từ 17/12 (CEO "dời nguyên bảng")
 * là tab "Đã lắp" của Kho serial: `/serial` truyền `tieuDe` + `tab` (hàng tab Kho serial) + `nutChinh`.
 */
export function BangMay({
  rows, tong, trang, soTrang, sapXep, choChon, tabRieng, quyenTabChung, tuyChonSp, xuatExcel, thanhDaChon,
  tieuDe = 'Máy đã lắp', tab = { bang: 'may_tab', coDinh: TAB_MAY }, nutChinh,
}: {
  rows: Machine[]
  tong: number
  trang: number
  soTrang: number
  sapXep: SapXep
  choChon: boolean
  tabRieng: TabView[]
  quyenTabChung: boolean
  /** Lọc ▸ Sản phẩm: mã nội bộ + nhãn (machineModels). */
  tuyChonSp: { giaTri: string; nhan: string }[]
  xuatExcel?: ReactNode
  thanhDaChon?: ReactNode
  tieuDe?: string
  /** Hàng tab: mặc định của trang Máy đã lắp; Kho serial truyền hàng tab của mình (Tất cả · Tồn kho · Đã lắp · Khác). */
  tab?: { bang: BangTab; coDinh: readonly TabCoDinh[] }
  nutChinh?: ReactNode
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

  const q = params.get('q')
  // Lọc ▸ trường: server lọc ở DB (searchMachines) — ở đây chỉ đọc điều kiện để dựng nút Lọc + chip.
  const dk = docTatCa(params, TRUONG_MAY)
  const tuyChon: Record<string, { giaTri: string; nhan: string }[]> = { sp: tuyChonSp, bh: BH_MAY }
  const truongLoc: TruongLoc[] = TRUONG_MAY.map((x) => ({ ...x, tuyChon: tuyChon[x.id] }))
  const tenGiaTri = (id: string) => (g: string) => tuyChon[id]?.find((y) => y.giaTri === g)?.nhan ?? g
  const { nut: refNutLoc, mo: moLocTruong } = useMoLoc()
  const dieuKienTat = [
    ...(q ? [{ nhan: 'Tìm', giaTri: q }] : []),
    ...dk.map((d) => {
      const n = nhanChip(d, truongLoc.find((y) => y.id === d.truong)!.ten, tenGiaTri(d.truong))
      return { nhan: n.truoc.replace(/:$/, ''), giaTri: n.giaTri }
    }),
  ]
  const dangLoc = dieuKienTat.length > 0
  const hangTab = useHangTab({
    bang: tab.bang,
    coDinh: tab.coDinh,
    tabRieng,
    quyenTabChung,
    nhan: 'máy',
    khu: 'CSKH',
    viDuTen: 'VD: Máy chưa kích hoạt BH',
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

  const datLoc = (id: string, d: DieuKienLoc | null) => doiUrl({ [id]: ghiDieuKien(d, TRUONG_MAY.find((x) => x.id === id)!.kieu) })
  const moMay = (m: Machine) => router.push(duongDanMay(m))
  // Dạng xem chung (CEO 09/12): Danh sách / Trơn → ListView; Bảng chỉ khi chọn Bảng VÀ khung đủ rộng.
  const boCuc = useBoCuc()
  const rongDu = rongKhung === null || rongKhung >= RONG_BANG_TOI_THIEU
  const laBang = boCuc.laBang && rongDu
  // Bấm ô chính → panel Xem nhanh ngay trên bảng (khuôn 08/12 A3); trang đầy đủ qua ⤢ / menu "Mở chi tiết".
  const xn = useXemNhanh(rows, (m) => m.serial)

  return (
    <KhungXemNhanh
      xn={xn}
      cot={COT}
      cotBang={cotBang}
      ban={(m) => ({
        ma: m.serial,
        tieuDe: truong(SO_MAY, 'product_name').hien(m) ?? m.serial,
        o: (id) => (O[id]?.(m, cotBang.kieuNgay(id)) ?? { o: giaTri(truong(SO_MAY, id), m) }).o,
        boQua: ['serial'],
        moTrang: duongDanMay(m),
        duoi: <XemNhanhMay khachId={m.customer_id} serial={m.serial} />,
      })}
    >
      {/* Đầu + thanh lọc + bảng là MỘT khối (Ticket F: bảng sát thanh công cụ). */}
      <div className="border-none border-current">
      <DataViewToolbar
        tieuDe={tieuDe}
        nutChinh={nutChinh}
        timKiem={<OTimKiem placeholder="Serial, tên khách, SĐT…" aria-label="Tìm máy" />}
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
              onXoaHet={() => doiUrl(Object.fromEntries(TRUONG_MAY.map((x) => [x.id, null])))}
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
            aria-label="Máy đã lắp"
            cot={COT_DS}
            dong={rows}
            khoa={(m) => m.serial}
            onMo={(m) => xn.mo(m.serial)}
            dangMo={xn.xem}
            moKhi="ten"
            menuDong={(m) => <MenuMay m={m} mo={moMay} xem={(x) => xn.mo(x.serial)} />}
          />
        )
      ) : (
      <TableWrap luoi={boCuc.luoi} tabIndex={0} role="region" aria-label="Vùng cuộn bảng máy đã lắp">
        <KeoCot cot={cotBang.hien} doiCho={cotBang.doiCho}>
          <Table
            ref={refBang}
            aria-label="Máy đã lắp"
            layout="fixed"
            cotChinh={cotBang.chinh}
            style={{ minWidth: cotBang.tongRong + RONG_THEM_COT + (choChon ? RONG_O_CHON : 0) }}
          >
            <ColCotBang hien={cotBang.hien} doRong={cotBang.doRong} choDo={cotBang.choDo} chon={choChon} />
            <TableHeader>
              <TableRow>
                <OChonTatCa nhan="máy" />
                {cotBang.hien.map((cot, i) => (
                  <TieuDeCot
                    key={cot.id}
                    cot={cot}
                    viTri={i}
                    menuPhai={i === cotBang.hien.length - 1}
                    menuCot={cotBang.menuCot(cot.id)}
                    ngay={cotBang.ngayCot(cot.id)}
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
              {rows.map((m) => (
                <TableRow key={m.serial} chon={khoaDaChon.has(m.serial)} menu={<MenuMay m={m} mo={moMay} xem={(x) => xn.mo(x.serial)} />} tenMenu={`Thao tác ${m.serial}`}>
                  <OChonDong khoa={m.serial} moTa={`máy ${m.serial}`} />
                  {cotBang.hien.map((cot, i) => {
                    const { o, title } = O[cot.id]?.(m, cotBang.kieuNgay(cot.id)) ?? { o: giaTri(truong(SO_MAY, cot.id), m) }
                    return (
                      <TableCell
                        key={cot.id}
                        cot={cot.id}
                        phai={cot.phai}
                        ghim={laGhim(cot, i)}
                        title={title}
                        onClickCapture={cot.chinh || cot.id === 'serial' ? bamMoPanel(() => xn.mo(m.serial)) : undefined}
                      >
                        {o}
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
          tieuDe={dangLoc ? 'Không tìm thấy máy nào' : 'Chưa có máy đã lắp'}
          moTa={dangLoc ? 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' : 'Máy lắp cho khách sẽ hiện ở đây.'}
        />
      )}
      {/* Bộ đếm DUY NHẤT của màn (khuôn F): tổng máy khớp lọc. */}
      <PhanTrang trang={trang} soTrang={soTrang} tong={tong} nhan="máy" />
      <Khe>{thanhDaChon}</Khe>
    </KhungXemNhanh>
  )
}
