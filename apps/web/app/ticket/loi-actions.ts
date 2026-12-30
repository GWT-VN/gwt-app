'use server'

import { revalidatePath } from 'next/cache'
import * as XLSX from 'xlsx'
import { dataClient, mdClient } from '@/lib/nen-tang/db'
import { docHetTruyVan, docHetView } from '@/lib/nen-tang/doc-het'
import { chanMd, cskhDb, cskhNguon } from '@/lib/cskh/nguon'
import { bangCskh, cotCskh, dongCskh } from '@/lib/cskh/bang'
import { doiMayMd, suaTicketDb } from '@/lib/cskh/ticket'
import { requireStaff, layNhanVien } from '@/lib/nen-tang/phien'
import { coQuyen, doQuyen } from '@/lib/nen-tang/kiem-quyen'
import { KHONG_DU_QUYEN } from '@/lib/nen-tang/nhan-su-luat'
import { ghiAudit } from '@/lib/nen-tang/nhat-ky'
import { boDau } from '@/bang/timkiem'
import { kiemDangSerial } from '@/lib/loi/serial'
import { serialBoSungChoTicket } from '@/lib/loi/ticketKhongSerial'
import { CHUA_PHAN_LOAI } from '@/lib/loi/dongMay'
import { DONG_MAY_CHI_XEM_MD } from '@/lib/loi/dongMayTicket'
import { loiHopVoiMay } from '@/app/ticket/_danh-sach/truong-f'
import { demDoiTrangThai, docDanhMuc, docGanTicket } from '@/lib/loi/danhMucNhap'
import { maDeXuat, timTrungTen } from '@/lib/loi/deXuat'
import { lamSachNhom, lyDoChanBo, MAU_KHONG_KHOP, type NhomInput } from '@/lib/loi/nhomLoi'
import type { DongCa, MauSo } from '@/lib/loi/tanSuat'
import type { DongMay, DongMayInput, KetQuaTraSerial, KhachVaMay, LoiDanhMuc, TrangThaiLoi } from '@/lib/loi/kieu'

import { chuanBiDong, giaiSerial, KHONG_DUNG_DUOC, loiDungDuoc, themDongQuaRpc, type KQ } from '@/lib/loi/ganDongMayServer'
import {
  chuanMaLoi, GIOI_HAN, laTrangThaiDong, laTrangThaiLoi, laUuid, lamSachLoi, maTicketHopLe, MA_LOI, nDong, thongBaoLoiDb,
} from '@/lib/loi/kiemDauVao'

const COT_DONG = 'id, ticket_code, thu_tu, serial, source_serial, internal_code, loi_code, mo_ta, huong_xu_ly, huong_xu_ly_nguon, trang_thai, nguon, created_at, loi_danh_muc(ten)'
type DongDb = Omit<DongMay, 'loi_ten'> & { loi_danh_muc: { ten: string } | null }
const raDong = (r: DongDb): DongMay => {
  const { loi_danh_muc, ...x } = r
  return { ...x, loi_ten: loi_danh_muc?.ten ?? null }
}
// MD (CSKH_NGUON=md): lần lỗi + danh mục ở customer_care — đổi về đúng khuôn DongMay / LoiDanhMuc của app.
const COT_LAN_MD = 'id, ticket_code, report_no, serial, source_serial, internal_code, issue_code, customer_said, handling, handling_source, status, created_at, issue_codes(name)'
type LanMdDb = {
  id: string; ticket_code: string; report_no: number; serial: string | null; source_serial: string | null; internal_code: string | null
  issue_code: string; customer_said: string | null; handling: string | null; handling_source: DongMay['huong_xu_ly_nguon']
  status: 'cho_xu_ly' | 'dang_xu_ly' | 'da_xu_ly' | 'khong_loi'; created_at: string; issue_codes: { name: string } | null
}
const dongTuLanMd = (r: LanMdDb): DongMay => ({
  id: r.id, ticket_code: r.ticket_code, thu_tu: r.report_no, serial: r.serial, source_serial: r.source_serial, internal_code: r.internal_code,
  loi_code: r.issue_code, loi_ten: r.issue_codes?.name ?? null, mo_ta: r.customer_said, huong_xu_ly: r.handling,
  huong_xu_ly_nguon: r.handling_source,
  trang_thai: r.status, nguon: 'app', created_at: r.created_at,
})
type MaLoiMd = {
  code: string; group_code: string | null; name: string; aliases: string[] | null; model_patterns: string[] | null; signs: string | null
  handling: string | null; source: string | null; status: LoiDanhMuc['trang_thai']; approved_by: string | null; approved_at: string | null; sort_order: number | null
}
const NGUON_TU_DONG = ['tu_dong', 'backfill']
const LOI_ID = 'Mã dòng máy không hợp lệ.'
const NHAP_TAT_MD = 'Đang dùng Masterdata: nhập Sheet và phân loại lại hàng loạt tạm tắt. Sửa từng mã ở bảng này.'

/** Quyền cấu hình danh mục (QUANLY). Gọi SAU requireStaff(), TRƯỚC mọi truy cập DB. */
async function quanLyDanhMuc(): Promise<boolean> {
  return coQuyen('cs.nhom_loi.cau_hinh', 'QUANLY')
}

function lamMoi(code?: string, danhMuc = false) {
  if (code) revalidatePath(`/ticket/${code}`)
  revalidatePath('/ticket')
  if (danhMuc) revalidatePath('/danh-muc-loi')
}

// ───────────────────────── Danh mục lỗi ─────────────────────────

/**
 * `chiSt` = đọc ST kể cả khi CSKH_NGUON=md — chỉ cho màn còn ghép với dữ liệu ST (Tổng quan).
 */
