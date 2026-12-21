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
// Hạn chờ nối lại 5s gấp đôi tới 5 phút; chỉ trả về 5s khi kết nối vừa đứt đã SỐNG > 5 phút (READY không tính — Discord
// cho ~1000 lần identify/ngày, nhận rồi đá liên tục mà trả 5s mỗi lần là cháy hạn mức).
const TREO_DAU = 5_000, TREO_MAX = 300_000
const CHO_HELLO_MS = 30_000
// Đóng vì lỗi không tự hết (4004 token sai, 4010–4014 shard/phiên bản/intent) → thôi hẳn, nối lại vô ích.
const MA_THOI = new Set([4004, 4010, 4011, 4012, 4013, 4014])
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

export function ngheSua({ token, kenh, WebSocket: WS = globalThis.WebSocket, guiTmux = guiTmuxThat, timers = globalThis, now = () => Date.now(), ngau = Math.random, log = console.error }) {
  const { setTimeout: hen, clearTimeout: huy, setInterval: lap, clearInterval: huyLap } = timers
  const theoDoi = new Set(kenh.map((k) => String(k.id)))
  const cho = new Map() // message id → hẹn giờ gom sửa
  let hang = Promise.resolve() // gõ tmux lần lượt — hai prompt không xen phím
  let ws = null, henDau, henHello, nhip, seq = null, daAck = true, treo = TREO_DAU, dung = false, batDau = 0

  // Đã dừng → prompt còn xếp hàng chưa gõ thì bỏ (process sắp thoát, không gõ vào phiên sau).
  const gui = (chu) => { hang = hang.then(() => (dung ? undefined : guiTmux(chu))).catch((e) => log(`nghe-sua: gõ tmux lỗi: ${e?.message ?? e}`)) }
  function sua(d) {
    if (!d || !theoDoi.has(String(d.channel_id)) || !d.edited_timestamp || d.author?.bot) return
    const k = String(d.channel_id), id = String(d.id)
    if (!ID.test(k) || !ID.test(id)) return
    huy(cho.get(id))
    cho.set(id, hen(() => { cho.delete(id); gui(`Tin sửa: chat_id ${k} message_id ${id}`) }, CHO_SUA_MS))
  }
  // Bỏ kết nối w (đóng / op 7 / op 9 / mất ACK / không Hello) → nối lại sau `treo`.
  function noiLai(lyDo) {
    if (dung) return
    log(`nghe-sua: mất kết nối Gateway (${lyDo}) — nối lại sau ${treo / 1000}s`)
    hen(noi, treo); treo = Math.min(treo * 2, TREO_MAX)
  }
  function dong(w, lyDo) {
    if (!w || w !== ws) return
    ws = null; huy(henDau); huy(henHello); huyLap(nhip)
    try { w.close() } catch {}
    if (now() - batDau > TREO_MAX) treo = TREO_DAU
    noiLai(lyDo)
  }
  function xuLy(w, p) {
    if (p.s != null) seq = p.s
    if (p.op === 10) {
      huy(henHello)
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
    else if (p.op === 0 && p.t === 'MESSAGE_UPDATE') sua(p.d)
  }
  function noi() {
    if (dung) return
    let w
    try { w = new WS(GATEWAY) } catch (e) { return noiLai(`lỗi mở: ${e?.message ?? e}`) }
    ws = w; seq = null; daAck = true; batDau = now()
    henHello = hen(() => dong(w, `không nhận Hello trong ${CHO_HELLO_MS / 1000}s`), CHO_HELLO_MS)
    w.onmessage = (ev) => { if (w !== ws) return; try { xuLy(w, JSON.parse(ev.data)) } catch (e) { log(`nghe-sua: lỗi xử lý gói Gateway: ${e?.message ?? e}`) } }
    w.onclose = (ev) => {
      if (w === ws && MA_THOI.has(ev?.code)) { log(`nghe-sua: Gateway đóng mã ${ev.code} — lỗi cấu hình bot, thôi nghe tin sửa (lượt quét vẫn lo)`); return dung_(w) }
      dong(w, `đóng ${ev?.code ?? ''}`.trim())
    }
    w.onerror = () => {} // close theo sau
  }
  function dung_(w = ws) { dung = true; for (const t of cho.values()) huy(t); cho.clear(); if (w === ws) dong(w, 'dừng') }
  noi()
  return { dung: () => dung_() }
}
