'use client'

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Alert, AlertDescription } from './alert'
import {
  AlertDialog,
  AlertDialogBody,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from './alert-dialog'
import { Button } from './button'
import { mediaDanger } from './dialog-styles'
import { Field, FieldLabel } from './field'
import { Input } from './input'

/**
 * `.ui-dialog-list`: margin 0, thụt 18, chữ foreground 14/20, mục cách 4; `.ui-dialog-list + .ui-field` cách 16 → phần tử
 * ngay sau danh sách (ô lý do) cách 16. `list-disc` = mặc định trình duyệt của artifact (preflight app tắt chấm).
 */
const list = [
  'm-0 list-disc pl-[18px] border-none border-current text-foreground text-[14px] leading-[20px]',
  '[&>li+li]:mt-1 [&+*]:mt-4',
].join(' ')

/**
 * ConfirmDialog — hỏi trước việc KHÔNG LÙI ĐƯỢC (đóng ticket, xoá, gộp). Mẫu ghép GWT trên AlertDialog (khung shadcn,
 * Radix): role alertdialog, labelledby tiêu đề, describedby mô tả, bẫy Tab, bấm overlay không đóng. Ghép đúng phần
 * shadcn: Header (Media icon + Title + Description) → Body (GWT) → Footer (Cancel outline + nút xác nhận).
 * Nút xác nhận là Button thường, KHÔNG phải `AlertDialogAction` (Action đóng hộp ngay — không chờ được Promise).
 * - `tieuDe`: câu hỏi gọi tên đối tượng ("Xoá phiếu chi PC-…?"). `nutXacNhan`: đúng động từ ("Xoá phiếu"), không "OK".
 * - `hauQua`: gạch đầu dòng những gì sẽ xảy ra; `children` (ô lý do…) cách danh sách 16.
 * - `pha` (phá dữ liệu): nút xác nhận destructive + focus mặc định vào nút Huỷ (an toàn); không `pha` → focus nút xác
 *   nhận. Phần tử con mang `data-autofocus` — vd ô gõ mã để mở khoá — thắng cả hai.
 * - `onXacNhan` trả **Promise** cho việc bất đồng bộ (khuyên dùng): khoá NGAY từ lần bấm đầu (ref đồng bộ, trước cả
 *   lần vẽ lại) tới khi Promise xong → bấm hai lần chỉ gọi một lần. Resolve → hộp tự đóng (`onOpenChange(false)`),
 *   focus về nút đã mở. Reject (hoặc ném lỗi đồng bộ) → mở khoá, hộp ở lại, Alert `loi ?? 'Không thực hiện được — thử
 *   lại.'`; lỗi đã được bắt (không thành unhandled rejection). Kiểm hợp lệ: `khoaXacNhan` hoặc throw/reject.
 *   Mỗi lần mở là một LƯỢT mới: khoá/lỗi được xoá; Promise của lượt trước (người gọi ép `open=false` khi đang chờ rồi
 *   mở lại cho dòng khác) xong muộn thì bị bỏ qua — không đóng, không hiện lỗi, không mở khoá hộp mới.
 *   `onXacNhan` đồng bộ (void): không khoá lâu — đóng/mở vẫn do người gọi.
 * - Khi khoá (đang chờ Promise hoặc prop `dangChay`): nút xác nhận spinner, Huỷ disabled, Esc/Huỷ không đóng, ô con
 *   (lý do…) disabled qua `<fieldset>`; nút xác nhận loading GIỮ focus (Button loading = aria-disabled, không
 *   disabled); Huỷ / ô con đang focus bị disabled → focus lên khung hộp (không rơi ra body); mở khoá mà focus đang ở
 *   khung → trả về nút xác nhận.
 * - `loi`: chỉ để HIỆN (Alert danger trong thân), không điều khiển khoá; ReactNode thoải mái.
 * - `khoaXacNhan`: nút xác nhận disabled (chưa nhập đủ — vd chưa nhập lý do bắt buộc).
 * - `goDeXacNhan` (gõ để xác nhận — học Cloudflare Kumo "Delete Resource"): việc RẤT nặng không lùi được (gộp khách, xoá
 *   hẳn) → hộp tự vẽ ô "Gõ **<giá trị>** để xác nhận" (Field + Input DS, `data-autofocus`, sau `children`); nút xác nhận
 *   disabled tới khi khớp (bỏ khoảng trắng hai đầu; `phanBietHoa` mặc định true), Enter trong ô bấm xác nhận chỉ khi khớp.
 *   Ô xoá trắng mỗi lần mở/đóng. Không truyền → hành vi cũ y nguyên.
 * - `color="danger"`: icon tròn nền/màu danger-soft (tên `color` như Alert/Badge — luật đặt tên prop ở ds/NGUON.md).
 * - aria-describedby: mô tả; không có mô tả thì danh sách hậu quả.
 * - Đóng xong focus về phần tử đã mở hộp — AlertDialogContent lo qua use-nut-mo.ts (mở từ mục menu → về nút/dòng đã
 *   mở menu; mount sẵn `open` cũng đúng).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  tieuDe,
  moTa,
  hauQua,
  icon: bieuTuong,
  color,
  nutXacNhan,
  nutHuy = 'Huỷ',
  pha = false,
  dangChay = false,
  loi,
  khoaXacNhan = false,
  goDeXacNhan,
  phanBietHoa = true,
  onXacNhan,
  children,
}: {
  open: boolean
  onOpenChange(open: boolean): void
  tieuDe: string
  moTa?: ReactNode
  hauQua?: ReactNode[]
  icon?: ReactNode
  color?: 'danger'
  nutXacNhan: string
  nutHuy?: string
  pha?: boolean
  dangChay?: boolean
  loi?: ReactNode
  khoaXacNhan?: boolean
  goDeXacNhan?: string
  phanBietHoa?: boolean
  onXacNhan(): void | Promise<unknown>
  children?: ReactNode
}) {
  const khung = useRef<HTMLDivElement>(null)
  const nutXn = useRef<HTMLButtonElement>(null)
  const idHauQua = useId()
  const idGo = useId()
  const [go, setGo] = useState('')
  // chan: chặn đồng bộ lần bấm thứ hai (trước khi React kịp vẽ lại nút disabled).
  const chan = useRef(false)
  const [cho, setCho] = useState(false) // đang chờ Promise của onXacNhan
  const [thatBai, setThatBai] = useState(false)
  // Lượt mở: tăng mỗi lần mở; Promise mang số lượt lúc bấm, lệch lượt hiện tại = của hộp cũ → bỏ qua.
  const luot = useRef(0)
  // Cạnh open false→true: xoá khoá/lỗi của lượt trước NGAY trong render (state dẫn xuất, không setState trong effect).
  const [moTruoc, setMoTruoc] = useState(open)
  if (open !== moTruoc) {
    setMoTruoc(open)
    setGo('')
    if (open) {
      setCho(false)
      setThatBai(false)
    }
  }
  useLayoutEffect(() => {
    if (!open) return
    luot.current++
    chan.current = false
  }, [open])
  const khoa = dangChay || cho
  // NFC: tên tiếng Việt lưu dạng tổ hợp (NFD — Mac/Sheet) vẫn khớp chữ gõ từ bàn phím (NFC).
  const chuan = (x: string) => (phanBietHoa ? x.trim().normalize('NFC') : x.trim().normalize('NFC').toLocaleLowerCase('vi'))
  const chuaKhop = goDeXacNhan != null && chuan(go) !== chuan(goDeXacNhan)
  const tatXacNhan = khoaXacNhan || chuaKhop

  // Khoá: nút đang focus vừa bị disabled → trình duyệt thả focus ra body (FocusScope của Radix không bắt lại) → đưa
  // lên khung. Mở khoá mà focus còn ở khung → trả về nút xác nhận (bấm lại được ngay bằng Enter).
  useLayoutEffect(() => {
    const k = khung.current
    const a = document.activeElement
    if (!k) return
    if (khoa && (!k.contains(a) || a?.matches(':disabled'))) k.focus({ preventScroll: true })
    else if (!khoa && a === k) nutXn.current?.focus({ preventScroll: true })
  }, [khoa])

  const bam = () => {
    if (khoa || chan.current) return
    chan.current = true
    setThatBai(false)
    const lan = luot.current
    const loiRoi = () => {
      if (lan !== luot.current) return
      chan.current = false
      setCho(false)
      setThatBai(true)
    }
    let r: unknown
    try {
      r = onXacNhan()
    } catch {
      loiRoi()
      return
    }
    if (r && typeof (r as PromiseLike<unknown>).then === 'function') {
      setCho(true)
      ;(r as PromiseLike<unknown>).then(() => {
        if (lan !== luot.current) return
        chan.current = false
        setCho(false)
        onOpenChange(false)
      }, loiRoi)
    } else {
      // Đồng bộ: không khoá lâu; thả chặn sau tác vụ này (lần bấm thứ hai CÙNG tác vụ vẫn bị chặn).
      setTimeout(() => (chan.current = false))
    }
  }
  const loiHien = loi ?? (thatBai ? 'Không thực hiện được — thử lại.' : null)

  return (
    <AlertDialog open={open} onOpenChange={(o) => (o || !khoa) && onOpenChange(o)}>
      <AlertDialogContent
        ref={khung}
        aria-describedby={!moTa && hauQua?.length ? idHauQua : undefined}
        onOpenAutoFocus={(e) => {
          const dich =
            khung.current?.querySelector<HTMLElement>('[data-autofocus]') ?? (pha || tatXacNhan || khoa ? null : nutXn.current)
          if (dich) {
            e.preventDefault()
            dich.focus({ preventScroll: true })
          } // không → Radix focus nút Huỷ
        }}
      >
        <AlertDialogHeader>
          {bieuTuong && (
            <AlertDialogMedia data-color={color} aria-hidden="true" className={cn(color === 'danger' && mediaDanger)}>
              {bieuTuong}
            </AlertDialogMedia>
          )}
          <AlertDialogTitle>{tieuDe}</AlertDialogTitle>
          {moTa && <AlertDialogDescription>{moTa}</AlertDialogDescription>}
        </AlertDialogHeader>
        {(hauQua?.length || children || goDeXacNhan != null || loiHien) && (
          <AlertDialogBody>
            {hauQua?.length ? (
              <ul id={idHauQua} data-slot="confirm-dialog-list" className={list}>
                {hauQua.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            ) : null}
            {(children || goDeXacNhan != null) && (
              // contents: không thêm hộp; disabled khoá mọi ô con khi đang chạy. Khoảng 16 sau danh sách đặt lên con đầu
              // (margin trên phần tử display:contents không có tác dụng).
              <fieldset disabled={khoa} className="contents [ul+&>:first-child]:mt-4">
                {children}
                {goDeXacNhan != null && (
                  <Field className="[*+&]:mt-4">
                    <FieldLabel htmlFor={idGo}>
                      Gõ <b>{goDeXacNhan}</b> để xác nhận
                    </FieldLabel>
                    <Input
                      id={idGo}
                      data-autofocus
                      autoComplete="off"
                      spellCheck={false}
                      value={go}
                      onChange={(e) => setGo(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                        e.preventDefault()
                        if (!tatXacNhan) bam()
                      }}
                    />
                  </Field>
                )}
              </fieldset>
            )}
            {loiHien && (
              <Alert color="danger" className="[*+&]:mt-4">
                <AlertDescription>{loiHien}</AlertDescription>
              </Alert>
            )}
          </AlertDialogBody>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={khoa}>{nutHuy}</AlertDialogCancel>
          <Button
            ref={nutXn}
            variant={pha ? 'destructive' : 'default'}
            loading={khoa}
            disabled={tatXacNhan}
            onClick={bam}
          >
            {nutXacNhan}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