export async function danhMucLoi(chiDaDuyet = false, chiSt = false): Promise<LoiDanhMuc[]> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  if (cskhNguon() === 'md' && chiSt !== true) {
    // MD: customer_care.issue_codes (FK của issue_reports.issue_code) đổi sang khuôn LoiDanhMuc.
    let m = mdClient().schema('customer_care').from('issue_codes').select('*').order('sort_order').order('code')
    if (chiDaDuyet) m = m.eq('status', 'da_duyet')
    const { data, error } = await m
    if (error) throw new Error(thongBaoLoiDb(error, 'danhMucLoi'))
    return ((data ?? []) as MaLoiMd[]).map((r) => ({
      code: r.code, nhom: r.group_code, ten: r.name, aliases: r.aliases ?? [], ma_may: r.model_patterns ?? [], dau_hieu: r.signs,
      huong_xu_ly: r.handling, nguon: r.source, trang_thai: r.status, duyet_boi: r.approved_by, duyet_luc: r.approved_at, thu_tu: r.sort_order ?? 0,
    }))
  }
  let q = dataClient().from('loi_danh_muc').select('*').order('thu_tu').order('code')
  if (chiDaDuyet) q = q.eq('trang_thai', 'da_duyet')
  const { data, error } = await q
  if (error) throw new Error(thongBaoLoiDb(error, 'danhMucLoi'))
  return (data ?? []) as LoiDanhMuc[]
}

export async function luuLoi(input: Omit<LoiDanhMuc, 'duyet_boi' | 'duyet_luc'>): Promise<KQ> {
  await requireStaff()
  if (!(await quanLyDanhMuc())) return { ok: false, error: KHONG_DU_QUYEN }
  const sach = lamSachLoi((input ?? {}) as Record<string, unknown>)
  if (!sach.ok) return sach
  const row = sach.row
  if (row.code === CHUA_PHAN_LOAI) return { ok: false, error: 'CHUA_PHAN_LOAI là mã hệ thống.' }
  if (row.nhom) {
    const { data } = await cskhDb().from('issue_group').select('code').eq('code', row.nhom).maybeSingle()
    if (!data) return { ok: false, error: 'Nhóm lỗi không tồn tại.' }
  }
  const nv = await layNhanVien()
  const duyet = row.trang_thai === 'da_duyet'
  const { error } = await bangCskh('loi_danh_muc').upsert(
    dongCskh('loi_danh_muc', { ...row, duyet_boi: duyet ? nv?.email ?? null : null, duyet_luc: duyet ? new Date().toISOString() : null }),
    { onConflict: 'code' },
  )
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'luuLoi') }
  await ghiAudit('luu_loi_danh_muc', `loi:${row.code}`, { trang_thai: row.trang_thai })
  lamMoi(undefined, true)
  return { ok: true }
}

/**
 * CSKH đề xuất lỗi mới từ ô Lỗi của ticket (CEO 27/11, phương án A): vào danh mục ở trạng thái CHỜ DUYỆT, áp cho đúng mã
 * máy; QUANLY duyệt / gộp / ngừng ở /danh-muc-loi. Tên trùng (bỏ dấu, lỗi chưa ngừng) → trả lỗi có sẵn, không tạo thêm.
 * Quyền: người sửa được ticket (`cs.ticket.tao_sua`) — KHÔNG cần quyền cấu hình danh mục.
 */
export async function deXuatLoi(ten: string, internalCode: string | null): Promise<KQ<{ code: string; ten: string; moi: boolean }>> {
  await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  const t = typeof ten === 'string' ? ten.trim().replace(/\s+/g, ' ') : ''
  if (t.length < 3 || t.length > GIOI_HAN.ten) return { ok: false, error: `Tên lỗi 3–${GIOI_HAN.ten} ký tự.` }
  const may = typeof internalCode === 'string' && internalCode.trim() ? internalCode.trim() : null
  const { data, error } = await bangCskh('loi_danh_muc').select(cotCskh('loi_danh_muc', 'code, ten, trang_thai'))
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'deXuatLoi') }
  const ds = (data ?? []) as unknown as { code: string; ten: string; trang_thai: string }[]
  const trung = timTrungTen(t, ds)
  if (trung) return { ok: true, code: trung.code, ten: trung.ten, moi: false }
  const sach = lamSachLoi({ code: maDeXuat(t, ds.map((d) => d.code)), ten: t, trang_thai: 'cho_duyet', ma_may: may ? [may] : [], nguon: 'cs_de_xuat' })
  if (!sach.ok) return sach
  const { error: e2 } = await bangCskh('loi_danh_muc').insert(dongCskh('loi_danh_muc', { ...sach.row, duyet_boi: null, duyet_luc: null }))
  if (e2) return { ok: false, error: thongBaoLoiDb(e2, 'deXuatLoi') }
  await ghiAudit('de_xuat_loi', `loi:${sach.row.code}`, { ten: t, ma_may: sach.row.ma_may })
  lamMoi(undefined, true)
  return { ok: true, code: sach.row.code, ten: t, moi: true }
}

export async function datTrangThaiLoi(code: string, trang_thai: TrangThaiLoi): Promise<KQ> {
  await requireStaff()
  if (!(await quanLyDanhMuc())) return { ok: false, error: KHONG_DU_QUYEN }
  const ma = chuanMaLoi(code)
  if (!MA_LOI.test(ma)) return { ok: false, error: 'Mã lỗi sai dạng.' }
  if (!laTrangThaiLoi(trang_thai)) return { ok: false, error: 'Trạng thái không hợp lệ.' }
  if (ma === CHUA_PHAN_LOAI) return { ok: false, error: 'CHUA_PHAN_LOAI là mã hệ thống, không đổi trạng thái.' }
  const nv = await layNhanVien()
  const duyet = trang_thai === 'da_duyet'
  const { data, error } = await bangCskh('loi_danh_muc').update(dongCskh('loi_danh_muc', {
    trang_thai, duyet_boi: duyet ? nv?.email ?? null : null, duyet_luc: duyet ? new Date().toISOString() : null,
  })).eq('code', ma).select('code')
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'datTrangThaiLoi') }
  if (!nDong(data)) return { ok: false, error: 'Không thấy mã lỗi.' }
  await ghiAudit('dat_trang_thai_loi', `loi:${ma}`, { trang_thai })
  lamMoi(undefined, true)
  return { ok: true }
}

