'use client'

import { Fragment, useEffect, useRef, useState } from 'react'
import { Command as CommandPrimitive } from 'cmdk'
import { Plus } from '@phosphor-icons/react/ssr'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Command, CommandItem, CommandList, useGanMucSang } from '@/components/ui/command'
import { Input } from '@/components/ui/input'
import { recordPickerDong1, recordPickerDong2, recordPickerDs, recordPickerMuc, recordPickerRong, recordPickerTen } from '@/components/ui/inline-edit-styles'
import { Item, ItemContent } from '@/components/ui/item'
import { menuContent, menuItem, menuSeparator } from '@/components/ui/menu-styles'
import { searchCustomers, taoKhachChoDuyet, timKhachTheoSdt, type KhachTom, type KhachKhopSdt, type MayTom } from '@/app/actions'
import { ChonTinh } from '@/components/ChonTinh'
import { tenMayNgan } from '@/lib/loi/traCuuForm'
import { canhBaoSdt, chuanHoaSdt } from '@/lib/sdt'
import { cn } from '@/lib/utils'

/** SĐT VN lưu được (chuẩn hoá 84/thiếu số 0 rồi kiểm) — khớp đúng rào ở server. */
const sdtHopLe = (raw: string): boolean => chuanHoaSdt(raw).hopLe

const nhanKhach = (k: Pick<KhachTom, 'full_name' | 'primary_phone'>) => `${k.full_name}${k.primary_phone ? ` · ${k.primary_phone}` : ''}`
/** Địa chỉ + tỉnh (tỉnh chỉ thêm khi địa chỉ chưa có). */
export const diaChiKhach = (k: Pick<KhachTom, 'address' | 'province'>) =>
  [k.address, k.province && !k.address?.includes(k.province) && k.province].filter(Boolean).join(', ')
const MAY_HIEN = 4
/** Máy có serial chứa chữ đang gõ (từ 4 ký tự) — hiện ở dòng khách, và trả cho màn cần biết khách tìm bằng máy nào. */
const mayKhop = (k: KhachTom, tuKhoa: string) => {
  const t = tuKhoa.trim().toLowerCase()
  return t.length < 4 ? undefined : k.may?.find((m) => m.serial.toLowerCase().includes(t))
}

/**
 * Một khách trong ô chọn: tên + SĐT · ĐỊA CHỈ · SẢN PHẨM đang dùng (CEO 22/12: hai thứ này phải nổi nhất để phân biệt người
 * trùng tên). Máy cùng loại gộp "×2"; gõ serial thì hiện serial khớp cạnh nhãn máy.
 */
export function DongKhach({ k, tuKhoa = '' }: { k: KhachTom; tuKhoa?: string }) {
  const goc = k.may?.filter((m) => !m.cha)
  const khop = mayKhop(k, tuKhoa)
  const dem = new Map<string, number>()
  for (const m of khop ? [khop, ...goc!.filter((x) => x !== khop)] : goc ?? []) {
    const ten = tenMayNgan(m.ten)
    dem.set(ten, (dem.get(ten) ?? 0) + 1)
  }
  const may = [...dem]
  const diaChi = diaChiKhach(k)
  return (
    <>
      <span className={cn(recordPickerDong1, 'flex-wrap gap-y-0')}>
        <span className={cn('min-w-0', recordPickerTen)}>{k.full_name}</span>
        <span className="shrink-0 text-muted-foreground tabular-nums">{k.primary_phone ?? 'Chưa có SĐT'}</span>
        <span className="ml-auto flex shrink-0 gap-1">
          {k.trang_thai === 'cho_duyet' && <Badge variant="soft" color="warning">Chờ duyệt</Badge>}
          {!!k.ticket_mo && <Badge variant="soft" color="warning">{k.ticket_mo} ticket mở</Badge>}
        </span>
      </span>
      <span className={diaChi ? 'line-clamp-2' : 'text-muted-foreground'}>{diaChi || 'Chưa có địa chỉ'}</span>
      {k.may && (
        <span className="mt-1 flex flex-wrap items-center gap-1">
          {!may.length && <span className={recordPickerDong2}>Chưa có máy</span>}
          {may.slice(0, MAY_HIEN).map(([ten, so], i) => (
            <Fragment key={ten}>
              <Badge variant="outline" size="md" className="text-foreground">{ten}{so > 1 && ` ×${so}`}</Badge>
              {i === 0 && khop && <span className={recordPickerDong2}>{khop.serial}</span>}
            </Fragment>
          ))}
          {may.length > MAY_HIEN && <span className={recordPickerDong2}>+{may.length - MAY_HIEN}</span>}
        </span>
      )}
    </>
  )
}

