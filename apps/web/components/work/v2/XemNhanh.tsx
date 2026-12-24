'use client'

/**
 * "Xem nhanh một việc" v2 — dữ liệu `the` cho khung DS `XemNhanh` (components/ui/xem-nhanh.tsx: đầu "MÃ · tiêu đề", ‹ ›,
 * ✕, Esc, hàng tab, chân dính đáy). Bố cục theo thẻ Xem nhanh ticket F (CEO 26/11 "làm layout popup công việc cho giống
 * popup này" — mẫu app/ticket/_danh-sach/xem-nhanh-f.tsx): tab line có icon Tổng quan · Việc con · Hoạt động · Liên kết;
 * Tổng quan = nhóm gập/mở (Accordion) gồm dòng icon + nhãn mờ · giá trị sửa tại chỗ; không chân thẻ (đổi xong ở ô Trạng thái).
 * Khác mẫu có chủ đích: mỗi hành động MỘT chỗ (không lặp ở nhóm và chân); trường trống hiện "—" (không lặp tên nhãn).
 * Nghiệp vụ giữ y bản trước (quyền `co_the_sua`, việc con, chặn/đang chặn, @nhắc tên, nhật ký). Mọi action trả `KQ`.
 */
import { xemPhu } from '@/components/ui/detail-styles'
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react'
import Link from 'next/link'
import {
  AddressBook,
  ArrowRight,
  CalendarBlank,
  ChatText,
  CircleHalf,
  Flag,
  HourglassMedium,
  House,
  LinkSimple,
  LockSimple,
  ListChecks,
  Plus,
  Prohibit,
  Receipt,
  Ticket as IconTicket,
  TreeStructure,
  User,
  Users,
  UsersThree,
  X,
} from '@phosphor-icons/react/ssr'
import { boDau, type MucChon } from '@/bang'
import {
  boErp,
  boNguoi,
  boPhuThuoc,
  chiTietViec,
  doiTrangThai,
  ganErp,
  ganNguoi,
  suaViec,
  taoViecCon,
  themBinhLuan,
  themPhuThuoc,
  timErp,
  timViec,
  type ChiTietViec,
  type KQ,
  type NenTang,
} from '@/app/work/actions'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Alert, AlertActions, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback, chuCaiDau } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { useDongMoi } from '@/components/ui/dong-them'
import { dongCuoi, dongTrong } from '@/components/ui/list-view-styles'
import { ListView, NutMoTen } from '@/components/ui/list-view'
import { ComboboxPanel } from '@/components/ui/combobox'
import { Command, CommandItem, CommandList } from '@/components/ui/command'
import { Composer } from '@/components/ui/composer'
import { ChipTrangThai, OSuaHan, OSuaNguoi, OSuaNhan, OSuaNhieuNguoi, OSuaTrangThai, type MucNhan } from '@/components/ui/inline-edit'
import { cat, nguoi, nutThem } from '@/components/ui/inline-edit-styles'
import { menuContent } from '@/components/ui/menu-styles'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { ThuocTinhCot, TuyChinhCot, type QuanLyCot } from '@/components/ui/thuoc-tinh-cot'
import type { CotBang } from '@/components/ui/use-cot-bang'
import { COT_VIEC } from './DangXemViec'
import { Skeleton, VungDoc } from '@/components/ui/skeleton'
import { thongBao } from '@/components/ui/sonner'
import { Textarea } from '@/components/ui/textarea'
import { Timeline, type MucTimeline } from '@/components/ui/timeline'
import { TooltipNhanh } from '@/components/ui/tooltip'
import type { XemNhanh as KhungXemNhanh } from '@/components/ui/xem-nhanh'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { cn } from '@/lib/utils'
import {
  chenNhac,
  chiaTheoNhac,
  duongDanLink,
  moTaNhatKy,
  NHAN_LOAI_LINK,
  NHAN_TRANG_THAI,
  nhanChip,
  tokenNhac,
  type LoaiLink,
} from '@/lib/work'
import { chac, doiNguoiChinh, HanChu, hanLuu, hanO, TT, UU, type Uu } from './chung'

type Ct = ChiTietViec
type ViecNho = Ct['subtasks'][number]
type The = NonNullable<Parameters<typeof KhungXemNhanh>[0]['the']>

/** Tab của thẻ (bên gọi giữ — lật ‹ › giữ tab, đóng thẻ về Tổng quan). */
export const TAB_VIEC = ['tong', 'con', 'hd', 'lk'] as const
export type TabViec = (typeof TAB_VIEC)[number]

const LOAI: LoaiLink[] = ['khach', 'ticket', 'don']
const ICON_LOAI: Record<LoaiLink, ReactNode> = {
  khach: <AddressBook aria-hidden="true" />,
  ticket: <IconTicket aria-hidden="true" />,
  don: <Receipt aria-hidden="true" />,
}
const CHO_TRONG: Record<LoaiLink, string> = {
  khach: 'Gõ tên khách, mã hoặc số điện thoại…',
  ticket: 'Gõ mã ticket hoặc nội dung…',
  don: 'Gõ mã đơn hoặc tên khách…',
}
const PHAM_VI: Record<string, string> = { private: 'Chỉ mình tôi', team: 'Cả team', company: 'Toàn công ty' }
/** Vai phụ (owner = "Người chính" riêng một dòng). */
// CEO 27/11: bỏ hàng Duyệt + Theo dõi ở thẻ — "chỉ cần người làm task". Vai reviewer/watcher trong DB giữ nguyên
// (người đang có vai đó vẫn thấy việc), chỉ không còn chỗ gán trên thẻ.
const VAI_PHU = [{ v: 'doer', ten: 'Làm cùng', icon: <Users aria-hidden="true" /> }] as const
const roi = (s: string) => s === 'done' || s === 'cancelled'
/** Icon nhãn dòng thuộc tính theo cột bảng việc (cột bảng không mang icon). */
const ICON_COT: Record<string, ReactNode> = {
  tt: <CircleHalf aria-hidden="true" />,
  uu: <Flag aria-hidden="true" />,
  han: <CalendarBlank aria-hidden="true" />,
  nguoi: <User aria-hidden="true" />,
}

