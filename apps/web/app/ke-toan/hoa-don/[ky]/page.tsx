import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { boDau, sapXepHopLe, soSanh } from '@/bang'
import { apLoc, docTatCa, type TruongDuLieu } from '@/bang/locTruong'
import { BangDungSan } from '@/components/BangDungSan'
import { ManV2 } from '@/components/khung/ManV2'
import { KhungTrangChiTiet } from '@/components/khung/TrangChiTiet'
import { Badge } from '@/components/ui/badge'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { EmptyState } from '@/components/ui/empty-state'
import { PageHeader } from '@/components/ui/page-header'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import type { CotBang } from '@/components/ui/use-cot-bang'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { dinhDangSo } from '@/lib/dinh-dang-so'
import { chanKeToan, goi, thu, type DongHoaDon, type KyHoaDon } from '../../_gac'
import { danhMucMa } from '../../actions'
import { MUC_CHAC, TAB_DONG, TRUONG_DONG, mucChac, tenKy } from '../../truong-ke-toan'
import { TabHuong, ThaoTacKy, ThuocTinhKy } from './_ky'
import { KhuSuaHoaDon, MenuDong, OGhiChu, OMa } from './_sua'

export const dynamic = 'force-dynamic'
type P = { params: Promise<{ ky: string }>; searchParams: Promise<Record<string, string | undefined>> }
export const generateMetadata = async ({ params }: P) => ({ title: `${tenKy((await params).ky)} · GWT Kế toán` })

const MOI_TRANG = 50
const HANG: CotBang = { id: 'hang', ten: 'Tên hàng', kieu: 'thuong', khoa: true, chinh: true, rongToiDa: 260 }
const MA: CotBang = { id: 'ma', ten: 'Mã', kieu: 'thuong', batBuoc: true, rongToiDa: 220 }
const TIEN: CotBang = { id: 'tien', ten: 'Thành tiền', kieu: 'sap', nghia: { tang: 'Ít trước', giam: 'Nhiều trước' } }
const MUC: CotBang = { id: 'muc', ten: 'Mức chắc', kieu: 'thuong' }
const GHI_CHU: CotBang = { id: 'ghi_chu', ten: 'Ghi chú', kieu: 'thuong', rongToiDa: 200 }
const SO_HD: CotBang = { id: 'so_hd', ten: 'Số HĐ', kieu: 'thuong' }
const NGAY: CotBang = { id: 'ngay', ten: 'Ngày', kieu: 'sap', nghia: { tang: 'Cũ nhất trước', giam: 'Mới nhất trước' } }
const COT = {
  vao: [HANG, MA, TIEN, { id: 'ben', ten: 'Bên bán', kieu: 'thuong', rongToiDa: 220 }, MUC, GHI_CHU, SO_HD, NGAY, { id: 'tk_no', ten: 'TK Nợ', kieu: 'thuong' }, { id: 'tk_co', ten: 'TK Có', kieu: 'thuong' }, { id: 'can_cu', ten: 'Căn cứ', kieu: 'thuong', rongToiDa: 240 }],
  ra: [HANG, MA, TIEN, { id: 'ben', ten: 'Người mua', kieu: 'thuong', rongToiDa: 220 }, MUC, GHI_CHU, SO_HD, NGAY, { id: 'ma_khach', ten: 'Mã khách', kieu: 'thuong' }, { id: 'nhom', ten: 'Nhóm', kieu: 'thuong' }, { id: 'kenh', ten: 'Kênh', kieu: 'thuong' }, { id: 'dai_ly', ten: 'Đại lý', kieu: 'thuong', rongToiDa: 200 }],
} satisfies Record<string, CotBang[]>
const SAP: Record<string, (d: DongHoaDon) => string | number | null> = { tien: (d) => d.thanh_tien, ngay: (d) => d.ngay_lap }

