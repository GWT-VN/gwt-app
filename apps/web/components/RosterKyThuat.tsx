'use client'

import { createContext, useContext, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Plus, Trash } from '@phosphor-icons/react/ssr'
import {
  taoKyThuat, suaKyThuat, capTaiKhoanKyThuat, thuTaiKhoanKyThuat,
  type KyThuat, type TabView, type TrangThaiTaiKhoanKT,
} from '@/app/actions'
import { DANG_NHAP_KT, LOAI_KT, TAB_KT, TRUONG_KT } from '@/app/danh-sach-nguoi/truong-danh-sach-nguoi'
import { xoaNguoi } from '@/app/ticket/nguoi-actions'
import { KhungChon, boDau } from '@/bang'
import { apLoc, docTatCa, type TruongDuLieu } from '@/bang/locTruong'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { ChonTinh } from '@/components/ChonTinh'
import { XacNhanXoa } from '@/components/ticket/XacNhanXoa'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Field, FieldLabel } from '@/components/ui/field'
import { OSuaChon, OSuaChu } from '@/components/ui/inline-edit'
import { Input } from '@/components/ui/input'
import type { CotDanhSach } from '@/components/ui/list-view'
import { PropertyList, PropertyRow } from '@/components/ui/property-list'
import { chuanTenNguoi } from '@/lib/loi/nguoiTicket'
import { TINH_VN } from '@/lib/tinh'

type Api = {
  /** Lưu một trường: suaKyThuat ghi ĐÈ cả hồ sơ → gửi đủ mọi trường (đã gộp các ô vừa sửa chưa kịp làm mới). Lỗi → ném. */
  sua: (k: KyThuat, patch: Partial<KyThuat>) => Promise<void>
  tt: (k: KyThuat) => TrangThaiTaiKhoanKT | undefined
}
const Ctx = createContext<Api | null>(null)
const useApi = () => useContext(Ctx)!

const LOAI = LOAI_KT.map((x) => ({ gt: x.giaTri, nhan: x.nhan }))
const loaiCua = (k: KyThuat) => (k.la_ctv ? 'ctv' : 'nv')
/** Tỉnh lạ (viết tắt / tên cũ) vẫn giữ và hiện — như `ChonTinh`. */
const tinhCho = (v: string | null) => [
  ...(v && !TINH_VN.includes(v) ? [{ gt: v, nhan: `${v} (giữ nguyên)` }] : []),
  ...TINH_VN.map((t) => ({ gt: t, nhan: t })),
]

function OChu({ k, truong, id }: { k: KyThuat; truong: string; id: 'sdt' | 'vung' | 'email' }) {
  const api = useApi()
  return <OSuaChu ma={k.ten} truong={truong} them={truong} choXoa value={k[id] ?? ''} onLuu={(v) => api.sua(k, { [id]: v })} />
}
function OTinh({ k }: { k: KyThuat }) {
  const api = useApi()
  return <OSuaChon ma={k.ten} truong="tỉnh" them="tỉnh" value={k.tinh} options={tinhCho(k.tinh)} onLuu={(v) => api.sua(k, { tinh: v })} />
}
function OLoai({ k }: { k: KyThuat }) {
  const api = useApi()
  return <OSuaChon ma={k.ten} truong="loại" value={loaiCua(k)} options={LOAI} onLuu={(v) => api.sua(k, { la_ctv: v === 'ctv' })} />
}
/** Trạng thái đăng nhập = CHỮ (khuôn A6); không email → trống (chưa cấp được). */
function ODangNhap({ k }: { k: KyThuat }) {
  const tt = useApi().tt(k)
  if (tt?.hoat_dong) return <span className="text-(--color-text-success)">Có tài khoản</span>
  return k.email ? <span className="text-muted-foreground">Chưa cấp</span> : null
}

type DongKt = KyThuat & { so_ticket: number; so_lich_hen: number }