const PHU = xemPhu
/** Hàng chip trong ô PropertyList (liên kết): xuống dòng khi hẹp. */
const HANG = 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-none border-current'
const CUM = 'inline-flex min-w-0 items-center gap-0.5 border-none border-current'
/** Danh sách người của một vai khi CHỈ XEM: mỗi người một dòng (cao 32 = dòng nhãn). */
const DOC = 'flex min-w-0 flex-col items-start border-none border-current'
/** Khung pop chọn có tìm — y PopoverContent của `OSuaNguoi`. */
const KHUNG_CHON = cn(
  menuContent,
  'w-auto min-w-[240px] max-w-[calc(100vw-16px)] max-h-(--radix-popover-content-available-height)',
)
/** Cột dọc của một tab (như khối tab của ticket F). */
const COT = 'flex flex-col gap-3 border-none border-current'

const mucTT = (s: string) => TT.find((m) => m.gt === s) ?? { gt: s, nhan: NHAN_TRANG_THAI[s] ?? s }

/** Một dòng trường như mẫu ticket F: icon + nhãn mờ (cột trái) · giá trị; trống → "—" (không lặp tên trường). */
function Truong({ icon, nhan, children }: { icon: ReactNode; nhan: string; children?: ReactNode }) {
  return (
    <PropertyRow
      nhan={
        <>
          {icon}
          {nhan}
        </>
      }
    >
      {children}
    </PropertyRow>
  )
}

/** Mọi tab dùng chung: chi tiết đã tải + hai cách ghi. */
type Ctx = {
  ct: Ct
  nenTang: NenTang
  sua: boolean
  /** Ghi một lần: lỗi → toast (thẻ giữ nguyên), trả false; xong → tải lại + báo màn. */
  chay: (p: Promise<KQ<unknown>>, viec: string) => Promise<boolean>
  /** Cho ô sửa tại chỗ DS: lỗi phải NÉM (ô trả giá trị cũ + toast Thử lại); ô tự báo xong + Hoàn tác. */
  luu: (p: Promise<KQ<unknown>>) => Promise<void>
  sau: () => Promise<void>
  onMoViec: (id: number) => void
  cot: CotXemViec
}

/** Cột bảng việc đang xem → dòng thuộc tính + "Tuỳ chỉnh" (khuôn 08/12 B4). Không có bảng (Tự sinh) → cột mặc định, không Tuỳ chỉnh. */
export type CotXemViec = { ds: readonly CotBang[]; thuTu?: readonly string[]; an?: readonly string[]; quanLy?: QuanLyCot }

/**
 * Tải chi tiết việc `taskId` và dựng `the` cho khung DS. `taskId` null → null (thẻ đóng). Đang tải / lỗi → thân thường
 * (Skeleton / Alert Thử lại), chưa có tab.
 */
