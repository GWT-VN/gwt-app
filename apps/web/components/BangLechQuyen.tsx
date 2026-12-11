'use client'

import { useTransition } from 'react'
import type { TabView } from '@/app/actions'
import type { SapXep } from '@/bang'
import { MA_TRAN_NOI, TAB_LECH, TRUONG_LECH, tenViec } from '@/app/nhan-vien/phan-quyen/truong-lech-quyen'
import { BangDanhSachF, type CotF } from '@/components/BangDanhSachF'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { CotDanhSach } from '@/components/ui/list-view'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { xoaLech, type DongLech } from '@/lib/nen-tang/ma-tran'

/** Một dòng nhật ký = (người, việc) — `docLech` đã gộp theo cặp này. */
const khoaLech = (d: DongLech) => `${d.email ?? ''}|${d.ma_quyen}`

/** Nhãn màu DUY NHẤT của dòng (khuôn A6): CHẶN đỏ = sẽ mất việc hôm nay làm được · cho làm hổ phách = sẽ mở thêm việc mới. */
export function NhanMaTran({ d }: { d: Pick<DongLech, 'ma_tran'> }) {
  return (
    <Badge variant="soft" color={d.ma_tran ? 'warning' : 'danger'}>
      {d.ma_tran ? 'cho làm' : 'CHẶN'}
    </Badge>
  )
}

const COT: CotF<DongLech>[] = [
  {
    id: 'viec', ten: 'Việc', kieu: 'sap', nghia: { tang: 'Việc từ A đến Z', giam: 'Việc từ Z đến A' }, khoa: true, chinh: true,
    rongToiDa: 320, title: tenViec, o: tenViec,
  },
  {
    id: 'email', ten: 'Người', kieu: 'sap', nghia: { tang: 'Email từ A đến Z', giam: 'Email từ Z đến A' }, rongToiDa: 260,
    title: (d) => d.email, o: (d) => d.email,
  },
  { id: 'hom_nay', ten: 'Hôm nay', kieu: 'thuong', o: (d) => (d.luat_cu ? 'làm được' : 'bị chặn') },
  { id: 'mt', ten: 'Ma trận nói', kieu: 'thuong', o: (d) => <NhanMaTran d={d} /> },
  {
    id: 'so_lan', ten: 'Số lần', kieu: 'sap', nghia: { tang: 'Ít lần trước', giam: 'Nhiều lần trước' },
    o: (d) => <span className="tabular-nums">{d.so_lan}</span>,
  },
  {
    id: 'lan_cuoi', ten: 'Gần nhất', kieu: 'sap', nghia: { tang: 'Cũ nhất trước', giam: 'Mới nhất trước' }, ngay: true, ngayMacDinh: 'gio',
    o: (d, kieu) => <span className="tabular-nums">{hienNgay(d.lan_cuoi, kieu)}</span>,
  },
]

const COT_DS: CotDanhSach<DongLech>[] = [
  { id: 'viec', ten: 'Việc', rong: 'minmax(0,2fr)', dienThoai: 'tren', o: tenViec },
  { id: 'mt', ten: 'Ma trận nói', rong: 'minmax(0,1fr)', dienThoai: 'trenPhai', o: (d) => <NhanMaTran d={d} /> },
  { id: 'email', ten: 'Người', rong: 'minmax(0,1.4fr)', dienThoai: 'duoi', o: (d) => d.email },
]

/**
 * Nhật ký lệch quyền — chỗ ma trận nói KHÁC luật đang chạy (khuôn bảng 08/12, docs/rework/2026-12-08-khuon-bang-panel.md).
 * Mỗi dòng = (người, việc); cột chính = Việc, nhãn panel = mã quyền. Không có trang chi tiết → panel không ⤢.
 * Thứ tự mặc định = nhiều lần trước; ⇅ sắp theo Việc / Người / Số lần / Gần nhất (page sắp qua `?cot=&chieu=`). "Xoá nhật ký, đo lại" là nút chính.
 */
export function BangLechQuyen({
  ds, sapXep, tong, tabRieng, quyenTabChung,
}: {
  ds: DongLech[]
  sapXep?: SapXep
  /** Số dòng nhật ký trước lọc: 0 = chưa ghi nhận lệch nào (không nút xoá, không ghi chú nhãn). */
  tong: number
  tabRieng: TabView[]
  quyenTabChung: boolean
}) {
  const [dangChay, batDau] = useTransition()
  return (
    <BangDanhSachF
      tieuDe="Lệch — ma trận nói khác luật đang chạy"
      nhan="chỗ lệch"
      timKiem={{ placeholder: 'Email, việc, mã quyền…', nhan: 'Tìm chỗ lệch' }}
      rows={ds}
      khoa={khoaLech}
      moTa={(d) => `${tenViec(d)} của ${d.email ?? 'người chưa rõ email'}`}
      cot={COT}
      cotDs={COT_DS}
      maDong={(d) => d.ma_quyen}
      tenMa="mã quyền"
      tong={ds.length}
      sapXep={sapXep}
      tab={{
        bang: 'lech_quyen_tab', coDinh: TAB_LECH, rieng: tabRieng, quyenChung: quyenTabChung,
        khu: 'Hệ thống', viDuTen: 'VD: Kho bị chặn',
      }}
      truong={TRUONG_LECH}
      tuyChonLoc={{ mt: MA_TRAN_NOI }}
      nutChinh={
        tong > 0 && (
          <Button variant="outline" type="button" disabled={dangChay} onClick={() => batDau(async () => { await xoaLech() })}>
            Xoá nhật ký, đo lại
          </Button>
        )
      }
      ghiChuLoc={
        tong > 0 && (
          <>
            Nhãn <b>CHẶN</b> (đỏ) = ma trận sẽ chặn việc mà hôm nay họ vẫn làm được; <b>cho làm</b> (hổ phách) = ma trận sẽ
            <b> mở</b> thêm việc mới.
          </>
        )
      }
      rong={{
        tieuDe: 'Chưa ghi nhận lệch nào',
        moTa:
          'Mọi thao tác có người dùng thật đi qua từ lúc đo tới giờ, ma trận đều nói giống luật cũ. Bảng chỉ có nghĩa khi đã có người dùng app một thời gian — trống ngay sau khi bật là chưa ai chạm tới, không phải đã an toàn.',
      }}
      rongLoc={{ tieuDe: 'Không có chỗ lệch nào khớp', moTa: 'Thử đổi từ khoá hoặc bỏ bớt bộ lọc.' }}
    />
  )
}
