'use client'

/**
 * "Việc của tôi" v2 — ghép Data view DS theo canvas bản 23 (CEO duyệt 23/11): DataViewToolbar (tìm bo tròn, + Việc mới,
 * tab Đang mở · Quá hạn · Tôi giao · Đã xong, dạng xem) + ba dạng xem (tab Đang mở có dòng "+ Việc mới" tạo tại chỗ —
 * CEO 25/11 bỏ hộp Tạo việc; nút chính thanh công cụ mở dòng đó): Danh sách (ListView nhóm
 * theo hạn, sửa tại chỗ) · Bảng (Table DS, chọn dòng + thanh hàng loạt) · Kanban (theo trạng thái, kéo thả).
 * Bảng / Kanban / ô sửa / Lọc dùng chung với Bảng team (DangXemViec). Thanh công cụ như Ticket (chuẩn gốc 09/12): Lọc ·
 * ⇅ · ⚙ (Bố cục + Cột hiển thị) · dạng xem. URL: `tab`, `q`, trường lọc, `cot`/`chieu`, `bo_cuc`. Dữ liệu + quyền qua
 * server action (app/work/actions.ts).
 */
import { Suspense, useEffect, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Plus } from '@phosphor-icons/react/ssr'
import { KhungChon, OTimKiem, PhanTrang, ThanhDaChon } from '@/bang'
import { type NenTang, type ViecRow } from '@/app/work/actions'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { Button } from '@/components/ui/button'
import { khungNutThem, useDongMoi, type DongThemRef } from '@/components/ui/dong-them'
import { CaiDatHienThi, DataViewToolbar, TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { EmptyState } from '@/components/ui/empty-state'
import { ListView, NhanDau, NutMoMa, NutMoTen, type CotDanhSach } from '@/components/ui/list-view'
import { CHON_BANG, phanTrangLuoi } from '@/components/ui/table-styles'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useCotBang } from '@/components/ui/use-cot-bang'
import { nhanChip, nhomTheoHan } from '@/lib/work'
import { KhungXemViec, useXemViec } from './KhungXemViec'
import { quanLyCotTu } from '@/components/ui/thuoc-tinh-cot'
import { GOI_Y_THEM, NguoiChinh, taoNhanhViec, VAI, type GiaTriNhap } from './chung'
import {
  BangViec,
  COT_VIEC as COT,
  docSap,
  docXem,
  KanbanViec,
  LOC_COT,
  MenuViec,
  NGHIA,
  soSanh,
  TEN_COT,
  useLocViec,
  useOViec,
  useViecNhap,
  XEM_VIEC,
  type Sap,
} from './DangXemViec'
import { KhungThaoTacViec, ThanhHangLoatViec } from './HangLoat'

type Tab = 'mo' | 'qua-han' | 'toi-giao' | 'xong'
const TAB: { v: Tab; ten: string }[] = [
  { v: 'mo', ten: 'Đang mở' },
  { v: 'qua-han', ten: 'Quá hạn' },
  { v: 'toi-giao', ten: 'Tôi giao' },
  { v: 'xong', ten: 'Đã xong' },
]

/** Trạng thái rỗng theo tab: nói thứ gì sẽ hiện ở đây (EmptyState `that`). */
const RONG: Record<Tab, { tieuDe: string; moTa: string }> = {
  mo: {
    tieuDe: 'Không còn việc nào đang mở',
    moTa: 'Việc bạn phụ trách, làm cùng, duyệt hoặc theo dõi sẽ hiện ở đây.',
  },
  'qua-han': {
    tieuDe: 'Không có việc trễ hạn',
    moTa: 'Việc quá hạn mà chưa xong sẽ hiện ở đây.',
  },
  'toi-giao': {
    tieuDe: 'Bạn chưa giao việc nào',
    moTa: 'Việc bạn tạo cho người khác làm sẽ hiện ở đây.',
  },
  xong: {
    tieuDe: 'Chưa xong việc nào trong 7 ngày qua',
    moTa: 'Việc đã xong trong 7 ngày gần nhất sẽ hiện ở đây.',
  },
}

/** "Vai · gắn với": vai của mình (không vai = Tôi giao) · liên kết ERP đầu tiên, không có thì số việc con. */
function vaiGan(v: ViecRow) {
  const vai = v.my_role ? (VAI[v.my_role] ?? v.my_role) : 'Tôi giao'
  const gan = v.links?.[0] ? nhanChip(v.links[0]).ten : v.sub_n ? `${v.sub_n} việc con` : ''
  return gan ? `${vai} · ${gan}` : vai
}

