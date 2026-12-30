import { Alert, AlertDescription } from '@/components/ui/alert'
import { Suspense } from 'react'
import { listTabView } from '@/app/actions'
import { boDau, sapXepHopLe, soSanh } from '@/bang'
import { apLoc, docTatCa, type TruongDuLieu } from '@/bang/locTruong'
import { BangDungSan } from '@/components/BangDungSan'
import type { CotBang } from '@/components/ui/use-cot-bang'
import { daCauHinhKho, kho, type DongChoDuyet } from '@/lib/kho/doc'
import { LOAI } from '@/lib/kho/nhan'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'
import { ChonKho } from '../_chon-kho'
import { chanKho, coTheSuaKho } from '../_gac'
import { DuyetDong, KhuSuaKho } from '../_sua'
import { GhiChuKho, KhungBangKho, LinkTin, congCuKho, khoTu, ngayVN, rongLoiKho, sl, thu } from '../_ui'
import { TAB_CHO_DUYET, TRUONG_CHO_DUYET } from '../truong-kho'

export const metadata = { title: 'Chờ duyệt mã · GWT Kho' }
export const dynamic = 'force-dynamic'

const COT: CotBang[] = [
  // CEO 30/11: cột chính (đầu, ghim, chữ chính) = Tên ghi trong tin (hàng cần duyệt); Ngày thành cột phụ (chữ phụ).
  { id: 'raw_name', ten: 'Tên ghi trong tin', kieu: 'sap', khoa: true, chinh: true, rongToiDa: 280, nghia: { tang: 'Tên từ A đến Z', giam: 'Tên từ Z đến A' } },
  { id: 'qty', ten: 'SL', kieu: 'sap', nghia: { tang: 'Ít trước', giam: 'Nhiều trước' } },
  { id: 'ngay', ten: 'Ngày', kieu: 'sap', nghia: { tang: 'Cũ nhất trước', giam: 'Mới nhất trước' } },
  { id: 'loai', ten: 'Loại', kieu: 'thuong' },
  { id: 'purpose', ten: 'Lý do / cho ai', kieu: 'thuong', rongToiDa: 220 },
  { id: 'goi_y', ten: 'Bot gợi ý mã', kieu: 'thuong', rongToiDa: 240 },
  { id: 'keeper', ten: 'Người nhắn', kieu: 'thuong' },
  { id: 'ghi_luc', ten: 'Bot ghi lúc', kieu: 'sap', nghia: { tang: 'Ghi sớm nhất trước', giam: 'Ghi gần nhất trước' } },
  { id: 'tin', ten: 'Tin Discord', kieu: 'thuong' },
]
const COT_DUYET: CotBang = { id: 'duyet', ten: 'Duyệt', kieu: 'thuong', batBuoc: true }
const DU_LIEU: TruongDuLieu<DongChoDuyet>[] = [{ id: 'loai', kieu: 'chon', lay: (d) => d.loai }]
// ⇅ sắp trong bộ nhớ (RPC trả đủ hàng chờ); chưa chọn = giữ thứ tự RPC.
const SAP: Record<string, (d: DongChoDuyet) => string | number | null> = {
  raw_name: (d) => d.raw_name, ngay: (d) => d.ngay, qty: (d) => d.qty, ghi_luc: (d) => d.ghi_luc,
}

