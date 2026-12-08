'use client'

import { useRouter } from 'next/navigation'
import { duyetKhach, type KhachTom } from '@/app/actions'
import { NutDuyet } from '@/components/DuyetList'
import { ListView, NutMoTen, type CotDanhSach } from '@/components/ui/list-view'

const COT: CotDanhSach<KhachTom>[] = [
  { id: 'ten', ten: 'Khách', rong: 'minmax(0,2fr)', dienThoai: 'tren', chinh: true, o: (k) => <NutMoTen ten={k.full_name} /> },
  { id: 'sdt', ten: 'SĐT', rong: 'minmax(0,1fr)', dienThoai: 'duoi', o: (k) => <span className="tabular-nums">{k.primary_phone}</span> },
  { id: 'duyet', ten: 'Duyệt', rong: 'auto', dienThoai: 'trenPhai', o: (k) => <NutDuyet id={k.id} ten={`khách ${k.full_name}`} duyet={() => duyetKhach(k.id)} /> },
]

/**
 * Khách chờ duyệt (tạo từ CS) đặt trên trang FORM Đăng ký BH — nhóm B (bảng phụ, docs/rework/2026-12-08-khuon-bang-panel.md):
 * DS ListView, không thanh công cụ / panel; bấm tên → hồ sơ khách. Màn hàng chờ đầy đủ (tìm, tab, panel) là /duyet tab "Khách
 * mới". Duyệt CHỈ người có `cs.khach.duyet_cho` (server cũng chặn).
 */
export function KhachChoDuyetList({ items }: { items: KhachTom[] }) {
  const router = useRouter()
  return (
    <ListView
      aria-label="Khách chờ duyệt"
      cot={COT}
      dong={items}
      khoa={(k) => k.id}
      moKhi="ten"
      onMo={(k) => router.push(`/khach/${k.id}`)}
    />
  )
}
