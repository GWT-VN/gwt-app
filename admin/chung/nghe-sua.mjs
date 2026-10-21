// admin/chung/nghe-sua.mjs — tin bị SỬA ở 4 kênh → gõ prompt `Tin sửa: chat_id … message_id …` vào tmux "admin".
// Plugin Discord chính thức chỉ chuyển messageCreate (đo 2026-10-21) → tin ⚠️/📷 sửa xong phải chờ lượt mỗi giờ / 00:30.
// Client Gateway tối giản bằng WebSocket có sẵn của Node 22 (không thêm thư viện), CHỈ nghe MESSAGE_UPDATE.
// Prompt CHỈ mang id: chữ tin + tên người là dữ liệu không tin được, không bao giờ vào prompt. Lệnh tự đọc lại tin theo id.
// Chỉ mcp.mjs gọi ngheSua ở entry (sau napBiMat) — import/test không mở kết nối nào. ADMIN_NGHE_SUA=0 tắt (ở mcp.mjs).
// ponytail: không resume — tin sửa trong lúc nối lại do lượt quét mỗi giờ (08–20h) / 00:30 chấm công lo.
import { execFile } from 'node:child_process'
import { CHANS, laKenh } from '../bo-may/xet-duyet-chi-phi/scanner.mjs'

const GATEWAY = 'wss://gateway.discord.gg/?v=10&encoding=json'
const INTENTS = 513 // GUILDS | GUILD_MESSAGES — không cần MESSAGE_CONTENT (chỉ lấy id)
const ID = /^\d{15,21}$/
const CHO_SUA_MS = 20_000 // sửa liền mấy lần → một prompt
const TREO_DAU = 5_000, TREO_MAX = 60_000
export const TEN_CHAM_CONG = 'chấm-công-in-out'

// Kênh theo dõi: 3 kênh sổ quỹ (channels.json, khoá qua laKenh) + kênh chấm công (thiếu ATTENDANCE_CHANNEL_ID → chỉ sổ quỹ).
// Dùng chung với kiem-quyen.mjs.
export function kenhTheoDoi(env = process.env) {
  const ds = Object.entries(CHANS).filter(([id, c]) => laKenh(id, c)).map(([id, c]) => ({ id, ten: c.name }))
  if (env.ATTENDANCE_CHANNEL_ID) ds.push({ id: String(env.ATTENDANCE_CHANNEL_ID), ten: TEN_CHAM_CONG })
  return ds
}

// Như start-bot.sh gửi "Quét bù": gõ chữ (-l nguyên văn), 1s sau mới Enter (gửi chung thì Claude coi Enter là xuống dòng). Không qua shell.
const tmux = (...a) => new Promise((ok, loi) => execFile('tmux', a, (e) => (e ? loi(e) : ok())))
export async function guiTmuxThat(chu) {
  await tmux('send-keys', '-t', 'admin', '-l', chu)
  await new Promise((r) => setTimeout(r, 1000))
  await tmux('send-keys', '-t', 'admin', 'C-m')
}

export function ngheSua({ token, kenh, WebSocket: WS = globalThis.WebSocket, guiTmux = guiTmuxThat, timers = globalThis, ngau = Math.random, log = console.error }) {
  const { setTimeout: hen, clearTimeout: huy, setInterval: lap, clearInterval: huyLap } = timers
  const theoDoi = new Set(kenh.map((k) => String(k.id)))
  const cho = new Map() // message id → hẹn giờ gom sửa
  let hang = Promise.resolve() // gõ tmux lần lượt — hai prompt không xen phím
  let ws = null, henDau, nhip, seq = null, daAck = true, treo = TREO_DAU, dung = false

  const gui = (chu) => { hang = hang.then(() => guiTmux(chu)).catch((e) => log(`nghe-sua: gõ tmux lỗi: ${e?.message ?? e}`)) }
  function sua(d) {
    if (!d || !theoDoi.has(String(d.channel_id)) || !d.edited_timestamp || d.author?.bot) return
    const k = String(d.channel_id), id = String(d.id)
    if (!ID.test(k) || !ID.test(id)) return
    huy(cho.get(id))
    cho.set(id, hen(() => { cho.delete(id); gui(`Tin sửa: chat_id ${k} message_id ${id}`) }, CHO_SUA_MS))
  }
  // Bỏ kết nối w (đóng / op 7 / op 9 / mất ACK) → nối lại sau `treo`, gấp đôi tới 60s; READY trả về 5s.
  function noiLai(lyDo) {
    if (dung) return
    log(`nghe-sua: mất kết nối Gateway (${lyDo}) — nối lại sau ${treo / 1000}s`)
    hen(noi, treo); treo = Math.min(treo * 2, TREO_MAX)
  }
  function dong(w, lyDo) {
    if (!w || w !== ws) return
    ws = null; huy(henDau); huyLap(nhip)
    try { w.close() } catch {}
    noiLai(lyDo)
  }
  function xuLy(w, p) {
    if (p.s != null) seq = p.s
    if (p.op === 10) {
      const iv = p.d?.heartbeat_interval ?? 41_250
      const dap = () => {
        if (!daAck) return dong(w, 'không nhận ACK nhịp tim')
        daAck = false; w.send(JSON.stringify({ op: 1, d: seq }))
      }
      henDau = hen(() => { dap(); nhip = lap(dap, iv) }, iv * ngau())
      w.send(JSON.stringify({ op: 2, d: { token, intents: INTENTS, properties: { os: 'darwin', browser: 'gwt-admin', device: 'gwt-admin' } } }))
    } else if (p.op === 11) daAck = true
    else if (p.op === 1) w.send(JSON.stringify({ op: 1, d: seq }))
    else if (p.op === 7 || p.op === 9) dong(w, `op ${p.op}`)
    else if (p.op === 0 && p.t === 'READY') treo = TREO_DAU
    else if (p.op === 0 && p.t === 'MESSAGE_UPDATE') sua(p.d)
  }
  function noi() {
    if (dung) return
    let w
    try { w = new WS(GATEWAY) } catch (e) { return noiLai(`lỗi mở: ${e?.message ?? e}`) }
    ws = w; seq = null; daAck = true
    w.onmessage = (ev) => { if (w !== ws) return; try { xuLy(w, JSON.parse(ev.data)) } catch (e) { log(`nghe-sua: lỗi xử lý gói Gateway: ${e?.message ?? e}`) } }
    w.onclose = (ev) => dong(w, `đóng ${ev?.code ?? ''}`.trim())
    w.onerror = () => {} // close theo sau
  }
  noi()
  return { dung() { dung = true; for (const t of cho.values()) huy(t); dong(ws, 'dừng') } }
}
