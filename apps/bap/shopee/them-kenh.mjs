// Thêm / bớt kênh cho Bắp bằng cách gửi id vào kênh NẠP (anh Dũng giao 22/12/2026). Hai loại:
//   nguon    — doc_training đọc thêm kênh đó để đề xuất kiến thức (chỉ đọc, vẫn chỉ lời nguồn chuẩn thành nháp)
//   hoi_dap  — phiên riêng của kênh đó theo quy định hỏi đáp sản phẩm; phat-hien.mjs (mỗi 2 phút) mở / mở lại phiên
// Danh sách ở ~/Bots/bap-kenh/kenh-them.json { nguon: {id: tên}, hoi: {id: tên} } — ngoài repo vì git pull trên Mac mini.
// Rào bằng code: chỉ nguoi_quan_ly (kenh/nap.json); id phải nằm trong chính tin người đó gửi; phải có tin "xác nhận" riêng.
import { existsSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { khongDau } from './tri-thuc.mjs'
import { TRAN_KENH } from '../kenh/phat-hien.mjs'

const ID = /^\d{5,25}$/
const REPO = dirname(dirname(fileURLToPath(import.meta.url)))
const json = (f) => JSON.parse(readFileSync(f, 'utf8'))
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })
const TEN = { nguon: 'kênh nguồn', hoi_dap: 'kênh hỏi đáp' }, KHOA = { nguon: 'nguon', hoi_dap: 'hoi' }

export function docThem(f) {
  if (!existsSync(f)) return { nguon: {}, hoi: {} }
  const c = json(f) // file hỏng → ném lỗi, không coi như rỗng rồi ghi đè mất danh sách
  return { nguon: c.nguon ?? {}, hoi: c.hoi ?? {} }
}

/** Lý do không được thêm, hoặc null. Đọc cấu hình lỗi → ném (thà không thêm). */
export function lyDoChan(id, loai, cam) {
  const chiPhi = Object.keys(json(join(REPO, 'admin', 'bo-may', 'xet-duyet-chi-phi', 'channels.json')))
  if (chiPhi.includes(id) || cam.includes(id)) return 'kênh chi phí / chấm công / công nợ, không mở cho Bắp ở đây'
  if (loai !== 'hoi_dap') return null
  if (Object.keys(json(join(homedir(), '.claude', 'channels', 'discord', 'access.json')).groups ?? {}).includes(id)) return 'phiên Bắp chung đang trực kênh này, thêm nữa sẽ trả lời hai lần'
  const cv = json(join(REPO, 'kenh', 'nhom-cv.json')), nghe = cv.nghe_kenh?.length ? cv.nghe_kenh : (cv.kenh ?? []).map((k) => k.id)
  if (cv.nghe_bat && nghe.includes(id)) return 'phiên nhóm công việc đang trực kênh này, thêm nữa sẽ trả lời hai lần'
  if (id === '1491298082510475264' || JSON.stringify(json(join(REPO, 'kenh', 'kho.json'))).includes(`"${id}"`)) return 'kênh này có quy định riêng (kho / hàng tặng)'
  return null
}

