'use client'

/**
 * "Bảng team" v2 — ghép Data view DS theo canvas WorkBangTeam (CEO duyệt 23/11): DataViewToolbar (tìm bo tròn, + Việc
 * mới = mở dòng "+ Việc mới" tạo tại chỗ ở tab Mọi việc — CEO 25/11 bỏ hộp Tạo việc, tab Mọi người · Gấp, Lọc · ⇅ · ⚙ +
 * dạng xem như Ticket) · Table / ListView / KanbanBoard · thanh hàng loạt mặt nổi (`ThanhHangLoatViec`). Lọc / sắp / tab /
 * dạng xem ở URL (docs/CHUAN-FILTER.md): `tab`, `q`, trường lọc `TRUONG_VIEC` (bang/locTruong, chip ở nhãn cột), `cot`/`chieu`,
 * `bo_cuc`. Dữ liệu + quyền qua server action (app/work/actions.ts); lọc chạy trên các việc RPC đã cho xem. Ô / Table /
 * Kanban / lọc: DangXemViec.
 *
 * ponytail: tab "Lâu không đụng" + cột "Cập nhật" chưa làm — `work_bang_team` chưa trả `updated_at`.
 */
import { KhungXemViec, useXemViec } from './KhungXemViec'
import { quanLyCotTu } from '@/components/ui/thuoc-tinh-cot'
import { Suspense, useEffect, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Plus } from '@phosphor-icons/react/ssr'
import { boDau, KhungChon, OTimKiem, PhanTrang, ThanhDaChon } from '@/bang'
import type { NenTang, ViecTeamRow } from '@/app/work/actions'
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
import { nhanChip, soNgayToiHan } from '@/lib/work'
import { GOI_Y_THEM, NguoiChinh, taoNhanhViec, type GiaTriNhap } from './chung'
import {
  BangViec,
  COT_TEAM as COT,
  docSap,
  docXem,
  KanbanViec,
  LOC_COT,
  MenuViec,
  NGHIA,
  soNgayKhongDung,
  soSanh,
  TEN_COT,
  useLocViec,
  useOViec,
  useViecNhap,
  XEM_VIEC,
  type Sap,
} from './DangXemViec'
import { KhungThaoTacViec, ThanhHangLoatViec } from './HangLoat'

type Nguon = 'ticket' | 'bh' | 'bao_tri' | 'loi'
type Tab = 'moi' | 'gap' | 'lau' | Nguon
// Tab theo NGUỒN (đề xuất menu 15/12, lát 2): việc cần làm gom về khu Việc, mỗi nguồn một tab.
const TAB: { v: Tab; ten: string }[] = [
  { v: 'moi', ten: 'Mọi người' },
  { v: 'gap', ten: 'Gấp' },
  { v: 'lau', ten: 'Lâu không đụng' },
  { v: 'ticket', ten: 'Ticket' },
  { v: 'bh', ten: 'Kích hoạt BH' },
  { v: 'bao_tri', ten: 'Bảo trì' },
  { v: 'loi', ten: 'Thay lõi' },
]
const TIEN_TO: Record<string, Nguon> = { ticket: 'ticket', serial: 'bh', visit: 'bao_tri', plan: 'bao_tri', loi: 'loi' }
/** Nguồn của việc: việc tự sinh theo `origin_ref`; việc tay gắn ticket cũng tính là Ticket. HÀM THUẦN. */
export const nguonViec = (v: Pick<ViecTeamRow, 'origin_ref' | 'links'>): Nguon | null =>
  TIEN_TO[(v.origin_ref ?? '').split(':')[0]] ?? (v.links?.some((l) => l.loai === 'ticket') ? 'ticket' : null)
/** Ngưỡng "Lâu không đụng" (canvas WkBangLau): chưa xong và ≥ 14 ngày không ai sửa / ghi nhật ký / bình luận. */
const NGAY_LAU = 14
const XONG = new Set(['done', 'cancelled'])
/** Gấp = chưa xong và (P1 hoặc quá hạn / hạn hôm nay) — chip FilterBar của canvas. */
const laGap = (v: ViecTeamRow) =>
  !XONG.has(v.status) && (v.priority === 1 || (!!v.due_at && soNgayToiHan(v.due_at) <= 0))

const laLau = (v: ViecTeamRow) => !XONG.has(v.status) && (soNgayKhongDung(v) ?? 0) >= NGAY_LAU

const ganVoi = (v: Pick<ViecTeamRow, 'team_name' | 'links' | 'sub_n'>) =>
  [v.team_name, v.links?.[0] ? nhanChip(v.links[0]).ten : v.sub_n ? `${v.sub_n} việc con` : '']
    .filter(Boolean)
    .join(' · ')
