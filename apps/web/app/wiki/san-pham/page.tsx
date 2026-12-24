import { Alert, AlertDescription } from '@/components/ui/alert'
import { PageHeader } from '@/components/ui/page-header'
import { LuoiBai } from '@/components/wiki/LuoiBai'
import { ThuVienMay } from '@/components/wiki/ThuVienMay'
import { OTimWiki } from '@/components/wiki/WikiShell'
import { layMay } from '@/lib/wiki/danh-muc-may'
import { phongCua } from '@/lib/wiki/nav'

export const metadata = { title: 'Sản phẩm · Wiki GWT' }

/** Thư viện sản phẩm: mọi máy đang bán, rồi kiến thức về nước. Máy chỉ nằm ở đây, không nằm ở menu (CEO 22/12). */
export default async function ThuVienSanPham() {
  const { may, loi } = await layMay()
  const nuoc = phongCua('san-pham')!.khoi.find((k) => k.ma === 'nuoc-loc')!
  return (
    <section className="view">
      <PageHeader tieuDe="Sản phẩm" hanhDong={<OTimWiki />} />
      <div className="mt-4">
        {loi && (
          <Alert color="warning" className="mb-4">
            <AlertDescription>Chưa tải được danh mục máy. Đang hiện các máy đã có hồ sơ.</AlertDescription>
          </Alert>
        )}
        <ThuVienMay may={may} />
      </div>
      <LuoiBai khoi={nuoc} />
    </section>
  )
}
