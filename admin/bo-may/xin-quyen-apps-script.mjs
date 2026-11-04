#!/usr/bin/env node
// XIN QUYỀN SỬA APPS SCRIPT (một lần, chủ tài khoản ai@gwt.vn bấm đồng ý trên trình duyệt của Mac mini).
//   node admin/bo-may/xin-quyen-apps-script.mjs
// In ra một đường link → mở, đăng nhập ai@gwt.vn, bấm Cho phép → trình duyệt quay về http://localhost:8765 → công cụ lưu khoá vào
// admin/bo-may/token-script.json (RIÊNG, không đụng token.json mà các bot Sheet/Drive đang dùng). Quyền xin: đọc/sửa mã Apps Script
// + Sheet + Drive (để script và Sheet cùng một khoá). Dùng cho việc tự đồng bộ Sheet Sales → app (đặt lịch trong Apps Script).
import http from 'node:http'
import { writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
const req = createRequire(new URL('../package.json', import.meta.url))
const { google } = req('googleapis')
const DIR = fileURLToPath(new URL('.', import.meta.url))
const cre = JSON.parse(readFileSync(`${DIR}credentials.json`, 'utf8')), n = cre.installed || cre.web
const CONG = 8765, REDIRECT = `http://localhost:${CONG}`
const o = new google.auth.OAuth2(n.client_id, n.client_secret, REDIRECT)
const url = o.generateAuthUrl({ access_type: 'offline', prompt: 'consent', login_hint: 'ai@gwt.vn', scope: [
  'https://www.googleapis.com/auth/script.projects', 'https://www.googleapis.com/auth/script.deployments',
  'https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive'] })
console.log('\n1) Mở đường link sau trên trình duyệt của Mac mini, đăng nhập ai@gwt.vn, bấm "Cho phép":\n\n' + url + '\n\n(đang chờ…)')
http.createServer(async (rq, rs) => {
  const ma = new URL(rq.url, REDIRECT).searchParams.get('code')
  if (!ma) { rs.end('Chưa có mã — mở lại link ở Terminal.'); return }
  try {
    const { tokens } = await o.getToken(ma)
    writeFileSync(`${DIR}token-script.json`, JSON.stringify(tokens, null, 2), { mode: 0o600 })
    rs.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); rs.end('<h2>✅ Xong — đã lưu quyền Apps Script. Đóng tab này, quay lại báo Claude.</h2>')
    console.log('✅ Đã lưu admin/bo-may/token-script.json — quyền:', tokens.scope); process.exit(0)
  } catch (e) { rs.end('Lỗi: ' + e.message); console.error(e.message); process.exit(1) }
}).listen(CONG)