// ───────────────────────── Nhóm lỗi lớn (issue_group) ─────────────────────────
// Yêu cầu CSKH 03/12/2026: trưởng CS (vai cs_manager, quyền cs.nhom_loi.cau_hinh) tự thêm / sửa / ngừng / xoá nhóm,
// không phải nhờ IT. Báo cáo lỗi đọc nhóm đang dùng từ bảng này (trước là 4 nhóm ghi cứng trong code).
// v2: nhóm vẫn đọc ở ST (nhomLoiChon) nên sửa ở app cũ là v2 thấy ngay; ghi bị chặn khi CSKH_NGUON=md vì issue_group của MD chưa có
// cột đang dùng. Màn quản lý ở v2 dựng cùng lúc với bảng đó.

export type NhomLoiQuanLy = {
  code: string; ten: string; mo_ta: string | null; thu_tu: number; dang_dung: boolean
  so_ma_loi: number; so_gan_tay: number
}

/** Mọi nhóm (cả đang ngừng) + số mã lỗi / ticket gán tay đang trỏ tới — cho khối quản lý ở Danh mục lỗi. */
export async function danhSachNhomLoi(): Promise<NhomLoiQuanLy[]> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  const db = dataClient()
  const [nhom, loi, gan] = await Promise.all([
    db.from('issue_group').select('code, ten, mo_ta, thu_tu, dang_dung').order('thu_tu').order('code'),
    db.from('loi_danh_muc').select('nhom').not('nhom', 'is', null),
    db.from('issue_override').select('group_code').eq('gan', true),
  ])
  for (const r of [nhom, loi, gan]) if (r.error) throw new Error(thongBaoLoiDb(r.error, 'danhSachNhomLoi'))
  const dem = (ds: string[]) => ds.reduce<Record<string, number>>((m, k) => ({ ...m, [k]: (m[k] ?? 0) + 1 }), {})
  const soLoi = dem(((loi.data ?? []) as { nhom: string }[]).map((x) => x.nhom))
  const soGan = dem(((gan.data ?? []) as { group_code: string }[]).map((x) => x.group_code))
  return ((nhom.data ?? []) as Omit<NhomLoiQuanLy, 'so_ma_loi' | 'so_gan_tay'>[])
    .map((n) => ({ ...n, so_ma_loi: soLoi[n.code] ?? 0, so_gan_tay: soGan[n.code] ?? 0 }))
}

function lamMoiNhom() {
  lamMoi(undefined, true)
  revalidatePath('/bao-cao-loi')
}

/** Thêm (moi=true, mã sinh từ tên) hoặc sửa tên / mô tả / thứ tự (giữ mã). */
export async function luuNhomLoi(input: NhomInput, moi: boolean): Promise<KQ<{ code: string }>> {
  await requireStaff()
  if (!(await quanLyDanhMuc())) return { ok: false, error: KHONG_DU_QUYEN }
  const khoa = chanMd('sửa nhóm lỗi'); if (khoa) return khoa
  const sach = lamSachNhom({ ...(input ?? { ten: '' }), code: moi ? null : input?.code })
  if (!sach.ok) return sach
  const { code, ten, mo_ta, thu_tu } = sach.row
  const db = dataClient()
  if (moi) {
    // Cột của cách nhận diện cũ (regex) bắt buộc: mức độ thường, không báo hãng, mẫu không khớp gì (xem MAU_KHONG_KHOP).
    const { error } = await db.from('issue_group').insert({
      code, ten, mo_ta, thu_tu, dang_dung: true, muc_do: 'thuong', bao_hang: false, mau_mo_ta: MAU_KHONG_KHOP,
    })
    if (error?.code === '23505') return { ok: false, error: `Đã có nhóm mã ${code} (có thể đang ngừng dùng) — đặt tên khác, hoặc bật lại nhóm đó.` }
    if (error) return { ok: false, error: thongBaoLoiDb(error, 'luuNhomLoi') }
    await ghiAudit('tao_nhom_loi', `nhom:${code}`, { ten })
  } else {
    const { data, error } = await db.from('issue_group')
      .update({ ten, mo_ta, thu_tu, updated_at: new Date().toISOString() }).eq('code', code).select('code')
    if (error) return { ok: false, error: thongBaoLoiDb(error, 'luuNhomLoi') }
    if (!nDong(data)) return { ok: false, error: 'Không thấy nhóm để sửa.' }
    await ghiAudit('sua_nhom_loi', `nhom:${code}`, { ten })
  }
  lamMoiNhom()
  return { ok: true, code }
}

/** Đếm thứ còn trỏ tới nhóm rồi trả lý do chặn (null = được). Gọi SAU khi đã qua rào quyền. */
async function lyDoChanNhom(db: ReturnType<typeof dataClient>, code: string): Promise<string | null> {
  const [loi, gan] = await Promise.all([
    db.from('loi_danh_muc').select('code', { count: 'exact', head: true }).eq('nhom', code),
    db.from('issue_override').select('ticket_code', { count: 'exact', head: true }).eq('group_code', code).eq('gan', true),
  ])
  if (loi.error || gan.error) return thongBaoLoiDb((loi.error ?? gan.error)!, 'lyDoChanNhom')
  // ponytail: đếm rồi mới ghi, không khoá — hai người cùng thao tác trong tích tắc thì FK (SET NULL) vẫn giữ dữ liệu khỏi gãy.
  return lyDoChanBo(code, loi.count ?? 0, gan.count ?? 0)
}