const khop = (v: ViecRow, q: string) =>
  !q || `${v.ref} ${v.title}`.toLocaleLowerCase('vi').includes(q.toLocaleLowerCase('vi'))

export function ViecCuaToi({
  rows,
  xongTuanNay,
  nenTang,
}: {
  rows: ViecRow[]
  xongTuanNay: ViecRow[]
  nenTang: NenTang
}) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const tab = (TAB.some((t) => t.v === sp.get('tab')) ? sp.get('tab') : 'mo') as Tab
  const q = sp.get('q') ?? ''
  const spUrl = new URLSearchParams(sp.toString())
  const dangXem = docXem(spUrl)
  const xem = useXemViec()
  const c = useCotBang(COT, { url: true })
  const { lamMoi, o } = useOViec(nenTang, xem.mo, c.doRong.nguoi)
  const datUrl = (sua: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString())
    for (const [k, gt] of Object.entries(sua)) {
      if (gt) p.set(k, gt)
      else p.delete(k)
    }
    router.replace(`${pathname}${p.size ? `?${p}` : ''}`, { scroll: false })
  }
  const doiXem = (v: typeof dangXem) => datUrl({ bo_cuc: v === 'danh-sach' ? null : v })
  const nguonLoc = [...rows, ...xongTuanNay]
  const lv = useLocViec({ rows: nguonLoc, nenTang, sp: spUrl, datUrl })
  // Dòng "+ Việc mới" chỉ ở tab Đang mở, không từ khoá / lọc: việc vừa tạo (mình là Chính, chưa hạn) chỉ hiện ở đó — tạo ở
  // tab khác / khi đang tìm, lọc thì dòng mới biến mất ngay khỏi mắt.
  const choThem = tab === 'mo' && !q && !lv.dk.length
  const themRef = useRef<DongThemRef>(null)
  // Bấm nút chính khi đang ở tab khác: đổi tab trước, dòng thêm dựng xong mới mở (ref, không setState trong effect).
  const moSau = useRef(false)
  useEffect(() => {
    if (!choThem || !moSau.current) return
    moSau.current = false
    themRef.current?.mo()
  }, [choThem])
  const taoTai = async (ten: string, them?: GiaTriNhap) => {
    const ok = await taoNhanhViec(ten, them)
    if (ok) lamMoi()
    return ok
  }
  // Hàng mẫu y hệt dòng thật (Thường · Mới · tên · Cần làm · — · Chính = mình), chọn từng mục rồi Enter ở ô tên.
  const vn = useViecNhap(nenTang)
  // Hàng nháp của Danh sách / Bảng (Kanban có DongThem riêng ở chân cột — ref nhường cho nó).
  const moi = useDongMoi({
    nhan: 'Việc mới',
    placeholder: GOI_Y_THEM,
    onTao: async (ten) => {
      const ok = await taoTai(ten, vn.giaTri())
      if (ok) vn.datLai()
      return ok
    },
    onDong: vn.datLai,
    ref: dangXem === 'kanban' ? undefined : themRef,
  })
  const nhap = choThem && moi.mo
  /** Ô hàng nháp của Danh sách: cột Việc = nhãn ưu tiên + mã "Mới" + ô gõ tên (như dòng thật), cột khác = ô nháp. */
  const oNhapDs = (id: string) =>
    id === 'viec' ? (
      <>
        <NhanDau gon>{vn.o('uu')}</NhanDau>
        {vn.o('ma')}
        {moi.oGo}
      </>
    ) : (
      vn.o(id)
    )
  const { cotUrl, sap } = docSap(spUrl, { cot: 'han', tang: true })

  const cuaToi = rows.filter((v) => v.my_role)
  const nguon: Record<Tab, ViecRow[]> = {
    mo: cuaToi,
    'qua-han': cuaToi.filter((v) => nhomTheoHan(v.due_at) === 'qua_han'),
    'toi-giao': rows.filter((v) => !v.my_role),
    xong: xongTuanNay,
  }
  const loc = lv.loc(nguon[tab]).filter((v) => khop(v, q))
  // Danh sách + Kanban giữ thứ tự riêng (nhóm theo hạn / thứ tự cột); Bảng sắp theo `cot`/`chieu`, mặc định hạn gần.
  // Danh sách · Gọn · Bảng đều sắp theo cột (Gọn hết nhóm theo hạn từ 27/11); Kanban giữ thứ tự gốc trong cột.
  const dong = dangXem !== 'kanban' ? [...loc].sort(soSanh(sap)) : loc

  const chieu = cotUrl ? (sap.tang ? 'asc' : 'desc') : undefined
  const datSap = (s: Sap | null) => datUrl({ cot: s?.cot ?? null, chieu: s ? (s.tang ? 'asc' : 'desc') : null })

  const cot: CotDanhSach<ViecRow>[] = [
    {
      id: 'viec',
      ten: 'Việc',
      rong: 'minmax(0,2.4fr)',
      dienThoai: 'tren',
      o: (v) => (
        <>
          <NhanDau gon>{o(v, 'uu')}</NhanDau>
          <NutMoMa ma={v.ref} />
          <NutMoTen ten={v.title} />
        </>
      ),
    },
    {
      id: 'vai',
      ten: 'Vai · gắn với',
      rong: 'minmax(0,1fr)',
      anKhiHep: true,
      dienThoai: 'duoi',
      o: (v) => <span className="min-w-0 truncate text-muted-foreground">{vaiGan(v)}</span>,
    },
    { id: 'tt', ten: 'Trạng thái', rong: '120px', dienThoai: 'duoiPhai', o: (v) => o(v, 'tt') },
    { id: 'han', ten: 'Hạn', rong: '104px', phai: true, dienThoai: 'trenPhai', o: (v) => o(v, 'han') },
    { id: 'chinh', ten: 'Chính', rong: '40px', anKhiHep: true, o: (v) => <NguoiChinh nguoi={v.assignees} /> },
  ]

  const dangLoc = !!q || lv.dk.length > 0
  const rong = !dong.length && (
    <EmptyState
      size="sm"
      kieu={dangLoc ? 'loc' : 'that'}
      tieuDe={dangLoc ? (q && !lv.dk.length ? `Không có việc nào khớp “${q}”` : 'Không có việc nào khớp bộ lọc') : RONG[tab].tieuDe}
      moTa={dangLoc ? 'Thử bỏ bớt từ khoá hoặc điều kiện lọc.' : RONG[tab].moTa}
    />
  )

  return (
    <KhungXemViec ds={dong} nenTang={nenTang} cot={{ ds: COT, thuTu: c.thuTu, an: c.an, quanLy: quanLyCotTu(COT, c) }}>
      <TrangDuLieu>
        <CauHinhBangDs
          giaoDien={{ ...O_TIM_PILL, ...CHON_BANG, ...(dangXem === 'bang' ? { phanTrang_khung: phanTrangLuoi } : {}) }}
          thanhHangLoat="surface"
          tenCot={TEN_COT}
          nghiaSapXep={NGHIA}
        >
          <DataViewToolbar
            tieuDe="Việc của tôi"
            timKiem={
              <Suspense>
                <OTimKiem placeholder="Tìm tiêu đề, mã việc…" />
              </Suspense>
            }
            nutChinh={
              <Button
                onClick={() => {
                  if (choThem) return themRef.current?.mo()
                  moSau.current = true
                  datUrl({ tab: null, q: null, ...lv.boHet })
                }}
              >
                <Plus aria-hidden="true" />
                Việc mới
              </Button>
            }
            tabs={
              <Tabs value={tab} onValueChange={(t) => datUrl({ tab: t === 'mo' ? null : t })}>
                <TabsList variant="pill" aria-label="Nhóm việc">
                  {TAB.map((t) => (
                    <TabsTrigger key={t.v} value={t.v}>
                      {t.ten}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            }
            loc={lv.nut(
              (id) => (dangXem === 'bang' || dangXem === 'danh-sach') && dong.length > 0 && c.hien.some((x) => LOC_COT[x.id] === id),
            )}
            caiDat={
              <CaiDatHienThi
                dangXem={dangXem}
                onDoiXem={doiXem}
                dangXemCo={XEM_VIEC}
                cot={c.thuTu.map((id) => COT.find((x) => x.id === id)!)}
                onDoiChoCot={c.doiCho}
                cotAn={c.an}
                onCotAn={(an) => COT.forEach((x) => c.anHien(x.id, !an.includes(x.id)))}
                sapXep={{ ...sap, macDinh: !cotUrl }}
                onSapXep={datSap}
              />
            }
            dangXem={dangXem}
            onDoiXem={doiXem}
            dangXemCo={XEM_VIEC}
            xemNhanh={xem.id != null}
            onXemNhanh={(bat) => (bat ? dong[0] && xem.mo(dong[0].id) : xem.dong())}
          />

          {/* Danh sách + Bảng đều chọn dòng được (ô chọn ẩn chờ rê); Kanban không có ô chọn. */}
          <KhungThaoTacViec nenTang={nenTang} xong={lamMoi}>
          <KhungChon
            khoaTrang={dong.map((v) => String(v.id))}
            tong={dong.length}
            bat={dangXem !== 'kanban'}
            thamSo={{
              tab,
              q: q || undefined,
              ...Object.fromEntries(lv.khoa.map((k) => [k, sp.get(k) ?? undefined])),
              cot: cotUrl ?? undefined,
              chieu,
              hien: dong.map((v) => v.id).join(','),
            }}
          >
            {dangXem === 'gon' || dangXem === 'tron' ? (
              // Rỗng → chỉ EmptyState, không vẽ hàng tiêu đề cột trơ trọi bên dưới (CEO 25/11: "thừa").
              <>
                {(!nhap && rong) || (
                <ListView
                  aria-label="Việc của tôi"
                  tron={dangXem === 'tron'}
                  // Ô chọn = cột riêng của ListView (CEO 03/12, thẳng cột Bảng); CEO 23/11: ô tick CHỈ để chọn.
                  chon={{ moTa: (v) => `việc ${v.ref}`, nhan: 'việc' }}
                  cot={cot}
                  dong={dong}
                  khoa={(v) => String(v.id)}
                  onMo={(v) => xem.mo(v.id)}
                  dangMo={xem.id ? String(xem.id) : null}
                  moKhi="ten"
                  dongNhap={nhap ? oNhapDs : undefined}
                  menuDong={(v) => <MenuViec v={v} moViec={xem.mo} />}
                  // Không nhóm theo hạn: phân loại đã có tab (CEO 27/11 "hiển thị theo tab, bảng sát nhãn cột").
                />
                )}
                {choThem && !moi.mo && <div className={khungNutThem('ds')}>{moi.nut}</div>}
              </>
            ) : dangXem === 'kanban' ? (
              // Chỗ được thêm (tab Đang mở, không từ khoá) luôn vẽ cột kể cả chưa có việc — tạo thẳng vào cột.
              (!choThem && rong) || (
                <KanbanViec
                  dong={dong}
                  rows={loc}
                  phu={vaiGan}
                  moViec={xem.mo}
                  lamMoi={lamMoi}
                  onTao={choThem ? (ten, status) => taoTai(ten, { status }) : undefined}
                  themRef={themRef}
                />
              )
            ) : (
              <>
                {(!nhap && rong) || (
                  <BangViec
                    luoi={dangXem === 'bang'}
                    dong={dong}
                    c={c}
                    sap={sap}
                    sapMacDinh={!cotUrl}
                    onSap={datSap}
                    moLoc={lv.moLoc}
                    o={o}
                    dongNhap={nhap ? (id) => (id === 'viec' ? moi.oGo : vn.o(id)) : undefined}
                    menu={(v) => <MenuViec v={v} moViec={xem.mo} />}
                  />
                )}
                {choThem && !moi.mo && <div className={khungNutThem('bang')}>{moi.nut}</div>}
              </>
            )}
            <ThanhDaChon nhan="việc">
              <ThanhHangLoatViec nenTang={nenTang} xong={lamMoi} />
            </ThanhDaChon>
          </KhungChon>
          </KhungThaoTacViec>
          {/* Bộ đếm DUY NHẤT của màn (khuôn F — CEO 27/11): không phân trang → luôn 1 trang. Kanban đếm ở từng cột. */}
          {dangXem !== 'kanban' && dong.length > 0 && (
            <Suspense>
              <PhanTrang trang={1} soTrang={1} tong={dong.length} nhan="việc" />
            </Suspense>
          )}
        </CauHinhBangDs>
      </TrangDuLieu>
    </KhungXemViec>
  )
}