/** Một kỳ hoá đơn: xem lại mã từng dòng, tải Excel gửi kế toán. */
export default async function KyPage({ params, searchParams }: P) {
  await chanKeToan()
  const [{ ky: ma }, sp] = await Promise.all([params, searchParams])
  const huong = sp.huong === 'ra' ? 'ra' : 'vao'
  const r = await thu(async () => {
    const ky = (await goi<KyHoaDon[]>('ky_list')).find((k) => k.ky === ma)
    if (!ky) return { ky: null }
    const [dong, tep, dm] = await Promise.all([
      goi<DongHoaDon[]>('dong_list', { p_period_id: ky.id, p_direction: huong }),
      goi<{ file_name: string; uploaded_at: string } | null>('nguon_moi_nhat', { p_period_id: ky.id }),
      danhMucMa(),
    ])
    return { ky, dong, tep, dm: dm.ok ? dm.ma : [] }
  })
  const khung = { ve: { nhan: 'Kỳ hoá đơn', href: '/ke-toan' }, nhanDs: 'kỳ hoá đơn', hienTai: tenKy(ma) }
  if (!r.ok) return <ManV2><KhungTrangChiTiet {...khung}><EmptyState kieu="loi" tieuDe="Chưa tải được kỳ hoá đơn" moTa={r.error} /></KhungTrangChiTiet></ManV2>
  if (!r.ky || !r.dong) notFound()

  // Cả kỳ vài trăm dòng → tìm, lọc, sắp trong bộ nhớ.
  const benCua = (d: DongHoaDon) => (huong === 'vao' ? d.ten_ban : d.ten_mua)
  const duLieu: TruongDuLieu<DongHoaDon>[] = [{ id: 'muc', kieu: 'chon', lay: mucChac }, { id: 'ben', kieu: 'chon', lay: (d) => benCua(d) ?? '' }]
  const q = boDau((sp.q ?? '').trim()).toLowerCase()
  const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP), { cot: '', tang: true })
  const loc = apLoc(
    r.dong.filter((d) => !q || [d.ten_hang, benCua(d), d.so_hd, d.code, d.code_name, d.note_for_accountant].some((x) => boDau(x ?? '').toLowerCase().includes(q))),
    docTatCa(sp, TRUONG_DONG), duLieu,
  )
  const ds = sapXep.cot ? [...loc].sort(soSanh(SAP[sapXep.cot], sapXep.tang)) : loc
  const soTrang = Math.max(1, Math.ceil(ds.length / MOI_TRANG))
  const trang = Math.min(soTrang, Math.max(1, Number(sp.trang) || 1))
  const cacBen = [...new Set(r.dong.map(benCua))].filter((x): x is string => !!x).sort((a, b) => a.localeCompare(b, 'vi'))

  return (
    <ManV2>
      <KhungTrangChiTiet {...khung} thaoTac={<ThaoTacKy ky={r.ky} />}>
        <PageHeader tieuDe={tenKy(ma)} />
        <div className="mt-3 border-none border-current"><ThuocTinhKy ky={r.ky} tep={r.tep ? { ten: r.tep.file_name, luc: r.tep.uploaded_at } : null} /></div>
        <div className="mt-6 border-none border-current">
          <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
            <KhuSuaHoaDon ma={r.dm} huong={huong}>
              <Suspense>
                <BangDungSan
                  tieuDe={huong === 'vao' ? 'Hoá đơn mua vào' : 'Hoá đơn bán ra'}
                  dau={<TabHuong huong={huong} />}
                  nhan="dòng"
                  bang="ke_toan_dong_tab"
                  tabCoDinh={TAB_DONG}
                  tabRieng={[]}
                  quyenTabChung={false}
                  themTab={false}
                  viDuTen=""
                  khu="Kế toán"
                  timKiem="Tìm hàng, số HĐ, mã…"
                  truong={TRUONG_DONG.map((x) => x.id === 'muc'
                    ? { ...x, tuyChon: MUC_CHAC.map(({ giaTri, nhan }) => ({ giaTri, nhan })) }
                    : { ...x, ten: huong === 'vao' ? 'Bên bán' : 'Người mua', tuyChon: cacBen.map((b) => ({ giaTri: b, nhan: b })) })}
                  cot={COT[huong]}
                  dienThoai={{ tren: 'hang', duoi: 'ma', duoiPhai: 'tien' }}
                  tong={ds.length}
                  trang={trang}
                  soTrang={soTrang}
                  moiTrang={MOI_TRANG}
                  sapXep={sapXep}
                  dong={ds.slice((trang - 1) * MOI_TRANG, trang * MOI_TRANG).map((d) => {
                    const muc = MUC_CHAC.find((m) => m.giaTri === mucChac(d))!
                    const dongSua = { id: d.id, so_hd: d.so_hd, code: d.code, code_name: d.code_name, ten_ban: d.ten_ban, ten_hang: d.ten_hang, huong, can_xem: d.can_xem } as const
                    const cat = (x: string | null) => x && <span className="block truncate" title={x}>{x}</span>
                    return {
                      khoa: String(d.id),
                      ma: d.so_hd ?? undefined,
                      menu: <MenuDong d={dongSua} />,
                      o: {
                        hang: cat(d.ten_hang),
                        ma: <OMa d={dongSua} />,
                        tien: d.thanh_tien == null ? null : dinhDangSo(d.thanh_tien),
                        ben: cat(benCua(d)),
                        muc: <Badge variant="soft" color={muc.mau}>{muc.nhan}</Badge>,
                        ghi_chu: <OGhiChu id={d.id} so_hd={d.so_hd} note={d.note_for_accountant} />,
                        so_hd: d.so_hd,
                        ngay: hienNgay(d.ngay_lap),
                        ...(huong === 'vao'
                          ? { tk_no: d.tk_no, tk_co: d.tk_co, can_cu: cat(d.engine_reason) }
                          : { ma_khach: d.customer_code, nhom: d.product_group, kenh: [d.channel_l1, d.channel_l2].filter(Boolean).join(' · '), dai_ly: cat(d.dealer_name) }),
                      },
                    }
                  })}
                />
              </Suspense>
            </KhuSuaHoaDon>
          </CauHinhBangDs>
        </div>
      </KhungTrangChiTiet>
    </ManV2>
  )
}
