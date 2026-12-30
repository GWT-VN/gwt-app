'use client'

/**
 * Ô sửa + menu của một dòng hoá đơn. Danh mục mã (vài trăm mục) truyền MỘT lần qua <KhuSuaHoaDon>, ô trong từng dòng đọc qua context
 * (như <KhuSuaKho>); hộp hỏi đặt luật cũng ở đây vì menu chuột phải đóng là mất.
 */
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { CheckCircle, Tag } from '@phosphor-icons/react/ssr'
import type { MucChon } from '@/bang'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { ContextMenuItem } from '@/components/ui/context-menu'
import { OSuaChon, OSuaChu } from '@/components/ui/inline-edit'
import { thongBao } from '@/components/ui/sonner'
import { mauLuat, type LoaiLuatApp } from '@/lib/ke-toan/chuan-hoa'
import type { Huong } from '@/lib/ke-toan/khoa-dong'
import { datLuat, suaDong, tatLuat } from '../../actions'

export type DongSua = { id: number; so_hd: string | null; code: string | null; code_name: string | null; ten_ban: string | null; ten_hang: string | null; huong: Huong; can_xem: boolean }

const NgucCanh = createContext<{ ma: MucChon[]; hoiLuat: (d: DongSua, kind: LoaiLuatApp) => void }>({ ma: [], hoiLuat: () => {} })

/** Kết quả action → ném lỗi có câu nói (ô sửa tại chỗ tự báo lỗi + Thử lại). */
const nem = (r: { ok: true } | { ok: false; error: string }) => { if (!r.ok) throw new Error(r.error) }

export function KhuSuaHoaDon({ ma, huong, children }: { ma: MucChon[]; huong: Huong; children: ReactNode }) {
  const [hoi, setHoi] = useState<{ d: DongSua; kind: LoaiLuatApp } | null>(null)
  const [mo, setMo] = useState(false)
  // Bán ra chỉ có mã hàng, không có mã chi phí.
  const gt = useMemo(() => ({
    ma: huong === 'ra' ? ma.filter((m) => !m.gt.startsWith('cp.')) : ma,
    hoiLuat: (d: DongSua, kind: LoaiLuatApp) => { setHoi({ d, kind }); setMo(true) },
  }), [ma, huong])

  async function dat() {
    if (!hoi) return
    const r = await datLuat({ lineId: hoi.d.id, kind: hoi.kind })
    if (!r.ok) return thongBao.loi(r.error)
    if (!r.moi) return thongBao.xong('Luật này đã có từ trước')
    thongBao.xong('Đã đặt luật', { hoanTac: () => void tatLuat(r.id).then((x) => (x.ok ? thongBao.xong('Đã gỡ luật') : thongBao.loi(x.error))) })
  }

  return (
    <NgucCanh.Provider value={gt}>
      {children}
      <ConfirmDialog
        open={mo}
        onOpenChange={setMo}
        tieuDe={hoi ? `Đặt luật cho mã ${hoi.d.code}?` : ''}
        moTa={hoi && (hoi.kind === 'supplier'
          ? <>Mọi dòng mua của <b>{hoi.d.ten_ban}</b> sẽ tự nhận mã {hoi.d.code} từ lần nhập sau, trừ món có sẵn trong danh mục hàng.</>
          : <>Mọi dòng mua có tên hàng chứa <b>{mauLuat('keyword', hoi.d)}</b> (không tính dấu) sẽ tự nhận mã {hoi.d.code} từ lần nhập sau, trừ món có sẵn trong danh mục hàng.</>)}
        nutXacNhan="Đặt luật"
        onXacNhan={dat}
      />
    </NgucCanh.Provider>
  )
}

const tenDong = (d: { so_hd: string | null }) => (d.so_hd ? `HĐ ${d.so_hd}` : 'dòng này')

/** Ô mã: hiện mã, rê thấy tên; gõ mã hoặc tên để tìm. Mã cũ không còn trong danh mục vẫn hiện đúng mã đó. */
export function OMa({ d }: { d: DongSua }) {
  const { ma } = useContext(NgucCanh)
  const options = d.code && !ma.some((m) => m.gt === d.code) ? [{ gt: d.code, nhan: [d.code, d.code_name].filter(Boolean).join(' · ') }, ...ma] : ma
  return <OSuaChon ma={tenDong(d)} truong="mã" value={d.code} options={options} hienNhan={(t) => t.split(' · ')[0]} them="Thêm mã" onLuu={async (v) => nem(await suaDong({ lineId: d.id, code: v }))} />
}

export function OGhiChu({ id, so_hd, note }: { id: number; so_hd: string | null; note: string | null }) {
  return <OSuaChu ma={tenDong({ so_hd })} truong="ghi chú" value={note ?? ''} them="Thêm ghi chú" choXoa onLuu={async (v) => nem(await suaDong({ lineId: id, note: v }))} />
}

/** Mục riêng của dòng trong menu chuột phải. Luật đặt trên app chỉ chạy cho hoá đơn mua vào. */
export function MenuDong({ d }: { d: DongSua }) {
  const { hoiLuat } = useContext(NgucCanh)
  if (!d.code) return null
  return (
    <>
      {d.can_xem && (
        <ContextMenuItem onSelect={() => void suaDong({ lineId: d.id }).then((r) => (r.ok ? thongBao.xong(`Đã xem ${tenDong(d)}`) : thongBao.loi(r.error)))}>
          <CheckCircle aria-hidden="true" />
          Mã này đúng
        </ContextMenuItem>
      )}
      {d.huong === 'vao' && (['supplier', 'keyword'] as const).filter((k) => mauLuat(k, d).length >= 3).map((k) => (
        <ContextMenuItem key={k} onSelect={() => hoiLuat(d, k)}>
          <Tag aria-hidden="true" />
          {k === 'supplier' ? 'Đặt luật theo bên bán' : 'Đặt luật theo tên hàng'}
        </ContextMenuItem>
      ))}
    </>
  )
}