const COT_DU: CotF<DongKt>[] = [
  { id: 'ten', ten: 'Tên', kieu: 'thuong', khoa: true, chinh: true, rongToiDa: 240, title: (k) => k.ten, o: (k) => k.ten },
  { id: 'loai', ten: 'Loại', kieu: 'thuong', o: (k) => <OLoai k={k} /> },
  { id: 'sdt', ten: 'SĐT', kieu: 'thuong', o: (k) => <OChu k={k} truong="SĐT" id="sdt" /> },
  { id: 'vung', ten: 'Vùng', kieu: 'thuong', o: (k) => <OChu k={k} truong="vùng" id="vung" /> },
  { id: 'tinh', ten: 'Tỉnh phụ trách', kieu: 'thuong', o: (k) => <OTinh k={k} /> },
  { id: 'email', ten: 'Email', kieu: 'thuong', rongToiDa: 260, o: (k) => <OChu k={k} truong="email" id="email" /> },
  { id: 'dang_nhap', ten: 'Đăng nhập', kieu: 'thuong', o: (k) => <ODangNhap k={k} /> },
  { id: 'so_ticket', ten: 'Ticket đang mở', kieu: 'thuong', o: (k) => <span className="tabular-nums">{k.so_ticket}</span> },
  { id: 'so_lich_hen', ten: 'Chuyến hẹn tới', kieu: 'thuong', anMacDinh: true, o: (k) => <span className="tabular-nums">{k.so_lich_hen}</span> },
]
const COT_DS: CotDanhSach<DongKt>[] = [
  { id: 'ten', ten: 'Tên', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: (k) => k.ten },
  { id: 'loai', ten: 'Loại', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (k) => (k.la_ctv ? 'CTV' : 'Nhân viên') },
  { id: 'lien_he', ten: 'Liên hệ', rong: 'minmax(0,2fr)', dienThoai: 'duoi', o: (k) => [k.sdt, k.tinh].filter(Boolean).join(' · ') },
]