export function dangKyThemKenh(server, { kenhId, api, docTin, cauHinh, tepThem, now, chan = lyDoChan }) {
  let cho = null // một yêu cầu chờ xác nhận; phiên khởi động lại thì mất → nhắn lại
  const goc = dirname(tepThem)
  const coPhien = (id) => existsSync(join(goc, id)) && !existsSync(join(goc, id, '.da-go'))
  const luu = (c) => { writeFileSync(`${tepThem}.tmp`, JSON.stringify(c, null, 2)); renameSync(`${tepThem}.tmp`, tepThem) }

  server.registerTool('quan_ly_kenh', {
    description: 'Thêm/bớt kênh cho Bắp theo id. viec: "xem" (liệt kê) · "them"/"bot" (cần kenh_id + loai: "nguon" = đọc để đề xuất kiến thức, '
      + '"hoi_dap" = trả lời câu hỏi sản phẩm; tin_id = tin chứa id kênh) → CHƯA làm, trả tên kênh để hỏi lại · "xac_nhan" (tin_id = tin "xác nhận" '
      + 'của người đó) → làm thật. Lệnh tự kiểm người có quyền và kênh bị chặn. Từ chối → nói đúng lý do.',
    inputSchema: { viec: z.enum(['xem', 'them', 'bot', 'xac_nhan']), tin_id: z.string().regex(ID),
      kenh_id: z.string().regex(ID).optional(), loai: z.enum(['nguon', 'hoi_dap']).optional() },
  }, async (a) => {
    try {
      const c = docThem(tepThem)
      if (a.viec === 'xem') {
        const dong = (o) => Object.entries(o).map(([id, t]) => `#${t} (${id})`).join(', ') || '(chưa thêm)'
        return chu(`Kênh nguồn: #training (mặc định), ${dong(c.nguon)}\nKênh hỏi đáp: kênh hỏi đáp chính (mặc định), ${dong(c.hoi)}`)
      }
      const tin = await docTin(a.tin_id), nguoi = String(tin.author?.id)
      if (!cauHinh.quanLy.includes(nguoi)) return chu('Chỉ anh Dũng thêm/bớt kênh được.', true)
      if (a.viec === 'xac_nhan') {
        if (!cho || now() - cho.luc > 10 * 60e3) { cho = null; return chu('Không có yêu cầu nào đang chờ (quá 10 phút hoặc phiên vừa khởi động lại) — nhờ gửi lại id kênh.', true) }
        if (!/^xac nhan\b/.test(khongDau(tin.content)) || String(tin.id) === cho.tin) return chu('Tin này không phải "xác nhận".', true)
        const { viec, loai, id, ten } = cho
        if (viec === 'them') c[KHOA[loai]][id] = ten; else delete c[KHOA[loai]][id]
        luu(c); cho = null
        if (loai === 'hoi_dap' && existsSync(join(goc, id))) writeFileSync(join(goc, id, '.mo-lai'), '')
        return chu(`Đã ${viec === 'them' ? 'thêm' : 'bớt'} #${ten} (${TEN[loai]}).${loai === 'hoi_dap' ? ' Có hiệu lực sau khoảng 2–3 phút; ở kênh đó hỏi thì tag Bắp.' : ' Dùng được ngay ở lần đề xuất tới.'}`)
      }
      const { kenh_id: id, loai } = a
      if (!id || !loai) return chu('Thiếu kenh_id hoặc loai — hỏi lại: kênh nguồn hay kênh hỏi đáp?', true)
      if (!String(tin.content ?? '').includes(id)) return chu('Tin này không chứa id kênh đó.', true)
      const co = c[KHOA[loai]][id]
      let ten = co
      if (a.viec === 'bot') { if (!co) return chu(`Kênh ${id} không nằm trong danh sách ${TEN[loai]} đã thêm.`, true) } else {
        if (co) return chu(`#${co} đã là ${TEN[loai]} rồi.`)
        if ([kenhId, cauHinh.training].includes(id) || cauHinh.kenh.has(id) || cauHinh.hoi.includes(id)) return chu('Kênh này đã được cài sẵn, không cần thêm.', true)
        const ld = chan(id, loai, cauHinh.cam)
        if (ld) return chu(`Không thêm được: ${ld}.`, true)
        const k = await api('GET', `/channels/${id}`)
        const t = k.status === 200 ? await api('GET', `/channels/${id}/messages?limit=1`) : k
        if (t.status !== 200) return chu(`Bắp chưa xem được kênh ${id} (Discord ${t.status}). Thêm Bắp vào kênh trên Discord trước: View Channel, Read Message History${loai === 'hoi_dap' ? ', Send Messages, Add Reactions' : ''}.`, true)
        if (String(k.json.guild_id) !== cauHinh.guild) return chu('Kênh này không thuộc server GWT.', true)
        if (![0, 5].includes(k.json.type)) return chu('Chỉ thêm được kênh chữ thường (không phải thread, forum, voice).', true)
        if (loai === 'hoi_dap' && !coPhien(id) && readdirSync(goc).filter((x) => /^\d+$/.test(x) && coPhien(x)).length >= TRAN_KENH)
          return chu(`Đã đủ ${TRAN_KENH} phiên kênh riêng trên Mac mini — cần bớt một kênh hoặc nâng trần (sửa code).`, true)
        ten = String(k.json.name ?? id).replace(/[^\p{L}\p{N}_-]/gu, '').slice(0, 60)
      }
      cho = { viec: a.viec, loai, id, ten, tin: a.tin_id, luc: now() }
      return chu(`CHƯA làm. Hỏi lại đúng một câu: "${a.viec === 'them' ? 'Thêm' : 'Bớt'} #${ten} làm ${TEN[loai]}, anh reply 'xác nhận' nhé?"`)
    } catch (e) { return chu(`Chưa làm được: ${String(e?.message ?? e).slice(0, 200)}`, true) }
  })
}
