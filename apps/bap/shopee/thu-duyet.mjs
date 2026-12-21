// Khung TEST dùng chung cho thao tác ghi đi qua luồng duyệt (chỉ test import): Discord + kho giả, người yêu cầu trong
// danh sách mặc định. thu.deXuat(author, thao_tac) → thu.xacNhan(author) Trả lời đúng tin xem trước vừa đăng.
import { taoDuyet } from './duyet.mjs'
import { NGUOI_SUA_MAC_DINH } from './quyen.mjs'

export const KENH = '1556863437219430491', DUNG = '1199368921485164674', HIEN = '1481522492966305882', LA = '1111111111111111111'
const SF = (ms) => String((BigInt(ms) - 1420070400000n) << 22n)
let n = 0, soXn = 9000

export function taoThu({ thaoTac, now = () => Date.UTC(2026, 9, 10, 3, 0) }) {
  let luu = {}, soTin = 5000
  const tin = {}, dang = [], nhat = []
  const discord = { layTin: async (ch, id) => tin[`${ch}/${id}`] ?? null,
    guiTin: async (ch, nd) => { const id = String(soTin++); tin[`${ch}/${id}`] = { id, content: nd, author: { id: '1536628506610372679', bot: true } }; dang.push(nd); return id } }
  const d = taoDuyet({ discord, kenhCha: async () => null, now, nhatKy: (e) => nhat.push(e), nguoi: () => new Map(Object.entries(NGUOI_SUA_MAC_DINH)),
    kho: { doc: () => structuredClone(luu), ghi: (o) => { luu = structuredClone(o) } }, thaoTac })
  return {
    dang, nhat,
    deXuat: (author, thao_tac) => { const id = SF(now() - 60e3 + n++); tin[`${KENH}/${id}`] = { id, content: 'yêu cầu', author: { id: author }, mentions: [] }; return d.deXuat({ chat_id: KENH, message_id: id, thao_tac }) },
    xacNhan: (author = DUNG) => { const id = String(soXn++), vao = Object.keys(tin).filter((k) => tin[k].author.bot).at(-1).split('/')[1]
      tin[`${KENH}/${id}`] = { id, content: 'xác nhận', author: { id: author }, message_reference: { message_id: vao } }; return d.thucHien({ chat_id: KENH, xac_nhan_message_id: id }) },
  }
}
