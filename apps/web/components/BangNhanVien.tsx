'use client'

import { createContext, useContext, useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Copy, IdentificationCard, ShieldWarning, Trash } from '@phosphor-icons/react/ssr'
import type { TabView } from '@/app/actions'
import { TAB_NV, TRANG_THAI_NV, TRUONG_NV } from '@/app/nhan-vien/truong-nhan-vien'
import { tenViec } from '@/app/nhan-vien/phan-quyen/truong-lech-quyen'
import { KhungChon, type SapXep } from '@/bang'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { NhanMaTran } from '@/components/BangLechQuyen'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ContextMenuItem } from '@/components/ui/context-menu'
import { OSuaChu, OSuaNhan, OSuaTick } from '@/components/ui/inline-edit'
import { ListView, type CotDanhSach } from '@/components/ui/list-view'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { TableCell, TableRow } from '@/components/ui/table'
import type { TabXemNhanh } from '@/components/ui/xem-nhanh'
import type { DongLech } from '@/lib/nen-tang/ma-tran'
import {
  capMatKhauMoi, demThamChieuNhanSu, doiTenNhanVien, guiLaiMatKhau, suaNhanVien, xoaNhanSu,
} from '@/lib/nen-tang/nhan-su'
import { moTaThamChieu } from '@/lib/nen-tang/nhan-su-luat'
import {
  NHAN_VAI_TRO, TEN_NGAN_VAI_TRO, VAI_TRO, apDungLoaiTruCapBac, apDungLoaiTruKhiTick, type VaiTro,
} from '@/lib/nen-tang/vai-tro'
import { saoChep } from '@/lib/sao-chep'
import { cn } from '@/lib/utils'
import { MatKhauVuaCap } from './MatKhauVuaCap'

export type DongNhanVien = {
  id: string
  ten: string
  vai_tro: string[]
  email: string | null
  hoat_dong: boolean
}

type KQ = { ok: boolean; error?: string }
type MkVuaCap = { id: string; email: string; matKhau: string }
/** Hành vi dùng chung của ô bảng + thẻ Xem nhanh (cột khai ở module cho ổn định → đọc state của màn qua context). */
type Api = {
  toiId: string
  choXoa: boolean
  choMatKhau: boolean
  /** Ghi một vai trò (bật/tắt) — áp luật loại trừ trên bản vai trò MỚI NHẤT; lỗi → ném (ô tick về cũ + báo). */
  datVaiTro: (nv: DongNhanVien, v: VaiTro, bat: boolean) => Promise<void>
  dangLuu: (id: string) => boolean
  luu: (id: string, chay: () => Promise<KQ>) => void
  datXong: (id: string, chu: string | null) => void
  mkVuaCap: MkVuaCap | null
  datMk: (m: MkVuaCap | null) => void
  hoiXoa: (nv: DongNhanVien) => void
}
const Ctx = createContext<Api | null>(null)
const useApi = () => useContext(Ctx)!

const ma = (nv: DongNhanVien) => nv.email ?? nv.ten
/** Lưu một trường bằng server action: lỗi → ném để ô sửa tại chỗ (InlineEdit) về giá trị cũ + báo. */
const hoac = (r: KQ) => {
  if (!r.ok) throw new Error(r.error ?? 'Không lưu được.')
}
const bo =
  <V,>(id: string) =>
  (m: Record<string, V>) =>
    Object.fromEntries(Object.entries(m).filter(([k]) => k !== id))

/** Ô chính: tên + "bạn" + cảnh báo chưa gán vai trò (chữ, không nhãn màu — khuôn A6). */
function OTen({ nv }: { nv: DongNhanVien }) {
  const api = useApi()
  return (
    <>
      {nv.ten}
      {nv.id === api.toiId && <span className="font-normal text-muted-foreground"> · bạn</span>}
      {nv.vai_tro.length === 0 && <span className="font-normal text-(--color-text-warning)"> · chưa gán vai trò</span>}
    </>
  )
}

const MUC_TT = [
  { gt: 'hoat-dong', nhan: <Badge variant="soft" color="success">Đang hoạt động</Badge>, chu: 'Đang hoạt động' },
  { gt: 'khoa', nhan: <Badge variant="soft">Đã khoá</Badge>, chu: 'Đã khoá' },
] as const

