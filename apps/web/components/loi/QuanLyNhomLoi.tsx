'use client'

import { Fragment, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { datDangDungNhomLoi, luuNhomLoi, xoaNhomLoiDanhMuc, type NhomLoiQuanLy } from '@/app/ticket/loi-actions'
import { maNhomTuTen, NHOM_HE_THONG } from '@/lib/loi/nhomLoi'

// Nhóm lỗi lớn (Main, Rò rỉ nước…) — trưởng CS tự thêm / sửa / ngừng / xoá (yêu cầu CSKH 03/12/2026).
// Cùng khuôn bảng + dòng sửa tại chỗ với DanhMucLoiBang ngay bên dưới trên trang Danh mục lỗi.
type Form = { code: string | null; ten: string; mo_ta: string; thu_tu: string }
const o = 'w-full rounded-lg border border-slate-300 px-2 py-1 text-sm'
const MOI = '__moi__'

export function QuanLyNhomLoi({ ds }: { ds: NhomLoiQuanLy[] }) {
  const router = useRouter()
  const [dangSua, setDangSua] = useState<string | null>(null)
  const [form, setForm] = useState<Form | null>(null)
  const [loi, setLoi] = useState<Record<string, string>>({})
  const [ban, chay] = useTransition()
  const dung = ds.filter((n) => n.dang_dung)
  const ngung = ds.filter((n) => !n.dang_dung)

  // Mỗi lần bấm việc mới chỉ giữ lỗi của dòng đang làm — lỗi cũ của dòng khác không treo lại.
  const dat = (k: string, e?: string) => setLoi(e ? { [k]: e } : {})
  const moSua = (n: NhomLoiQuanLy) => { setDangSua(n.code); setForm({ code: n.code, ten: n.ten, mo_ta: n.mo_ta ?? '', thu_tu: String(n.thu_tu) }); dat(n.code) }
  const moThem = () => {
    const sau = Math.max(0, ...dung.filter((n) => n.code !== NHOM_HE_THONG).map((n) => n.thu_tu)) + 1
    setDangSua(MOI); setForm({ code: null, ten: '', mo_ta: '', thu_tu: String(sau) }); dat(MOI)
  }
  const dong = () => { setDangSua(null); setForm(null) }
  const luu = () => form && chay(async () => {
    const k = form.code ?? MOI
    const r = await luuNhomLoi({ code: form.code, ten: form.ten, mo_ta: form.mo_ta, thu_tu: form.thu_tu }, form.code == null)
    if (!r.ok) return dat(k, r.error)
    dat(k); dong(); router.refresh()
  })
  const doiDung = (n: NhomLoiQuanLy, bat: boolean) => chay(async () => {
    const r = await datDangDungNhomLoi(n.code, bat)
    if (!r.ok) return dat(n.code, r.error)
    dat(n.code); router.refresh()
  })
  const xoa = (n: NhomLoiQuanLy) => {
    if (!window.confirm(`Xoá hẳn nhóm "${n.ten}"? Không hoàn tác được.\n\nMuốn giữ lịch sử thì bấm "Ngừng dùng" thay vì xoá.`)) return
    chay(async () => {
      const r = await xoaNhomLoiDanhMuc(n.code)
      if (!r.ok) return dat(n.code, r.error)
      dat(n.code); router.refresh()
    })
  }
  const f = (k: keyof Form) => (e: { target: { value: string } }) => setForm((x) => x && { ...x, [k]: e.target.value })

  const dongSua = (k: string) => form && dangSua === k && (
    <tr className="bg-slate-50"><td colSpan={5} className="p-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_2fr_6rem]">
        <label className="text-xs">Tên nhóm<input className={o} value={form.ten} onChange={f('ten')} autoFocus />
          {form.code == null && form.ten.trim() && <span className="text-[11px] text-slate-500">Mã: {maNhomTuTen(form.ten) || '—'}</span>}
        </label>
        <label className="text-xs">Mô tả (gồm những lỗi gì)<input className={o} value={form.mo_ta} onChange={f('mo_ta')} /></label>
        <label className="text-xs">Thứ tự<input className={o} inputMode="numeric" value={form.thu_tu} onChange={f('thu_tu')} /></label>
      </div>
      <div className="mt-2 flex gap-2">
        <button type="button" disabled={ban} onClick={luu} className="rounded-lg bg-slate-900 text-white px-3 py-1.5 text-sm">{form.code == null ? 'Thêm nhóm' : 'Lưu'}</button>
        <button type="button" onClick={dong} className="rounded-lg border px-3 py-1.5 text-sm">Huỷ</button>
      </div>
    </td></tr>
  )
  const dongLoi = (k: string) => loi[k] && <tr><td colSpan={5} className="px-3 pb-2 text-sm text-red-600">{loi[k]}</td></tr>

  const hang = (n: NhomLoiQuanLy) => {
    const heThong = n.code === NHOM_HE_THONG
    return (
      <Fragment key={n.code}>
        <tr className={`border-t border-slate-100 align-top ${n.dang_dung ? '' : 'text-slate-500'}`}>
          <td className="px-3 py-2 tabular-nums">{n.thu_tu}</td>
          <td className="px-3 py-2">
            <span className="font-medium text-slate-900">{n.ten}</span>
            <span className="ml-1 font-mono text-xs text-slate-500">{n.code}</span>
            {heThong && <span className="ml-1 text-xs text-slate-500">(hệ thống)</span>}
          </td>
          <td className="px-3 py-2 text-xs">{n.mo_ta || '—'}</td>
          <td className="px-3 py-2 text-right tabular-nums">{n.so_ma_loi}</td>
          <td className="px-3 py-2 whitespace-nowrap space-x-2">
            <button type="button" disabled={ban} className="text-slate-700 underline" onClick={() => moSua(n)}>Sửa</button>
            {!heThong && (n.dang_dung
              ? <button type="button" disabled={ban} className="text-slate-600 underline" onClick={() => doiDung(n, false)}>Ngừng dùng</button>
              : <button type="button" disabled={ban} className="text-emerald-700 underline" onClick={() => doiDung(n, true)}>Dùng lại</button>)}
            {!heThong && <button type="button" disabled={ban} className="text-red-600 underline" onClick={() => xoa(n)}>Xoá</button>}
          </td>
        </tr>
        {dongLoi(n.code)}
        {dongSua(n.code)}
      </Fragment>
    )
  }
  const dau = (
    <>
      {/* Cột cố định chung → bảng "đang dùng" và "đã ngừng" thẳng cột với nhau */}
      <colgroup><col className="w-20" /><col className="w-[30%]" /><col /><col className="w-20" /><col className="w-56" /></colgroup>
      <thead className="bg-slate-50 text-left text-slate-600">
      <tr><th className="px-3 py-2 whitespace-nowrap">Thứ tự</th><th className="px-3 py-2">Tên nhóm</th><th className="px-3 py-2">Mô tả</th>
        <th className="px-3 py-2 text-right whitespace-nowrap">Mã lỗi</th><th className="px-3 py-2" /></tr>
      </thead>
    </>
  )

  return (
    <section className="bg-white text-slate-700 border border-slate-200 rounded-xl overflow-x-auto">
      <div className="flex flex-wrap items-start justify-between gap-2 px-4 py-3">
        <div>
          <h2 className="font-medium text-slate-900">Nhóm lỗi · {dung.length} đang dùng</h2>
          <p className="text-xs text-slate-500">Mỗi nhóm đang dùng là một ô ở Báo cáo lỗi, và là lựa chọn khi xếp mã lỗi bên dưới. Ngừng dùng = ẩn khỏi ô chọn và báo cáo, giữ lịch sử.</p>
        </div>
        <button type="button" disabled={ban || dangSua === MOI} onClick={moThem} className="rounded-lg bg-slate-900 text-white px-3 py-1.5 text-sm">+ Thêm nhóm</button>
      </div>
      <table className="w-full min-w-[720px] table-fixed text-sm">
        {dau}
        <tbody>
          {dongLoi(MOI)}
          {dongSua(MOI)}
          {dung.map(hang)}
        </tbody>
      </table>
      {ngung.length > 0 && (
        <details className="border-t border-slate-200">
          <summary className="cursor-pointer px-4 py-2 text-sm text-slate-600">Nhóm đã ngừng dùng ({ngung.length})</summary>
          <table className="w-full min-w-[720px] table-fixed text-sm">{dau}<tbody>{ngung.map(hang)}</tbody></table>
        </details>
      )}
    </section>
  )
}
