'use client'

import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
} from '@dnd-kit/core'
import { CaretRight } from '@phosphor-icons/react/ssr'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { useDsPortal } from './ds-root'
import * as s from './lich-nguon-luc-styles'
import { TooltipNhanh } from './tooltip'

export type HangLich = {
  id: string
  ten: string
  /** Dòng phụ dưới tên (vd "3 chuyến tuần này"). */
  phu?: ReactNode
  /** Hàng nhận khối thả vào (mặc định có). Hàng "Chưa giao" thường tắt. */
  thaDuoc?: boolean
  /** Tên mờ (hàng gom, không phải người thật). */
  mo?: boolean
}

export type KhoiLich = {
  id: string
  hang: string
  /** ISO yyyy-mm-dd — phải nằm trong `ngay`. */
  ngay: string
  /** Tên ngắn cho câu đọc kéo thả + nhãn. */
  ten: string
  dong1: ReactNode
  dong2?: ReactNode
  mau?: s.MauKhoi
  /** Kéo sang ô khác được (mặc định có). */
  keoDuoc?: boolean
}

export type ChoXep = {
  id: string
  ten: string
  dong1: ReactNode
  dong2?: ReactNode
}

type Dich = { hang: string; ngay: string }

export type PropsLichNguonLuc = {
  hang: readonly HangLich[]
  /** Các ngày hiển thị (ISO), theo thứ tự cột. */
  ngay: readonly string[]
  homNay: string
  khoi: readonly KhoiLich[]
  /** Nhãn cột người (ô góc). */
  nhanHang?: string
  /** Kéo khối sang ô khác. Bên gọi tự cập nhật `khoi`. */
  onDoi?: (khoiId: string, dich: Dich) => void
  /** Bấm khối / Enter → mở chi tiết (đường không kéo: đổi người/ngày trong đó). */
  onMo?: (khoiId: string) => void
  /** Panel chờ xếp cạnh phải. `undefined` = không có panel. */
  choXep?: readonly ChoXep[]
  tieuDeCho?: string
  moTaCho?: ReactNode
  /** Mục chờ thả vào ô (`dich`) hoặc bấm nút Xếp (`dich` rỗng) — bên gọi mở hộp xác nhận. */
  onXep?: (choId: string, dich?: Dich) => void
  /** Ô rỗng của panel. */
  rongCho?: ReactNode
  /** Panel chờ xếp mở sẵn (mặc định thu gọn thành dải — lưới đủ chỗ cho 7 ngày). */
  moChoMacDinh?: boolean
  className?: string
}

const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const thuCua = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay()
const maO = (hang: string, ngay: string) => `o|${hang}|${ngay}`
const tachO = (id: string): Dich | null => {
  const [k, hang, ngay] = id.split('|')
  return k === 'o' && hang && ngay ? { hang, ngay } : null
}
const nhanNgay = (iso: string) => `${THU[thuCua(iso)]} ${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`

/**
 * LichNguonLuc — lịch điều phối người × ngày (mẫu "dispatch board" của phần mềm điều phối hiện trường: mỗi người một
 * hàng, mỗi ngày một cột; việc chưa xếp nằm ở panel cạnh phải, kéo vào ô để xếp — nghiên cứu
 * docs/rework/2026-12-16-research-lich-dieu-phoi.md P1/P3/P4/P5).
 *
 * - Kéo (dnd-kit như KanbanBoard): chuột rê ≥ 8px (bấm thường vẫn mở khối); cảm ứng giữ 250ms. Ô dưới con trỏ tô nền.
 *   Thả về đúng ô cũ = không gì xảy ra. Khối nguồn mờ, bóng kéo = bản sao khối (portal ô DS, z 90).
 * - Đường KHÔNG kéo (bàn phím, màn hẹp): khối là nút → `onMo` (bên gọi cho đổi người/ngày trong hộp chi tiết);
 *   mục chờ có nút "Xếp" → `onXep(id)` không đích (bên gọi hỏi người + ngày).
 * - Cột người + hàng đầu ngày dính khi cuộn. Hôm nay: số ngày trong vòng tròn + ô nền nhạt; cuối tuần nền nhạt.
 * - Panel chờ xếp mặc định THU GỌN thành dải dọc có số (bấm mở; nút › thu lại) — lưới 7 ngày đủ chỗ. ≤ 1023: dưới lưới.
 */