/**
 * Chọn khách (tìm trong cs_customers) hoặc tạo mới -> chờ admin duyệt.
 * onPick trả (id, nhãn hiển thị, khách). Không setState đồng bộ trong effect (tránh lỗi eslint).
 *
 * Tạo khách mới: SĐT **KHÔNG bắt buộc** (CEO chốt 22/08/2026), nhưng CÓ gõ thì phải
 * đúng định dạng và không trùng. Nhập xong SĐT sẽ tra:
 *  - đã là khách CS  -> mời chọn luôn, không tạo trùng;
 *  - khớp khách Sales -> tự điền info (dùng luôn), cho sửa lại địa chỉ.
 *
 * ⚠️ Ô này dùng ở 7 màn (đổi khách của máy · lắp bộ · đăng ký BH · tạo ticket · lịch kỹ
 * thuật · bảo trì). CEO báo 24/08: ở màn *máy đã lắp → Đổi khách*, bỏ trống SĐT thì nút
 * **Tạo khách** không sáng. Nguyên nhân: trang `/khach/moi` và server `taoKhachChoDuyet()`
 * đã bỏ rào SĐT từ 22/08, riêng ô này còn sót rào cũ ⇒ cùng một việc mà hai đường vào
 * hai luật. Nay khớp lại đúng luật của trang tạo khách.
 */
