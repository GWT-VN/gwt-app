'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { danhDauKhongTrung, deXuatGopKhach, khachDayDu } from '@/app/actions'
import { URL_TAB_KHACH } from '@/app/khach-hang/truong-khach'
import { ArrowRight, ArrowsLeftRight, GitMerge } from '@phosphor-icons/react/ssr'
import { TimKhachChiTiet } from '@/components/TimKhachChiTiet'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ChoiceLabel } from '@/components/ui/checkbox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { PageHeader } from '@/components/ui/page-header'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableWrap } from '@/components/ui/table'
import type { KhachDayDu } from '@/lib/gopKhach'
import {
  TRUONG_GOP, giaTriTruong, macDinhLuaChon, dungPChon, truongKhongCoChoChua,
  type ChonBen, type LuaChon,
} from '@/lib/gopKhachChon'

/**
 * Màn gộp 2 hồ sơ khách trùng — CS chọn TỪNG TRƯỜNG, không để máy quyết ngầm.
 *
 * Vì sao không phải "bản giữ luôn thắng": đo trên production, 12/14 nhóm khách
 * trùng tên có CẢ HAI đều có SĐT và 12/14 có hai địa chỉ khác nhau. Hai SĐT của
 * một người không phải xung đột — đó là số chính + số công ty/giúp việc; hai địa
 * chỉ là nhà + công ty. Nên mặc định ở đây GIỮ CẢ HAI, CS chỉ chọn cái nào làm
 * chính; cái còn lại xuống SĐT phụ / địa chỉ phụ chứ không rơi mất.
 */

/** Phần chữ của một hồ sơ: ở thẻ (lúc mới chọn một bên) và ở ĐẦU CỘT bảng so sánh — cột nào là hồ sơ nào nhìn là biết. */
function TomTatHoSo({ k, vai, coNhan }: { k: KhachDayDu; vai: 'giu' | 'gop'; coNhan?: boolean }) {
  const giu = vai === 'giu'
  const dem = [
    k.so_may && `${k.so_may} máy`, k.so_ticket && `${k.so_ticket} ticket`, k.so_plan && `${k.so_plan} lịch bảo trì`,
    k.customer_code && 'có đơn Sales',
  ].filter(Boolean).join(' · ')
  return (
    <div className="flex min-w-0 flex-col items-start gap-1 border-none border-current">
      {/* Đầu cột bảng không cần nhãn: ô tìm phía trên + mũi tên đã nói bên nào giữ (CEO 14/12 gạch bỏ). */}
      {coNhan && <Badge variant="soft" color={giu ? 'success' : 'secondary'}>{giu ? 'Giữ lại' : 'Sẽ bị ẩn'}</Badge>}
      {/* Tên mở hồ sơ ở tab mới — thay nút "Mở hồ sơ" riêng. */}
      <Button asChild variant="link" className="h-auto p-0 font-medium text-foreground in-data-[theme=dark]:text-foreground">
        <Link href={`/khach/${k.id}`} prefetch={false} target="_blank">{k.full_name}</Link>
      </Button>
      {dem && <p className="text-sm text-muted-foreground">{dem}</p>}
      {/* SĐT phụ + địa chỉ phụ hiện CẢ NỘI DUNG: gộp CỘNG DỒN hai danh sách này (không chọn một) nên không có nút chọn,
          nhưng CS vẫn phải nhìn được để biết mình sắp gom gì vào đâu. */}
      {k.sdt_phu.map((x) => <p key={x} className="text-sm text-muted-foreground">SĐT phụ: <span className="tabular-nums">{x}</span></p>)}
      {k.dia_chi_phu.map((x) => <p key={x} className="text-sm text-muted-foreground">Địa chỉ phụ: {x}</p>)}
      {k.address_truoc_sap_nhap && <p className="text-sm text-muted-foreground">Trước sáp nhập: {k.address_truoc_sap_nhap}</p>}
    </div>
  )
}

function CotHoSo({ k, vai }: { k: KhachDayDu; vai: 'giu' | 'gop' }) {
  return <Card><TomTatHoSo k={k} vai={vai} coNhan /></Card>
}

/** Giá trị hiển thị của một trường — `channel_id` là số, hiện tên kênh. */
function hien(k: KhachDayDu, khoa: string) {
  return khoa === 'channel_id' ? (k.ten_kenh ?? '') : giaTriTruong(k, khoa)
}