/** Nút chính "Thêm kỹ thuật": hộp form. Gõ lại đúng tên thợ đã xoá → bật lại hồ sơ cũ (giữ lịch sử); ô nào gõ thì cập nhật. */
function ThemKyThuat({ dsKt }: { dsKt: KyThuat[] }) {
  const router = useRouter()
  const [mo, setMo] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [ten, setTen] = useState('')
  const [sdt, setSdt] = useState('')
  const [vung, setVung] = useState('')
  const [tinh, setTinh] = useState('')
  const [email, setEmail] = useState('')
  const [ctv, setCtv] = useState(false)
  const kiemTen = ten.trim() ? chuanTenNguoi(ten, dsKt) : null
  const trungCu = kiemTen?.ok ? (kiemTen.trung as KyThuat | null) : null
  const trungTen = trungCu?.hoat_dong ? trungCu : null
  const khoiPhuc = trungCu && !trungCu.hoat_dong ? trungCu : null

  async function them() {
    if (!ten.trim()) { setErr('Nhập tên kỹ thuật.'); return }
    if (trungTen) { setErr(`Đã có "${trungTen.ten}" trong danh sách.`); return }
    setBusy(true); setErr(null)
    // suaKyThuat ghi ĐÈ cả hồ sơ nên phải gửi đủ mọi trường; ô trống giữ giá trị cũ.
    const r = khoiPhuc ? await suaKyThuat(khoiPhuc.id, {
      ten: khoiPhuc.ten, sdt: sdt || khoiPhuc.sdt || undefined, vung: vung || khoiPhuc.vung || undefined,
      tinh: tinh || khoiPhuc.tinh || undefined, email: email || khoiPhuc.email || undefined,
      la_ctv: ctv || khoiPhuc.la_ctv, hoat_dong: true,
    }) : await taoKyThuat({ ten, sdt: sdt || undefined, vung: vung || undefined, tinh: tinh || undefined, email: email || undefined, la_ctv: ctv })
    setBusy(false)
    if (!r.ok) { setErr(r.error); return }
    setTen(''); setSdt(''); setVung(''); setTinh(''); setEmail(''); setCtv(false); setMo(false); router.refresh()
  }

  return (
    <Dialog open={mo} onOpenChange={setMo}>
      <DialogTrigger asChild>
        <Button><Plus aria-hidden="true" />Thêm kỹ thuật</Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Thêm kỹ thuật</DialogTitle></DialogHeader>
        <DialogBody className="flex flex-col gap-3">
          <Field><FieldLabel>Tên</FieldLabel><Input value={ten} onChange={(e) => setTen(e.target.value)} aria-label="Tên" /></Field>
          <Field><FieldLabel>SĐT</FieldLabel><Input value={sdt} onChange={(e) => setSdt(e.target.value)} aria-label="SĐT" /></Field>
          <Field>
            <FieldLabel>Vùng</FieldLabel>
            <Input value={vung} onChange={(e) => setVung(e.target.value)} aria-label="Vùng (vd: bắc/nam)" placeholder="vd: bắc/nam" />
          </Field>
          {/* KHÁC ô "Vùng": vùng chỉ để tính lịch tránh ngày nghỉ, tỉnh để điều phối. */}
          <Field><FieldLabel>Tỉnh phụ trách</FieldLabel><ChonTinh value={tinh} onChange={setTinh} /></Field>
          <Field>
            <FieldLabel>Email</FieldLabel>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email (để cấp đăng nhập)" placeholder="để cấp đăng nhập" />
          </Field>
          <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Checkbox checked={ctv} onCheckedChange={(c) => setCtv(c === true)} /> CTV
          </label>
          {trungTen && <p className="text-xs text-(--color-text-warning)">Đã có <strong>{trungTen.ten}</strong> trong danh sách.</p>}
          {khoiPhuc && <p className="text-xs text-muted-foreground"><strong>{khoiPhuc.ten}</strong> đã xoá trước đây. Bấm Khôi phục để đưa lại hồ sơ cũ (ô nào điền sẽ cập nhật).</p>}
          {err && <Alert color="danger"><AlertDescription>{err}</AlertDescription></Alert>}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" type="button" onClick={() => setMo(false)}>Huỷ</Button>
          <Button type="button" onClick={them} disabled={busy || !!trungTen}>{khoiPhuc ? 'Khôi phục' : 'Thêm'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Danh sách kỹ thuật (nhân viên + CTV) — tab Kỹ thuật của /danh-sach-nguoi, chỗ DUY NHẤT sửa danh sách thợ (Hiệp 19/11/2026).
 * Khuôn bảng 08/12 (docs/rework/2026-12-08-khuon-bang-panel.md) trên vỏ `BangDanhSachF`: cột chính = Tên; Loại · SĐT · Vùng ·
 * Tỉnh · Email sửa ngay tại ô (thay form "sửa" cũ). Bấm tên → thẻ Xem nhanh: thuộc tính = cột + tab Tài khoản (đổi tên,
 * cấp / thu đăng nhập, xoá — hỏi lại, cho chuyển ticket đang mở sang thợ khác). Không có trang chi tiết → thẻ không ⤢.
 * Cột "Đăng nhập" + nút cấp / thu chỉ ADMIN (`choTaiKhoanKT`). `dsKt` gồm cả thợ đã xoá để gõ lại đúng tên thì KHÔI PHỤC.
 */
export function RosterKyThuat({
  dsKt, trangThai, choTaiKhoanKT, soTicket = {}, soLichHen = {}, tabRieng = [], quyenTabChung = false,
}: {
  dsKt: KyThuat[]; trangThai: Record<string, TrangThaiTaiKhoanKT>
  /** id thợ → số ticket ĐANG MỞ gán cho thợ đó */
  soTicket?: Record<string, number>
  /** id thợ → số chuyến hẹn từ hôm nay trở đi */
  soLichHen?: Record<string, number>
  /** Cấp / thu tài khoản đăng nhập cho kỹ thuật — cs.ky_thuat.tai_khoan */
  choTaiKhoanKT: boolean
  tabRieng?: TabView[]
  quyenTabChung?: boolean
}) {
  const router = useRouter()
  const sp = useSearchParams()
  const [busy, setBusy] = useState<string | null>(null)
  const [err, setErr] = useState<Record<string, string>>({})
  const [matKhau, setMatKhau] = useState<{ id: string; mk: string } | null>(null)
  const [xoa, setXoa] = useState<DongKt | null>(null)
  const [loiXoa, setLoiXoa] = useState<string | null>(null)
  const [thu, setThu] = useState<DongKt | null>(null)
  // Trường vừa lưu, chưa kịp làm mới từ server: gộp vào dòng để lần lưu ô KẾ TIẾP không ghi đè bằng giá trị cũ.
  const [daSua, setDaSua] = useState<Record<string, Partial<KyThuat>>>({})

  const cot = useMemo(() => COT_DU.filter((c) => choTaiKhoanKT || c.id !== 'dang_nhap'), [choTaiKhoanKT])
  const dangDung: DongKt[] = dsKt
    .filter((k) => k.hoat_dong)
    .map((k) => ({ ...k, ...daSua[k.id], so_ticket: soTicket[k.id] ?? 0, so_lich_hen: soLichHen[k.id] ?? 0 }))
  const q = boDau((sp.get('q') ?? '').trim()).toLowerCase()
  const ttCua = (k: KyThuat) => (k.email ? trangThai[k.email.trim().toLowerCase()] : undefined)
  const duLieu: TruongDuLieu<DongKt>[] = [
    { id: 'loai', kieu: 'chon', lay: loaiCua },
    { id: 'vung', kieu: 'chon', lay: (k) => k.vung },
    { id: 'tinh', kieu: 'chon', lay: (k) => k.tinh },
    { id: 'dang_nhap', kieu: 'chon', lay: (k) => (ttCua(k)?.hoat_dong ? 'co' : k.email ? 'chua' : null) },
  ]
  const giaTriCua = (lay: (k: DongKt) => string | null) =>
    [...new Set(dangDung.map(lay).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'vi')).map((g) => ({ giaTri: g, nhan: g }))
  const truong = TRUONG_KT.filter((x) => choTaiKhoanKT || x.id !== 'dang_nhap')
  const rows = apLoc(
    dangDung.filter((k) => !q || boDau([k.ten, k.sdt, k.tinh, k.vung, k.email].filter(Boolean).join(' ')).toLowerCase().includes(q)),
    docTatCa(sp, truong),
    duLieu,
  )
  const datErr = (id: string, e: string | null) =>
    setErr((x) => (e ? { ...x, [id]: e } : Object.fromEntries(Object.entries(x).filter(([k]) => k !== id))))

  const api: Api = {
    tt: ttCua,
    sua: async (k, patch) => {
      const cu = daSua[k.id]
      const m = { ...k, ...patch }
      setDaSua((d) => ({ ...d, [k.id]: { ...d[k.id], ...patch } }))
      const r = await suaKyThuat(k.id, {
        ten: m.ten, sdt: m.sdt || undefined, vung: m.vung || undefined, tinh: m.tinh || undefined,
        email: m.email || undefined, la_ctv: m.la_ctv, hoat_dong: m.hoat_dong,
      })
      if (!r.ok) {
        setDaSua((d) => ({ ...d, [k.id]: cu ?? {} }))
        throw new Error(r.error)
      }
      router.refresh()
    },
  }

  async function cap(k: DongKt) {
    setBusy(k.id); datErr(k.id, null); setMatKhau(null)
    const r = await capTaiKhoanKyThuat(k.id); setBusy(null)
    if (!r.ok) { datErr(k.id, r.error); return }
    if (r.mat_khau_tam) setMatKhau({ id: k.id, mk: r.mat_khau_tam })
    router.refresh()
  }

  const taiKhoan = (k: DongKt) => {
    const tt = ttCua(k)
    return (
      <div className="flex flex-col gap-3 border-none border-current">
        <PropertyList>
          <PropertyRow nhan="Tên">
            <OSuaChu ma={k.ten} truong="tên" value={k.ten} onLuu={(v) => api.sua(k, { ten: v })} />
          </PropertyRow>
        </PropertyList>
        <div className="flex flex-wrap gap-2 border-none border-current">
          {choTaiKhoanKT && k.email && !tt?.hoat_dong && (
            <Button type="button" size="sm" variant="outline" onClick={() => cap(k)} disabled={busy === k.id}>Cấp đăng nhập</Button>
          )}
          {choTaiKhoanKT && tt?.hoat_dong && (
            <Button type="button" size="sm" variant="ghost" className="text-(--color-text-warning-ghost)" onClick={() => setThu(k)} disabled={busy === k.id}>
              Thu quyền đăng nhập
            </Button>
          )}
          <Button type="button" size="sm" variant="ghost" className="text-(--color-text-danger-ghost)" disabled={busy === k.id}
            onClick={() => { setLoiXoa(null); setXoa(k) }}>
            <Trash aria-hidden="true" />Xoá khỏi danh sách
          </Button>
        </div>
        {choTaiKhoanKT && !k.email && <p className="text-xs text-muted-foreground">Thêm email để cấp đăng nhập.</p>}
        {matKhau?.id === k.id && (
          <p className="text-xs text-(--color-text-warning)">
            Mật khẩu tạm: <code className="select-all rounded-(--radius-sm) bg-(--color-background-warning-surface) px-1 font-mono">{matKhau.mk}</code>{' '}
            (đưa cho kỹ thuật, chỉ hiện 1 lần)
          </p>
        )}
        {err[k.id] && <Alert color="danger"><AlertDescription>{err[k.id]}</AlertDescription></Alert>}
      </div>
    )
  }

  return (
    <Ctx.Provider value={api}>
      <KhungChon khoaTrang={[]} tong={rows.length} bat={false} thamSo={{}}>
        <BangDanhSachF
          tieuDe="Kỹ thuật"
          nhan="kỹ thuật"
          timKiem={{ placeholder: 'Tên, SĐT, tỉnh, email…', nhan: 'Tìm kỹ thuật' }}
          rows={rows}
          khoa={(k) => k.id}
          moTa={(k) => k.ten}
          cot={cot}
          cotDs={COT_DS}
          tong={rows.length}
          tab={{ bang: 'ds_kt_tab', coDinh: TAB_KT, rieng: tabRieng, quyenChung: quyenTabChung, khu: 'Kỹ thuật', viDuTen: 'VD: CTV miền Nam' }}
          truong={truong}
          tuyChonLoc={{ loai: LOAI_KT, vung: giaTriCua((k) => k.vung), tinh: giaTriCua((k) => k.tinh), dang_nhap: DANG_NHAP_KT }}
          nutChinh={<ThemKyThuat dsKt={dsKt} />}
          xemNhanh={{ tab: (k) => ({ macDinh: 'tai_khoan', ds: [{ gt: 'tai_khoan', nhan: 'Tài khoản', noiDung: taiKhoan(k) }] }) }}
          rong={{ tieuDe: 'Chưa có kỹ thuật nào', moTa: 'Bấm "Thêm kỹ thuật" để thêm thợ / CTV.' }}
          rongLoc={{ tieuDe: 'Không có kỹ thuật nào khớp', moTa: 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' }}
        />
      </KhungChon>
      {xoa && (
        <XacNhanXoa
          key={xoa.id}
          open
          onOpenChange={(m) => { if (!m) setXoa(null) }}
          ten={xoa.ten}
          soTicket={xoa.so_ticket}
          soLichHen={xoa.so_lich_hen}
          coTaiKhoan={!!ttCua(xoa)?.hoat_dong}
          nguoiNhan={dangDung.filter((y) => y.id !== xoa.id)}
          loi={loiXoa}
          onXoa={async (nhan) => {
            setLoiXoa(null)
            const r = await xoaNguoi('kt', xoa.id, nhan)
            if (!r.ok) { setLoiXoa(r.error); throw new Error(r.error) }
            router.refresh()
          }}
        />
      )}
      <ConfirmDialog
        open={!!thu}
        onOpenChange={(m) => { if (!m) setThu(null) }}
        tieuDe={`Thu quyền đăng nhập của ${thu?.ten ?? ''}?`}
        moTa="Kỹ thuật này sẽ không đăng nhập được nữa; hồ sơ, ticket và lịch vẫn giữ nguyên."
        pha
        nutXacNhan="Thu quyền"
        onXacNhan={async () => {
          if (!thu) return
          const r = await thuTaiKhoanKyThuat(thu.id)
          if (!r.ok) { datErr(thu.id, r.error); return }
          router.refresh()
        }}
      />
    </Ctx.Provider>
  )
}