export function useTheViec({
  taskId,
  ma,
  nenTang,
  tab,
  onTab,
  onDong,
  onMoViec,
  onDoi,
  cot = { ds: COT_VIEC },
}: {
  taskId: number | null
  /** Mã hiện ở đầu thẻ lúc đang tải (ref trong danh sách). */
  ma: string
  nenTang: NenTang
  tab: TabViec
  onTab: (v: TabViec) => void
  onDong: () => void
  /** Bấm việc con / việc cha / việc chặn → mở việc đó (thẻ nhảy sang, không đóng). */
  onMoViec: (id: number) => void
  /** Sau mỗi lần ghi thành công (màn gọi `router.refresh()`). */
  onDoi: () => void
  cot?: CotXemViec
}): The | null {
  const [tai, setTai] = useState<{ id: number; kq: KQ<Ct> } | null>(null)
  useEffect(() => {
    if (!taskId) return
    let huy = false
    void chiTietViec(taskId).then((kq) => {
      if (!huy) setTai({ id: taskId, kq })
    })
    return () => {
      huy = true
    }
  }, [taskId])
  const taiLai = useCallback(async () => {
    if (!taskId) return
    const kq = await chiTietViec(taskId)
    // Đã nhảy sang việc khác trong lúc chờ → bỏ kết quả cũ.
    setTai((cu) => (cu && cu.id !== taskId ? cu : { id: taskId, kq }))
  }, [taskId])
  const sau = useCallback(async () => {
    await taiLai()
    onDoi()
  }, [taiLai, onDoi])

  if (!taskId) return null
  if (!tai || tai.id !== taskId) return { ma, noiDung: <DangTai /> }
  if (!tai.kq.ok)
    return {
      ma,
      noiDung: (
        <Alert color="danger">
          <AlertTitle>Chưa mở được việc</AlertTitle>
          <AlertDescription>{tai.kq.loi}</AlertDescription>
          <AlertActions>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setTai(null)
                void taiLai()
              }}
            >
              Thử lại
            </Button>
            <Button size="sm" variant="ghost" onClick={onDong}>
              Đóng
            </Button>
          </AlertActions>
        </Alert>
      ),
    }

  const ct = tai.kq.duLieu
  const t = ct.task
  const c: Ctx = {
    ct,
    nenTang,
    sua: ct.co_the_sua,
    chay: async (p, viec) => {
      const kq = await p
      if (!kq.ok) {
        thongBao.loi(`${t.ref}: chưa ${viec} — ${kq.loi}`)
        return false
      }
      await sau()
      return true
    },
    luu: async (p) => {
      await chac(p)
      await sau()
    },
    sau,
    onMoViec,
    cot,
  }
  return {
    ma: t.ref,
    phu: t.title,
    // Tiêu đề lớn trên hàng tab (CEO 27/11, học Notion) — thay dòng "Tiêu đề" trong Tổng quan.
    tieuDe: <TieuDe value={t.title} sua={c.sua} onLuu={(title) => c.chay(suaViec(t.id, { title }), 'sửa tiêu đề')} />,
    thuocTinh: <ThuocTinh key={t.id} c={c} />,
    thaoTac: cot.quanLy && <TuyChinhCot cot={cot.ds} thuTu={cot.thuTu} an={cot.an} quanLyCot={cot.quanLy} />,
    tab: {
      value: tab,
      onDoi: (v) => onTab(v as TabViec),
      ds: [
        { gt: 'tong', nhan: 'Tổng quan', icon: <House aria-hidden="true" />, noiDung: <TongQuan key={t.id} c={c} /> },
        { gt: 'con', nhan: 'Việc con', icon: <ListChecks aria-hidden="true" />, noiDung: <ViecCon key={t.id} c={c} /> },
        { gt: 'hd', nhan: 'Hoạt động', icon: <ChatText aria-hidden="true" />, noiDung: <HoatDong key={t.id} c={c} /> },
        { gt: 'lk', nhan: 'Liên kết', icon: <LinkSimple aria-hidden="true" />, noiDung: <LienKet key={t.id} c={c} /> },
      ],
    },
    // Không chân thẻ (CEO 27/11 "bỏ CTA đánh dấu"): đổi xong qua ô Trạng thái ngay dưới tiêu đề, như Notion.
  }
}

function DangTai() {
  return (
    <>
      <VungDoc chu="Đang tải việc" />
      <div aria-busy="true" className="flex flex-col gap-3 border-none border-current">
        <Skeleton shape="pill" />
        <Skeleton shape="title" width="3/4" />
        <Skeleton width="1/2" />
        <Skeleton width="2/3" className="mt-5" />
        <Skeleton width="1/2" />
        <Skeleton width="2/3" />
      </div>
    </>
  )
}

/**
 * Thuộc tính của việc (≈ các cột bảng) — dưới tiêu đề, TRÊN hàng tab (học Notion, CEO 27/11): cảnh báo đang bị chặn ·
 * Trạng thái · Ưu tiên · Hạn · người theo vai · Team · Việc cha. Luôn hiện, không gập.
 */
