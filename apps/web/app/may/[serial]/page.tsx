import { notFound } from 'next/navigation'
import { coreForecast, dsTrangThai, getMachine, lichSuSerial, mayKhoInfo, replacementsOfSerial, ticketsOfSerial } from '@/app/actions'
import { docChoSerial } from '@/app/may/chua-serial-actions'
import { docThongTinLap } from '@/app/may/huy-lap-actions'
import { dongMayTheoTickets } from '@/app/ticket/loi-actions'
import { MucGiua } from '@/components/khung/DuongVe'
import { ManV2 } from '@/components/khung/ManV2'
import { ThaoTacChiTiet } from '@/components/khung/ThaoTacChiTiet'
import { KhungTrangChiTiet } from '@/components/khung/TrangChiTiet'
import { TrangMayKho, TrangMayLap } from '@/components/may/TrangMay'
import { duongHoSoKhach } from '@/lib/khach/duong'
import { docAnToan, kemDongMayAnToan } from '@/lib/loi/anToan'
import { hoiQuyen } from '@/lib/nen-tang/kiem-quyen'

/** Trang máy — mọi serial: đang lắp cho khách (v_installed_base) hoặc còn ở kho (v_serial_kho). Bố cục ở `TrangMay`. */
export default async function MachinePage({ params }: { params: Promise<{ serial: string }> }) {
  const serial = decodeURIComponent((await params).serial)
  const [m, kho, vongDoi, ds, quyen] = await Promise.all([
    getMachine(serial), mayKhoInfo(serial), lichSuSerial(serial), dsTrangThai(),
    hoiQuyen({
      kichHoat: ['cs.may.kich_hoat_bh', 'NHANVIEN'],
      lichKT: ['cs.ky_thuat.ho_so', 'QUANLY'],
      lapThuDoi: ['cs.may.lap_thu_doi', 'QUANLY'],
      suaKhach: ['cs.khach.xin_xoa', 'NHANVIEN'],
      khoSerial: ['cs.serial.kho', 'QUANLY'],
      thayLoi: ['cs.may.thay_loi', 'NHANVIEN'],
    }),
  ])
  if (!m && !kho) notFound()
  const chung = { trangThai: vongDoi.trang_thai, suKien: vongDoi.su_kien, ds, quyen }
  return (
    <ManV2>
      {/* Máy thuộc khách → "‹ Khách hàng / tên khách / serial" như ticket (CEO 09/12); còn lại → "‹ Kho serial / serial". */}
      <KhungTrangChiTiet
        ve={m?.customer_id ? { nhan: 'Khách hàng', href: '/khach-hang' } : { nhan: 'Kho serial', href: '/serial' }}
        tenDs={m ? 'Máy' : 'Serial'}
        nhanDs={m ? 'máy' : 'serial'}
        giua={m?.customer_id ? <MucGiua href={duongHoSoKhach(m.customer_id)}>{m.customer_name ?? 'Khách'}</MucGiua> : null}
        hienTai={serial}
        thaoTac={<ThaoTacChiTiet ma={serial} nhanMa="serial" />}
      >
        {m ? <MayLap m={m} kho={kho} chung={chung} /> : <TrangMayKho kho={kho!} {...chung} />}
      </KhungTrangChiTiet>
    </ManV2>
  )
}

/** Phần chỉ máy đang lắp mới cần đọc. */
async function MayLap({ m, kho, chung }: {
  m: NonNullable<Awaited<ReturnType<typeof getMachine>>>
  kho: Awaited<ReturnType<typeof mayKhoInfo>>
  chung: Omit<Parameters<typeof TrangMayKho>[0], 'kho'>
}) {
  const { data: lap } = await docAnToan('docThongTinLap', () => docThongTinLap(m.serial), null)
  const con = lap?.con ?? []
  const [cho, tickets, loi, thayLoi] = await Promise.all([
    docAnToan('docChoSerial', () => docChoSerial(m.serial), { cho_serial: false, internal_code: null }),
    ticketsOfSerial(m.serial).then((ds) => kemDongMayAnToan(ds, dongMayTheoTickets)), // tên lỗi trên thẻ ticket
    // Không quyền thay lõi thì bỏ qua: hai hàm này đá về trang chủ khi thiếu quyền.
    docAnToan('coreForecast', async () => !chung.quyen.thayLoi ? null : (await Promise.all((con.length ? con : [m]).map((x) =>
      coreForecast('', x.serial, { tatPhanTrang: true }).then((r) => r.rows.filter((l) => l.serial === x.serial))))).flat(), null),
    docAnToan('replacementsOfSerial', async () => (chung.quyen.thayLoi ? replacementsOfSerial(m.serial) : []), []),
  ])
  return (
    <TrangMayLap may={{ ...m, cho_serial: cho.data.cho_serial, internal_code: m.internal_code ?? cho.data.internal_code }} maGoc={kho?.ma_goc} po={kho?.po}
      boCha={lap?.bo_cha ?? null} con={con} tickets={tickets} loi={loi.data} thayLoi={thayLoi.data} {...chung} />
  )
}
