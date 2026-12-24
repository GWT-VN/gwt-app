'use client'

import { ngayVNHomNay } from '@/lib/loi/ngayTicket'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { markMaintenanceDone, unmarkMaintenanceDone, ghiKetQuaBaoTri, deXuatDoiLich, type KetQuaDo, type DoiLichMuc } from '@/app/actions'
import { coDoNuoc, type DoNuoc } from '@/lib/nuoc'
import { ChiSoNuoc } from '@/components/ChiSoNuoc'
import { XacNhanDoiLich } from '@/components/XacNhanDoiLich'
import { hienNgay } from '@/lib/dinh-dang-ngay'
import { docBoSo } from '@/lib/so'

const HOM_NAY = ngayVNHomNay

/** Các cột số của KetQuaDo (trước/sau lọc). */
type SoField = 'tds_truoc' | 'tds_sau' | 'ph_truoc' | 'ph_sau' | 'do_cung_truoc' | 'do_cung_sau' | 'clo_truoc' | 'clo_sau'

/**
 * Ô số giữ NGUYÊN CHUỖI người gõ, chỉ đổi sang số lúc lưu.
 *
 * Trước đây parse ngay từng phím rồi render số trở lại: gõ "7." -> Number("7.")
 * = 7 -> ô thành "7", dấu chấm mất, nên không gõ nổi pH 7.5.
 *
 * Phép đọc số nằm ở `lib/so.ts` (dùng chung với màn kỹ thuật): chấp cả `7.9` lẫn `7,9`,
 * và gõ bậy thì BÁO ra màn hình. Bản cũ ở đây tự `Number()` nên `7,9` = NaN -> ô bị
 * lưu `null` mà không một câu cảnh báo.
 */

/**
 * Đánh dấu 1 lượt bảo trì đã làm. 1 chạm = "đã bảo trì hôm nay".
 * "Kết quả đo" mở form nhập TDS/pH/độ cứng/Clo (trước-sau lọc) + ghi chú theo NGÀY THỰC;
 * lưu xong hệ tự DỜI các lượt sau tính từ ngày thực.
 */
/** Đổ số đã lưu vào ô nhập. Số -> chuỗi, null -> ô trống (không phải chuỗi "null"). */
function veOChu(d: DoNuoc | null | undefined): Partial<Record<SoField, string>> {
  if (!d) return {}
  const o: Partial<Record<SoField, string>> = {}
  const g = (k: SoField, v: number | null) => { if (v !== null && v !== undefined) o[k] = String(v) }
  g('tds_truoc', d.tds_truoc); g('tds_sau', d.tds_sau)
  g('ph_truoc', d.ph_truoc); g('ph_sau', d.ph_sau)
  g('do_cung_truoc', d.do_cung_truoc); g('do_cung_sau', d.do_cung_sau)
  g('clo_truoc', d.clo_truoc); g('clo_sau', d.clo_sau)
  return o
}