/** Trạng thái = nhãn màu DUY NHẤT của dòng (A6), sửa tại ô (A5). Khoá = mất đường vào ngay lần tải trang kế tiếp. */
function OTrangThai({ nv }: { nv: DongNhanVien }) {
  return (
    <OSuaNhan
      ma={ma(nv)}
      truong="trạng thái"
      value={nv.hoat_dong ? 'hoat-dong' : 'khoa'}
      muc={MUC_TT}
      onLuu={async (gt) => hoac(await suaNhanVien(nv.id, { hoat_dong: gt === 'hoat-dong' }))}
    />
  )
}

/**
 * Ô tick một vai trò = `OSuaTick` DS (CEO 09/12): trong dòng / thẻ Xem nhanh tick chỉ là nháp, bấm [Lưu] của dòng mới ghi.
 * Luật loại trừ trong bộ phận áp lúc ghi — ô bị loại (vd NV CS khi tick Trưởng CS) tự bỏ tick khi dữ liệu tải lại.
 */
function OVaiTro({ nv, v }: { nv: DongNhanVien; v: VaiTro }) {
  const api = useApi()
  return (
    <OSuaTick ma={ma(nv)} truong={NHAN_VAI_TRO[v]} value={nv.vai_tro.includes(v)} onLuu={(bat) => api.datVaiTro(nv, v, bat)} />
  )
}

/** Sổ cột: Tên (chính) · Email · Trạng thái · mỗi vai trò một cột tick. Thẻ Xem nhanh sinh thuộc tính từ đúng sổ này (B4). */
const COT: CotF<DongNhanVien>[] = [
  {
    id: 'ten', ten: 'Tên', kieu: 'sap', nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' }, khoa: true, chinh: true,
    rongToiDa: 260, title: (r) => r.ten, o: (r) => <OTen nv={r} />,
  },
  {
    id: 'email', ten: 'Email', kieu: 'sap', nghia: { tang: 'Email từ A đến Z', giam: 'Email từ Z đến A' }, rongToiDa: 260,
    title: (r) => r.email,
    o: (r) => r.email ?? <span className="text-(--color-text-warning)">chưa có email</span>,
  },
  { id: 'trang_thai', ten: 'Trạng thái', kieu: 'thuong', o: (r) => <OTrangThai nv={r} /> },
  ...VAI_TRO.map(
    (v): CotF<DongNhanVien> => ({
      id: `vt_${v}`, ten: TEN_NGAN_VAI_TRO[v], kieu: 'thuong', title: () => NHAN_VAI_TRO[v], o: (r) => <OVaiTro nv={r} v={v} />,
    }),
  ),
]

const COT_DS: CotDanhSach<DongNhanVien>[] = [
  { id: 'ten', ten: 'Tên', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: (r) => r.ten },
  { id: 'trang_thai', ten: 'Trạng thái', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (r) => <OTrangThai nv={r} /> },
  {
    id: 'vai_tro', ten: 'Vai trò', rong: 'minmax(0,2fr)', dienThoai: 'duoi',
    o: (r) => r.vai_tro.map((v) => NHAN_VAI_TRO[v as VaiTro] ?? v).join(', '),
  },
]

/** Tab "Tài khoản" của thẻ: đổi tên, mật khẩu, xoá — các nút của cột Trạng thái ở ma trận cũ. */
function TaiKhoan({ nv }: { nv: DongNhanVien }) {
  const api = useApi()
  const ban = api.dangLuu(nv.id)
  return (
    <div className="flex flex-col gap-3 border-none border-current">
      <PropertyList>
        <PropertyRow nhan="Tên">
          <OSuaChu ma={ma(nv)} truong="tên" value={nv.ten} onLuu={async (t) => hoac(await doiTenNhanVien(nv.id, t))} />
        </PropertyRow>
      </PropertyList>
      <div className="flex flex-wrap gap-2 border-none border-current">
        <Button
          type="button" variant="outline" size="sm" disabled={ban || !nv.email}
          title={nv.email ? 'Gửi email đặt lại mật khẩu' : 'Chưa có email'}
          onClick={() => {
            api.datXong(nv.id, null)
            api.luu(nv.id, async () => {
              const r = await guiLaiMatKhau(nv.id)
              if (r.ok) api.datXong(nv.id, 'Đã gửi email đặt lại mật khẩu.')
              return r
            })
          }}
        >
          Gửi lại mật khẩu
        </Button>
        {api.choMatKhau && (
          <Button
            type="button" variant="outline" size="sm" disabled={ban || !nv.email}
            title={nv.email ? 'Đặt mật khẩu ban đầu mới và bắt họ đổi ở lần đăng nhập tới' : 'Chưa có email'}
            onClick={() => {
              api.datXong(nv.id, null)
              api.datMk(null)
              api.luu(nv.id, async () => {
                const r = await capMatKhauMoi(nv.id)
                if (r.ok) api.datMk({ id: nv.id, email: r.email, matKhau: r.matKhau })
                return r
              })
            }}
          >
            Cấp mật khẩu mới
          </Button>
        )}
        {api.choXoa && nv.id !== api.toiId && (
          <Button
            type="button" variant="ghost" size="sm" className="text-(--color-text-danger-ghost)" disabled={ban}
            title="Chỉ xoá được người chưa có dữ liệu gì trong hệ thống"
            onClick={() => api.hoiXoa(nv)}
          >
            Xoá
          </Button>
        )}
      </div>
      {api.mkVuaCap?.id === nv.id && <MatKhauVuaCap email={api.mkVuaCap.email} matKhau={api.mkVuaCap.matKhau} />}
    </div>
  )
}

