// PROTOTYPE vứt đi — dòng thời gian lần lỗi của ticket: 3 phương án ?variant=a|b|c, ?theme=dark cho tối. Chỉ chạy dev.
import { notFound } from 'next/navigation'
import { DsRoot } from '@/components/ui/ds-root'
import { Toaster } from '@/components/ui/sonner'
import { TrangDongThoiGian } from './_dong/trang'

export default async function DongThoiGianLoiPage({ searchParams }: { searchParams: Promise<{ variant?: string; theme?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { variant, theme } = await searchParams
  const pa = variant === 'b' || variant === 'c' ? variant : 'a'
  return (
    <DsRoot theme={theme === 'dark' ? 'dark' : 'light'} className="min-h-screen">
      <TrangDongThoiGian variant={pa} />
      <Toaster />
    </DsRoot>
  )
}