export function LichNguonLuc({
  hang,
  ngay,
  homNay,
  khoi,
  nhanHang = 'Người',
  onDoi,
  onMo,
  choXep,
  tieuDeCho = 'Chưa xếp',
  moTaCho,
  onXep,
  rongCho = 'Không còn việc chờ xếp.',
  moChoMacDinh = false,
  className,
}: PropsLichNguonLuc) {
  const id = useId()
  const portal = useDsPortal()
  const [keo, setKeo] = useState<string | null>(null)
  const [tren, setTren] = useState<string | null>(null)
  const [moCho, setMoCho] = useState(moChoMacDinh)

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
  )

  const theoO = new Map<string, KhoiLich[]>()
  for (const k of khoi) {
    const m = maO(k.hang, k.ngay)
    theoO.set(m, [...(theoO.get(m) ?? []), k])
  }
  const timKhoi = (x: string | null) => khoi.find((k) => `k|${k.id}` === x)
  const timCho = (x: string | null) => choXep?.find((c) => `c|${c.id}` === x)
  const tenKeo = (x: string) => timKhoi(x)?.ten ?? timCho(x)?.ten ?? x
  const tenHang = (h: string) => hang.find((x) => x.id === h)?.ten ?? h
  const tenO = (x: string) => {
    const d = tachO(x)
    return d ? `${tenHang(d.hang)}, ${nhanNgay(d.ngay)}` : x
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Đã nhấc ${tenKeo(String(active.id))}.`,
    onDragOver: ({ active, over }) => (over ? `${tenKeo(String(active.id))} sẽ vào ${tenO(String(over.id))}.` : undefined),
    onDragEnd: ({ active, over }) =>
      over ? `Đã thả ${tenKeo(String(active.id))} vào ${tenO(String(over.id))}.` : `Đã thả ${tenKeo(String(active.id))} ở chỗ cũ.`,
    onDragCancel: ({ active }) => `Đã huỷ kéo ${tenKeo(String(active.id))}.`,
  }

  const xong = () => {
    setKeo(null)
    setTren(null)
  }
  const dangKeo = timKhoi(keo)
  const choKeo = timCho(keo)

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={pointerWithin}
      accessibility={{ announcements, container: portal ?? undefined }}
      onDragStart={(e) => setKeo(String(e.active.id))}
      onDragOver={(e) => setTren(e.over ? String(e.over.id) : null)}
      onDragEnd={(e) => {
        const a = String(e.active.id)
        const d = e.over ? tachO(String(e.over.id)) : null
        xong()
        if (!d) return
        const k = timKhoi(a)
        if (k) {
          if (k.hang !== d.hang || k.ngay !== d.ngay) onDoi?.(k.id, d)
          return
        }
        const c = timCho(a)
        if (c) onXep?.(c.id, d)
      }}
      onDragCancel={xong}
    >
      <div data-slot="lich-nguon-luc" className={cn(s.vo, className)}>
        <div className={s.khung} role="region" aria-label="Lịch điều phối" tabIndex={0}>
          <div role="grid" aria-label="Lịch điều phối" className={s.luoi} style={{ '--so-ngay': ngay.length } as CSSProperties}>
            <div role="row" className="contents">
              <div role="columnheader" className={s.goc}>{nhanHang}</div>
              {ngay.map((d) => {
                const cuoi = [0, 6].includes(thuCua(d))
                return (
                  <div
                    key={d}
                    role="columnheader"
                    aria-label={nhanNgay(d)}
                    className={s.dau}
                    data-cuoi-tuan={cuoi || undefined}
                    aria-current={d === homNay ? 'date' : undefined}
                  >
                    {THU[thuCua(d)]}
                    <span className={s.dauSo} data-hom-nay={d === homNay || undefined}>
                      {Number(d.slice(8))}
                    </span>
                  </div>
                )
              })}
            </div>
            {hang.map((h) => (
              <div key={h.id} role="row" className="contents">
                <div role="rowheader" className={s.nguoi}>
                  <span className={s.nguoiTen} data-mo={h.mo || undefined}>{h.ten}</span>
                  {h.phu && <span className={s.nguoiPhu}>{h.phu}</span>}
                </div>
                {ngay.map((d) => (
                  <O
                    key={d}
                    ma={maO(h.id, d)}
                    thaDuoc={h.thaDuoc !== false}
                    tren={tren === maO(h.id, d)}
                    cuoiTuan={[0, 6].includes(thuCua(d))}
                    homNay={d === homNay}
                  >
                    {(theoO.get(maO(h.id, d)) ?? []).map((k) => (
                      <Khoi key={k.id} k={k} dangKeo={keo === `k|${k.id}`} onMo={onMo} keoTat={!onDoi} />
                    ))}
                  </O>
                ))}
              </div>
            ))}
          </div>
        </div>

        {choXep && !moCho && (
          <Button variant="outline" className={s.benGon} aria-expanded={false} aria-label={`${tieuDeCho}: ${choXep.length}`} onClick={() => setMoCho(true)}>
            {tieuDeCho}
            <span className={s.benGonDem}>{choXep.length}</span>
          </Button>
        )}
        {choXep && moCho && (
          <aside className={s.ben} aria-label={tieuDeCho}>
            <div className={s.benDau}>
              {tieuDeCho}
              <span className={s.benDem}>{choXep.length}</span>
              <Button variant="ghost" size="icon-xs" className="ml-auto" aria-label={`Thu gọn ${tieuDeCho}`} aria-expanded onClick={() => setMoCho(false)}>
                <CaretRight aria-hidden="true" />
              </Button>
            </div>
            {moTaCho && <p className={s.benMoTa}>{moTaCho}</p>}
            <div className={s.benDs}>
              {choXep.length === 0 && <p className={s.rong}>{rongCho}</p>}
              {choXep.map((c) => (
                <Cho key={c.id} c={c} dangKeo={keo === `c|${c.id}`} onXep={onXep} />
              ))}
            </div>
          </aside>
        )}
      </div>

      {portal &&
        createPortal(
          <DragOverlay dropAnimation={null} zIndex={90}>
            {dangKeo ? (
              <div className={cn(s.khoi, s.mauKhoi[dangKeo.mau ?? 'hen'], s.khoiBong)}>
                <span className={s.khoiDong1}>{dangKeo.dong1}</span>
                {dangKeo.dong2 && <span className={s.khoiDong2}>{dangKeo.dong2}</span>}
              </div>
            ) : choKeo ? (
              <div className={cn(s.cho, s.choBong)}>
                <span className={s.choNoiDung}>
                  <span className={s.khoiDong1}>{choKeo.dong1}</span>
                  {choKeo.dong2 && <span className={s.choDong2}>{choKeo.dong2}</span>}
                </span>
              </div>
            ) : null}
          </DragOverlay>,
          portal,
        )}
    </DndContext>
  )
}

function O({
  ma,
  thaDuoc,
  tren,
  cuoiTuan,
  homNay,
  children,
}: {
  ma: string
  thaDuoc: boolean
  tren: boolean
  cuoiTuan: boolean
  homNay: boolean
  children: ReactNode
}) {
  const { setNodeRef } = useDroppable({ id: ma, disabled: !thaDuoc })
  return (
    <div
      ref={setNodeRef}
      role="gridcell"
      className={s.o}
      data-tren={(tren && thaDuoc) || undefined}
      data-cuoi-tuan={cuoiTuan || undefined}
      data-hom-nay={homNay || undefined}
    >
      {children}
    </div>
  )
}

function Khoi({ k, dangKeo, onMo, keoTat }: { k: KhoiLich; dangKeo: boolean; onMo?: (id: string) => void; keoTat: boolean }) {
  const keoDuoc = !keoTat && k.keoDuoc !== false
  const { setNodeRef, listeners, attributes } = useDraggable({ id: `k|${k.id}`, disabled: !keoDuoc })
  // Cột hẹp cắt chữ → rê / focus khối hiện đủ khách · nơi · việc (mẫu P9 "hover preview" của nghiên cứu 16/12).
  return (
    <TooltipNhanh content={k.dong2 ? <>{k.dong1} · {k.dong2}</> : k.dong1}>
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      {...attributes}
      // dnd-kit gắn role="button" + aria-roledescription "draggable": giữ nút thật, câu đọc kéo do announcements lo.
      role={undefined}
      aria-roledescription={undefined}
      data-slot="lich-khoi"
      data-keo={dangKeo || undefined}
      data-keo-duoc={keoDuoc}
      className={cn(s.khoi, s.mauKhoi[k.mau ?? 'hen'])}
      onClick={() => onMo?.(k.id)}
    >
      <span className={s.khoiDong1}>{k.dong1}</span>
      {k.dong2 && <span className={s.khoiDong2}>{k.dong2}</span>}
    </button>
    </TooltipNhanh>
  )
}

function Cho({ c, dangKeo, onXep }: { c: ChoXep; dangKeo: boolean; onXep?: (id: string) => void }) {
  const { setNodeRef, listeners, attributes } = useDraggable({ id: `c|${c.id}`, disabled: !onXep })
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} role={undefined} tabIndex={-1} data-keo={dangKeo || undefined} className={s.cho}>
      <span className={s.choNoiDung}>
        <span className={s.khoiDong1}>{c.dong1}</span>
        {c.dong2 && <span className={s.choDong2}>{c.dong2}</span>}
      </span>
      {onXep && (
        <Button size="xs" variant="outline" onPointerDown={(e) => e.stopPropagation()} onClick={() => onXep(c.id)} aria-label={`Xếp ${c.ten}`}>
          Xếp
        </Button>
      )}
    </div>
  )
}