// Đầu cột chứa cả hồ sơ (không phải nhãn cột 12px) → chữ thường 14, xuống dòng, canh trên.
const dauCot = 'h-auto py-3 align-top whitespace-normal text-[14px] leading-[20px] font-normal text-foreground max-sm:px-2'
// Nhãn trường + hai nửa chọn cùng đệm dọc 10 (ô 40 = 10 + dòng 20 + 10) → dòng đầu của nhãn và giá trị thẳng nhau kể cả
// khi địa chỉ dài xuống dòng.
const oNhan = 'align-top whitespace-normal py-2.5 max-sm:px-2'
const nuaChon = 'min-w-0 cursor-pointer px-2 py-2.5 [overflow-wrap:anywhere] sm:px-(--control-gutter-md)'

export function GopKhachManHinh({
  giuBanDau, gopBanDau,
}: { giuBanDau: KhachDayDu | null; gopBanDau: KhachDayDu | null }) {
  const [giu, setGiu] = useState<KhachDayDu | null>(giuBanDau)
  const [gop, setGop] = useState<KhachDayDu | null>(gopBanDau)
  const [lc, setLc] = useState<LuaChon | null>(
    giuBanDau && gopBanDau ? macDinhLuaChon(giuBanDau, gopBanDau) : null,
  )
  const [busy, setBusy] = useState(false)
  const [hienGiong, setHienGiong] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const router = useRouter()
  // Gộp ẩn cả một hồ sơ khách — tuyệt đối không được chạy 2 lần. Dùng ref chứ không
  // dựa vào `busy`: state cập nhật bất đồng bộ, click thứ hai lọt trước re-render.
  const dangGop = useRef(false)

  function datLai(g: KhachDayDu | null, p: KhachDayDu | null) {
    setGiu(g); setGop(p)
    setLc(g && p ? macDinhLuaChon(g, p) : null)
  }

  async function chon(id: string, ben: 'giu' | 'gop') {
    setErr(null); setMsg(null)
    const k = await khachDayDu(id)
    if (!k) { setErr('Không đọc được hồ sơ khách này.'); return }
    if (ben === 'giu') datLai(k, gop); else datLai(giu, k)
  }

  function doiChieu() {
    setErr(null); setMsg(null)
    datLai(gop, giu)
  }

  function datTruong(khoa: string, ben: ChonBen) {
    setLc((cu) => (cu ? { ...cu, truong: { ...cu.truong, [khoa]: ben } } : cu))
  }

  // Hỏi lại bằng ConfirmDialog DS + gõ mã hồ sơ bị ẩn (type-to-confirm) thay window.confirm: gộp không tách lại được.
  const [hoi, setHoi] = useState(false)
  const pChon = giu && gop && lc ? dungPChon(giu, gop, lc) : null
  const giuThem: string[] = []
  if (pChon?.sdt_phu.length) giuThem.push(`Giữ SĐT ${pChon.sdt_phu[0].phone} thành số phụ.`)
  if (pChon?.dia_chi_them.length) giuThem.push('Giữ địa chỉ còn lại thành địa chỉ phụ.')

  async function chotGop() {
    if (!giu || !gop || !pChon || dangGop.current) return
    const p = pChon
    dangGop.current = true
    setBusy(true); setErr(null); setMsg(null)
    try {
      const r = await deXuatGopKhach(giu.id, gop.id, p)
      if (!r.ok) { setErr(r.error); return }

      // Báo xong NGAY, đừng bắt người dùng chờ thêm lượt tải hồ sơ mới: phép gộp
      // đã chạy xong rồi, để họ nhìn "Đang xử lý…" thêm giây nào cũng là nói dối.
      setMsg(
        (r.applied ? 'Đã gộp xong.' : 'Đã gửi đề xuất gộp — chờ quản trị duyệt.') +
        ' Còn hồ sơ trùng nữa? Chọn tiếp ở ô "Hồ sơ bị gộp" bên trái.',
      )
      // Giữ nguyên hồ sơ vừa giữ (ô phải) để gộp tiếp — ca 3 hồ sơ trùng chỉ
      // việc chọn tiếp bên trái, không phải tìm lại từ đầu.
      datLai(giu, null)
      router.refresh()
      // Nạp lại bản mới nhất (đã trộn trường) ở lượt sau, hỏng cũng không sao vì
      // phần gộp đã xong và người dùng đã được báo.
      khachDayDu(giu.id).then((moi) => { if (moi) datLai(moi, null) }).catch(() => {})
    } catch (e) {
      // KHÔNG nói "gộp thất bại": lỗi ở đây có thể xảy ra SAU khi DB đã gộp xong
      // (đúng ca 20/08 — audit ghi ok mà giao diện không bao giờ báo). Nói sai
      // hướng là người dùng bấm lại lần nữa trên dữ liệu đã đổi.
      setErr(
        'Không rõ kết quả — mở lại hồ sơ để KIỂM TRA trước khi bấm gộp lần nữa. ' +
        (e instanceof Error ? e.message : String(e)),
      )
    } finally {
      // Trong finally: dù lỗi kiểu gì nút cũng phải trở lại bấm được, không treo
      // vĩnh viễn ở "Đang xử lý…".
      dangGop.current = false
      setBusy(false)
    }
  }

  // "Không phải trùng" (CEO 14/12): hai người khác nhau dù trùng tên → thôi gợi ý cặp này, về danh sách cặp.
  async function khongTrung() {
    if (!giu || !gop) return
    setBusy(true); setErr(null); setMsg(null)
    try {
      const r = await danhDauKhongTrung(giu.id, gop.id)
      if (!r.ok) { setErr(r.error); return }
      router.push(URL_TAB_KHACH.nghiTrung)
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  // Tiêu đề = hai hồ sơ theo chiều gộp, LUÔN đủ hai bên kể cả trùng tên (CEO 14/12 "Hà Anh (trùng) → Hà Anh (hiện tại)");
  // chưa chọn đủ hai bên → tên màn.
  const tenGop = gop?.full_name?.trim()
  const tenGiu = giu?.full_name?.trim()
  // Hồ sơ hiện tại bấm được (CEO 14/12) — mở tab mới như tên ở đầu cột: lựa chọn đang làm dở trên trang này không mất.
  const tieuDe = !tenGop || !tenGiu || !giu ? 'So sánh hai hồ sơ' : (
    <>
      {tenGop} (trùng) →{' '}
      <Link href={`/khach/${giu.id}`} prefetch={false} target="_blank" className="hover:underline">
        {tenGiu} (hiện tại)
      </Link>
    </>
  )

  return (
    <div className="space-y-4 border-none border-current">
      <PageHeader
        tieuDe={tieuDe}
        meta={['Máy, ticket, lịch bảo trì và liên hệ của hồ sơ bị gộp chuyển hết sang hồ sơ giữ — hồ sơ bị gộp chỉ bị ẩn']}
      />
      <div className="grid gap-3 border-none border-current sm:grid-cols-2">
        {/* Cùng chiều bảng bên dưới: hồ sơ bị gộp bên trái → hồ sơ giữ bên phải. */}
        <div className="space-y-2 border-none border-current">
          <TimKhachChiTiet nhan="Hồ sơ bị gộp (sẽ ẩn)" onChon={(k) => chon(k.id, 'gop')} />
          {gop && !giu && <CotHoSo k={gop} vai="gop" />}
        </div>
        <div className="space-y-2 border-none border-current">
          <TimKhachChiTiet nhan="Gộp vào hồ sơ (giữ lại)" onChon={(k) => chon(k.id, 'giu')} />
          {giu && !gop && <CotHoSo k={giu} vai="giu" />}
        </div>
      </div>

      {giu && gop && lc && (() => {
        const khac = TRUONG_GOP.filter((t) => giaTriTruong(giu, t.khoa) !== giaTriTruong(gop, t.khoa))
        // Trống cả hai = không có gì để xem → không hiện, kể cả khi mở "trường giống nhau".
        const giong = TRUONG_GOP.filter((t) => giaTriTruong(giu, t.khoa) !== '' && giaTriTruong(giu, t.khoa) === giaTriTruong(gop, t.khoa))
        const mat = truongKhongCoChoChua(giu, gop)
        // SĐT / địa chỉ bên KHÔNG chọn không mất: macDinhLuaChon đã cho xuống số phụ / địa chỉ phụ — nói ngay tại ô đó
        // thay cho khối thông báo riêng.
        const giuPhu = (khoa: string) =>
          khoa === 'primary_phone' && lc.sdtPhuGiuLai ? 'Giữ làm SĐT phụ'
            : khoa === 'address' && lc.diaChiThem !== 'bo' ? 'Giữ làm địa chỉ phụ'
              : undefined
        return (
          <>
            <TableWrap vien>
              <Table variant="thuong" layout="fixed">
                <colgroup><col className="w-16 sm:w-20 lg:w-40" /><col /><col /></colgroup>
                <TableHeader>
                  <TableRow>
                    <TableHead className={dauCot}>
                      <Button variant="outline" size="sm" onClick={doiChieu} disabled={busy} title="Đổi hồ sơ giữ lại sang bên kia">
                        {/* Cột nhãn hẹp (dưới 1024) chỉ còn biểu tượng — chữ vẫn đọc được qua sr-only, title hiện khi rê. */}
                        <ArrowsLeftRight /> <span className="max-lg:sr-only">Đảo chiều</span>
                      </Button>
                    </TableHead>
                    {/* Đọc trái → phải đúng chiều dữ liệu đi: hồ sơ bị gộp → hồ sơ giữ lại (CEO 14/12 "rõ ràng A → B"). */}
                    <TableHead className={dauCot}><TomTatHoSo k={gop} vai="gop" /></TableHead>
                    {/* Cột giữ lùi lề trái 32 (cả đầu cột lẫn nửa chọn, mép chữ vẫn thẳng) để mũi tên ngồi trên đường
                        ranh hai cột không đè tên. Màn hẹp bỏ mũi tên, giữ đệm 8 cho số điện thoại vừa một dòng. */}
                    <TableHead className={`${dauCot} sm:pl-8`}>
                      <span
                        aria-hidden
                        className="absolute max-sm:hidden top-1/2 left-0 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-(--radius-full) border border-solid border-(--color-border-secondary-outline) bg-background text-foreground"
                      >
                        <ArrowRight className="size-4" weight="bold" />
                      </span>
                      <TomTatHoSo k={giu} vai="giu" />
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {khac.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="text-muted-foreground">Hai hồ sơ giống nhau ở mọi trường.</TableCell>
                    </TableRow>
                  )}
                  {khac.map((t) => (
                    <TableRow key={t.khoa}>
                      <TableCell className={`${oNhan} font-medium`}>{t.nhan}</TableCell>
                      {/* Một RadioGroup cho cả dòng (Tab vào, mũi tên đổi bên) trải 2 cột; lưới 2 nửa bằng nhau = đúng
                          hai cột đầu bảng nhờ layout fixed. Bấm cả nửa ô (nhãn) là chọn. */}
                      <TableCell colSpan={2} className="p-0 whitespace-normal">
                        <RadioGroup
                          aria-label={t.nhan}
                          value={lc.truong[t.khoa]}
                          onValueChange={(v) => datTruong(t.khoa, v as ChonBen)}
                          className="grid grid-cols-2 gap-0"
                        >
                          {(['gop', 'giu'] as const).map((ben) => (
                            <ChoiceLabel
                              key={ben}
                              nhan={hien(ben === 'giu' ? giu : gop, t.khoa) || 'Trống'}
                              moTa={lc.truong[t.khoa] !== ben ? giuPhu(t.khoa) : undefined}
                              className={ben === 'giu' ? `${nuaChon} sm:pl-8` : nuaChon}
                            >
                              <RadioGroupItem value={ben} />
                            </ChoiceLabel>
                          ))}
                        </RadioGroup>
                      </TableCell>
                    </TableRow>
                  ))}
                  {hienGiong && giong.map((t) => (
                    <TableRow key={t.khoa}>
                      <TableCell className={`${oNhan} text-muted-foreground`}>{t.nhan}</TableCell>
                      <TableCell colSpan={2} className={`${oNhan} text-muted-foreground`}>{hien(giu, t.khoa)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableWrap>
            {giong.length > 0 && (
              <Button variant="link" size="sm" aria-expanded={hienGiong} onClick={() => setHienGiong((v) => !v)}>
                {hienGiong ? 'Ẩn' : 'Xem'} {giong.length} trường giống nhau
              </Button>
            )}

            <div className="flex flex-wrap items-center gap-3 border-none border-current">
              <Button onClick={() => setHoi(true)} disabled={busy}>
                {busy ? 'Đang xử lý…' : `Gộp vào "${giu.full_name}"`}
              </Button>
              <Button variant="secondary" onClick={khongTrung} disabled={busy}>Không phải trùng</Button>
              <span className="text-sm text-muted-foreground">Nhân viên bấm sẽ chờ quản trị duyệt.</span>
            </div>

          <ConfirmDialog
            open={hoi}
            onOpenChange={setHoi}
            pha
            color="danger"
            icon={<GitMerge />}
            tieuDe={`Gộp “${gop.full_name}” vào “${giu.full_name}”?`}
            moTa={`Hồ sơ “${gop.full_name}” bị ẩn, không tách lại được. Sẽ xảy ra:`}
            hauQua={[
              `Chuyển sang hồ sơ giữ: ${gop.so_may} máy, ${gop.so_ticket} ticket, ${gop.so_plan} lịch bảo trì, ${gop.so_lien_he} liên hệ.`,
              ...giuThem,
              ...(mat.length ? [`${mat.join(', ')}: giá trị bên không chọn chỉ còn trên hồ sơ bị ẩn.`] : []),
            ]}
            nutXacNhan="Gộp khách"
            goDeXacNhan={gop.customer_code || gop.full_name}
            // Không có mã → gõ tên: tên tiếng Việt khó gõ đúng hoa/thường nên bỏ phân biệt.
            phanBietHoa={!!gop.customer_code}
            onXacNhan={chotGop}
          />
          </>
        )
      })()}

      {err && <Alert color="danger"><AlertDescription>{err}</AlertDescription></Alert>}
      {msg && <Alert color="success"><AlertDescription>{msg}</AlertDescription></Alert>}
    </div>
  )
}