export function BaoTriDoneButton({ visitId, completedAt, doNuoc }: {
  visitId: string; completedAt: string | null
  /** Chỉ số đã đo — để mở form ra là thấy lại, không phải gõ lại từ đầu. */
  doNuoc?: DoNuoc | null
}) {
  const [open, setOpen] = useState(false)
  const [moKQ, setMoKQ] = useState(false)
  const [date, setDate] = useState(HOM_NAY())
  const [kq, setKq] = useState<KetQuaDo>({ ngay: HOM_NAY() })
  const [so, setSo] = useState<Partial<Record<SoField, string>>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  // Đề xuất dời lịch đang chờ CS trả lời. Giữ cả NGÀY vì phải tính lại theo đúng ngày đã ghi,
  // không phải hôm nay — CS hay ghi bù cho hôm trước.
  const [hoiDoi, setHoiDoi] = useState<{ ngay: string; muc: DoiLichMuc[] } | null>(null)
  const router = useRouter()

  /** Sau khi ghi xong: có gì để dời thì HỎI, không có thì báo xong luôn. */
  function sauKhiGhi(ngay: string, deXuat: DoiLichMuc[], nhanXong: string) {
    if (deXuat.length) { setHoiDoi({ ngay, muc: deXuat }); setMsg(null) }
    else { setHoiDoi(null); setMsg(nhanXong) }
    router.refresh()
  }

  async function ghi(ngay: string) {
    setBusy(true); setErr(null)
    const r = await markMaintenanceDone(visitId, ngay)
    setBusy(false)
    if (!r.ok) { setErr(r.error); return }
    setOpen(false)
    sauKhiGhi(ngay, r.deXuat, 'Đã đánh dấu xong.')
  }
  /**
   * Lượt ĐÃ xong rồi vẫn phải dời lại được: kỹ thuật ghi kết quả ngoài hiện trường thì
   * không được hỏi (CEO chốt CS mới xác nhận), và còn 22 hồ sơ di sản đợt import Asana
   * đang lệch chu kỳ. Tra lúc BẤM chứ không tra sẵn cho cả bảng — mỗi dòng một câu truy vấn
   * thì mở màn bảo trì là mấy chục lượt tra vô ích.
   */
  async function xemDoiLich() {
    if (!completedAt) return
    setBusy(true); setErr(null); setMsg(null)
    const ngayLam = completedAt.slice(0, 10)
    const muc = await deXuatDoiLich(visitId, ngayLam)
    setBusy(false)
    if (!muc.length) { setMsg('Các lượt sau đã đúng ngày, không cần dời.'); return }
    setHoiDoi({ ngay: ngayLam, muc })
  }

  async function boDanhDau() {
    setBusy(true); setErr(null)
    const r = await unmarkMaintenanceDone(visitId)
    setBusy(false)
    if (!r.ok) setErr(r.error); else router.refresh()
  }
  async function luuKQ() {
    setErr(null); setMsg(null)
    const doc = docBoSo<SoField>(so)
    if (!doc.ok) { setErr(doc.loi); return }
    setBusy(true)
    const day: KetQuaDo = { ...kq, ...doc.so }
    const r = await ghiKetQuaBaoTri(visitId, day)
    setBusy(false)
    if (!r.ok) { setErr(r.error); return }
    setMoKQ(false)
    sauKhiGhi(day.ngay, r.deXuat, 'Đã lưu kết quả.')
  }

  const oNum = 'w-16 rounded border px-1.5 py-0.5 text-xs'
  if (moKQ) {
    const o = (k: SoField, ph: string) => (
      <input inputMode="decimal" placeholder={ph} value={so[k] ?? ''}
        onChange={(e) => setSo((c) => ({ ...c, [k]: e.target.value }))} className={oNum} />
    )
    const hang = (nhan: string, kt: SoField, ks: SoField) => (
      <div className="flex items-center gap-1.5">
        <span className="w-20 text-slate-600">{nhan}</span>
        {o(kt, 'trước')}
        <span className="text-slate-300">→</span>
        {o(ks, 'sau')}
      </div>
    )
    return (
      <div className="bg-slate-50 rounded-lg border p-2.5 space-y-1.5 text-xs min-w-64">
        <label className="flex items-center gap-2 text-slate-600">Ngày làm thực tế
          <input type="date" max={HOM_NAY()} value={kq.ngay} onChange={(e) => setKq((c) => ({ ...c, ngay: e.target.value }))} className="rounded border px-2 py-1" />
        </label>
        <p className="text-slate-500">Chỉ tiêu nước (trước lọc → sau lọc):</p>
        <p className="text-slate-400">Số lẻ gõ <code>7.9</code> hay <code>7,9</code> đều được.</p>
        {hang('TDS (ppm)', 'tds_truoc', 'tds_sau')}
        {hang('pH', 'ph_truoc', 'ph_sau')}
        {hang('Độ cứng', 'do_cung_truoc', 'do_cung_sau')}
        {hang('Clo dư', 'clo_truoc', 'clo_sau')}
        <input value={kq.ghi_chu ?? ''} onChange={(e) => setKq((c) => ({ ...c, ghi_chu: e.target.value }))} placeholder="Ghi chú khác" className="w-full rounded border px-2 py-1" />
        <div className="flex items-center gap-2 pt-0.5">
          <button onClick={luuKQ} disabled={busy} className="rounded-lg bg-emerald-600 text-white px-3 py-1 font-medium disabled:opacity-50">{busy ? 'Đang lưu…' : 'Lưu kết quả'}</button>
          <button onClick={() => setMoKQ(false)} className="text-slate-500 underline">Huỷ</button>
          {err && <span className="text-red-600">{err}</span>}
        </div>
      </div>
    )
  }

  if (completedAt) {
    return (
      <div className="flex items-center gap-1.5">
        <span className="text-xs text-emerald-700 whitespace-nowrap">✓ {hienNgay(completedAt.slice(0, 10))}</span>
        {coDoNuoc(doNuoc) && <ChiSoNuoc d={doNuoc!} gonMotDong />}
        <button onClick={() => {
            setMoKQ(true)
            // ĐỔ LẠI số đã lưu thay vì xoá trắng — bản cũ `setSo({})` khiến mở lại luôn
            // thấy ô rỗng, không phân biệt được với "chưa từng lưu".
            setKq({ ngay: completedAt.slice(0, 10), ghi_chu: doNuoc?.ket_qua_ghi_chu ?? undefined })
            setSo(veOChu(doNuoc))
          }} className="text-[10px] text-sky-600 underline">kết quả</button>
        <button onClick={xemDoiLich} disabled={busy} className="text-[10px] text-amber-700 underline">dời lịch sau</button>
        <button onClick={boDanhDau} disabled={busy} className="text-[10px] text-slate-400 hover:text-red-600 underline">bỏ</button>
        {msg && <span className="text-[10px] text-emerald-700">{msg}</span>}
        {err && <span className="text-xs text-red-600">{err}</span>}
        {hoiDoi && (
          <XacNhanDoiLich visitId={visitId} ngay={hoiDoi.ngay} deXuat={hoiDoi.muc}
            onXong={(kq) => { setHoiDoi(null); setMsg(kq === 'da_doi' ? 'Đã dời lịch các lượt sau.' : 'Đã đánh dấu xong — lịch giữ nguyên.') }} />
        )}
      </div>
    )
  }

  if (!open) {
    return (
      <div className="flex items-center gap-1.5 flex-wrap">
        <button onClick={() => ghi(HOM_NAY())} disabled={busy} className="rounded-lg bg-emerald-600 text-white font-medium disabled:opacity-50 px-2.5 py-1 text-xs">{busy ? '…' : 'Đã bảo trì hôm nay'}</button>
        <button onClick={() => setOpen(true)} className="text-xs text-slate-500 hover:text-slate-900 underline">ngày khác</button>
        <button onClick={() => {
          setMoKQ(true)
          setKq({ ngay: HOM_NAY(), ghi_chu: doNuoc?.ket_qua_ghi_chu ?? undefined })
          setSo(veOChu(doNuoc))
        }} className="text-xs text-sky-600 underline">+ kết quả đo</button>
        {msg && <span className="text-[10px] text-emerald-700">{msg}</span>}
        {err && <span className="text-xs text-red-600">{err}</span>}
        {hoiDoi && (
          <XacNhanDoiLich visitId={visitId} ngay={hoiDoi.ngay} deXuat={hoiDoi.muc}
            onXong={(kq) => { setHoiDoi(null); setMsg(kq === 'da_doi' ? 'Đã dời lịch các lượt sau.' : 'Đã đánh dấu xong — lịch giữ nguyên.') }} />
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-end gap-2 bg-slate-50 rounded-lg p-2">
      <label className="block">
        <span className="text-xs text-slate-600">Ngày bảo trì</span>
        <input type="date" value={date} max={HOM_NAY()} onChange={(e) => setDate(e.target.value)} className="mt-0.5 block rounded-lg border px-2 py-1 text-sm" />
      </label>
      <button onClick={() => ghi(date)} disabled={busy} className="rounded-lg bg-emerald-600 text-white px-3 py-1.5 text-sm font-medium disabled:opacity-50">{busy ? 'Đang ghi…' : 'Ghi'}</button>
      <button onClick={() => setOpen(false)} className="text-xs text-slate-500 underline">Huỷ</button>
      {err && <p className="text-xs text-red-600 w-full">{err}</p>}
    </div>
  )
}