/** Ngừng dùng (ẩn khỏi ô chọn + báo cáo, giữ lịch sử) / dùng lại. Ngừng bị chặn khi còn mã lỗi thuộc nhóm. */
export async function datDangDungNhomLoi(code: string, dangDung: boolean): Promise<KQ> {
  await requireStaff()
  if (!(await quanLyDanhMuc())) return { ok: false, error: KHONG_DU_QUYEN }
  const khoa = chanMd('sửa nhóm lỗi'); if (khoa) return khoa
  const ma = String(code ?? '')
  const db = dataClient()
  if (!dangDung) {
    const chan = await lyDoChanNhom(db, ma)
    if (chan) return { ok: false, error: chan }
  }
  const { data, error } = await db.from('issue_group')
    .update({ dang_dung: dangDung, updated_at: new Date().toISOString() }).eq('code', ma).select('code')
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'datDangDungNhomLoi') }
  if (!nDong(data)) return { ok: false, error: 'Không thấy nhóm.' }
  await ghiAudit(dangDung ? 'dung_lai_nhom_loi' : 'ngung_nhom_loi', `nhom:${ma}`)
  lamMoiNhom()
  return { ok: true }
}

/** Xoá hẳn — chỉ khi không còn mã lỗi / ticket gán tay nào trỏ tới (CSKH chốt 03/12: bắt chuyển trước). */
export async function xoaNhomLoiDanhMuc(code: string): Promise<KQ> {
  await requireStaff()
  if (!(await quanLyDanhMuc())) return { ok: false, error: KHONG_DU_QUYEN }
  const khoa = chanMd('sửa nhóm lỗi'); if (khoa) return khoa
  const ma = String(code ?? '')
  const db = dataClient()
  const chan = await lyDoChanNhom(db, ma)
  if (chan) return { ok: false, error: chan }
  const { data, error } = await db.from('issue_group').delete().eq('code', ma).select('code')
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'xoaNhomLoiDanhMuc') }
  if (!nDong(data)) return { ok: false, error: 'Không thấy nhóm.' }
  await ghiAudit('xoa_nhom_loi', `nhom:${ma}`)
  lamMoiNhom()
  return { ok: true }
}

// ───────────────────────── Nhập từ Sheet ─────────────────────────

type Phan = { rowsLoi: Record<string, unknown>[]; rowsGan: Record<string, unknown>[] | null }

async function docFile(fd: FormData): Promise<KQ<Phan>> {
  const f = fd.get('file')
  if (!(f instanceof File) || f.size === 0) return { ok: false, error: 'Chưa chọn file .xlsx hoặc .csv.' }
  if (!/\.(xlsx|csv)$/i.test(f.name)) return { ok: false, error: 'Chỉ nhận file .xlsx hoặc .csv.' }
  if (f.size > GIOI_HAN.byteFile) return { ok: false, error: 'File quá lớn (tối đa 5 MB).' }
  let wb: XLSX.WorkBook
  try {
    wb = XLSX.read(Buffer.from(await f.arrayBuffer()), { type: 'buffer', codepage: 65001 })
  } catch {
    return { ok: false, error: 'Không đọc được file.' }
  }
  const rows = (ws: XLSX.WorkSheet | undefined) => (ws ? XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' }) : null)
  const rowsLoi = rows(wb.Sheets['Danh mục lỗi'] ?? wb.Sheets[wb.SheetNames[0]])
  if (!rowsLoi) return { ok: false, error: 'File không có sheet nào.' }
  const rowsGan = rows(wb.Sheets['Gán ticket'])
  if (rowsLoi.length > GIOI_HAN.soHangSheet || (rowsGan?.length ?? 0) > GIOI_HAN.soHangSheet)
    return { ok: false, error: `Mỗi sheet tối đa ${GIOI_HAN.soHangSheet} dòng.` }
  return { ok: true, rowsLoi, rowsGan }
}

async function phanTichFile(db: ReturnType<typeof dataClient>, p: Phan) {
  const { data: nhom } = await db.from('issue_group').select('code')
  const nhomHopLe = new Set(((nhom ?? []) as { code: string }[]).map((x) => x.code))
  const danhMuc = docDanhMuc(p.rowsLoi, nhomHopLe)
  const { data: coSan } = await db.from('loi_danh_muc').select('code, trang_thai')
  const trangThaiCoSan = new Map(((coSan ?? []) as { code: string; trang_thai: TrangThaiLoi }[]).map((x) => [x.code, x.trang_thai]))
  const maHopLe = new Set<string>(trangThaiCoSan.keys())
  for (const l of danhMuc.hopLe) maHopLe.add(l.code)
  const ganTicket = p.rowsGan ? docGanTicket(p.rowsGan, maHopLe) : { hopLe: [], loi: [] }
  return { danhMuc, ganTicket, soDoiTrangThai: demDoiTrangThai(danhMuc.hopLe, trangThaiCoSan) }
}

const gomLoi = (...ds: { dong: number; loi: string }[][]) =>
  ds.flat().slice(0, 10).map((l) => `Dòng ${l.dong}: ${l.loi}`).join('\n')

export async function xemTruocNhapDanhMuc(fd: FormData): Promise<
  | { ok: true; danhMuc: ReturnType<typeof docDanhMuc>; ganTicket: ReturnType<typeof docGanTicket>; soDongSeDoi: number; soDoiTrangThai: number }
  | { ok: false; error: string }
> {
  await requireStaff()
  if (!(await quanLyDanhMuc())) return { ok: false, error: KHONG_DU_QUYEN }
  if (cskhNguon() === 'md') return { ok: false, error: NHAP_TAT_MD }
  const f = await docFile(fd)
  if (!f.ok) return f
  const db = dataClient()
  const { danhMuc, ganTicket, soDoiTrangThai } = await phanTichFile(db, f)
  // Dry-run: đếm dòng tự động/backfill CHƯA bị CS sửa sẽ bị ghi đè.
  let soDongSeDoi = 0
  const codes = [...new Set(ganTicket.hopLe.map((g) => g.ticket_code))]
  for (let i = 0; i < codes.length; i += 200) {
    const { count } = await db.from('ticket_may').select('id', { count: 'exact', head: true })
      .in('ticket_code', codes.slice(i, i + 200)).in('nguon', NGUON_TU_DONG).eq('cs_sua', false)
    soDongSeDoi += count ?? 0
  }
  return { ok: true, danhMuc, ganTicket, soDongSeDoi, soDoiTrangThai }
}

export async function nhapDanhMuc(fd: FormData): Promise<KQ<{ so_loi: number; so_gan: number }>> {
  await requireStaff()
  if (!(await quanLyDanhMuc())) return { ok: false, error: KHONG_DU_QUYEN }
  if (cskhNguon() === 'md') return { ok: false, error: NHAP_TAT_MD }
  const f = await docFile(fd)
  if (!f.ok) return f
  const db = dataClient()
  const { danhMuc, ganTicket } = await phanTichFile(db, f)
  if (danhMuc.loi.length || ganTicket.loi.length) return { ok: false, error: gomLoi(danhMuc.loi, ganTicket.loi) }
  const nv = await layNhanVien()
  // Một giao dịch: upsert danh mục + gán lỗi cho dòng tu_dong/backfill chưa cs_sua + audit old→new.
  const { data, error } = await db.rpc('cs_nhap_danh_muc_loi', {
    p_loi: danhMuc.hopLe, p_gan: ganTicket.hopLe, p_nguoi: nv?.email ?? null, p_nguoi_id: nv?.id ?? null,
  })
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'cs_nhap_danh_muc_loi') }
  const r = (data ?? {}) as { so_loi?: number; so_gan?: number }
  lamMoi(undefined, true)
  return { ok: true, so_loi: r.so_loi ?? 0, so_gan: r.so_gan ?? 0 }
}