export function KhachPicker(
  { onPick, onClear, nhanDaChon }: {
    onPick: (id: string, nhan: string, khach?: KhachTom, may?: MayTom) => void   // `may`: tìm bằng serial → máy khớp
    onClear?: () => void
    nhanDaChon?: string | null
  }
) {
  const [q, setQ] = useState('')
  const [chon, setChon] = useState<string | null>(null)   // nhãn khách đã chọn
  const [daChon, setDaChon] = useState<KhachTom | null>(null)   // khách vừa chọn ở ô này → hiện đủ ngữ cảnh
  const [sang, setSang] = useState('')
  const gocRef = useRef<HTMLDivElement>(null)
  const [ketQua, setKetQua] = useState<{ tuKhoa: string; ds: KhachTom[]; loi?: boolean } | null>(null)
  const oTim = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [taoMo, setTaoMo] = useState(false)
  const [f, setF] = useState({ full_name: '', primary_phone: '', address: '', province: '' })
  const [khop, setKhop] = useState<KhachKhopSdt | null>(null)   // kết quả tra SĐT
  const [dangTra, setDangTra] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  /** Có gõ số hay không — quyết định mọi rào SĐT bên dưới. Trống = hợp lệ. */
  const coGoSdt = f.primary_phone.trim() !== ''

  useEffect(() => {
    const t = q.trim()
    if (!open || !t) return
    let huy = false
    const id = setTimeout(async () => {
      try {
        const ds = await searchCustomers(t, 8)
        if (!huy) setKetQua({ tuKhoa: t, ds })
      } catch {
        if (!huy) setKetQua({ tuKhoa: t, ds: [], loi: true })
      }
    }, 250)
    return () => { huy = true; clearTimeout(id) }
  }, [q, open])

  function pick(k: KhachTom) {
    const nhan = nhanKhach(k)
    setChon(nhan); setDaChon(k); onPick(k.id, nhan, k, mayKhop(k, q)); setOpen(false)
  }

  /** Chọn 1 khách ĐÃ CÓ (từ tra SĐT) — không tạo bản trùng. */
  function chonCoSan(k: KhachKhopSdt) {
    if (!k.id) return
    const ten = k.full_name ?? 'Khách'
    const nhan = `${ten}${k.primary_phone ? ` · ${k.primary_phone}` : ''}`
    setChon(nhan)
    onPick(k.id, nhan, {
      id: k.id, full_name: ten, primary_phone: k.primary_phone ?? null,
      trang_thai: k.trang_thai ?? 'da_duyet', address: k.address ?? null, province: k.province ?? null,
    })
    setTaoMo(false)
  }

  /** Nhập xong SĐT -> tra khách CS/Sales. */
  async function traSdt(sdt = f.primary_phone.trim()) {
    if (!sdt || !sdtHopLe(sdt)) { setKhop(null); return }
    setDangTra(true)
    const r = await timKhachTheoSdt(sdt)
    setDangTra(false)
    setKhop(r)
    // Khớp khách Sales -> dùng luôn info; địa chỉ cho sửa lại nếu có cập nhật.
    if (r.nguon === 'sales') {
      setF((cur) => ({
        ...cur,
        full_name: r.full_name ?? cur.full_name,
        address: r.address ?? cur.address,
        province: r.province ?? cur.province,
      }))
    }
  }

  /** Mở form tạo khách, điền sẵn chữ đang tìm: toàn số → SĐT (tra trùng luôn), còn lại → tên. */
  function moTao() {
    const t = q.trim()
    setOpen(false); setTaoMo(true); setErr(null)
    if (!t) return
    if (/^[\d\s.+-]+$/.test(t)) { setF((c) => ({ ...c, primary_phone: t })); setKhop(null); void traSdt(t) }
    else setF((c) => ({ ...c, full_name: t }))
  }

  async function taoMoi() {
    // Bỏ TRỐNG thì cho qua; có gõ mà sai định dạng mới chặn — nhận số sai còn tệ hơn để trống.
    if (coGoSdt && !sdtHopLe(f.primary_phone)) {
      setErr('SĐT không đúng định dạng (vd 0xxxxxxxxx). Bỏ trống cũng được.'); return
    }
    setBusy(true); setErr(null)
    const r = await taoKhachChoDuyet(f)
    setBusy(false)
    if (!r.ok) {
      setErr(r.error)
      // Server bắt trùng (backstop) -> mời chọn khách đã có.
      if (r.existingId) setKhop({ nguon: 'cs', id: r.existingId, full_name: f.full_name.trim() || undefined, primary_phone: f.primary_phone.trim() })
      return
    }
    const nhan = `${f.full_name.trim()}${f.primary_phone.trim() ? ` · ${f.primary_phone.trim()}` : ''}`
    setChon(nhan)
    onPick(r.id, nhan, {
      id: r.id, full_name: f.full_name.trim(), primary_phone: f.primary_phone.trim() || null,
      trang_thai: 'da_duyet', address: f.address.trim() || null, province: f.province.trim() || null,
    })
    setTaoMo(false)
  }

  const tuKhoa = q.trim()
  const ketQuaHienTai = ketQua?.tuKhoa === tuKhoa ? ketQua : null
  const ds = ketQuaHienTai?.ds ?? []
  const sangThat = ds.some((k) => k.id === sang) ? sang : (ds[0]?.id ?? '')
  useGanMucSang(gocRef, sangThat)

  const nhanHienTai = nhanDaChon === undefined ? chon : nhanDaChon
  if (nhanHienTai) {
    // Chỉ hiện ngữ cảnh khi nhãn đúng là khách vừa chọn ở đây (màn có thể đổi khách từ chỗ khác); không SĐT thì tên trùng nhau
    // được nên không đủ để chắc.
    const k = daChon?.primary_phone && nhanKhach(daChon) === nhanHienTai ? daChon : null
    return (
      // Đệm ngang = ô nhập (12) trừ viền 1 → chữ thẳng cột với các ô dưới.
      <Item variant="outline" size="sm" className="flex-nowrap px-[calc(var(--control-gutter-md)-1px)]">
        <ItemContent className="min-w-0 gap-px break-words">{k ? <DongKhach k={k} /> : nhanHienTai}</ItemContent>
        <Button type="button" variant="outline" size="sm" className="shrink-0"
          onClick={() => { setChon(null); setDaChon(null); setOpen(false); setQ(''); setKetQua(null); onClear?.() }}>Đổi khách</Button>
      </Item>
    )
  }

  const moDs = open && !!tuKhoa
  return (
    <div className="space-y-2">
      {/* ↑/↓ chọn, Enter lấy dòng đang sáng (mặc định dòng đầu) — cmdk; Tab ra ngoài thì đóng. */}
      <Command ref={gocRef} value={sangThat} onValueChange={setSang} shouldFilter={false} vimBindings={false} label="Tìm khách hàng"
        className="relative block h-auto w-full overflow-visible rounded-none bg-transparent text-inherit"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
        }} onKeyDown={(e) => {
          if (e.key === 'Escape' && moDs) {
            e.stopPropagation()
            oTim.current?.focus()
            setOpen(false)
          }
        }}>
        <CommandPrimitive.Input asChild value={q} onValueChange={(v) => { setQ(v); setKetQua(null); setOpen(true); setTaoMo(false) }}>
          <Input ref={oTim} aria-label="Tìm khách hàng" aria-expanded={moDs} onFocus={() => setOpen(true)}
            placeholder="Tên, SĐT, serial máy hoặc mã ticket" />
        </CommandPrimitive.Input>
        {moDs && (
          <div className={cn(menuContent, 'absolute inset-x-0 top-full z-10 mt-1 max-h-none')}>
            <CommandList label="Khách hàng" className={cn('p-0', recordPickerDs)}>
              {ds.map((k) => (
                <CommandItem key={k.id} value={k.id} onMouseDown={(e) => e.preventDefault()} onSelect={() => pick(k)}
                  className={cn(menuItem, recordPickerMuc, 'data-[selected=true]:bg-(--menu-item-bg)')}>
                  <DongKhach k={k} tuKhoa={tuKhoa} />
                </CommandItem>
              ))}
              {!ds.length && (
                <div className={recordPickerRong} role="status">
                  {!ketQuaHienTai ? 'Đang tìm…' : ketQuaHienTai.loi ? 'Chưa tìm được khách. Hãy thử lại.' : 'Không tìm thấy khách phù hợp.'}
                </div>
              )}
            </CommandList>
            {ketQuaHienTai && !ketQuaHienTai.loi && (
              <>
                <div className={menuSeparator} />
                <button type="button" className={cn(menuItem, 'w-full hover:bg-(--menu-item-bg)')} onMouseDown={(e) => e.preventDefault()} onClick={moTao}>
                  <Plus aria-hidden="true" />Tạo khách mới “{tuKhoa}”
                </button>
              </>
            )}
          </div>
        )}
      </Command>

      {!taoMo ? (
        <Button type="button" variant="ghost" onClick={moTao}><Plus aria-hidden="true" />Tạo khách mới</Button>
      ) : (
        <div className="space-y-2 rounded-lg border border-border bg-muted p-3">
          <div className="grid sm:grid-cols-2 gap-2">
            <Input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })}
              aria-label="Tên khách" aria-required placeholder="Tên khách *" />
            <Input value={f.primary_phone}
              onChange={(e) => { setF({ ...f, primary_phone: e.target.value }); setKhop(null) }}
              onBlur={() => void traSdt()} inputMode="tel"
              aria-label="SĐT" placeholder="SĐT (để trống được)" className="font-mono" />
            <Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })}
              aria-label="Địa chỉ" placeholder="Địa chỉ" className="sm:col-span-2" />
            <ChonTinh value={f.province} onChange={(v) => setF({ ...f, province: v })} />
          </div>

          {dangTra && <p className="text-xs text-muted-foreground">Đang kiểm tra SĐT…</p>}
          {coGoSdt && !sdtHopLe(f.primary_phone) && (
            <p className="text-xs text-(--color-text-warning)">SĐT chưa đúng định dạng (vd 0xxxxxxxxx).</p>
          )}
          {/* Cùng câu nhắc với trang `/khach/moi` — một tình huống thì cả app nói một câu. */}
          {!coGoSdt && f.full_name.trim() !== '' && (
            <p className="rounded-lg bg-(--color-background-warning-surface) px-2 py-1 text-xs text-(--color-text-warning)">
              Chưa có SĐT — vẫn tạo được. Hồ sơ sẽ vào danh sách <strong>“Cần xin lại SĐT”</strong>
              {' '}ở bảng khách để CS gọi xin sau. Đừng gõ số bừa cho qua.
            </p>
          )}
          {/* Cảnh báo mềm: lưu được nhưng chưa đúng chuẩn 10 số bắt đầu bằng 0. */}
          {sdtHopLe(f.primary_phone) && canhBaoSdt(f.primary_phone) && (
            <p className="text-xs text-(--color-text-warning)">{canhBaoSdt(f.primary_phone)}</p>
          )}

          {khop?.nguon === 'cs' && khop.id && (
            <div className="rounded-lg bg-(--color-background-warning-surface) text-(--color-text-warning) px-3 py-2 text-sm space-y-1.5">
              <p>SĐT này đã là khách: <strong>{khop.full_name ?? '—'}</strong>
                {khop.trang_thai === 'cho_duyet' && ' (chờ duyệt)'} — không tạo trùng.</p>
              <Button type="button" size="sm" onClick={() => chonCoSan(khop)}>Chọn khách này</Button>
            </div>
          )}
          {khop?.nguon === 'sales' && (
            <p className="text-xs bg-(--color-background-info-surface) text-(--color-text-info) rounded-lg px-3 py-2">
              Khớp khách đơn Sales — đã điền tên/tỉnh, sửa lại địa chỉ nếu cần rồi bấm Tạo (sẽ tự liên kết mã KH Sales).
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={taoMoi} loading={busy}
              disabled={!f.full_name.trim() || (coGoSdt && !sdtHopLe(f.primary_phone)) || khop?.nguon === 'cs'}>
              {busy ? 'Đang tạo…' : 'Tạo khách'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => { setTaoMo(false); setKhop(null) }}>Đóng</Button>
            {err && <span role="alert" className="basis-full text-sm text-(--color-text-danger)">{err}</span>}
          </div>
        </div>
      )}
    </div>
  )
}