function ThuocTinh({ c }: { c: Ctx }) {
  const { ct, nenTang, sua, chay, luu, sau, onMoViec } = c
  const t = ct.task
  const ic = (I: typeof User) => <I aria-hidden="true" />
  // Ô chọn người: khoá = email (uuid làm mã sẽ hiện ra cột mã của ComboboxPanel).
  const nguoiChon: MucChon[] = nenTang.nhan_su.map((n) => ({ gt: n.email, nhan: n.ten }))
  const idCua = (email: string | null) => nenTang.nhan_su.find((n) => n.email === email)?.id
  const chinh = ct.assignees.find((a) => a.role === 'owner')
  async function doiChinh(email: string | null) {
    const id = idCua(email)
    if (!id) throw new Error('không tìm thấy nhân sự')
    try {
      await doiNguoiChinh(t.id, ct.assignees, id)
    } finally {
      await sau()
    }
  }
  const chanMo = ct.chan_boi.filter((b) => !roi(b.status))
  const uu = UU.find((u) => u.gt === String(t.priority))?.nhan
  const cha = t.parent_id
  const mucTeam: MucNhan<string>[] = [
    { gt: '', chu: 'Không team', nhan: <Badge variant="outline">Không team</Badge> },
    ...nenTang.teams.map((tm) => ({ gt: String(tm.id), chu: tm.name, nhan: <Badge variant="soft">{tm.name}</Badge> })),
  ]

  const o: Record<string, ReactNode> = {
    tt: (
      <OSuaTrangThai ma={t.ref} value={{ tt: t.status }} muc={TT} onLuu={(g) => luu(doiTrangThai(t.id, g.tt))} />
    ),
    uu: (
      sua ? (
                  <OSuaNhan
                    ma={t.ref}
                    truong="ưu tiên"
                    value={String(t.priority) as Uu}
                    muc={UU}
                    onLuu={(u) => luu(suaViec(t.id, { priority: Number(u) }))}
                  />
                ) : (
                  uu
                )
    ),
    han: (
      sua ? (
                  <span className={cn(CUM, 'flex w-full')}>
                    <OSuaHan
                      ma={t.ref}
                      gioMacDinh="17:00"
                      value={hanO(t.due_at)}
                      onLuu={(h) => luu(suaViec(t.id, h ? { due: hanLuu(h) } : { xoa_due: true }))}
                      // Trống → "Chưa có" mờ như mọi ô trống của PropertyList (CEO 27/11 "để label là chưa có"), không "—".
                      hien={(v) => (v ? <HanChu due={hanLuu(v)} /> : <span className="text-(--color-text-tertiary)">Chưa có</span>)}
                    />
                    {t.due_at && (
                      <NutIcon nhan="Bỏ hạn" onClick={() => void chay(suaViec(t.id, { xoa_due: true }), 'bỏ hạn')}>
                        <X aria-hidden="true" />
                      </NutIcon>
                    )}
                  </span>
                ) : (
                  t.due_at && <HanChu due={t.due_at} />
                )
    ),
    nguoi: (
      sua ? (
                  <OSuaNguoi ma={t.ref} truong="người chính" value={chinh?.email ?? null} options={nguoiChon} onLuu={doiChinh} />
                ) : (
                  chinh && <Nguoi ten={chinh.ten} />
                )
    ),
  }
  const vaiPhu = (
    <>
              {VAI_PHU.map(({ v, ten, icon }) => {
                const ds = ct.assignees.filter((a) => a.role === v)
                return (
                  <Truong key={v} icon={icon} nhan={ten}>
                    {sua ? (
                      // Ô nhiều người kiểu Notion Person (CEO 27/11): bấm tên → pop chip × + gõ thêm; không nút "+ Thêm người" rời.
                      <OSuaNhieuNguoi
                        ma={t.ref}
                        truong={ten.toLowerCase()}
                        value={ds.map((a) => ({ gt: a.email ?? String(a.staff_id), nhan: a.ten }))}
                        options={nguoiChon.filter((m) => m.gt !== chinh?.email)}
                        khoaBo={() => ct.assignees.length <= 1}
                        onThem={(m) => {
                          const id = idCua(m.gt)
                          if (id) return chay(ganNguoi(t.id, id, v), `thêm ${m.nhan}`)
                        }}
                        onBo={(m) => {
                          const a = ds.find((x) => (x.email ?? String(x.staff_id)) === m.gt)
                          if (a) return chay(boNguoi(t.id, a.staff_id), `bỏ ${a.ten}`)
                        }}
                      />
                    ) : (
                      ds.length > 0 && (
                        <span className={DOC}>
                          {ds.map((a) => (
                            <Nguoi key={a.staff_id} ten={a.ten} />
                          ))}
                        </span>
                      )
                    )}
                  </Truong>
                )
              })}
    </>
  )

  return (
    <div className="border-none border-current">
      {chanMo.length > 0 && (
        <Alert color="warning" role="note" className="mb-2">
          <AlertTitle>{chanMo.length === 1 ? `Chờ ${chanMo[0].ref} xong trước` : `Chờ ${chanMo.length} việc xong trước`}</AlertTitle>
          <AlertDescription>{chanMo.map((b) => b.title).join(' · ')} — chưa đánh dấu xong được việc này.</AlertDescription>
        </Alert>
      )}
            {/* Dòng = CỘT của bảng việc theo thứ tự đang xem (khuôn 08/12 B4): bỏ Việc (= tiêu đề), Mã (= nhãn), Cập nhật (chi tiết
                chưa có lần đụng cuối). Vai phụ ngay sau Người; Team · Việc cha không phải cột → cuối nhóm đang hiện. */}
            <ThuocTinhCot
              cot={c.cot.ds.map((x) => ({ ...x, icon: ICON_COT[x.id] ?? x.icon }))}
              thuTu={c.cot.thuTu}
              an={c.cot.an}
              boQua={['viec', 'ma', 'cn']}
              o={(id) => o[id]}
              sau={{ nguoi: vaiPhu }}
              cuoi={
                <>
              <Truong icon={ic(UsersThree)} nhan="Team">
                {sua ? (
                  <OSuaNhan
                    ma={t.ref}
                    truong="team"
                    value={String(t.team_id ?? '')}
                    muc={mucTeam}
                    onLuu={(v) => luu(suaViec(t.id, v ? { team_id: Number(v) } : { xoa_team: true }))}
                  />
                ) : (
                  t.team_name
                )}
              </Truong>
              {cha !== null && (
                <Truong icon={ic(TreeStructure)} nhan="Việc cha">
                  <Button variant="link" className="min-w-0 text-left text-foreground in-data-[theme=dark]:text-foreground" onClick={() => onMoViec(cha)}>
                    <span className={cat}>
                      {t.parent_ref} {t.parent_title}
                    </span>
                  </Button>
                </Truong>
              )}
                </>
              }
            />
      {/* Thay dòng "Quyền của bạn" của nhóm Hệ thống cũ (27/11): chỉ báo khi KHÔNG sửa được — vì sao các ô không bấm được. */}
      {!sua && (
        <p className="m-0 mt-2 flex items-center gap-1.5 border-none border-current text-[12px] leading-[18px] text-muted-foreground">
          <LockSimple aria-hidden="true" className="size-(--control-icon-size-xs) shrink-0" />
          Chỉ xem — bạn không phải người làm việc này
        </p>
      )}
    </div>
  )
}

/** Tab Tổng quan: Mô tả · Hệ thống (gập/mở). Thuộc tính chính nằm trên hàng tab (`ThuocTinh`). */
function TongQuan({ c }: { c: Ctx }) {
  const { ct, sua, chay } = c
  const t = ct.task
  // Mô tả = ô chữ TRƠN ngay trong thân (CEO 27/11 "khung text trơn để nhập mô tả, không để dropdown" — học Notion: thân
  // trang là chữ, không khối gập/mở, không viền).
  if (!sua)
    return (
      <p className="m-0 border-none border-current whitespace-pre-wrap">
        {t.description || <span className="text-(--color-text-tertiary)">Chưa có mô tả</span>}
      </p>
    )
  return (
    <Textarea
      key={t.description ?? ''}
      variant="tran"
      defaultValue={t.description ?? ''}
      aria-label="Mô tả"
      placeholder="Thêm mô tả…"
      className="min-h-20"
      onBlur={(e) => {
        if (e.target.value !== (t.description ?? '')) void chay(suaViec(t.id, { description: e.target.value }), 'lưu mô tả')
      }}
    />
  )
}