export async function phanLoaiLai(chayThu: boolean): Promise<{ ok: true; baoCao: Record<string, unknown> } | { ok: false; error: string }> {
  await requireStaff()
  if (!(await quanLyDanhMuc())) return { ok: false, error: KHONG_DU_QUYEN }
  if (cskhNguon() === 'md') return { ok: false, error: NHAP_TAT_MD }
  const thu = chayThu !== false // mặc định an toàn: chạy thử
  // cs_ticket_may_backfill chỉ service_role gọi được — dataClient() chính là client đó.
  const { data, error } = await dataClient().rpc('cs_ticket_may_backfill', { p_chay_thu: thu })
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'cs_ticket_may_backfill') }
  if (!thu) {
    await ghiAudit('phan_loai_lai_ticket_may', 'ticket_may', { ket_qua: data })
    lamMoi(undefined, true)
  }
  return { ok: true, baoCao: (data ?? {}) as Record<string, unknown> }
}

// ───────────────────────── Dòng máy ─────────────────────────

export async function dongMayTheoTickets(codes: string[]): Promise<Record<string, DongMay[]>> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  if (!Array.isArray(codes) || codes.length > GIOI_HAN.soMaTicket) throw new Error('Quá nhiều ticket trong một lần tra.')
  const ds = codes.filter(maTicketHopLe)
  if (!ds.length) return {}
  if (cskhNguon() === 'md') {
    // MD: mỗi lần lỗi (customer_care.issue_reports) = một dòng máy, cùng khuôn DongMay (thu_tu = report_no).
    const { data, error } = await mdClient().schema('customer_care').from('issue_reports').select(COT_LAN_MD)
      .in('ticket_code', ds).order('ticket_code').order('report_no')
    if (error) throw new Error(thongBaoLoiDb(error, 'dongMayTheoTickets'))
    const ra: Record<string, DongMay[]> = {}
    for (const r of (data ?? []) as unknown as LanMdDb[]) (ra[r.ticket_code] ??= []).push(dongTuLanMd(r))
    return ra
  }
  const { data, error } = await dataClient().from('ticket_may').select(COT_DONG)
    .in('ticket_code', ds).order('ticket_code').order('thu_tu')
  if (error) throw new Error(thongBaoLoiDb(error, 'dongMayTheoTickets'))
  const ra: Record<string, DongMay[]> = {}
  for (const r of (data ?? []) as unknown as DongDb[]) (ra[r.ticket_code] ??= []).push(raDong(r))
  return ra
}

export async function ticketCodesTheoLoi(loiCode: string): Promise<string[]> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  const ma = chuanMaLoi(loiCode)
  if (!MA_LOI.test(ma)) return []
  const { data, error } = await dataClient().from('ticket_may').select('ticket_code').eq('loi_code', ma)
  if (error) throw new Error(thongBaoLoiDb(error, 'ticketCodesTheoLoi'))
  return [...new Set(((data ?? []) as { ticket_code: string }[]).map((r) => r.ticket_code))]
}

export async function themDongMay(code: string, input: DongMayInput): Promise<KQ<{ id: string }>> {
  await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (cskhNguon() === 'md') return { ok: false, error: DONG_MAY_CHI_XEM_MD }
  if (!maTicketHopLe(code)) return { ok: false, error: 'Mã ticket không hợp lệ.' }
  const d = input ?? {}
  if (d.loi_code != null && !MA_LOI.test(chuanMaLoi(d.loi_code))) return { ok: false, error: KHONG_DUNG_DUOC }
  if (d.mo_ta != null && (typeof d.mo_ta !== 'string' || d.mo_ta.length > GIOI_HAN.text)) return { ok: false, error: 'Mô tả quá dài.' }
  if (d.trang_thai != null && !laTrangThaiDong(d.trang_thai)) return { ok: false, error: 'Trạng thái không hợp lệ.' }
  const db = dataClient()
  const c = await chuanBiDong(db, d)
  if (!c.ok) return c
  const nv = await layNhanVien()
  const r = await themDongQuaRpc(db, code, c, nv?.email ?? null)
  if (r.ok) lamMoi(code)
  return r
}

