// thu-vien/gateway.mjs — client Gateway Discord tối giản dùng chung (WebSocket có sẵn của Node 22, không thêm thư viện).
// Lo Hello, nhịp tim (mất ACK thì nối lại), Identify, op 7/9, nối lại 5s gấp đôi tới 5 phút. Không chạy lệnh nào.
// Mọi gói op 0 giao cho onDispatch(t, d); nghiệp vụ (lọc tin, trả lời) nằm ở nơi gọi.
// ponytail: lõi trùng admin/chung/nghe-sua.mjs — sau khi hết theo dõi, cho nghe-sua dùng lại moGateway nếu cần.
const GATEWAY = 'wss://gateway.discord.gg/?v=10&encoding=json'
// Hạn chờ nối lại 5s gấp đôi tới 5 phút; chỉ về 5s khi kết nối vừa đứt đã SỐNG > 5 phút (READY không tính — Discord
// cho ~1000 lần identify/ngày).
const TREO_DAU = 5_000, TREO_MAX = 300_000
const CHO_HELLO_MS = 30_000
// Đóng vì lỗi không tự hết (4004 token sai, 4010–4014 shard/phiên bản/intent) → thôi hẳn.
const MA_THOI = new Set([4004, 4010, 4011, 4012, 4013, 4014])

export function moGateway({ token, intents, onDispatch, WebSocket: WS = globalThis.WebSocket, timers = globalThis, now = () => Date.now(), ngau = Math.random, log = console.error }) {
  const { setTimeout: hen, clearTimeout: huy, setInterval: lap, clearInterval: huyLap } = timers
  let ws = null, henDau, henHello, nhip, seq = null, daAck = true, treo = TREO_DAU, dung = false, batDau = 0

  function noiLai(lyDo) {
    if (dung) return
    log(`gateway: mất kết nối (${lyDo}) — nối lại sau ${treo / 1000}s`)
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
      w.send(JSON.stringify({ op: 2, d: { token, intents, properties: { os: 'darwin', browser: 'gwt-api', device: 'gwt-api' } } }))
    } else if (p.op === 11) daAck = true
    else if (p.op === 1) w.send(JSON.stringify({ op: 1, d: seq }))
    else if (p.op === 7 || p.op === 9) dong(w, `op ${p.op}`)
    else if (p.op === 0) onDispatch(p.t, p.d)
  }
  function noi() {
    if (dung) return
    let w
    try { w = new WS(GATEWAY) } catch (e) { return noiLai(`lỗi mở: ${e?.message ?? e}`) }
    ws = w; seq = null; daAck = true; batDau = now()
    henHello = hen(() => dong(w, `không nhận Hello trong ${CHO_HELLO_MS / 1000}s`), CHO_HELLO_MS)
    w.onmessage = (ev) => { if (w !== ws) return; try { xuLy(w, JSON.parse(ev.data)) } catch (e) { log(`gateway: lỗi xử lý gói: ${e?.message ?? e}`) } }
    w.onclose = (ev) => {
      if (w === ws && MA_THOI.has(ev?.code)) { log(`gateway: đóng mã ${ev.code} — lỗi cấu hình bot, thôi nghe`); return dung_(w) }
      dong(w, `đóng ${ev?.code ?? ''}`.trim())
    }
    w.onerror = () => {} // close theo sau
  }
  function dung_(w = ws) { dung = true; if (w === ws) dong(w, 'dừng') }
  noi()
  return { dung: () => dung_() }
}
