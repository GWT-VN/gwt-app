import { Suspense, type ReactNode } from 'react'
import Link from 'next/link'
import { CaretDown } from '@phosphor-icons/react/ssr'
import { baoTriChuaXep, dsKyThuat, dsLichKyThuat, listTabView, type LichKyThuatRow } from '@/app/actions'
import { boDau, KhungChon, sapXepHopLe, ThanhDaChon, soSanh } from '@/bang'
import { apLoc, docTatCa, nhanChip } from '@/bang/locTruong'
import { BangDieuPhoiKT } from '@/components/BangDieuPhoiKT'
import { LichKyThuatCalendar } from '@/components/LichKyThuatCalendar'
import { LichKyThuatList, ThaoTacLichKT } from '@/components/LichKyThuatList'
import { ManV2 } from '@/components/khung/ManV2'
import { CauHinhBangDs } from '@/components/ui/bang-ds'
import { O_TIM_PILL } from '@/components/ui/bang-styles'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { PageHeader } from '@/components/ui/page-header'
import { CHON_BANG_GHIM } from '@/components/ui/table-styles'
import { LOAI_VIEC_KT } from '@/lib/danhSach'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { chanNeuThieuQuyen, hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { chuanThang } from '@/lib/loi/tanSuatTrang'
import { ChuyenDangLich } from './_chuyen-dang'
import { docDang, DU_LIEU_LICH_KT, NHAN_TT_LICH, TRUONG_LICH_KT, type DangLich } from './truong-lich-kt'

const iso = (d: Date) => d.toISOString().slice(0, 10)
const cong = (d: string | Date, ngay: number) => iso(new Date(new Date(d).getTime() + ngay * 86400000))
const NGAY = /^\d{4}-\d{2}-\d{2}$/

/** Thứ Hai của tuần chứa `d` (UTC, tuần bắt đầu T2). */
function thuHai(d: Date): Date {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
  const dow = (x.getUTCDay() + 6) % 7 // T2=0 … CN=6
  x.setUTCDate(x.getUTCDate() - dow)
  return x
}

/** Bộ lọc mang theo khi đổi dạng / đổi tuần / bấm chip — chung cả 3 dạng (tham số tên cũ). */
const KHOA_GIU = ['kt', 'tinh', 'loai']

/** Cột sắp được (⇅, dạng Danh sách) — khoá = id cột `kieu: 'sap'` của LichKyThuatList. Mặc định = thứ tự server (ngày tăng). */
const SAP: Record<string, (r: LichKyThuatRow) => string | null> = {
  khach: (r) => r.ten_khach ?? r.dia_chi,
  ngay: (r) => r.ngay,
  tinh: (r) => r.tinh?.trim() || null,
}

type SP = Record<string, string | undefined>

export default async function XemLichKyThuatPage({ searchParams }: { searchParams: Promise<SP> }) {
  await chanNeuThieuQuyen('cs.ky_thuat.xep_lich', 'QUANLY')
  // Trang này còn đọc DANH SÁCH kỹ thuật, vốn đòi cs.ky_thuat.ho_so — một quyền
  // KHÁC với quyền gác trang. Không gác cả hai thì ai được tick "xếp lịch" mà
  // không được tick "hồ sơ kỹ thuật viên" sẽ vào tới nơi rồi mới bị đá ra giữa
  // chừng, không hiểu vì sao. Mà thiếu danh sách kỹ thuật thì trang cũng vô nghĩa.
  await chanNeuThieuQuyen('cs.ky_thuat.ho_so', 'QUANLY')
  const sp = await searchParams
  const dang = docDang(sp.dang, sp.view)
  const laBoard = dang === 'dieu-phoi'
  const laList = dang === 'danh-sach'
  const now = new Date()
  const homNay = iso(now)
  const q = (sp.q ?? '').trim()

  // Lọc theo trường (bang/locTruong) — cùng tham số `kt` / `tinh` / `loai` cũ ("là" một giá trị = URL cũ y nguyên).
  // Tìm + Trạng thái + Ngày chỉ có ô ở Danh sách (tuần / tháng có cửa sổ ngày riêng) → chỉ áp ở đó.
  const dk = docTatCa(sp, TRUONG_LICH_KT).filter((d) => laList || KHOA_GIU.includes(d.truong))
  const dkCua = (id: string) => dk.find((d) => d.truong === id)
  const dkKt = dkCua('kt')
  const ktMot = dkKt?.phep === 'la' && dkKt.giaTri.length === 1 ? dkKt.giaTri[0] : undefined

  // Cửa sổ ngày của từng dạng. Danh sách: theo điều kiện cột Ngày; không lọc → 7 ngày qua … 45 ngày tới (như cũ).
  const thang = chuanThang(sp.thang) ?? homNay.slice(0, 7)
  const [namLich, thangLich] = thang.split('-').map(Number)
  const cuoiThang = iso(new Date(Date.UTC(namLich, thangLich, 0)))
  const moc = NGAY.test(sp.tuan ?? '') ? new Date(`${sp.tuan}T00:00:00Z`) : now
  const days = Array.from({ length: 7 }, (_, i) => cong(thuHai(moc), i))
  const dkNgay = dkCua('ngay')
  const g = dkNgay?.giaTri ?? []
  // ponytail: "trước / từ ngày" quét tối đa 1 năm quanh mốc — đủ cho lịch kỹ thuật; nới khi cần xem xa hơn.
  const [tu, den] = !laList
    ? laBoard ? [days[0], days[6]] : [`${thang}-01`, cuoiThang]
    : dkNgay?.phep === 'khoang' ? [g[0], g[1]]
      : dkNgay?.phep === 'truoc' ? [cong(g[0], -365), cong(g[0], -1)]
        : dkNgay?.phep === 'sau' ? [g[0], cong(g[0], 365)]
          : dkNgay?.phep === 'hom-nay' ? [homNay, homNay]
            // URL cũ `tu`/`den` (bookmark) vẫn đọc làm cửa sổ.
            : [NGAY.test(sp.tu ?? '') ? sp.tu! : cong(now, -7), NGAY.test(sp.den ?? '') ? sp.den! : cong(now, 45)]

  // Lượt bảo trì chưa xếp chuyến (đề xuất menu 15/12, lát 3) — chỉ ở điều phối / lịch tháng, và chỉ khi bộ lọc không loại
  // nó: chưa có kỹ thuật / tỉnh để khớp; lọc loại việc thì chỉ khi có "Bảo trì".
  const dkLoai = dkCua('loai')
  const hienChuaXep = !laList && !dkKt && !dkCua('tinh')
    && (!dkLoai || (dkLoai.phep === 'la' && dkLoai.giaTri.includes('bao_tri')))
  const [dsKt, rowsAll, tabRieng, quyen, chuaXep] = await Promise.all([
    dsKyThuat(true),
    dsLichKyThuat(tu, den, ktMot),
    laList ? listTabView('lich_kt_tab') : Promise.resolve([]),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'], baoTri: ['cs.bao_tri.tao_plan', 'QUANLY'] }),
    hienChuaXep ? baoTriChuaXep(tu, den) : Promise.resolve([]),
  ])

  const tuKhoa = boDau(q)
  const timThay = (r: (typeof rowsAll)[number]) =>
    [r.ten_khach, r.ten_ky_thuat, r.dia_chi, r.tinh, r.ghi_chu, ...r.viec.map((v) => v.mo_ta)].some((x) => x && boDau(x).includes(tuKhoa))
  // Lọc tỉnh = tỉnh CỦA CHUYẾN (nơi phải đến làm), không phải tỉnh của kỹ thuật — CEO bắt 31/08: anh Ánh ở Hà Tĩnh mà
  // chuyến gán cho KT ở Hà Nội thì lọc "Hà Nội" phải ra chuyến đó. Loại việc: chuyến có ÍT NHẤT 1 việc loại đó.
  const rows = apLoc(laList && q ? rowsAll.filter(timThay) : rowsAll, dk, DU_LIEU_LICH_KT)
  // ⇅ chỉ ở Danh sách (sắp ổn định — cùng giá trị giữ thứ tự server); điều phối / lịch tháng xếp theo ô ngày.
  const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP), { cot: 'ngay', tang: true })
  if (laList) rows.sort(soSanh(SAP[sapXep.cot], sapXep.tang))

  // Tỉnh lấy từ TỈNH CỦA CHUYẾN đang xem (+ tỉnh đang chọn để chip còn tên) — không bày 64 tỉnh rỗng (CEO 24/08, 31/08).
  const tinhChon = dkCua('tinh')?.giaTri ?? []
  const dsTinh = [...new Set([...tinhChon, ...rowsAll.map((r) => (r.tinh ?? '').trim()).filter(Boolean)])]
    .sort((a, b) => a.localeCompare(b, 'vi'))
  // Kỹ thuật đã nghỉ vẫn có chuyến cũ → lấy tên từ chính chuyến để chip lọc không hiện mã.
  const tenKt = new Map(dsKt.map((k) => [k.id, k.ten]))
  for (const r of rowsAll) if (r.ky_thuat_id && r.ten_ky_thuat && !tenKt.has(r.ky_thuat_id)) tenKt.set(r.ky_thuat_id, r.ten_ky_thuat)
  const tuyChonLoc: Record<string, { giaTri: string; nhan: string }[]> = {
    tt: Object.entries(NHAN_TT_LICH).map(([giaTri, nhan]) => ({ giaTri, nhan })),
    kt: [...tenKt].map(([giaTri, nhan]) => ({ giaTri, nhan })),
    tinh: dsTinh.map((t) => ({ giaTri: t, nhan: t })),
    loai: LOAI_VIEC_KT.map((x) => ({ giaTri: x.v, nhan: x.nhan })),
  }

  // URL = bộ lọc chung + `them` (undefined = bỏ tham số).
  const giu: SP = Object.fromEntries(KHOA_GIU.map((k) => [k, sp[k]]))
  const url = (them: SP) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...giu, ...them })) if (v) p.set(k, v)
    const s = p.toString()
    return s ? `/ky-thuat/lich?${s}` : '/ky-thuat/lich'
  }
  const hrefDang: Record<DangLich, string> = {
    'danh-sach': url({}),
    'dieu-phoi': url({ dang: 'dieu-phoi', tuan: laBoard ? days[0] : undefined }),
    'lich-thang': url({ dang: 'lich-thang', thang }),
  }
  const nutGan = <Button asChild><Link href="/ky-thuat">Gán lịch kỹ thuật</Link></Button>
  const chuyenDang = <ChuyenDangLich dang={dang} href={hrefDang} />

  if (laList) {
    return (
      <ManV2>
        <TrangDuLieu>
          <CauHinhBangDs giaoDien={{ ...O_TIM_PILL, ...CHON_BANG_GHIM }} thanhHangLoat="surface">
            <KhungChon
              khoaTrang={rows.map((r) => r.id)}
              tong={rows.length}
              bat
              thamSo={{ q: sp.q, tt: sp.tt, kt: sp.kt, tinh: sp.tinh, loai: sp.loai, ngay: sp.ngay, cot: sp.cot, chieu: sp.chieu }}
            >
              <Suspense>
                <LichKyThuatList
                  rows={rows}
                  sapXep={sapXep}
                  tabRieng={tabRieng}
                  quyenTabChung={quyen.viewChung}
                  tuyChonLoc={tuyChonLoc}
                  nutChinh={<>{chuyenDang}{nutGan}</>}
                  ghiChuLoc={!dkNgay && `Đang xem chuyến từ ${hienNgay(tu)} đến ${hienNgay(den)} — lọc cột Ngày để xem khoảng khác.`}
                  thanhDaChon={<ThanhDaChon nhan="chuyến"><ThaoTacLichKT /></ThanhDaChon>}
                />
              </Suspense>
            </KhungChon>
          </CauHinhBangDs>
        </TrangDuLieu>
      </ManV2>
    )
  }

  // ---- Điều phối tuần / Lịch tháng: nhóm B (lưới người × ngày, lịch tháng) — giữ dạng ----
  // Cột kỹ thuật của điều phối: lọc tỉnh → chỉ KT CÓ VIỆC ở tỉnh đó (bám việc thật, không theo tỉnh khai trong hồ sơ KT).
  const idCoViec = new Set(rows.map((r) => r.ky_thuat_id).filter(Boolean) as string[])
  const ktTrongTinh = dkCua('tinh') ? dsKt.filter((k) => idCoViec.has(k.id)) : dsKt
  const ktHang = dkKt
    ? ktTrongTinh.filter((k) => (dkKt.phep === 'khong-la' ? !dkKt.giaTri.includes(k.id) : dkKt.phep !== 'la' || dkKt.giaTri.includes(k.id)))
    : ktTrongTinh
  const tenTruong: Record<string, string> = { kt: 'Kỹ thuật', tinh: 'Tỉnh', loai: 'Loại việc' }
  const tenGiaTri = (id: string) => (x: string) => tuyChonLoc[id]?.find((o) => o.giaTri === x)?.nhan ?? x
  const locDangDung = dk.map((d) => Object.values(nhanChip(d, tenTruong[d.truong], tenGiaTri(d.truong))).join(' ')).join(' · ')
  const cuaSo: SP = laBoard ? { dang, tuan: days[0] } : { dang, thang }
  const lien = (doi: SP) => url({ ...cuaSo, ...doi })
  const chip = (href: string, chon: boolean, nhan: ReactNode, key?: string) => (
    <Button key={key} asChild size="sm" variant={chon ? 'secondary' : 'outline'}>
      <Link href={href} aria-current={chon ? 'true' : undefined}>{nhan}</Link>
    </Button>
  )
  const mot = (id: string) => {
    const d = dkCua(id)
    return d?.phep === 'la' && d.giaTri.length === 1 ? d.giaTri[0] : undefined
  }

  return (
    <ManV2>
      <TrangDuLieu className="max-w-5xl space-y-4">
        <PageHeader
          tieuDe="Lịch"
          meta={['Chuyến đã gán cho kỹ thuật và lượt bảo trì chưa xếp (ô viền đứt — bấm để gán).']}
          hanhDong={<>{chuyenDang}{nutGan}</>}
        />

        <Collapsible className="rounded-xl border border-border bg-card">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="h-auto w-full justify-start gap-2 rounded-xl px-3 py-2.5 text-left">
              <CaretDown aria-hidden className="shrink-0" />
              <span>Bộ lọc chuyến</span>
              {locDangDung && <span className="min-w-0 truncate font-normal text-muted-foreground">{locDangDung}</span>}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-3 border-t border-border p-3">
            {dsTinh.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">Tỉnh</span>
                {chip(lien({ tinh: undefined, kt: undefined }), !dkCua('tinh'), 'Tất cả')}
                {dsTinh.map((t) => chip(lien({ tinh: t, kt: undefined }), mot('tinh') === t, t, t))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {chip(lien({ kt: undefined }), !dkKt, 'Tất cả KT')}
              {ktTrongTinh.map((k) =>
                chip(
                  lien({ kt: k.id }),
                  ktMot === k.id,
                  <>
                    {k.ten}
                    {k.tinh && !dkCua('tinh') && <span className="text-muted-foreground"> · {k.tinh}</span>}
                  </>,
                  k.id,
                ),
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">Loại việc</span>
              {chip(lien({ loai: undefined }), !dkCua('loai'), 'Tất cả')}
              {LOAI_VIEC_KT.map((lv) => chip(lien({ loai: lv.v }), mot('loai') === lv.v, lv.nhan, lv.v))}
            </div>
            {locDangDung && (
              <Button variant="ghost" size="sm" asChild>
                <Link href={lien({ kt: undefined, tinh: undefined, loai: undefined })}>Xoá bộ lọc</Link>
              </Button>
            )}
          </CollapsibleContent>
        </Collapsible>

        {laBoard ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button asChild variant="outline" size="sm"><Link href={lien({ tuan: cong(days[0], -7) })}>← Tuần trước</Link></Button>
              <span className="text-sm text-muted-foreground">Tuần {hienNgay(days[0])} – {hienNgay(days[6])}</span>
              <Button asChild variant="outline" size="sm"><Link href={lien({ tuan: cong(days[0], 7) })}>Tuần sau →</Link></Button>
            </div>
            <BangDieuPhoiKT kts={ktHang} rows={rows} days={days} chuaXep={chuaXep} />
          </>
        ) : (
          <LichKyThuatCalendar
            thang={thang}
            rows={rows}
            loc={giu}
            chuaXep={chuaXep}
            nutLenLich={quyen.baoTri && <Button asChild variant="link" size="sm"><Link href="/bao-tri/len-lich">Lên lịch bảo trì &amp; gói</Link></Button>}
          />
        )}
      </TrangDuLieu>
    </ManV2>
  )
}
