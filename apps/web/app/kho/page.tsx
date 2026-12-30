import { Badge, BadgeDot } from '@/components/ui/badge'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { listTabView } from '@/app/actions'
import { boDau } from '@/bang'
import { apLoc, docTatCa, type TruongDuLieu } from '@/bang/locTruong'
import { BangDungSan } from '@/components/BangDungSan'
import type { CotBang } from '@/components/ui/use-cot-bang'
import { daCauHinhKho, kho, type DongTon } from '@/lib/kho/doc'
import { KHO, coTon, nhanCanhBao, tenKho } from '@/lib/kho/nhan'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { ChonKho } from './_chon-kho'
import { NutBaoCaoVtp } from './_bao-cao-vtp'
import { chanKho, coTheSuaKho } from './_gac'
import { GhiChuKho, KhungBangKho, KhungKho, LinkMa, LoiKho, congCuKho, khoTu, ngayVN, sl, thu } from './_ui'
import { TAB_TON, TRUONG_TON } from './truong-kho'

export const metadata = { title: 'Tồn kho · GWT Kho' }
export const dynamic = 'force-dynamic'

const COT: CotBang[] = [
  // CEO 30/11: cột chính (đầu, ghim, chữ chính, bấm mở mã) = Tên hàng; Mã thành cột phụ (chữ phụ).
  { id: 'ten', ten: 'Tên', kieu: 'thuong', khoa: true, chinh: true, rongToiDa: 320 },
  { id: 'ma', ten: 'Mã', kieu: 'thuong' },
  { id: 'ton', ten: 'Tồn', kieu: 'thuong', batBuoc: true },
  { id: 'canh_bao', ten: 'Cảnh báo', kieu: 'thuong' },
  { id: 'nhap', ten: 'Nhập', kieu: 'thuong' },
  { id: 'xuat', ten: 'Xuất', kieu: 'thuong' },
  { id: 'dieu_chinh', ten: 'Điều chỉnh', kieu: 'thuong' },
  { id: 'toi_thieu', ten: 'Tối thiểu', kieu: 'thuong' },
  { id: 'danh_muc', ten: 'Danh mục', kieu: 'thuong', rongToiDa: 200 },
  { id: 'don_vi', ten: 'ĐVT', kieu: 'thuong' },
  { id: 'cap_nhat', ten: 'Phát sinh gần nhất', kieu: 'thuong' },
]
const DU_LIEU: TruongDuLieu<DongTon>[] = [
  { id: 'dm', kieu: 'chon', lay: (d) => d.danh_muc },
  { id: 'cb', kieu: 'chon', lay: (d) => d.canh_bao },
]
const CANH_BAO = [{ giaTri: 'sap_het', nhan: nhanCanhBao('sap_het') }, { giaTri: 'am', nhan: nhanCanhBao('am') }]