const COT_LECH: CotDanhSach<DongLech>[] = [
  { id: 'viec', ten: 'Việc', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: tenViec },
  { id: 'mt', ten: 'Ma trận nói', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (d) => <NhanMaTran d={d} /> },
  { id: 'so_lan', ten: 'Số lần', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (d) => `${d.so_lan} lần` },
]

/** Tab "Lệch quyền": chỗ ma trận nói khác luật đang chạy của riêng người này — bấm dòng sang trang Phân quyền để chỉnh. */
function LechCuaNguoi({ ds }: { ds: DongLech[] }) {
  const router = useRouter()
  if (!ds.length) return <p className="text-sm text-muted-foreground">Chưa ghi nhận lệch nào của người này.</p>
  return (
    <ListView
      aria-label="Lệch quyền"
      cot={COT_LECH}
      dong={ds}
      khoa={(d) => d.ma_quyen}
      onMo={() => router.push('/nhan-vien/phan-quyen')}
      tron
    />
  )
}

/**
 * Nhân viên — khuôn bảng 08/12 (docs/rework/2026-12-08-khuon-bang-panel.md) trên vỏ `BangDanhSachF`: cột chính = Tên, nhãn
 * thẻ = email, mỗi vai trò một cột TICK ngay tại ô như ma trận cũ (CEO quen tick thẳng; chuyển vào thẻ là thêm một cú bấm mở
 * thẻ cho mỗi lần gán). Bấm tên → thẻ Xem nhanh: thuộc tính = các cột (vai trò tick được ngay trong thẻ) + tab Tài khoản
 * (đổi tên, mật khẩu, xoá) + tab Lệch quyền (khi người xem có quyền Phân quyền). Không có trang chi tiết → thẻ không ⤢.
 * Lọc chạy ở server (app/nhan-vien/page.tsx).
 */