export async function suaDongMay(id: string, patch: DongMayInput & { huong_xu_ly?: string }): Promise<KQ> {
  await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (!laUuid(id)) return { ok: false, error: LOI_ID }
  const p = patch ?? {}
  if (p.mo_ta != null && (typeof p.mo_ta !== 'string' || p.mo_ta.length > GIOI_HAN.text)) return { ok: false, error: 'Mô tả quá dài.' }
  if (p.huong_xu_ly != null && (typeof p.huong_xu_ly !== 'string' || p.huong_xu_ly.length > GIOI_HAN.text)) return { ok: false, error: 'Hướng xử lý quá dài.' }
  if (p.trang_thai !== undefined && !laTrangThaiDong(p.trang_thai)) return { ok: false, error: 'Trạng thái không hợp lệ.' }
  if (p.serial != null && (typeof p.serial !== 'string' || p.serial.length > GIOI_HAN.serialRaw)) return { ok: false, error: 'Serial không hợp lệ.' }
  if (p.loi_code !== undefined && !MA_LOI.test(chuanMaLoi(p.loi_code))) return { ok: false, error: KHONG_DUNG_DUOC }
  const db = dataClient()
  const { data: d } = await bangCskh('ticket_may').select('id, ticket_code').eq('id', id).maybeSingle()
  if (!d) return { ok: false, error: 'Không thấy dòng máy.' }
  const code = (d as { ticket_code: string }).ticket_code
  // cs_sua = true: CS đã sửa → trigger/Sheet không ghi đè nữa. nguon giữ nguyên.
  const up: Record<string, unknown> = cskhNguon() === 'md' ? {} : { cs_sua: true }
  if (p.loi_code !== undefined) {
    const ma = chuanMaLoi(p.loi_code)
    if (!(await loiDungDuoc(db, ma))) return { ok: false, error: KHONG_DUNG_DUOC }
    up.loi_code = ma
  }
  if (p.serial !== undefined) {
    const sr = await giaiSerial(db, p.serial ?? '')
    if (!sr.ok) return sr
    Object.assign(up, { serial: sr.serial, source_serial: sr.source_serial, internal_code: sr.internal_code })
  }
  if (p.mo_ta !== undefined) up.mo_ta = p.mo_ta
  if (p.trang_thai !== undefined) up.trang_thai = p.trang_thai
  if (p.huong_xu_ly !== undefined) {
    up.huong_xu_ly = p.huong_xu_ly.trim() || null
    up.huong_xu_ly_nguon = p.huong_xu_ly.trim() ? 'cs' : null
  }
  if (!Object.keys(up).length) return { ok: false, error: 'Không có gì để lưu.' }
  const { data: kq, error } = await bangCskh('ticket_may').update(dongCskh('ticket_may', up)).eq('id', id).select('id')
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'suaDongMay') }
  if (!nDong(kq)) return { ok: false, error: 'Không thấy dòng máy.' }
  // Ticket tạo khi chưa có serial: serial điền ở dòng máy thì ghi luôn lên ticket (Máy / Bảo hành hiện đúng).
  if (p.serial !== undefined && (up.serial || up.source_serial)) {
    const { data: tk } = await cskhDb().from('tickets').select('serial, source_serial').eq('ticket_code', code).maybeSingle()
    const bs = tk ? serialBoSungChoTicket(tk as { serial: string | null; source_serial: string | null }, up as { serial: string | null; source_serial: string | null }) : null
    if (bs) {
      const { error: e2 } = await suaTicketDb(code, bs)
      if (e2) return { ok: false, error: thongBaoLoiDb(e2, 'suaDongMay.ticket') }
      await ghiAudit('bo_sung_serial_ticket', `ticket:${code}`, bs)
    }
  }
  lamMoi(code)
  return { ok: true }
}

/** Bảng chưa có trên DB này (DB local thiếu `ticket_may`…) — PostgREST PGRST205 / Postgres 42P01. */
const thieuBang = (e: { code?: string } | null) => e?.code === 'PGRST205' || e?.code === '42P01'

export type MayKhach = {
  serial: string; internal_code: string | null; product_name: string | null; customer_id: string
  warranty_activated: boolean | null; warranty_full_end: string | null
}

/**
 * Máy đã lắp của nhiều khách (pop chọn ô Máy ở danh sách ticket F) — MỘT truy vấn cho cả trang.
 */
export async function mayCuaCacKhach(ids: string[]): Promise<Record<string, MayKhach[]>> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  if (!Array.isArray(ids) || ids.length > GIOI_HAN.soMaTicket) throw new Error('Quá nhiều khách trong một lần tra.')
  const ds = [...new Set(ids.filter(laUuid))]
  if (!ds.length) return {}
  const { data, error } = await cskhDb().from('v_installed_base')
    .select('serial, internal_code, product_name, customer_id, warranty_activated, warranty_full_end')
    .in('customer_id', ds).order('install_date', { ascending: false, nullsFirst: false })
  if (error) throw new Error(thongBaoLoiDb(error, 'mayCuaCacKhach'))
  const ra: Record<string, MayKhach[]> = {}
  for (const m of (data ?? []) as MayKhach[]) (ra[m.customer_id] ??= []).push(m)
  return ra
}

/**
 * Đổi máy của ticket (ô Máy danh sách F — CEO 26/11 "Cho sửa Máy"). Máy phải thuộc đúng khách của ticket. Ghi serial
 * của ticket (cột v_tickets đọc ra tên máy / bảo hành) + dòng máy đầu (`ticket_may`, không có dòng thì không tạo). Lỗi
 * hiện tại của dòng không dùng được cho máy mới (`loi_danh_muc.ma_may`, như DB) → về CHUA_PHAN_LOAI cùng lần ghi.
 * Dòng máy ghi lỗi → trả serial ticket về cũ. DB chưa có bảng `ticket_may` → chỉ đổi ticket.
 * ponytail: hai lệnh update (không giao dịch); cần nguyên tử tuyệt đối thì gộp vào một RPC.
 */
