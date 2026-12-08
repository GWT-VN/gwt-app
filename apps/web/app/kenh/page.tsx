import { listKenh } from '@/app/actions'
import { DanhMucKenh } from '@/components/DanhMucKenh'
import { ManV2 } from '@/components/khung/ManV2'
import { TrangDuLieu } from '@/components/ui/data-view-toolbar'
import { PageHeader } from '@/components/ui/page-header'

export default async function KenhPage() {
  const kenh = await listKenh()
  const tongGan = kenh.reduce((s, k) => s + (k.so_khach ?? 0), 0)

  return (
    <ManV2>
      <TrangDuLieu className="max-w-3xl">
        <div className="min-w-0 space-y-4">
          <PageHeader tieuDe="Kênh / đối tác" meta={[<>Đại lý/KTS/KOL quản lý khách — taxonomy dùng chung <span className="tabular-nums">dim_channel</span> với Sales
              (CSKH chỉ gắn khách, không sửa danh mục kênh). Đã gắn: <strong>{tongGan}</strong> khách.</>]} />
          <DanhMucKenh kenh={kenh} />
        </div>
      </TrangDuLieu>
    </ManV2>
  )
}