const chuoiTim = (v: ViecTeamRow) =>
  boDau(
    [
      v.ref,
      v.title,
      v.creator_ten,
      ...(v.links ?? []).map((l) => nhanChip(l).ten),
      ...v.assignees.map((a) => a.ten),
    ].join(' '),
  )
export function BangTeam({
  rows,
  nenTang,
  onMo,
}: {
  rows: ViecTeamRow[]
  nenTang: NenTang
  /** Mở thẻ xem nhanh / chi tiết (màn nối). */
  onMo?: (id: number) => void
}) {
  const router = useRouter()
  const pathname = usePathname()
  const spRo = useSearchParams()
  const sp = new URLSearchParams(spRo.toString())
  const dangXem = docXem(sp)
  const xemViec = useXemViec()
  const c = useCotBang(COT, { url: true })
  const moViec = (id: number) => {
    xemViec.mo(id)
    onMo?.(id)
  }
  const { lamMoi, o } = useOViec(nenTang, moViec, c.doRong.nguoi)
  const themRef = useRef<DongThemRef>(null)
  // Bấm nút chính khi đang ở tab khác: đổi tab trước, dòng thêm dựng xong mới mở (ref, không setState trong effect).
  const moSau = useRef(false)

  // ── URL → điều kiện ──
  const tab: Tab = TAB.find((t) => t.v === sp.get('tab'))?.v ?? 'moi'
  const q = sp.get('q') ?? ''
  const datUrl = (sua: Record<string, string | null>) => {
    const p = new URLSearchParams(sp)
    for (const [k, gt] of Object.entries(sua)) {
      if (gt) p.set(k, gt)
      else p.delete(k)
    }
    p.delete('trang')
    router.replace(`${pathname}${p.size ? `?${p}` : ''}`, { scroll: false })
  }
  const doiXem = (v: typeof dangXem) => datUrl({ bo_cuc: v === 'danh-sach' ? null : v })
  const lv = useLocViec({ rows, nenTang, sp, datUrl, coCapNhat: true })
  const dk = lv.dk
  // "+ Việc mới" chỉ ở tab Mọi việc KHÔNG lọc: việc vừa tạo (mình là Chính, không team, Cần làm, chưa gấp/lâu) phải
  // hiện ngay — đang lọc người/trạng thái/team/từ khoá thì nó lọt khỏi màn sau toast "Đã tạo" (review 25/11).
  const choThem = tab === 'moi' && !q && !dk.length
  const { cotUrl, sap } = docSap(sp, { cot: tab === 'gap' ? 'han' : tab === 'lau' ? 'cn' : 'uu', tang: true })
  const datSap = (s: Sap | null) =>
    datUrl({
      cot: s?.cot ?? null,
      chieu: s ? (s.tang ? 'asc' : 'desc') : null,
    })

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

  // ── Lọc + sắp ──
  const tim = boDau(q.trim())
  const nguon = (t: Tab) => (t === 'moi' ? rows : t === 'gap' ? rows.filter(laGap) : t === 'lau' ? rows.filter(laLau) : rows.filter((v) => nguonViec(v) === t))
  const dong = lv
    .loc(nguon(tab))
    .filter((v) => !tim || chuoiTim(v).includes(tim))
    .sort(soSanh(sap))
  const thamSo = {
    tab,
    q: q || undefined,
    ...Object.fromEntries(lv.khoa.map((k) => [k, sp.get(k) ?? undefined])),
    cot: cotUrl ?? undefined,
    chieu: cotUrl ? (sap.tang ? 'asc' : 'desc') : undefined,
    // Màn không phân trang → dòng nào biến khỏi màn (sửa tại chỗ sang Xong ở tab Gấp…) thì bỏ chọn hết, để thao tác
    // hàng loạt không sửa ngầm dòng đã khuất (gói bang/ giữ lựa chọn khi lật trang — ở đây không có trang để lật).
    hien: dong.map((v) => v.id).join(','),
  }

  const cotDs: CotDanhSach<ViecTeamRow>[] = [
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
      id: 'gan',
      ten: 'Team · gắn với',
      rong: 'minmax(0,1fr)',
      anKhiHep: true,
      dienThoai: 'duoi',
      o: (v) => <span className="min-w-0 truncate text-muted-foreground">{ganVoi(v)}</span>,
    },
    {
      id: 'tt',
      ten: 'Trạng thái',
      rong: '120px',
      dienThoai: 'duoiPhai',
      o: (v) => o(v, 'tt'),
    },
    {
      id: 'han',
      ten: 'Hạn',
      rong: '104px',
      phai: true,
      dienThoai: 'trenPhai',
      o: (v) => o(v, 'han'),
    },
    {
      id: 'chinh',
      ten: 'Chính',
      rong: '40px',
      anKhiHep: true,
      o: (v) => <NguoiChinh nguoi={v.assignees} />,
    },
  ]

  const xem =
    // Kanban ở chỗ được thêm: luôn vẽ đủ cột (kể cả chưa có việc) — tạo thẳng vào cột, tạo xong focus không rơi.
    dangXem === 'kanban' && choThem ? (
      <KanbanViec dong={dong} rows={rows} phu={ganVoi} moViec={moViec} lamMoi={lamMoi} onTao={(ten, status) => taoTai(ten, { status })} themRef={themRef} />
    ) : rows.length === 0 && !nhap ? (
      <EmptyState
        size="sm"
        tieuDe="Chưa có việc nào"
        moTa="Việc bạn được xem sẽ hiện ở đây. Tạo việc đầu tiên bằng nút + Việc mới."
      />
    ) : dong.length === 0 && tab === 'lau' && !q && !dk.length ? (
      // Chỉ có điều kiện của tab → đây là tin TỐT, không phải "lọc sai".
      <EmptyState
        size="sm"
        tieuDe="Không có việc nào bị bỏ quên"
        moTa={`Mọi việc chưa xong đều được cập nhật trong ${NGAY_LAU} ngày qua.`}
      />
    ) : dong.length === 0 && !nhap ? (
      // Như Ticket: rỗng vì lọc → EmptyState `loc`; gỡ điều kiện ở nút Lọc ("Xoá bộ lọc") hoặc nhãn cột.
      <EmptyState size="sm" kieu="loc" tieuDe="Không có việc nào khớp bộ lọc" moTa="Thử bỏ bớt từ khoá hoặc điều kiện lọc." />
    ) : dangXem === 'kanban' ? (
      <KanbanViec
        dong={dong}
        rows={rows}
        phu={ganVoi}
        moViec={moViec}
        lamMoi={lamMoi}
      />
    ) : dangXem === 'gon' || dangXem === 'tron' ? (
      <ListView
        aria-label="Bảng team"
        tron={dangXem === 'tron'}
        chon={{ moTa: (v) => `việc ${v.ref}`, nhan: 'việc' }}
        cot={cotDs}
        dong={dong}
        khoa={(v) => String(v.id)}
        onMo={(v) => moViec(v.id)}
        moKhi="ten"
        dongNhap={nhap ? oNhapDs : undefined}
        menuDong={(v) => <MenuViec v={v} moViec={moViec} />}
      />
    ) : (
      <BangViec
        luoi={dangXem === 'bang'}
        dong={dong}
        c={c}
        sap={sap}
        sapMacDinh={!cotUrl}
        onSap={datSap}
        moLoc={lv.moLoc}
        o={o}
        menu={(v) => <MenuViec v={v} moViec={moViec} />}
        dongNhap={nhap ? (id) => (id === 'viec' ? moi.oGo : vn.o(id)) : undefined}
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
            tieuDe="Bảng team"
            timKiem={
              <Suspense>
                <OTimKiem placeholder="Tìm tiêu đề, mã việc, khách…" aria-label="Tìm việc" />
              </Suspense>
            }
            nutChinh={
              <Button
                onClick={() => {
                  if (choThem) return themRef.current?.mo()
                  // Đổi về tab Mọi việc + bỏ lọc (giữ sắp xếp) để việc vừa tạo hiện ngay; dòng dựng xong mới mở.
                  moSau.current = true
                  datUrl({ tab: null, q: null, ...lv.boHet })
                }}
              >
                <Plus aria-hidden="true" />
                Việc mới
              </Button>
            }
            tabs={
              <Tabs value={tab} onValueChange={(t) => datUrl({ tab: t === 'moi' ? null : t })}>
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
            xemNhanh={xemViec.id != null}
            onXemNhanh={(bat) => (bat ? dong[0] && xemViec.mo(dong[0].id) : xemViec.dong())}
          />

          <KhungThaoTacViec nenTang={nenTang} xong={lamMoi}>
          <KhungChon
            khoaTrang={dong.map((v) => String(v.id))}
            tong={dong.length}
            bat={dangXem !== 'kanban'}
            thamSo={thamSo}
          >
            {xem}
            {/* Kanban có "+ Việc mới" ở chân từng cột. */}
            {choThem && dangXem !== 'kanban' && !moi.mo && (
              <div className={khungNutThem((dangXem === 'bang' || dangXem === 'danh-sach') && dong.length ? 'bang' : 'ds')}>{moi.nut}</div>
            )}
            <ThanhDaChon nhan="việc">
              <ThanhHangLoatViec nenTang={nenTang} xong={lamMoi} />
            </ThanhDaChon>
          </KhungChon>
          </KhungThaoTacViec>
          {/* Bộ đếm DUY NHẤT của màn (khuôn F — CEO 27/11): màn không phân trang → luôn 1 trang. Kanban đếm ở từng cột. */}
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