export default async function KhoTonPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await chanKho()
  const sp = await searchParams
  if (!sp.kho) redirect(`/kho?kho=${(KHO.find((x) => x.ton) ?? KHO[0]).ma}`)
  const k = khoTu(sp.kho)
  if (!daCauHinhKho()) return <KhungKho tieuDe="Tồn kho" kho={k}><LoiKho /></KhungKho>
  const [r, tabRieng, quyen, sua] = await Promise.all([
    coTon(k) ? thu(() => kho().ton(k)) : { ok: true as const, v: { kho: k, ghiGanNhat: null, dong: [] as DongTon[] } },
    listTabView('kho_ton_tab'),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
    coTheSuaKho(),
  ])
  if (!r.ok) return <KhungKho tieuDe="Tồn kho" kho={k}><LoiKho loi={r.loi} /></KhungKho>
  const { dong, ghiGanNhat } = r.v

  // Lọc trong bộ nhớ như màn cũ (RPC trả đủ mọi mã). `cb=co` của ô lọc cũ = "có cảnh báo".
  const q = typeof sp.q === 'string' ? boDau(sp.q.trim()).toLowerCase() : ''
  const dk = docTatCa({ ...sp, cb: sp.cb === 'co' ? 'co~' : sp.cb }, TRUONG_TON)
  const loc = apLoc(dong.filter((d) => !q || boDau(d.internal_code).toLowerCase().includes(q) || boDau(d.ten ?? '').toLowerCase().includes(q)), dk, DU_LIEU)
  const danhMuc = [...new Set(dong.map((d) => d.danh_muc).filter(Boolean))].sort().map((x) => ({ giaTri: x!, nhan: x! }))

  return (
    <KhungBangKho>
      <Suspense>
        <BangDungSan
          tieuDe="Tồn kho"
          nhan="mã hàng"
          bang="kho_ton_tab"
          tabCoDinh={TAB_TON}
          tabRieng={tabRieng}
          quyenTabChung={quyen.viewChung}
          viDuTen="VD: Lõi lọc sắp hết"
          khu="Kho"
          timKiem="Tìm mã / tên hàng…"
          truong={TRUONG_TON.map((x) => ({ ...x, tuyChon: x.id === 'dm' ? danhMuc : CANH_BAO }))}
          locCot={{ danh_muc: 'dm', canh_bao: 'cb' }}
          cot={COT}
          dienThoai={{ tren: 'ten', duoi: 'ma', duoiPhai: 'ton' }}
          tong={loc.length}
          nutChinh={<><ChonKho kho={k} />{sua && k === 'KG' && <NutBaoCaoVtp kho={k} />}</>}
          congCu={congCuKho(k)}
          rong={dong.length ? undefined : coTon(k)
            ? { kieu: 'loc', tieuDe: `${tenKho(k)} chưa có tồn đầu kỳ`, moTa: 'Ghi kiểm kê lần đầu thì tồn hiện ra ở đây.' }
            : { kieu: 'loc', tieuDe: `${tenKho(k)} đang ẩn tồn`, moTa: 'Số tồn hiện lại sau khi kiểm kê lại cả kho một lượt.' }}
          dong={loc.map((d) => ({
            khoa: d.internal_code,
            href: `/kho/ma/${encodeURIComponent(d.internal_code)}${k !== 'NX' ? `?kho=${k}` : ''}`,
            o: {
              ma: <LinkMa ma={d.internal_code} kho={k} />,
              ten: (
                <Link href={`/kho/ma/${encodeURIComponent(d.internal_code)}${k !== 'NX' ? `?kho=${k}` : ''}`} prefetch={false} className="block truncate hover:underline">
                  {d.ten || d.internal_code}
                </Link>
              ),
              danh_muc: <span className="text-muted-foreground">{d.danh_muc ?? ''}</span>,
              don_vi: <span className="text-muted-foreground">{d.don_vi ?? ''}</span>,
              nhap: sl(d.tong_nhap),
              xuat: sl(d.tong_xuat),
              dieu_chinh: <span className="text-muted-foreground">{d.dieu_chinh ? sl(d.dieu_chinh) : ''}</span>,
              ton: <span className={`font-semibold ${d.ton < 0 ? 'text-(--color-text-danger)' : ''}`}>{sl(d.ton)}</span>,
              toi_thieu: <span className="text-muted-foreground">{d.ton_toi_thieu ?? ''}</span>,
              canh_bao: d.canh_bao && <Badge variant="soft" color={d.canh_bao === 'am' ? 'danger' : 'warning'}><BadgeDot />{nhanCanhBao(d.canh_bao)}</Badge>,
              cap_nhat: <span className="text-muted-foreground">{ngayVN(d.cap_nhat)}</span>,
            },
          }))}
          ghiChu={ghiGanNhat && <GhiChuKho kho={k} moTa={`Tồn tính từ các dòng sổ đã duyệt mã · ghi gần nhất ${ngayVN(ghiGanNhat)}`} />}
        />
      </Suspense>
    </KhungBangKho>
  )
}
