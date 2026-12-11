'use client'

import type { Kenh } from '@/app/actions'
import { ListView, type CotDanhSach } from '@/components/ui/list-view'

const COT: CotDanhSach<Kenh>[] = [
  {
    id: 'kenh', ten: 'Kênh', rong: 'minmax(0,1fr)', dienThoai: 'tren', chinh: true,
    o: (k) => k.channel_l2 || <span className="text-muted-foreground">Không phân nhánh</span>,
  },
  { id: 'so_khach', ten: 'Khách đã gắn', rong: '120px', dienThoai: 'trenPhai', o: (k) => <span className="tabular-nums">{k.so_khach ?? 0}</span> },
]

/**
 * Danh mục kênh / đối tác (`dim_channel`, CHỈ ĐỌC) — nhóm B (danh mục nhỏ, docs/rework/2026-12-08-khuon-bang-panel.md): DS
 * ListView nhóm theo kênh cấp 1 (tiêu đề nhóm kèm số kênh), không thanh công cụ / panel — kênh không có trang chi tiết, CSKH
 * không sửa danh mục (chỉ gắn khách ở hồ sơ khách / Soát kênh).
 */
export function DanhMucKenh({ kenh }: { kenh: Kenh[] }) {
  const l1 = [...new Set(kenh.map((k) => k.channel_l1))]
  return (
    <ListView
      aria-label="Danh mục kênh"
      cot={COT}
      dong={kenh}
      khoa={(k) => String(k.id)}
      nhom={{ theo: (k) => k.channel_l1, muc: l1.map((g) => ({ gt: g, nhan: g })) }}
      moKhi="ten"
      // Không có trang kênh để mở (danh mục chỉ đọc).
      onMo={() => {}}
    />
  )
}
