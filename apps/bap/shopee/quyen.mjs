// Ai được sửa shop / xác nhận thao tác ghi / xem thực nhận. Mặc định: Dũng xác nhận từng người 2026-10-06. Từ 2026-10-10
// danh sách đổi được qua Discord (thao tác nguoi_sua, 2 bước) nhưng CHỈ anh Dũng (CHU) đổi được, và CHU luôn có quyền —
// gốc tin cậy nằm trong code: không ai tự cấp quyền cho mình. Tài khoản "Bella Nguyen" (1088691654694817842) cố ý KHÔNG có.
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { caiDat, thaoTacCaiDat } from './cai-dat.mjs'

export const CHU = '1199368921485164674'
export const NGUOI_SUA_MAC_DINH = { [CHU]: 'Dũng', '1479777814046834750': 'Tuyết Trang', '1481522492966305882': 'Thanh Hiền' }
const ID = /^\d{17,20}$/
const hopLe = (o) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.entries(o).every(([k, v]) => ID.test(k) && typeof v === 'string')
const TEN = /^[^<>@`*_~|\n\r]{1,40}$/ // tên chỉ để đọc — không cho chèn mention/định dạng giả
// File hỏng → CHỈ anh Dũng (đóng lại, không quay về mặc định — người đã bị bỏ không được tự có lại quyền; review #6).
export const quyenFile = caiDat(join(dirname(fileURLToPath(import.meta.url)), '.nguoi-sua.json'), NGUOI_SUA_MAC_DINH, hopLe, { [CHU]: NGUOI_SUA_MAC_DINH[CHU] })

// Đọc lại mỗi lần kiểm (đổi qua Discord có hiệu lực ngay, không cần khởi động lại Bắp).
export const nguoiSua = (cd = quyenFile) => new Map(Object.entries({ [CHU]: NGUOI_SUA_MAC_DINH[CHU], ...cd.doc() }))

export function thaoTacQuyen(cd = quyenFile) {
  return thaoTacCaiDat({ loai: 'nguoi_sua', cd, tieuDe: 'Người được sửa shop Shopee', ghiChu: 'chỉ anh Dũng đổi được', chi: new Set([CHU]),
    // <@id>: Discord hiện TÊN THẬT của tài khoản trong bản xem trước (tên do Claude viết có thể là giả — review #2); parse:[] nên không ping.
    ten: (o) => Object.entries(o).map(([id, t]) => `${t} <@${id}>`).join(', '),
    doi: (t, cu, ctx) => {
      if (!t.them?.length && !t.bo?.length) return { loi: 'Cần them [{id, ten}] hoặc bo [id].' }
      if (ctx?.tinYeuCau) { // lúc đề xuất: người được thêm phải được anh Dũng tag ngay trong tin yêu cầu (code tự đọc từ Discord)
        const tag = new Set((ctx.tinYeuCau.mentions || []).map((u) => String(u.id)))
        if ((t.them || []).some((x) => !tag.has(String(x?.id)))) return { loi: 'Người được thêm phải được anh Dũng tag (@) ngay trong tin yêu cầu — Bắp không lấy ID từ chỗ khác. Nhờ anh Dũng nhắn lại kèm tag.' }
      }
      const moi = { ...cu }
      for (const x of t.them || []) {
        const ten = String(x?.ten || '').trim()
        if (!ID.test(String(x?.id)) || !TEN.test(ten)) return { loi: 'them: [{id: ID Discord 17–20 chữ số, ten: tên ngắn ≤ 40 ký tự}].' }
        moi[String(x.id)] = ten
      }
      for (const id of t.bo || []) { if (String(id) === CHU) return { loi: 'Không bỏ được anh Dũng (chủ dự án).' }; delete moi[String(id)] }
      return { gia_tri: moi }
    },
    canhBao: (moi, cu) => (Object.keys(moi).some((id) => !cu[id])
      ? ['Người mới được: sửa giá/tồn/giảm giá, chuẩn bị đơn, in phiếu vận đơn (có thông tin người nhận), xem thực nhận/phí sàn'] : []) })
}

// Router mcp.mjs gọi: không có lệnh đọc riêng, chỉ góp thao tác ghi.
export const dangKy = () => ({ thaoTac: thaoTacQuyen(), moTa: 'nguoi_sua{them?:[{id,ten}],bo?:[id]} (CHỈ anh Dũng: thêm/bớt người được sửa shop)',
  truong: { them: z.array(z.object({ id: z.string().max(25), ten: z.string().max(40) })).max(10).optional(), bo: z.array(z.string().max(25)).max(10).optional() } })
