import type { ReactNode } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ManV2 } from './ManV2'

/** Khung các màn trước khi vào app (đăng nhập, đổi mật khẩu): một thẻ DS giữa màn, nền `--sidebar` như khung app. */
export function KhungDangNhap({ tieuDe, moTa, children }: { tieuDe: string; moTa?: ReactNode; children: ReactNode }) {
  return (
    <ManV2>
      <main className="flex min-h-svh items-center justify-center border-none border-current bg-(--sidebar) p-4">
        <Card className="w-full max-w-sm p-6">
          <CardHeader>
            <CardTitle><h1>{tieuDe}</h1></CardTitle>
            {moTa && <CardDescription>{moTa}</CardDescription>}
          </CardHeader>
          <CardContent className="flex flex-col gap-4">{children}</CardContent>
        </Card>
      </main>
    </ManV2>
  )
}