export async function doiMayTicket(code: string, serial: string): Promise<KQ<{ loiVeChuaPhanLoai: boolean }>> {
  await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (!maTicketHopLe(code)) return { ok: false, error: 'Mã ticket không hợp lệ.' }
  const sr = typeof serial === 'string' ? serial.trim() : ''
  if (!sr || sr.length > GIOI_HAN.serialRaw) return { ok: false, error: 'Serial không hợp lệ.' }
  if (cskhNguon() === 'md') {
    const { ve, error } = await doiMayMd(code, sr)
    if (error) return { ok: false, error: thongBaoLoiDb(error, 'doiMayTicket.md') }
    await ghiAudit('doi_may_ticket', `ticket:${code}`, { serial_moi: sr, loi_ve_chua_phan_loai: ve, nguon: 'md' })
    lamMoi(code)
    return { ok: true, loiVeChuaPhanLoai: ve }
  }
  const db = dataClient()
  const { data: t, error: e0 } = await db.from('v_tickets').select('customer_id, serial, source_serial').eq('ticket_code', code).maybeSingle()
  if (e0) return { ok: false, error: thongBaoLoiDb(e0, 'doiMayTicket.ticket') }
  if (!t) return { ok: false, error: 'Không thấy ticket.' }
  const tk = t as { customer_id: string | null; serial: string | null; source_serial: string | null }
  if (!tk.customer_id) return { ok: false, error: 'Ticket chưa gắn khách — gắn khách trước.' }
  const { data: m, error: e1 } = await db.from('installed_base').select('serial, internal_code, customer_id').eq('serial', sr).maybeSingle()
  if (e1) return { ok: false, error: thongBaoLoiDb(e1, 'doiMayTicket.may') }
  const may = m as { serial: string; internal_code: string | null; customer_id: string | null } | null
  if (!may || may.customer_id !== tk.customer_id) return { ok: false, error: 'Máy này không thuộc khách của ticket.' }
  if (sr === tk.serial) return { ok: true, loiVeChuaPhanLoai: false }

  const { error: e2 } = await db.from('tickets').update({ serial: sr, source_serial: sr }).eq('ticket_code', code)
  if (e2) return { ok: false, error: thongBaoLoiDb(e2, 'doiMayTicket.capNhat') }
  const traVe = async (loi: string) => {
    await db.from('tickets').update({ serial: tk.serial, source_serial: tk.source_serial }).eq('ticket_code', code)
    return { ok: false as const, error: loi }
  }

  let loiVeChuaPhanLoai = false
  const { data: d, error: e3 } = await db.from('ticket_may').select('id, loi_code').eq('ticket_code', code).order('thu_tu').limit(1).maybeSingle()
  if (e3 && !thieuBang(e3)) return traVe(thongBaoLoiDb(e3, 'doiMayTicket.dong'))
  const dong = e3 ? null : (d as { id: string; loi_code: string } | null)
  if (dong) {
    const up: Record<string, unknown> = { serial: sr, source_serial: sr, internal_code: may.internal_code, cs_sua: true }
    if (dong.loi_code !== CHUA_PHAN_LOAI) {
      const { data: l } = await db.from('loi_danh_muc').select('code, ma_may').eq('code', dong.loi_code).maybeSingle()
      if (!loiHopVoiMay((l as { code: string; ma_may: string[] } | null) ?? { code: dong.loi_code }, may.internal_code)) {
        up.loi_code = CHUA_PHAN_LOAI
        loiVeChuaPhanLoai = true
      }
    }
    const { error: e4 } = await db.from('ticket_may').update(up).eq('id', dong.id)
    if (e4) return traVe(thongBaoLoiDb(e4, 'doiMayTicket.capNhatDong'))
  }
  await ghiAudit('doi_may_ticket', `ticket:${code}`, { serial_cu: tk.serial, serial_moi: sr, loi_ve_chua_phan_loai: loiVeChuaPhanLoai })
  lamMoi(code)
  return { ok: true, loiVeChuaPhanLoai }
}

export async function xoaDongMay(id: string): Promise<KQ> {
  await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (cskhNguon() === 'md') return { ok: false, error: DONG_MAY_CHI_XEM_MD }
  if (!laUuid(id)) return { ok: false, error: LOI_ID }
  const nv = await layNhanVien()
  // RPC khoá hàng ticket, đếm dòng, xoá và ghi audit trong một giao dịch.
  const { data, error } = await dataClient().rpc('cs_xoa_dong_may', { p_id: id, p_nguoi: nv?.email ?? null, p_nguoi_id: nv?.id ?? null })
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'cs_xoa_dong_may') }
  const r = data as { ok?: boolean; loi?: string; ticket_code?: string } | null
  if (!r?.ok) return { ok: false, error: r?.loi === 'dong_cuoi' ? 'Ticket phải còn ít nhất một dòng máy.' : 'Không thấy dòng máy.' }
  lamMoi(r.ticket_code)
  return { ok: true }
}

export async function xacNhanHuongXuLy(id: string, noiDung: string, tuDanhMuc: boolean): Promise<KQ> {
  await requireStaff()
  await doQuyen('cs.ticket.tao_sua')
  if (!laUuid(id)) return { ok: false, error: LOI_ID }
  const nd = typeof noiDung === 'string' ? noiDung.trim() : ''
  if (!nd) return { ok: false, error: 'Hướng xử lý không được trống.' }
  if (nd.length > GIOI_HAN.text) return { ok: false, error: 'Hướng xử lý quá dài.' }
  const { data, error } = await bangCskh('ticket_may')
    .update(dongCskh('ticket_may', {
      huong_xu_ly: nd, huong_xu_ly_nguon: tuDanhMuc ? 'danh_muc' : 'cs', ...(cskhNguon() === 'md' ? {} : { cs_sua: true }),
    }))
    .eq('id', id).select('ticket_code')
  if (error) return { ok: false, error: thongBaoLoiDb(error, 'xacNhanHuongXuLy') }
  if (!nDong(data)) return { ok: false, error: 'Không thấy dòng máy.' }
  const r = Array.isArray(data) ? data[0] : data
  lamMoi((r as { ticket_code: string }).ticket_code)
  return { ok: true } // KHÔNG đụng tickets.state
}