/**
 * Việc con = BẢNG MINI tạo tại chỗ (CEO 27/11 "mini inline table để tạo task: checkbox + tên", kiểu sub-items Notion):
 * `ListView` một cột (tick + tên — một cột nên khổ hẹp / điện thoại vẫn một dòng), bấm TÊN mở việc con, tick = xong ngay;
 * cuối bảng hàng nháp `useDongMoi` (Enter thêm, hàng giữ để gõ tiếp, Esc thôi) — cùng khuôn "+ Việc mới" của màn Việc.
 */
function ViecCon({ c }: { c: Ctx }) {
  const { ct, sua, chay, onMoViec } = c
  const t = ct.task
  const so = ct.subtasks.length
  const xong = ct.subtasks.filter((s) => s.status === 'done').length
  const moi = useDongMoi({
    nhan: 'Việc con mới',
    nhanDoc: 'Tên việc con mới',
    placeholder: 'Tên việc con — Enter để thêm, Esc để thôi',
    onTao: (title) => chay(taoViecCon(t.id, title), 'thêm việc con'),
  })
  if (!so && !sua) return <p className={cn(PHU, 'm-0')}>Chưa có việc con</p>
  return (
    <div className="border-none border-current">
      <ListView<ViecNho>
        aria-label={`Việc con của ${t.ref}`}
        moKhi="ten"
        cot={[
          {
            id: 'ten',
            ten: so ? `Việc con · ${xong}/${so} xong` : 'Việc con',
            rong: 'minmax(0,1fr)',
            dienThoai: 'tren',
            o: (s) => (
              <>
                <Checkbox
                  aria-label={`Xong ${s.ref}`}
                  checked={s.status === 'done'}
                  disabled={!sua}
                  onClick={(e) => e.stopPropagation()}
                  onCheckedChange={(v) =>
                    void chay(doiTrangThai(s.id, v === true ? 'done' : 'todo'), v === true ? `đánh dấu xong ${s.ref}` : `bỏ xong ${s.ref}`)
                  }
                />
                <span className={cn('min-w-0 border-none border-current', s.status === 'done' && '[&>button]:text-muted-foreground')}>
                  <NutMoTen ten={s.title} />
                </span>
              </>
            ),
          },
        ]}
        dong={ct.subtasks}
        khoa={(s) => String(s.id)}
        onMo={(s) => onMoViec(s.id)}
        dongNhap={
          moi.mo
            ? () => (
                <>
                  {/* Hàng nháp y hệt dòng thật (CEO 25/11 "format mẫu y hệt"): ô tick mờ, chưa bấm được. */}
                  <Checkbox aria-hidden="true" tabIndex={-1} disabled />
                  <span className="min-w-0 flex-1 border-none border-current">{moi.oGo}</span>
                </>
              )
            : undefined
        }
      />
      {/* Chân bảng kiểu Notion: "+ Việc con mới" là một DÒNG trong bảng, luôn hiện (đang có hàng nháp → bấm = focus ô gõ);
          bảng trống thêm 2 dòng kẻ trống cho ra hình cái bảng (ảnh bảng trống Notion CEO gửi 27/11). */}
      {sua && <div className={dongCuoi}>{moi.nut}</div>}
      {!so && !moi.mo && (
        <>
          <div aria-hidden="true" className={dongTrong} />
          <div aria-hidden="true" className={dongTrong} />
        </>
      )}
    </div>
  )
}

/** Hoạt động = nhật ký + bình luận (cũ → mới) · ô bình luận @nhắc tên. */
function HoatDong({ c }: { c: Ctx }) {
  const { ct, nenTang, sau } = c
  const t = ct.task
  // Bỏ dòng nhật ký "bình luận"/"nhắc" — bình luận đã hiện đủ (tên nhắc tô đậm).
  const muc: MucTimeline[] = [
    ...ct.activity
      .filter((a) => a.verb !== 'commented' && a.verb !== 'mentioned')
      .map((a) => ({ id: `a${a.id}`, ai: a.ten ?? 'Hệ thống', loai: moTaNhatKy(a.verb, a.payload), luc: a.created_at })),
    ...ct.comments.map((cm) => ({
      id: `c${cm.id}`,
      ai: cm.ten ?? '?',
      loai: 'bình luận',
      luc: cm.created_at,
      noiDung: chiaTheoNhac(cm.body, cm.nhac_ten ?? []).map((m, i) =>
        m.nhac ? (
          <strong key={i} className="font-semibold">
            {m.text}
          </strong>
        ) : (
          <Fragment key={i}>{m.text}</Fragment>
        ),
      ),
    })),
  ].sort((a, b) => Date.parse(a.luc) - Date.parse(b.luc))
  return (
    <div className={COT}>
      <Timeline muc={muc} hien={8} aria-label={`Hoạt động ${t.ref}`} />
      {/* Nhóm "Hệ thống" cũ ở Tổng quan dời về đây thành MỘT dòng nhạt (học Notion 27/11: "Last edited · ai · lúc nào" ở
          chân menu ⋯, không chiếm thân trang). */}
      <p className="m-0 border-none border-current text-[12px] leading-[18px] text-muted-foreground tabular-nums">
        Tạo bởi {t.creator_ten ?? '—'} · {hienNgay(t.created_at, 'gio')} · {t.origin === 'manual' ? 'tạo tay' : 'tự sinh'} · ai
        xem: {(PHAM_VI[t.visibility] ?? t.visibility).toLowerCase()}
      </p>
      <BinhLuan
        nhanSu={nenTang.nhan_su}
        onGui={async (body, nhac) => {
          const kq = await themBinhLuan(t.id, body, nhac)
          if (!kq.ok) throw new Error(kq.loi)
          await sau()
        }}
      />
    </div>
  )
}

