// PROTOTYPE vứt đi — 5 cách hiện khối Nhật ký của trang khách: ?variant=a|b|c|d|e, ?theme=dark cho tối. Chỉ chạy dev.
import { notFound } from 'next/navigation'
import { DsRoot } from '@/components/ui/ds-root'
import { Toaster } from '@/components/ui/sonner'
import { TrangNhatKy, type BienThe } from './_nk/trang'

const PA: BienThe[] = ['a', 'b', 'c', 'd', 'e']

export default async function NhatKyKhachPage({ searchParams }: { searchParams: Promise<{ variant?: string; theme?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { variant, theme } = await searchParams
  const pa = PA.find((p) => p === variant) ?? 'a'
  return (
    <DsRoot theme={theme === 'dark' ? 'dark' : 'light'} className="min-h-screen">
      <TrangNhatKy variant={pa} />
      <Toaster />
    </DsRoot>
  )
}
