// Bắp kênh NẠP đọc repo GWT-Marketing-kit để cập nhật kho KHI ĐƯỢC YÊU CẦU (anh Dũng 22/12/2026); mặc định chỉ dùng Supabase. CHỈ ĐỌC, chỉ kênh nạp:
// nội dung ở đây CHƯA qua cổng duyệt nên kênh hỏi đáp không được trả lời thẳng từ nó.
// Đọc bằng git từ bản sao bare trên Mac mini (~/Bots/GWT-Marketing-kit.git, nhánh main) — không cần checkout, không cần mạng.
// Tên tệp Claude đưa phải trùng khít danh sách git trả → không lọt đường dẫn/tham số lạ vào git.
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import { khongDau } from './tri-thuc.mjs'

const KHU = ['san-pham', 'rules', 'quy-trinh'] // không mở docs (tài liệu dev), du-an, tai-lieu-hoc…: không phải kiến thức sản phẩm
export const PHAN = 20000
const TRAN = 10
const chu = (text, isError = false) => ({ content: [{ type: 'text', text }], ...(isError ? { isError: true } : {}) })

export function taoMarketingKit({ repo = process.env.BAP_MK_GIT || join(homedir(), 'Bots', 'GWT-Marketing-kit.git'), now = () => Date.now() } = {}) {
  const git = (args, input) => {
    const r = spawnSync('git', ['--git-dir', repo, ...args], { input, maxBuffer: 256e6, timeout: 30e3 })
    if (r.status !== 0) throw new Error(`git ${args[0]} lỗi: ${String(r.stderr || r.error?.message || '').slice(0, 120)}`)
    return r.stdout
  }
  const ds = () => git(['ls-tree', '-r', '-z', '--name-only', 'main', '--', ...KHU]).toString().split('\0')
    .filter((f) => /\.md$/i.test(f) && !/(^|\/)_archive\//.test(f))
  // cat-file --batch: "<sha> blob <số byte>\n<nội dung>\n" lần lượt theo tệp. Đường dẫn có xuống dòng không tồn tại trong repo.
  const docHet = (teps) => {
    const b = git(['cat-file', '--batch'], teps.map((f) => `main:${f}\n`).join(''))
    let i = 0
    return teps.map((tep) => {
      const j = b.indexOf(10, i), n = Number(/ blob (\d+)$/.exec(b.toString('utf8', i, j))?.[1])
      if (!Number.isFinite(n)) throw new Error(`không đọc được ${tep}`)
      const md = b.toString('utf8', j + 1, j + 1 + n).normalize('NFC').replace(/data:image\/[^)\s"'>]+/g, '(ảnh)')
      i = j + 1 + n + 1
      return { tep, md }
    })
  }
  const ban = () => {
    const d = new Date(git(['log', '-1', '--format=%cI', 'main']).toString().trim())
    const tuoi = Math.floor((now() - d) / 86400e3)
    return `Marketing Kit bản ${d.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}${tuoi > 7 ? ` (⚠️ cũ ${tuoi} ngày, có thể thiếu nội dung mới)` : ''}`
  }

  return {
    tim({ tu_khoa }) {
      const tu = khongDau(tu_khoa).split(' ').filter((x) => x.length >= 2)
      if (!tu.length) return chu('Từ khoá trống.', true)
      const ket = docHet(ds()).map((d) => {
        const kd = khongDau(d.md), ten = khongDau(d.tep)
        if (!tu.every((w) => kd.includes(w) || ten.includes(w))) return null
        const diem = tu.reduce((t, w) => t + Math.min(kd.split(w).length - 1, 20) + (ten.includes(w) ? 15 : 0), 0) + (d.tep.startsWith('san-pham/') ? 10 : 0)
        // Dòng chứa nhiều từ khoá nhất → trích + số phần để đọc tiếp.
        let vt = 0
        const dong = d.md.split('\n').map((s) => { const o = { s, vt, d: tu.filter((w) => khongDau(s).includes(w)).length }; vt += s.length + 1; return o })
        const hay = dong.filter((x) => x.d).sort((a, b) => b.d - a.d).slice(0, 3)
        return { tep: d.tep, diem, trich: hay.map((x) => `  [phần ${Math.floor(x.vt / PHAN) + 1}] ${x.s.trim().slice(0, 250)}`) }
      }).filter(Boolean).sort((a, b) => b.diem - a.diem)
      if (!ket.length) return chu(`${ban()}: không thấy tệp nào có đủ "${String(tu_khoa).slice(0, 60)}".`)
      return chu([`${ban()} · ${ket.length} tệp khớp${ket.length > TRAN ? `, hiện ${TRAN}` : ''}`, ...ket.slice(0, TRAN).map((k) => [`• ${k.tep}`, ...k.trich].join('\n'))].join('\n'))
    },
    doc({ tep, phan = 1 }) {
      if (!ds().includes(tep)) return chu('Không có tệp này — chép đúng đường dẫn tim_marketing_kit trả về.', true)
      const { md } = docHet([tep])[0], tong = Math.max(1, Math.ceil(md.length / PHAN))
      if (phan > tong) return chu(`Tệp chỉ có ${tong} phần.`, true)
      return chu(`${tep} · phần ${phan}/${tong} · ${ban()}\n\n${md.slice((phan - 1) * PHAN, phan * PHAN)}`)
    },
  }
}

export function dangKyMarketingKit(server, tuyChon) {
  const mk = taoMarketingKit(tuyChon)
  const boc = (f) => async (a) => { try { return f(a) } catch (e) { return chu(`Chưa đọc được Marketing Kit: ${String(e?.message ?? e).slice(0, 200)}`, true) } }
  server.registerTool('tim_marketing_kit', {
    description: 'Tìm trong repo Marketing Kit (tài liệu hãng, brochure, HDSD, luật nội dung) theo từ khoá, có/không dấu. CHỈ gọi khi người nạp '
      + 'yêu cầu check / cập nhật từ Marketing Kit; mặc định so với kho bằng tim_tri_thuc. Nội dung CHƯA duyệt: không trả lời như sự thật. Trả đường dẫn tệp + dòng khớp + số phần.',
    inputSchema: { tu_khoa: z.string().min(2).max(100) },
  }, boc(mk.tim))
  server.registerTool('doc_marketing_kit', {
    description: 'Đọc một tệp Marketing Kit (tep = đường dẫn tim_marketing_kit trả về), mỗi lần một phần.',
    inputSchema: { tep: z.string().min(4).max(300), phan: z.number().int().min(1).optional() },
  }, boc(mk.doc))
}
