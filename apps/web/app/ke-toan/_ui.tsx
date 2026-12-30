import { Badge, BadgeDot } from '@/components/ui/badge'

export function TrangThaiKy({ status, suaThem }: { status: string; suaThem: number }) {
  return status === 'da_gui'
    ? <Badge variant="soft" color={suaThem ? 'warning' : 'success'}><BadgeDot />{suaThem ? `Đã gửi, sửa thêm ${suaThem}` : 'Đã gửi'}</Badge>
    : <Badge variant="soft" color="info"><BadgeDot />Đang xử lý</Badge>
}