/** Liên kết: gắn khách / ticket / đơn ERP · phụ thuộc hai chiều (phải xong trước · đang chặn). */
function LienKet({ c }: { c: Ctx }) {
  const { ct, sua, chay, onMoViec } = c
  const t = ct.task
  const khachGan = ct.links.find((l) => l.loai === 'khach')
  const chanKhoa = ct.chan_boi.map((b) => b.id).join(',')
  // `tim` của ComboboxPanel phải giữ tham chiếu (useTimXa) → tạo một lần theo việc + danh sách chặn hiện có.
  const tim = useMemo(() => {
    const daCo = new Set(chanKhoa.split(',').filter(Boolean).map(Number))
    const erp = (loai: LoaiLink) => async (q: string): Promise<MucChon[]> => {
      const kq = await timErp(loai, q, t.id)
      if (!kq.ok) throw new Error(kq.loi)
      return kq.duLieu.map((g) => ({ gt: g.ma, nhan: g.nhan, phu: g.phu ?? undefined }))
    }
    const idViec = new Map<string, number>()
    return {
      khach: erp('khach'),
      ticket: erp('ticket'),
      don: erp('don'),
      /** Mã hiện ở cột mã là `ref`; id thật nhớ lại để thêm phụ thuộc. */
      viec: async (q: string): Promise<MucChon[]> => {
        const kq = await timViec(q, t.id)
        if (!kq.ok) throw new Error(kq.loi)
        return kq.duLieu
          .filter((v) => !daCo.has(v.id))
          .map((v) => {
            idViec.set(v.ref, v.id)
            return { gt: v.ref, nhan: v.title, phu: v.team_name ?? undefined }
          })
      },
      idViec: (ref: string) => idViec.get(ref),
    }
  }, [t.id, chanKhoa])

  return (
    <Accordion type="multiple" defaultValue={['gan', 'phu-thuoc']}>
      <AccordionItem value="gan">
        <AccordionTrigger>Gắn với</AccordionTrigger>
        <AccordionContent>
          <PropertyList>
            {LOAI.map((loai) => {
              const ds = ct.links.filter((l) => l.loai === loai)
              const ten = NHAN_LOAI_LINK[loai]
              return (
                <Truong key={loai} icon={ICON_LOAI[loai]} nhan={ten}>
                  {(ds.length > 0 || sua) && (
                    <span className={HANG}>
                      {ds.map((l) => {
                        const chip = nhanChip(l)
                        const href = chip.treo ? null : duongDanLink(l, { cung: ct.links, tuSinh: ct.task.origin === 'auto_erp' })
                        return (
                          <span key={l.id} className={CUM}>
                            {href ? (
                              <Link href={href} title={l.phu ?? undefined} className="flex min-w-0 font-medium hover:underline">
                                <span className={cat}>{chip.ten}</span>
                              </Link>
                            ) : (
                              // Mã treo (khách bị gộp/xoá): giữ để không mất dấu, nói rõ vì sao không bấm được.
                              <span title={chip.giaiThich ?? l.phu ?? undefined} className={cn(cat, 'text-muted-foreground')}>
                                {chip.ten} · đã gộp/xoá
                              </span>
                            )}
                            {sua && (
                              <NutIcon nhan={`Bỏ gắn ${ten.toLowerCase()} ${chip.ten}`} onClick={() => void chay(boErp(l.id), `bỏ gắn ${chip.ten}`)}>
                                <X aria-hidden="true" />
                              </NutIcon>
                            )}
                          </span>
                        )
                      })}
                      {sua && (
                        <NutChon
                          nhan={`Gắn ${ten.toLowerCase()}`}
                          chu={`Gắn ${ten.toLowerCase()}`}
                          tim={tim[loai]}
                          // Ticket/đơn chỉ tìm trong khách đã gắn — không nói ra thì "tìm mãi không thấy" trông như hỏng.
                          goiY={loai !== 'khach' && khachGan ? `${ten} của khách ${nhanChip(khachGan).ten} — bỏ khách để tìm rộng` : CHO_TRONG[loai]}
                          onChon={(m) => void chay(ganErp(t.id, loai, m.gt), `gắn ${m.nhan}`)}
                        />
                      )}
                    </span>
                  )}
                </Truong>
              )
            })}
          </PropertyList>
        </AccordionContent>
      </AccordionItem>
      {(ct.chan_boi.length > 0 || ct.dang_chan.length > 0 || sua) && (
        <AccordionItem value="phu-thuoc">
          <AccordionTrigger>Phụ thuộc</AccordionTrigger>
          <AccordionContent>
            <PropertyList>
              {(ct.chan_boi.length > 0 || sua) && (
                <Truong icon={<HourglassMedium aria-hidden="true" />} nhan="Phải xong trước">
                  <span className="flex w-full min-w-0 flex-col gap-1 border-none border-current">
                    {ct.chan_boi.map((b) => (
                      <DongViec key={b.id} v={b} onMo={() => onMoViec(b.id)}>
                        {sua && (
                          <NutIcon nhan={`Bỏ phụ thuộc ${b.ref}`} onClick={() => void chay(boPhuThuoc(t.id, b.id), `bỏ phụ thuộc ${b.ref}`)}>
                            <X aria-hidden="true" />
                          </NutIcon>
                        )}
                      </DongViec>
                    ))}
                    {sua && (
                      <span className={CUM}>
                        <NutChon
                          nhan="Thêm việc phải xong trước"
                          chu="Thêm việc"
                          tim={tim.viec}
                          goiY="Tiêu đề hoặc mã việc (việc đã xong/huỷ không hiện)"
                          onChon={(m) => {
                            const id = tim.idViec(m.gt)
                            if (id) void chay(themPhuThuoc(t.id, id), `thêm phụ thuộc ${m.gt}`)
                          }}
                        />
                      </span>
                    )}
                  </span>
                </Truong>
              )}
              {/* Chiều ngược lại: không có nó thì hoãn một việc mà không biết mình làm kẹt ai. */}
              <Truong icon={<Prohibit aria-hidden="true" />} nhan="Đang chặn">
                {ct.dang_chan.length > 0 && (
                  <span className="flex w-full min-w-0 flex-col gap-1 border-none border-current">
                    {ct.dang_chan.map((b) => (
                      <DongViec key={b.id} v={b} onMo={() => onMoViec(b.id)} />
                    ))}
                  </span>
                )}
              </Truong>
            </PropertyList>
          </AccordionContent>
        </AccordionItem>
      )}
    </Accordion>
  )
}

