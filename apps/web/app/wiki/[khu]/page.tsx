import { ManPhong } from '@/components/wiki/ManPhong'
import { phongCua } from '@/lib/wiki/nav'

type P = { params: Promise<{ khu: string }> }

export async function generateMetadata({ params }: P) {
  const p = phongCua((await params).khu)
  return { title: p ? `${p.ten} · Wiki GWT` : 'Wiki GWT' }
}

export default async function Page({ params }: P) {
  return <ManPhong khu={(await params).khu} />
}
