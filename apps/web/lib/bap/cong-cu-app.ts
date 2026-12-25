/**
 * Công cụ của Bắp đọc dữ liệu vận hành của app (ticket, khách, bảo trì, lõi, việc) — CEO 25/12 "home Agent first", mức "hỏi được cả việc".
 * - CHỈ ĐỌC, và chỉ dựng công cụ mà NGƯỜI HỎI có quyền: gọi trong request của họ (route POST /bap), trước khi trả lời chạy nền. Từng
 *   hàm đọc vẫn tự gác lần nữa; hỏi quyền trước vì các hàm đó thiếu quyền là chuyển hướng, không trả lỗi đọc được.
 * - KHÔNG đưa cột SĐT, địa chỉ khách cho mô hình: trả link hồ sơ để người hỏi tự mở. Chữ gõ tay (tên, lời khách, ghi chú) có thể kèm
 *   số → che. ponytail: địa chỉ gõ tay trong lời khách / ghi chú KHÔNG che được bằng luật; cần chặn hẳn thì bỏ khach_bao, ghi_chu_moi.
 */
import { betaTool } from '@anthropic-ai/sdk/helpers/beta/json-schema'
import { coreForecast, maintenanceDue, searchCustomers, searchTickets } from '@/app/actions'
import { vieCcuaToi } from '@/app/work/actions'
import { luotTrongChuyen } from '@/lib/cskh/bao-tri'
import { bangCskh } from '@/lib/cskh/bang'
import { coTheVaoCS, laChiKyThuatVien } from '@/lib/nen-tang/gac-cong'
import { coQuyenHienNut } from '@/lib/nen-tang/kiem-quyen'
import { layNhanVien } from '@/lib/nen-tang/phien'