function Nguoi({ ten }: { ten: string }) {
  return (
    <span className={nguoi}>
      <Avatar aria-hidden="true">
        <AvatarFallback>{chuCaiDau(ten)}</AvatarFallback>
      </Avatar>
      <span className={cat}>{ten}</span>
    </span>
  )
}

/** Nút icon ghost xs + tooltip (chữ tooltip trùng tên nút → aria-hidden, không đọc hai lần). */
function NutIcon({
  nhan,
  onClick,
  className,
  children,
}: {
  nhan: string
  onClick: () => void
  className?: string
  children: ReactElement
}) {
  return (
    <TooltipNhanh content={<span aria-hidden="true">{nhan}</span>}>
      <Button variant="ghost" size="icon-xs" aria-label={nhan} className={className} onClick={onClick}>
        {children}
      </Button>
    </TooltipNhanh>
  )
}

/**
 * Nút phẳng "+ Thêm …" mở pop chọn có tìm (Popover + ComboboxPanel — như OSuaNguoi, nhưng trigger là nút thêm). Có
 * chữ (CEO 23/11: nút "+" trơn khó bấm, không biết thêm gì); `chu` là phần đầu của `nhan` (nhãn đọc chứa chữ đang thấy).
 */
function NutChon({
  nhan,
  chu,
  options,
  tim,
  goiY,
  onChon,
}: {
  nhan: string
  chu: string
  options?: MucChon[]
  tim?: (q: string) => Promise<MucChon[]>
  goiY?: string
  onChon: (m: MucChon) => void
}) {
  const [mo, setMo] = useState(false)
  return (
    <Popover open={mo} onOpenChange={setMo}>
      <PopoverTrigger asChild>
        {/* Nút phẳng (ghost): chữ mờ tertiary (mờ hơn nhãn), rê mới hiện nền + chữ sáng — CEO 23/11. Lề âm = đúng đệm trái size xs → icon
            thẳng cột giá trị (nền rê tràn ra trái, như Linear). */}
        <Button variant="ghost" size="xs" className={nutThem} aria-label={nhan}>
          <Plus aria-hidden="true" />
          {chu}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={nhan} align="start" className={KHUNG_CHON}>
        <ComboboxPanel
          value={null}
          options={options}
          tim={tim}
          searchPlaceholder={goiY}
          onSelect={(m) => {
            setMo(false)
            onChon(m)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** Mã việc + nút mở việc đó (việc con, việc chặn). */
function MoViec({ v, onMo }: { v: ViecNho; onMo: () => void }) {
  return (
    <>
      <span className={cn(PHU, 'shrink-0 tabular-nums')}>{v.ref}</span>
      <NutIcon nhan={`Mở ${v.ref}`} onClick={onMo}>
        <ArrowRight aria-hidden="true" />
      </NutIcon>
    </>
  )
}

function DongViec({ v, onMo, children }: { v: ViecNho; onMo: () => void; children?: ReactNode }) {
  return (
    <span className="flex min-w-0 items-center gap-2 border-none border-current">
      <ChipTrangThai muc={mucTT(v.status)} value={{ tt: v.status }} />
      <span className={cn(cat, 'flex-1')}>{v.title}</span>
      <MoViec v={v} onMo={onMo} />
      {children}
    </span>
  )
}

/**
 * Tiêu đề lớn của thẻ, sửa tại chỗ kiểu Notion (CEO 27/11 "làm subtle như Notion"): KHÔNG nút bút, chữ chính là ô sửa
 * (`Textarea variant="tran"` — không viền/nền, xuống dòng đủ). Bấm vào chữ là gõ; Enter / rời ô lưu (rỗng hay không đổi
 * thì thôi), Esc trả lại chữ cũ. Không quyền sửa → chữ thường.
 */
function TieuDe({ value, sua, onLuu }: { value: string; sua: boolean; onLuu: (v: string) => Promise<boolean> }) {
  const [chu, setChu] = useState(value)
  const [goc, setGoc] = useState(value)
  // Bản ghi khác / tải lại → nạp lại chữ (không đè lúc đang gõ dở vì value chỉ đổi sau khi lưu).
  if (value !== goc) {
    setGoc(value)
    setChu(value)
  }
  if (!sua) return <span className="[overflow-wrap:anywhere]">{value}</span>
  const luu = () => {
    const v = chu.trim()
    if (!v) return setChu(value)
    if (v !== value) void onLuu(v)
  }
  return (
    <Textarea
      variant="tran"
      rows={1}
      aria-label="Tiêu đề việc"
      placeholder="Không tiêu đề"
      // Gạch đỏ chính tả của trình duyệt dưới tiếng Việt làm rối tiêu đề — tắt.
      spellCheck={false}
      value={chu}
      onChange={(e) => setChu(e.target.value.replace(/\n/g, ' '))}
      onBlur={luu}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return
          e.preventDefault()
          e.currentTarget.blur()
        } else if (e.key === 'Escape') {
          e.preventDefault()
          // Esc của ô chữ: trả lại, rời ô — không để XemNhanh đóng thẻ (ô gõ đã nằm trong BO_QUA).
          setChu(value)
          requestAnimationFrame(() => (e.target as HTMLTextAreaElement).blur())
        }
      }}
    />
  )
}

/**
 * Composer DS + gợi ý @tên (Popover + Command, focus giữ ở ô chữ). Composer chưa có `value` điều khiển được → chèn tên
 * bằng cách dựng lại Composer (`key`) với `defaultValue` mới rồi đặt lại con trỏ — xem đề xuất DS.
 * Chỉ gửi người mà "@Tên" VẪN CÒN trong câu (gõ rồi xoá thì không nhắc nữa). Enter/Tab khi đang gợi ý = chọn mục đầu.
 */
function BinhLuan({
  nhanSu,
  onGui,
}: {
  nhanSu: NenTang['nhan_su']
  onGui: (body: string, nhac: string[]) => Promise<void>
}) {
  const [phien, setPhien] = useState(0)
  const [nhap, setNhap] = useState('')
  const [daNhac, setDaNhac] = useState<Record<string, string>>({})
  const [goiY, setGoiY] = useState<{ tuKhoa: string; batDau: number; caret: number; body: string } | null>(null)
  const [loi, setLoi] = useState<string>()
  const khung = useRef<HTMLDivElement>(null)

  const tk = goiY ? boDau(goiY.tuKhoa) : ''
  const ds = goiY ? nhanSu.filter((n) => boDau(n.ten).includes(tk)).slice(0, 6) : []

  const doc = (el: EventTarget) => {
    if (!(el instanceof HTMLTextAreaElement)) return
    const c = el.selectionStart ?? el.value.length
    const tok = tokenNhac(el.value, c)
    setGoiY(tok ? { ...tok, caret: c, body: el.value } : null)
  }
  const chon = (n: { id: string; ten: string }) => {
    if (!goiY) return
    const r = chenNhac(goiY.body, goiY.batDau, goiY.caret, n.ten)
    setDaNhac((cu) => ({ ...cu, [n.ten]: n.id }))
    setNhap(r.body)
    setGoiY(null)
    setPhien((p) => p + 1)
    requestAnimationFrame(() => {
      const o = khung.current?.querySelector('textarea')
      o?.focus()
      o?.setSelectionRange(r.caret, r.caret)
    })
  }

  return (
    <Popover open={ds.length > 0} onOpenChange={(m) => !m && setGoiY(null)}>
      <PopoverAnchor asChild>
        <div
          ref={khung}
          className="border-none border-current"
          onInput={(e) => doc(e.target)}
          onBlur={() => setGoiY(null)}
          onKeyDownCapture={(e) => {
            if (!ds.length) return
            if (e.key === 'Enter' || e.key === 'Tab') {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              e.stopPropagation()
              chon(ds[0])
            } else if (e.key === 'Escape') {
              e.preventDefault()
              setGoiY(null)
            }
          }}
        >
          <Composer
            key={phien}
            defaultValue={nhap}
            tep={false}
            loi={loi}
            aria-label="Viết bình luận"
            placeholder="Bình luận — gõ @ để nhắc tên"
            onGui={async (body) => {
              const nhac = Object.entries(daNhac)
                .filter(([ten]) => body.includes(`@${ten}`))
                .map(([, id]) => id)
              try {
                await onGui(body, nhac)
              } catch (e) {
                setLoi(`Chưa gửi được — ${e instanceof Error ? e.message : 'lỗi không rõ'}`)
                throw e
              }
              setLoi(undefined)
              setDaNhac({})
              setNhap('')
            }}
          />
        </div>
      </PopoverAnchor>
      <PopoverContent
        side="top"
        align="start"
        aria-label="Nhắc tên"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onCloseAutoFocus={(e) => e.preventDefault()}
        className={cn(menuContent, 'w-[240px] max-w-[calc(100vw-16px)]')}
      >
        <Command shouldFilter={false}>
          <CommandList>
            {ds.map((n) => (
              <CommandItem key={n.id} value={n.id} onMouseDown={(e) => e.preventDefault()} onSelect={() => chon(n)}>
                <Avatar aria-hidden="true">
                  <AvatarFallback>{chuCaiDau(n.ten)}</AvatarFallback>
                </Avatar>
                <span className={cat}>{n.ten}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