export function BangNhanVien({
  ds, sapXep, toiId, choXoa = false, choMatKhau = false, tabRieng = [], quyenTabChung = false, nutChinh, lech,
}: {
  ds: DongNhanVien[]
  /** Thứ tự đang sắp (page sắp trong bộ nhớ theo `?cot=&chieu=`) — ⇅ ở thanh công cụ + menu nhãn cột Tên / Email. */
  sapXep?: SapXep
  toiId: string
  choXoa?: boolean
  choMatKhau?: boolean
  tabRieng?: TabView[]
  quyenTabChung?: boolean
  nutChinh?: ReactNode
  /** Nhật ký lệch quyền (chỉ khi người xem có quyền Phân quyền) → tab "Lệch quyền" trong thẻ. */
  lech?: DongLech[]
}) {
  // Thao tác tài khoản (mật khẩu, xoá) chạy nền; luot.current đánh số từng lượt theo dòng: phản hồi của lượt CŨ về muộn
  // bị bỏ qua, chỉ lượt MỚI NHẤT được quyền xoá trạng thái tạm hoặc báo lỗi.
  const [dangLuu, setDangLuu] = useState<Record<string, boolean>>({})
  const [loi, setLoi] = useState<Record<string, string>>({})
  const [xong, setXong] = useState<Record<string, string>>({})
  const luot = useRef<Record<string, number>>({})
  // Mật khẩu vừa cấp hiện trong tab Tài khoản của thẻ (chỉ một lần — tải lại trang là mất).
  const [mkVuaCap, setMkVuaCap] = useState<MkVuaCap | null>(null)
  // Người đang chờ xác nhận xoá (đã đếm tham chiếu: xoá được). Hỏi lại là bắt buộc: xoá không hoàn tác được.
  const [xoa, setXoa] = useState<DongNhanVien | null>(null)
  const [loiXoa, setLoiXoa] = useState<string | null>(null)
  const [, batDau] = useTransition()

  // Vai trò vừa ghi xong mà dữ liệu trang chưa tải lại. [Lưu] của dòng ghi các ô tick LẦN LƯỢT, mỗi ô giữ closure của lượt
  // render lúc bấm (`nv` cũ) — ô sau phải tính trên kết quả ô trước, không thì ô sau ghi đè mất ô trước. `truoc` = bản của
  // server lúc ghi: server đã tải lại (khác `truoc`) thì tin server.
  const dsMoi = useRef(ds)
  useEffect(() => {
    dsMoi.current = ds
  }, [ds])
  const vuaGhi = useRef<Record<string, { truoc: string; sau: VaiTro[] }>>({})

  async function datVaiTro(nv: DongNhanVien, v: VaiTro, bat: boolean) {
    const sv = (dsMoi.current.find((x) => x.id === nv.id) ?? nv).vai_tro as VaiTro[]
    const g = vuaGhi.current[nv.id]
    const cu = g && g.truoc === sv.join() ? g.sau : sv
    const moi = bat ? apDungLoaiTruKhiTick(cu, v) : apDungLoaiTruCapBac(cu.filter((x) => x !== v))
    hoac(await suaNhanVien(nv.id, { vai_tro: moi }))
    vuaGhi.current[nv.id] = { truoc: sv.join(), sau: moi }
  }

  /** Thao tác chạy nền của dòng; hỏng thì báo lỗi ngay dưới dòng. */
  function luu(id: string, chay: () => Promise<KQ>) {
    const cuaToi = (luot.current[id] ?? 0) + 1
    luot.current[id] = cuaToi

    setDangLuu((d) => ({ ...d, [id]: true }))
    setLoi(bo(id))

    batDau(async () => {
      const r = await chay()
      // Lượt cũ về muộn: bỏ qua hoàn toàn, nếu không nó sẽ xoá mất thao tác mới hơn.
      if (luot.current[id] !== cuaToi) return
      setDangLuu((d) => ({ ...d, [id]: false }))
      if (!r.ok) setLoi((l) => ({ ...l, [id]: r.error ?? 'Không lưu được.' }))
    })
  }

  const api: Api = {
    toiId,
    choXoa,
    choMatKhau,
    datVaiTro,
    dangLuu: (id) => dangLuu[id] ?? false,
    luu,
    datXong: (id, chu) => setXong((x) => (chu ? { ...x, [id]: chu } : bo<string>(id)(x))),
    mkVuaCap,
    datMk: setMkVuaCap,
    // Đếm TRƯỚC khi hỏi: hộp "Xoá hẳn?" chỉ mở khi thật sự xoá được, còn không thì nói luôn vì sao không.
    hoiXoa: (nv) =>
      luu(nv.id, async () => {
        const r = await demThamChieuNhanSu(nv.id)
        if (!r.ok) return r
        if (r.chan.length > 0) return { ok: false, error: `Còn ${moTaThamChieu(r.chan)} — không xoá được, chỉ nên KHOÁ.` }
        setLoiXoa(null)
        setXoa(nv)
        return { ok: true }
      }),
  }

  const lechTheoEmail = new Map<string, DongLech[]>()
  for (const d of lech ?? []) if (d.email) lechTheoEmail.set(d.email, [...(lechTheoEmail.get(d.email) ?? []), d])
  const tabThe = (nv: DongNhanVien): { macDinh: string; ds: TabXemNhanh[] } => ({
    macDinh: 'tai_khoan',
    ds: [
      { gt: 'tai_khoan', nhan: 'Tài khoản', icon: <IdentificationCard aria-hidden="true" />, noiDung: <TaiKhoan nv={nv} /> },
      ...(lech
        ? [{
            gt: 'lech', nhan: 'Lệch quyền', icon: <ShieldWarning aria-hidden="true" />,
            noiDung: <LechCuaNguoi ds={(nv.email && lechTheoEmail.get(nv.email)) || []} />,
          }]
        : []),
    ],
  })

  return (
    <Ctx.Provider value={api}>
      <KhungChon khoaTrang={[]} tong={ds.length} bat={false} thamSo={{}}>
        <BangDanhSachF
          tieuDe="Nhân viên"
          nhan="nhân viên"
          timKiem={{ placeholder: 'Tên, email…', nhan: 'Tìm nhân viên' }}
          rows={ds}
          khoa={(r) => r.id}
          moTa={ma}
          cot={COT}
          cotDs={COT_DS}
          maDong={(r) => r.email}
          tenMa="email"
          menuThem={(r) => (
            <>
              {r.ten && (
                <ContextMenuItem onSelect={() => void saoChep(r.ten!)}>
                  <Copy aria-hidden="true" />
                  Sao chép tên
                </ContextMenuItem>
              )}
              {choXoa && r.id !== toiId && (
                <ContextMenuItem variant="destructive" disabled={dangLuu[r.id]} onSelect={() => api.hoiXoa(r)}>
                  <Trash aria-hidden="true" />
                  Xoá…
                </ContextMenuItem>
              )}
            </>
          )}
          tong={ds.length}
          sapXep={sapXep}
          tab={{
            bang: 'nhan_vien_tab', coDinh: TAB_NV, rieng: tabRieng, quyenChung: quyenTabChung,
            khu: 'Hệ thống', viDuTen: 'VD: Kho + Kế toán',
          }}
          truong={TRUONG_NV}
          locCot={{ trang_thai: 'tt' }}
          tuyChonLoc={{ tt: TRANG_THAI_NV, vt: VAI_TRO.map((v) => ({ giaTri: v, nhan: NHAN_VAI_TRO[v] })) }}
          nutChinh={nutChinh}
          lopDong={(r) => cn(!r.hoat_dong && '[&>td]:text-muted-foreground', dangLuu[r.id] && 'opacity-70') || undefined}
          // Lỗi / kết quả của thao tác tài khoản (mật khẩu, xoá) hiện ngay dưới dòng — kể cả khi bấm từ thẻ.
          sauDong={(r, soCot) =>
            loi[r.id] || xong[r.id] ? (
              <TableRow>
                <TableCell colSpan={soCot} className={loi[r.id] ? 'text-(--color-text-danger)' : 'text-(--color-text-success)'}>
                  {ma(r)}: {loi[r.id] ?? xong[r.id]}
                </TableCell>
              </TableRow>
            ) : null
          }
          xemNhanh={{ boQua: ['email'], tab: tabThe }}
          ghiChuLoc={
            <>
              Kéo ngang để thấy hết vai trò — cột tên luôn dính bên trái; rê lên ô để xem tên vai trò đầy đủ. Trong cùng một bộ
              phận, ô bạn <b>vừa bấm</b> là ô thắng: đang Trưởng CS mà bấm NV CS thì thành nhân viên. Bấm tên để đổi tên, gửi
              lại / cấp mật khẩu, xoá.
            </>
          }
          rong={{ tieuDe: 'Chưa có nhân viên' }}
          rongLoc={{ tieuDe: 'Không có nhân viên nào khớp', moTa: 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' }}
        />
      </KhungChon>
      <ConfirmDialog
        open={!!xoa}
        onOpenChange={(mo) => {
          if (!mo) setXoa(null)
        }}
        tieuDe={`Xoá hẳn ${xoa ? ma(xoa) : ''}?`}
        moTa="Khoá là chặn đường vào, mọi ticket và việc còn nguyên — dùng cho người nghỉ việc. Xoá chỉ dành cho ca gõ nhầm email lúc mời."
        hauQua={['Bỏ hẳn người này khỏi hệ thống — không hoàn tác được.', 'Mất luôn tài khoản đăng nhập của email đó.']}
        color="danger"
        pha
        nutXacNhan="Xoá hẳn"
        loi={loiXoa}
        onXacNhan={async () => {
          if (!xoa) return
          setLoiXoa(null)
          const r = await xoaNhanSu(xoa.id)
          if (!r.ok) {
            setLoiXoa(r.error)
            throw new Error(r.error)
          }
          // Xoá người nào thì dọn luôn mật khẩu vừa cấp của người đó — không thì màn hình còn khoe mật khẩu của tài khoản đã xoá.
          setMkVuaCap((m) => (m?.id === xoa.id ? null : m))
        }}
      />
    </Ctx.Provider>
  )
}