const TOI_DA = 25
/** SĐT gõ kiểu nào cũng che: `0900. 000. 001`, `(0900) 000 001`, `+84 (0)9…`, thiếu số 0 đầu. */
const SDT = /\(?(?<!\d)(?:\+?84|0)(?:[\s.\-–()/]{0,3}\d){8,10}(?!\d)|(?<!\d)[35789]\d{8}(?!\d)/g
export const che = (s: string | null | undefined) => (s ? s.replace(SDT, '[SĐT]').slice(0, 300) : undefined)
const ngay = (s: string | null | undefined) => s?.slice(0, 10) ?? undefined
const chu = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
/** Một dòng JSON gọn; rỗng thì nói rõ để mô hình không tự đoán. */
const ra = (dong: object[], tong: number | string = dong.length) =>
  dong.length ? JSON.stringify({ tong, hien: dong.length, dong }) : 'Không có dòng nào khớp.'

const CHU = (description: string) => ({ type: 'string', maxLength: 100, description }) as const
const NGAY = (description: string) => ({ type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: `${description}, dạng YYYY-MM-DD` }) as const
const CO = (description: string) => ({ type: 'boolean', description }) as const

const TT_TICKET = { dang_mo: 'Open', da_xong: 'Done', da_huy: 'Cancel', tat_ca: undefined } as const
const TT_HAN = {
  chua_lam: 'khong-la~đã xong', qua_han: 'QUÁ HẠN', sap_den_han: 'sắp đến hạn (≤30 ngày)', da_xong: 'đã xong', tat_ca: '',
} as const
const lay = <T extends object>(bang: T, k: unknown, macDinh: keyof T) => bang[(typeof k === 'string' && k in bang ? k : macDinh) as keyof T]

export async function congCuApp() {
  const [nv, vaoCS, chiKyThuat] = await Promise.all([layNhanVien(), coTheVaoCS(), laChiKyThuatVien()])
  const co = async (ma: Parameters<typeof coQuyenHienNut>[0]) => vaoCS && !chiKyThuat && (await coQuyenHienNut(ma, 'NHANVIEN'))
  const [ticket, khach, baoTri, loi, xepLich] = await Promise.all([
    co('cs.ticket.xem'), co('cs.khach.xem'), co('cs.bao_tri.xem'), co('cs.may.thay_loi'), co('cs.ky_thuat.xep_lich'),
  ])

  const viec = betaTool({
    name: 'viec_cua_toi',
    description: 'Việc chưa xong ở khu Việc mà người hỏi được giao hoặc tự tạo: tên, trạng thái, hạn, người làm.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    run: async () => {
      const ds = await vieCcuaToi()
      return ra(ds.slice(0, TOI_DA).map((v) => ({
        ma: v.ref, viec: che(v.title), trang_thai: v.status, uu_tien: v.priority, han: ngay(v.due_at),
        nguoi_lam: v.assignees.map((a) => a.ten), link: `/work?xem=${v.id}`,
      })), ds.length)
    },
  })
  const traTicket = betaTool({
    name: 'tra_ticket',
    description: 'Ticket CSKH người hỏi được xem. Tìm theo tên khách, mã ticket, serial, SĐT, nội dung, tên lỗi. Ticket không có hạn xử lý: hỏi "quá hạn" thì xem ticket khẩn và ticket lâu chưa ai đụng.',
    inputSchema: {
      type: 'object', additionalProperties: false, properties: {
        tu_khoa: CHU('từ khoá, bỏ trống = mọi ticket'),
        trang_thai: { type: 'string', enum: Object.keys(TT_TICKET), description: 'mặc định dang_mo' },
        chi_khan: CO('chỉ ticket khẩn'), cua_toi: CO('chỉ ticket người hỏi phụ trách'),
        sap: { type: 'string', enum: ['moi_dung', 'lau_chua_dung'], description: 'theo lần có người đụng gần nhất, mặc định moi_dung' },
        tu: NGAY('tạo từ ngày'), den: NGAY('tạo đến ngày'),
      },
    },
    run: async (a) => {
      const r = await searchTickets(
        chu(a.tu_khoa), lay(TT_TICKET, a.trang_thai, 'dang_mo'), a.chi_khan === true, a.cua_toi === true ? nv?.id : undefined,
        { moiTrang: TOI_DA, kemDongMay: false, khanTruoc: false, cot: 'hoat_dong', chieu: a.sap === 'lau_chua_dung' ? 'asc' : 'desc', ngtu: chu(a.tu), ngden: chu(a.den) },
      )
      return ra(r.rows.map((t) => ({
        ma: t.ticket_code, link: `/ticket/${encodeURIComponent(t.ticket_code)}`, trang_thai: t.trang_thai?.nhan ?? t.state, khan: t.khan || undefined,
        khach: che(t.customer_name), tinh: t.province, may: t.product_name, serial: t.serial, loai: t.ticket_type, khach_bao: che(t.description),
        ghi_chu_moi: che(t.last_note), tao: ngay(t.created_at), dung_lan_cuoi: ngay(t.hoat_dong_cuoi), cs: t.cs_ten, ky_thuat: t.ky_thuat_ten,
      })), r.tong)
    },
  })
  const traKhach = betaTool({
    name: 'tra_khach',
    description: 'Tìm khách CSKH theo tên, SĐT, mã khách, serial hoặc mã ticket. Trả tỉnh, máy đang lắp, bảo hành, số ticket đang mở. Không trả SĐT, địa chỉ: đưa link hồ sơ.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['tu_khoa'], properties: { tu_khoa: CHU('tên, SĐT, mã khách, serial hoặc mã ticket') } },
    run: async (a) => {
      const tu = chu(a.tu_khoa)
      if (!tu) return 'Cần từ khoá.'
      const ds = await searchCustomers(tu, 11) // xin dư một để biết còn nữa không
      return ra(ds.slice(0, 10).map((k) => ({
        khach: che(k.full_name), tinh: k.province, link: `/khach/${k.id}`, ticket_dang_mo: k.ticket_mo,
        may: k.may?.map((m) => ({ ten: m.ten, serial: m.serial, thuoc_he: m.cha ?? undefined, bao_hanh: m.bh === 'con' ? 'còn' : m.bh === 'het' ? 'hết' : 'chưa kích hoạt' })),
      })), ds.length > 10 ? 'hơn 10' : ds.length)
    },
  })
  const HAN = {
    tu_khoa: CHU('tên khách hoặc mã máy, bỏ trống = tất cả'),
    tinh_trang: { type: 'string', enum: Object.keys(TT_HAN), description: 'mặc định chua_lam' },
    tu: NGAY('đến hạn từ ngày'), den: NGAY('đến hạn đến ngày'),
  } as const
  const lichBaoTri = betaTool({
    name: 'lich_bao_tri',
    description: 'Lượt bảo trì định kỳ theo hạn. Hỏi "tuần này", "tháng này" thì truyền tu và den.',
    inputSchema: { type: 'object', additionalProperties: false, properties: HAN },
    run: async (a) => {
      const r = await maintenanceDue(lay(TT_HAN, a.tinh_trang, 'chua_lam'), chu(a.tu_khoa), { moiTrang: TOI_DA, ngtu: chu(a.tu), ngden: chu(a.den) })
      const goi = [...new Set(r.rows.map((v) => v.plan_id).filter((x): x is string => !!x))]
      // Hỏi thẳng lượt nào ĐÃ nằm trong chuyến (hỏng thì ném lỗi) — không suy từ chỗ vắng mặt, dễ nói nhầm "đã xếp".
      const [daXep, plan] = await Promise.all([
        xepLich ? luotTrongChuyen(r.rows.map((v) => v.visit_id)) : null,
        goi.length ? bangCskh('maintenance_plan').select('id, customer_id').in('id', goi) : { data: [] },
      ])
      const cua = new Map(((plan.data ?? []) as { id: string; customer_id: string | null }[]).map((x) => [x.id, x.customer_id]))
      return ra(r.rows.map((v) => ({
        khach: che(v.customer_name), may: v.bo_may, luot: v.lan_thu, tong_luot: v.tong_lan, han: v.due_date, tinh_trang: v.tinh_trang, lam_xong: ngay(v.completed_at),
        ky_thuat: !daXep || v.completed_at ? undefined : daXep.has(v.visit_id) ? 'đã xếp chuyến' : v.chua_khop_khach ? 'chưa gắn khách' : 'chưa xếp',
        link: cua.get(v.plan_id ?? '') ? `/khach/${cua.get(v.plan_id!)}` : v.customer_name ? `/bao-tri?q=${encodeURIComponent(v.customer_name)}` : undefined,
      })), r.tong)
    },
  })
  const lichThayLoi = betaTool({
    name: 'lich_thay_loi',
    description: 'Hạn thay lõi lọc theo từng máy của khách. "Quá hạn" có thể là đã thay mà chưa ghi: nói rõ cần xác minh với khách.',
    inputSchema: { type: 'object', additionalProperties: false, properties: { ...HAN, tinh_trang: { ...HAN.tinh_trang, enum: ['qua_han', 'sap_den_han', 'tat_ca'], description: 'mặc định sap_den_han' } } },
    run: async (a) => {
      const r = await coreForecast(lay(TT_HAN, a.tinh_trang, 'sap_den_han'), chu(a.tu_khoa), { moiTrang: TOI_DA, ngtu: chu(a.tu), ngden: chu(a.den) })
      return ra(r.rows.map((l) => ({
        khach: che(l.customer_name), may: l.product_name, serial: l.serial, loi: l.filter_name ?? l.filter_code, han: l.han_som, tinh_trang: l.tinh_trang,
        thay_gan_nhat: l.lan_thay_gan_nhat ?? undefined, link: `/may/${encodeURIComponent(l.serial)}`,
      })), r.tong)
    },
  })
  return [viec, ...(ticket ? [traTicket] : []), ...(khach ? [traKhach] : []), ...(baoTri ? [lichBaoTri] : []), ...(loi ? [lichThayLoi] : [])]
}