export default async function KhoChoDuyetPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await chanKho()
  const sp = await searchParams
  const k = khoTu(sp.kho)
  // Chưa cấu hình / lỗi đọc: vẫn dựng bảng (thanh công cụ đứng) với câu rỗng báo lỗi — không đổi sang khung khác.
  const cauHinh = daCauHinhKho()
  const sua = await coTheSuaKho()
  const [r, dm, tabRieng, quyen] = await Promise.all([
    cauHinh ? thu(() => kho().choDuyet(k)) : ({ ok: false, loi: '' } as const),
    sua && cauHinh ? thu(() => kho().danhMuc()) : null,
    listTabView('kho_cho_duyet_tab'),
    hoiQuyen({ viewChung: ['he_thong.view_chung', 'QUANLY'] }),
  ])
  // RPC trả đủ hàng chờ (vài chục dòng) → tìm + lọc + sắp trong bộ nhớ.
  const q = boDau((sp.q ?? '').trim()).toLowerCase()
  const sapXep = sapXepHopLe(sp.cot, sp.chieu, Object.keys(SAP), { cot: '', tang: true })
  const loc = apLoc(
    (r.ok ? r.v : []).filter((d) => !q || [d.raw_name, d.suggest_code, d.suggest_name, d.purpose, d.keeper].some((x) => boDau(x ?? '').toLowerCase().includes(q))),
    docTatCa(sp, TRUONG_CHO_DUYET),
    DU_LIEU,
  )
  const ds = sapXep.cot ? [...loc].sort(soSanh(SAP[sapXep.cot], sapXep.tang)) : loc

  return (
    <KhungBangKho>
      <KhuSuaKho danhMuc={dm?.ok ? dm.v : []}>
        <Suspense>
          <BangDungSan
            tieuDe="Chờ duyệt mã"
            nhan="dòng chờ duyệt"
            bang="kho_cho_duyet_tab"
            tabCoDinh={TAB_CHO_DUYET}
            tabRieng={tabRieng}
            quyenTabChung={quyen.viewChung}
            viDuTen="VD: Xuất chờ duyệt"
            khu="Kho"
            timKiem="Tìm tên trong tin / mã gợi ý / người nhắn…"
            truong={TRUONG_CHO_DUYET.map((x) => ({ ...x, tuyChon: LOAI.map((g) => ({ giaTri: g, nhan: g })) }))}
            // Việc của màn là duyệt → cột Duyệt đứng ngay sau SL (ô chọn mã đã điền sẵn mã bot gợi ý).
            cot={sua ? COT.flatMap((c) => (c.id === 'qty' ? [c, COT_DUYET] : [c])) : COT}
            dienThoai={{ tren: 'raw_name', duoi: 'ngay', duoiPhai: 'qty' }}
            tong={ds.length}
            nutChinh={<ChonKho kho={k} />}
            congCu={congCuKho(k)}
            sapXep={sapXep}
            rong={r.ok ? undefined : rongLoiKho(r.loi)}
            dong={ds.map((d) => ({
              khoa: String(d.id),
              o: {
                ngay: ngayVN(d.ngay),
                loai: d.loai,
                raw_name: d.raw_name,
                qty: <span className="font-semibold">{sl(d.qty)}</span>,
                purpose: <span className="text-muted-foreground">{d.purpose ?? ''}</span>,
                goi_y: d.suggest_code
                  ? <span className="block truncate" title={d.suggest_name ?? undefined}><span className="tabular-nums">{d.suggest_code}</span><span className="ml-2 text-xs text-muted-foreground">{d.suggest_name ?? ''}</span></span>
                  : null,
                keeper: d.keeper ?? '',
                ghi_luc: <span className="text-muted-foreground">{ngayVN(d.ghi_luc)}</span>,
                tin: <LinkTin id={d.discord_msg_id} />,
                duyet: sua && <DuyetDong id={d.id} rawName={d.raw_name} goiY={d.suggest_code} />,
              },
            }))}
            ghiChu={
              <>
                {dm && !dm.ok && <Alert color="warning"><AlertDescription>Chưa tải được danh mục mã ({dm.loi}) — ô chọn mã sẽ trống.</AlertDescription></Alert>}
                <GhiChuKho kho={k} moTa={<>Các dòng này chưa tính vào tồn. {sua
                  ? 'Chọn mã rồi bấm Duyệt; không phải hàng kho thì Bỏ qua. “Nhớ tên này” để lần sau bot tự nhận tên đó'
                  : 'Người có quyền Sửa sổ kho duyệt được ngay trên trang này'}</>} />
              </>
            }
          />
        </Suspense>
      </KhuSuaKho>
    </KhungBangKho>
  )
}