// ───────────────────────── Tra cứu ─────────────────────────

export async function traSerial(raw: string): Promise<KetQuaTraSerial> {
  await requireStaff()
  await doQuyen('cs.may.xem')
  const k = kiemDangSerial(typeof raw === 'string' ? raw : '')
  if (k.chuan.length > GIOI_HAN.serialRaw) return { loai: 'sai_dang', serial: k.chuan.slice(0, GIOI_HAN.serialRaw), loi: 'Serial quá dài.' }
  const { data: m } = await bangCskh('v_installed_base')
    .select('serial, internal_code, product_name, customer_id, customer_name, install_date, warranty_activated')
    .eq('serial', k.chuan).maybeSingle()
  if (m) return { loai: 'da_lap', ...(m as Omit<Extract<KetQuaTraSerial, { loai: 'da_lap' }>, 'loai'>) }
  const { data: s } = await bangCskh('v_serial_kho').select('serial, ma_noi_bo, ten_noi_bo, trang_thai').eq('serial', k.chuan).maybeSingle()
  if (s) {
    const r = s as { serial: string; ma_noi_bo: string | null; ten_noi_bo: string | null; trang_thai: string | null }
    return { loai: 'chua_kich_hoat', serial: r.serial, internal_code: r.ma_noi_bo, product_name: r.ten_noi_bo, trang_thai: r.trang_thai }
  }
  if (!k.hopLe) return { loai: 'sai_dang', serial: k.chuan, loi: k.loi ?? 'Chưa nhập serial.' }
  return { loai: 'khong_co', serial: k.chuan }
}

export async function traKhachVaMay(q: string): Promise<KhachVaMay[]> {
  await requireStaff()
  await doQuyen('cs.khach.xem')
  if (typeof q !== 'string' || q.length > GIOI_HAN.truyVan) return []
  const term = q.trim()
  if (term.length < 2) return []
  const cot = 'id, full_name, primary_phone'
  const so = term.replace(/\D/g, '')
  let khach: { id: string; full_name: string; primary_phone: string | null }[] = []
  if (/^[\d\s.+-]+$/.test(term) && so.length >= 6) {
    const cuoi9 = so.slice(-9)
    const [{ data: a }, { data: lh }] = await Promise.all([
      bangCskh('cs_customers').select(cot).neq('trang_thai', 'da_xoa').ilike('primary_phone', `%${cuoi9}`).limit(8),
      bangCskh('customer_contacts').select('customer_id').ilike('phone', `%${cuoi9}`).limit(20),
    ])
    khach = (a ?? []) as typeof khach
    const them = [...new Set(((lh ?? []) as { customer_id: string }[]).map((r) => r.customer_id))].filter((id) => !khach.some((k) => k.id === id))
    if (them.length && khach.length < 8) {
      const { data: b } = await bangCskh('cs_customers').select(cot).neq('trang_thai', 'da_xoa').in('id', them).limit(8 - khach.length)
      khach = khach.concat((b ?? []) as typeof khach)
    }
  } else {
    const safe = boDau(term).toLowerCase().replace(/[%_]/g, (c) => '\\' + c)
    const { data } = await bangCskh('cs_customers').select(cot).neq('trang_thai', 'da_xoa').ilike('ten_kd', `%${safe}%`).order('full_name').limit(8)
    khach = (data ?? []) as typeof khach
  }
  khach = khach.slice(0, 8)
  if (!khach.length) return []
  const { data: may } = await cskhDb().from('v_installed_base')
    .select('customer_id, serial, internal_code, product_name, install_date, warranty_activated')
    .in('customer_id', khach.map((k) => k.id))
  const theoKhach = new Map<string, KhachVaMay['may']>()
  for (const r of (may ?? []) as { customer_id: string; serial: string; internal_code: string | null; product_name: string | null; install_date: string | null; warranty_activated: boolean }[]) {
    const { customer_id, ...x } = r
    theoKhach.set(customer_id, [...(theoKhach.get(customer_id) ?? []), x])
  }
  return khach.map((k) => ({ ...k, may: theoKhach.get(k.id) ?? [] }))
}

// ───────────────────────── Báo cáo tần suất ─────────────────────────

export async function duLieuTanSuat(): Promise<{ ca: DongCa[]; ban: MauSo[]; nhap: MauSo[] }> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  const db = dataClient()
  const [ca, ban, nhap] = await Promise.all([
    docHetView(db, 'v_loi_ca', ['id']),
    docHetTruyVan<Record<string, unknown>>(bangCskh('v_loi_so_ban').select('*').order('internal_code').order('thang')),
    docHetView(db, 'v_loi_so_nhap', ['internal_code', 'thang']),
  ])
  return {
    ca: ca as unknown as DongCa[],
    ban: ban.map((r) => ({ internal_code: String(r.internal_code), thang: String(r.thang), so: Number(r.so_ban) || 0 })),
    nhap: nhap.map((r) => ({ internal_code: String(r.internal_code), thang: String(r.thang), so: Number(r.so_nhap) || 0 })),
  }
}

/** Số máy đang chạy theo mã máy (installed_base) — mẫu số "% máy từng lỗi" ở Báo cáo lỗi › Theo máy. */
export async function soMayDangChay(): Promise<Record<string, number>> {
  await requireStaff()
  await doQuyen('cs.ticket.xem')
  const ds = await docHetTruyVan<Record<string, unknown>>(bangCskh('v_installed_base').select('internal_code').order('serial'))
  const ra: Record<string, number> = {}
  for (const r of ds) {
    const k = r.internal_code as string | null
    if (k) ra[k] = (ra[k] ?? 0) + 1
  }
  return ra
}
