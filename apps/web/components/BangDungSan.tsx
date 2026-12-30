'use client'

import { useRef, type ReactNode } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ArrowSquareOut, Copy, LinkSimple, SidebarSimple } from '@phosphor-icons/react/ssr'
import type { TabView } from '@/app/actions'
import { KhungChon, OTimKiem, PhanTrang, type SapXep } from '@/bang'
import { docTatCa, ghiDieuKien, nhanChip, type DieuKienLoc } from '@/bang/locTruong'
import { useHangTab, type TabCoDinh } from '@/components/HangTab'
import { moLocCot, NutLoc, useMoLoc, type TruongLoc } from '@/components/ui/bo-loc-truong'
import { ContextMenuItem, ContextMenuSeparator } from '@/components/ui/context-menu'
import { CaiDatHienThi, DataViewToolbar, type CaiDatRef } from '@/components/ui/data-view-toolbar'
import { EmptyState } from '@/components/ui/empty-state'
import { ListView, NutMoTen, type CotDanhSach } from '@/components/ui/list-view'
import { Table, TableBody, TableCell, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import { ThemCot } from '@/components/ui/them-cot'
import { ColCotBang, KeoCot, TieuDeCot } from '@/components/ui/tieu-de-cot'
import { laGhim, RONG_THEM_COT, useCotBang, type CotBang } from '@/components/ui/use-cot-bang'
import { RONG_BANG_TOI_THIEU, useRongKhung } from '@/components/ui/use-rong-khung'
import type { BangTab } from '@/lib/tab-view'
import { saoChep } from '@/lib/sao-chep'
import { Khe } from '@/components/ui/khe'
import { KhungXemNhanh } from '@/components/ui/thuoc-tinh-cot'
import { bamMoPanel, useXemNhanh } from '@/components/ui/use-xem-nhanh'
import { useBoCuc } from '@/components/ui/use-bo-cuc'

/**
 * Một dòng: ô ĐÃ DỰNG ở server theo id cột (Server Component không truyền được hàm vẽ ô sang client). `href` = trang chi
 * tiết (menu chuột phải: Mở chi tiết + Sao chép đường dẫn); `ma` = giá trị "Sao chép mã" (bỏ trống = `khoa`).
 */
export type DongDungSan = { khoa: string; o: Record<string, ReactNode>; href?: string; ma?: string; /** Mục riêng của dòng, đầu menu chuột phải (`ContextMenuItem`). */ menu?: ReactNode }

/**
 * Bảng danh sách CHỈ ĐỌC theo khuôn Ticket F bản chốt 27/11 (docs/rework/2026-11-27-khuon-f-huong-dan-agent.md) cho màn mà
 * server đã có sẵn dữ liệu + lọc (Kho đọc DB riêng qua RPC, Nhật ký thao tác): DataViewToolbar (tìm, tab không số, Lọc +
 * Xoá bộ lọc, ⚙) → Table ghim + cột co dãn / ẩn / đổi chỗ (URL), bộ lọc ở NHÃN CỘT, chuột phải dòng → menu → ListView khi
 * khung < 640 → EmptyState → PhanTrang (bộ đếm duy nhất). Không chọn dòng. Lọc + sắp chạy ở SERVER theo tham số URL
 * (`cot`/`chieu` như Khách hàng); ở đây chỉ dựng nút Lọc, ⇅ (khi màn truyền `sapXep`) và nhãn cột.
 * Rỗng / lỗi nguồn vẫn giữ nguyên thanh công cụ (EmptyState dưới thanh, như Khách hàng).
 */
export function BangDungSan({
  tieuDe, nhan, bang, tabCoDinh, tabRieng, quyenTabChung, viDuTen, khu, themTab,
  timKiem, truong, locCot, cot, dienThoai, dong, tong, trang = 1, soTrang = 1, moiTrang, nutChinh, congCu, rong, ghiChu, canhBao, sapXep, dau,
}: {
  tieuDe: string
  /** Thay chỗ tiêu đề khi bảng nằm trong trang đã có h1; `tieuDe` vẫn là tên bảng cho trình đọc màn hình. */
  dau?: ReactNode
  /** Danh từ bản ghi: "mã hàng", "dòng sổ"… */
  nhan: string
  bang: BangTab
  tabCoDinh: TabCoDinh[]
  tabRieng: TabView[]
  quyenTabChung: boolean
  viDuTen: string
  khu: string
  /** false = không cho tạo tab riêng (`useHangTab`). */
  themTab?: boolean
  /** Placeholder ô tìm (`q`); bỏ trống = màn không có tìm. */
  timKiem?: string
  truong: TruongLoc[]
  /** Cột bảng → trường lọc khi khác id (vd `ket_qua` → `kq`); cột trùng id với một trường tự nối. */
  locCot?: Record<string, string>
  cot: CotBang[]
  /** Cột hiện trên điện thoại (ListView 2 dòng). */
  dienThoai: { tren: string; duoi?: string; duoiPhai?: string }
  dong: DongDungSan[]
  /** Tổng bản ghi khớp lọc — bộ đếm của PhanTrang. */
  tong: number
  /** Màn không phân trang: bỏ trống (= trang 1 / 1). */
  trang?: number
  soTrang?: number
  /** Số dòng mỗi trang của nguồn (cho "1–100 trên N"); mặc định của PhanTrang (50). */
  moiTrang?: number
  nutChinh?: ReactNode
  /** Nút icon đứng trước Lọc (menu ⋯ của màn) — như `BangDanhSachF`. */
  congCu?: ReactNode
  /** Câu rỗng riêng (vd lọc mà nguồn dữ liệu chưa làm được · `kieu: 'loi'` = nguồn lỗi / chưa cấu hình). */
  rong?: { tieuDe: string; moTa?: ReactNode; kieu?: 'loc' | 'loi' }
  /** Ghi chú của màn, dưới bảng. */
  ghiChu?: ReactNode
  /** Cảnh báo của cả màn — ngay DƯỚI thanh công cụ, trên bảng (như `BangLoi`), không đè lên tiêu đề trang. */
  canhBao?: ReactNode
  /**
   * Thứ tự đang áp (server đã sắp theo `?cot=&chieu=`) → nút ⇅ + menu sắp ở nhãn cột `kieu: 'sap'`. `cot: ''` = thứ tự gốc
   * của nguồn (chưa chọn). Bỏ trống = nguồn không sắp được (RPC phân trang thứ tự cố định) → không có ⇅.
   */
  sapXep?: SapXep
}) {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const cotBang = useCotBang(cot, { url: true })
  const { refBang } = cotBang
  const caiDat = useRef<CaiDatRef>(null)
  const [khungRef, rongKhung] = useRongKhung()
  // Dạng xem chung (CEO 09/12): Danh sách / Trơn → ListView; Bảng chỉ khi chọn Bảng VÀ khung đủ rộng.
  const boCuc = useBoCuc()
  const rongDu = rongKhung === null || rongKhung >= RONG_BANG_TOI_THIEU
  const laBang = boCuc.laBang && rongDu
  const theoId = new Map(cot.map((c) => [c.id, c]))

  const q = timKiem ? params.get('q') : null
  const dk = docTatCa(params, truong)
  const dangLoc = !!q || dk.length > 0
  const { nut: refNutLoc, mo: moLocTruong } = useMoLoc()
  const truongCua = (cotId: string) => locCot?.[cotId] ?? (truong.some((x) => x.id === cotId) ? cotId : undefined)
  const tenGt = (t: TruongLoc) => (g: string) => t.tuyChon?.find((x) => x.giaTri === g)?.nhan ?? g
  const hangTab = useHangTab({
    bang,
    coDinh: tabCoDinh,
    tabRieng,
    quyenTabChung,
    nhan,
    khu,
    viDuTen,
    themTab,
    dieuKien: [
      ...(q ? [{ nhan: 'Tìm', giaTri: q }] : []),
      ...dk.map((d) => {
        const t = truong.find((x) => x.id === d.truong)!
        const n = nhanChip(d, t.ten, tenGt(t))
        return { nhan: n.truoc.replace(/:$/, ''), giaTri: n.giaTri }
      }),
    ],
  })

  function diTiep(tiep: URLSearchParams) {
    tiep.delete('trang')
    const s = tiep.toString()
    router.push(s ? `${pathname}?${s}` : pathname, { scroll: false })
  }
  function datLoc(id: string, d: DieuKienLoc | null) {
    const tiep = new URLSearchParams(params.toString())
    const gt = ghiDieuKien(d, truong.find((x) => x.id === id)!.kieu)
    if (gt == null) tiep.delete(id)
    else tiep.set(id, gt)
    diTiep(tiep)
  }
  function doiSapXep(s: { cot: string; tang: boolean } | null) {
    const tiep = new URLSearchParams(params.toString())
    if (s) {
      tiep.set('cot', s.cot)
      tiep.set('chieu', s.tang ? 'asc' : 'desc')
    } else {
      tiep.delete('cot')
      tiep.delete('chieu')
    }
    diTiep(tiep)
  }
  // "Xoá bộ lọc": bỏ mọi điều kiện trường; giữ từ khoá (ô tìm có nút xoá riêng), cột, kho — như ticket F.
  function xoaLoc() {
    const tiep = new URLSearchParams(params.toString())
    for (const x of truong) tiep.delete(x.id)
    diTiep(tiep)
  }

  // Panel Xem nhanh (khuôn 08/12 A3/B): bấm ô CHÍNH → thẻ ngay trên bảng; thuộc tính = các ô còn lại (đã dựng ở server).
  const xn = useXemNhanh(dong, (d) => d.khoa)
  const chinh = cot.find((c) => c.chinh) ?? cot[0]

  const menuDong = (d: DongDungSan) => (
    <>
      {d.menu}
      {d.href && (
        <ContextMenuItem onSelect={() => router.push(d.href!)}>
          <ArrowSquareOut aria-hidden="true" />
          Mở chi tiết
        </ContextMenuItem>
      )}
      <ContextMenuItem onSelect={() => xn.mo(d.khoa)}>
        <SidebarSimple aria-hidden="true" />
        Xem nhanh
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => void saoChep(d.ma ?? d.khoa)}>
        <Copy aria-hidden="true" />
        Sao chép mã
      </ContextMenuItem>
      {d.href && (
        <ContextMenuItem onSelect={() => void saoChep(location.origin + d.href)}>
          <LinkSimple aria-hidden="true" />
          Sao chép đường dẫn
        </ContextMenuItem>
      )}
    </>
  )

  const cotDs: CotDanhSach<DongDungSan>[] = (['tren', 'duoi', 'duoiPhai'] as const).flatMap((vung) => {
    const c = dienThoai[vung] ? theoId.get(dienThoai[vung]!) : undefined
    return c ? [{ id: c.id, ten: c.ten, rong: vung === 'tren' ? 'minmax(0,2fr)' : 'minmax(0,1fr)', dienThoai: vung, chinh: c.chinh, o: (d) => d.o[c.id] }] : []
  })

  return (
    <KhungChon khoaTrang={[]} tong={tong} bat={false} thamSo={{}}>
    <KhungXemNhanh
      xn={xn}
      cot={cot}
      cotBang={cotBang}
      ban={(d) => ({ ma: d.ma ?? d.khoa, tieuDe: d.o[chinh.id], o: (id) => d.o[id], boQua: [chinh.id], moTrang: d.href })}
    >
      {/* Đầu + bảng là MỘT khối (Ticket F: bảng sát thanh công cụ). */}
      <div className="border-none border-current">
        <DataViewToolbar
          tieuDe={tieuDe}
          dau={dau}
          timKiem={timKiem ? <OTimKiem placeholder={timKiem} aria-label={`Tìm ${nhan}`} /> : undefined}
          nutChinh={nutChinh}
          tabs={hangTab.tabs}
          {...boCuc.xem}
          xemNhanh={xn.cheDo}
          onXemNhanh={xn.doiCheDo}
          loc={
            <>
              <Khe>{congCu}</Khe>
              {truong.length > 0 && (
                <NutLoc
                  ref={refNutLoc}
                  truong={truong}
                  dieuKien={dk}
                  onDoi={datLoc}
                  onXoaHet={xoaLoc}
                  coCot={(id) => laBang && dong.length > 0 && cotBang.hien.some((c) => truongCua(c.id) === id)}
                />
              )}
            </>
          }
          caiDat={
            <CaiDatHienThi
              ref={caiDat}
              {...boCuc.xem}
              cot={cotBang.thuTu.map((id) => theoId.get(id)!)}
              cotAn={cotBang.an}
              onCotAn={(an) => cot.forEach((c) => cotBang.anHien(c.id, !an.includes(c.id)))}
              onDoiChoCot={cotBang.doiCho}
              sapXep={sapXep?.cot ? sapXep : undefined}
              onSapXep={sapXep ? doiSapXep : undefined}
            />
          }
        />
        {canhBao}
        <div ref={khungRef} className="border-none border-current">
          {!laBang ? (
            dong.length > 0 && (
              <ListView tron={boCuc.dangXem === 'tron'}
                aria-label={tieuDe}
                cot={cotDs}
                dong={dong}
                khoa={(d) => d.khoa}
                onMo={(d) => xn.mo(d.khoa)}
                dangMo={xn.xem}
                menuDong={menuDong}
              />
            )
          ) : (
            <TableWrap luoi={boCuc.luoi} tabIndex={0} role="region" aria-label={`Vùng cuộn bảng ${tieuDe.toLowerCase()}`}>
              <KeoCot cot={cotBang.hien} doiCho={cotBang.doiCho}>
                <Table ref={refBang} aria-label={tieuDe} layout="fixed" cotChinh={cotBang.chinh} style={{ minWidth: cotBang.tongRong + RONG_THEM_COT }}>
                  <ColCotBang hien={cotBang.hien} doRong={cotBang.doRong} choDo={cotBang.choDo} chon={false} />
                  <TableHeader>
                    <TableRow>
                      {cotBang.hien.map((c, i) => {
                        const t = truongCua(c.id)
                        return (
                          <TieuDeCot
                            key={c.id}
                            cot={c}
                            viTri={i}
                            menuPhai={i === cotBang.hien.length - 1}
                            menuCot={cotBang.menuCot(c.id)}
                            moLoc={t ? moLocCot(t, dk, truong, moLocTruong) : undefined}
                            coDan={{ rong: cotBang.doRong[c.id], onDoi: (px) => cotBang.coDan(c.id, px) }}
                            sap={c.kieu === 'sap' && sapXep ? {
                              chieu: sapXep.cot === c.id ? (sapXep.tang ? 'tang' : 'giam') : null,
                              macDinh: sapXep.macDinh,
                              onDoi: (chieu) => doiSapXep(chieu ? { cot: c.id, tang: chieu === 'tang' } : null),
                            } : undefined}
                          />
                        )
                      })}
                      <ThemCot cot={cot} an={cotBang.an} onHien={cotBang.themCot} onTuyChinh={() => caiDat.current?.mo('cot')} />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {dong.map((d) => (
                      <TableRow key={d.khoa} menu={menuDong(d)} tenMenu={`Thao tác ${d.ma ?? d.khoa}`}>
                        {cotBang.hien.map((c, i) => (
                          <TableCell
                            key={c.id}
                            cot={c.id}
                            phai={c.phai}
                            ghim={laGhim(c, i)}
                            onClickCapture={c.id === chinh.id ? bamMoPanel(() => xn.mo(d.khoa)) : undefined}
                          >
                            {/* Ô chính không có link (vd Audit) → nút DS mở panel; có link → bấm chặn ở onClickCapture. */}
                            {c.id === chinh.id && !d.href ? (
                              <NutMoTen className="block max-w-full text-left" onClick={() => xn.mo(d.khoa)}>
                                {d.o[c.id]}
                              </NutMoTen>
                            ) : (
                              d.o[c.id]
                            )}
                          </TableCell>
                        ))}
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
      {!dong.length && (
        <EmptyState
          size="sm"
          kieu={rong?.kieu ?? (rong || dangLoc ? 'loc' : 'that')}
          tieuDe={rong?.tieuDe ?? (dangLoc ? `Không có ${nhan} nào khớp bộ lọc` : `Chưa có ${nhan} nào`)}
          moTa={rong?.moTa ?? (dangLoc ? 'Đổi hoặc bỏ bớt điều kiện lọc để xem thêm.' : undefined)}
        />
      )}
      {/* Bộ đếm DUY NHẤT của màn (khuôn F 27/11 — không số trên tab / tiêu đề). */}
      <PhanTrang trang={trang} soTrang={soTrang} tong={tong} moiTrang={moiTrang} nhan={nhan} />
      <Khe>{ghiChu}</Khe>
    </KhungXemNhanh>
    </KhungChon>
  )
}
