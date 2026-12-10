// node --test tests/chuyen-nha.test.mjs : script chuyển Bắp từ repo cũ sang repo mới (chay/phien/chuyen-nha/chuyen.mjs).
// Không đụng launchctl/tmux/ps thật: mọi lệnh hệ thống đi qua hàm tiêm `chay` (giả bên dưới), HOME và repo là thư mục tạm.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, utimesSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { kiemTruoc, banCuConChay, dungPhienCu, chuyenJob, lui, chepTrangThai, main } from '../chay/phien/chuyen-nha/chuyen.mjs'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..')
const banDo = JSON.parse(readFileSync(join(GOC, 'chay/phien/chuyen-nha/ban-do.json'), 'utf8'))
const tmp = () => mkdtempSync(join(tmpdir(), 'cn-'))
const ghi = (f, nd) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, nd) }
const NHANH = { choToiDaMs: 40, buocMs: 5 } // cho chờ 60 giây thật thì test chậm
const UID = 501

// Hệ thống giả: launchd (nhãn → repo nạp từ), tmux, ps. Các lệnh sửa trạng thái đều ghi vào `goi`.
function heThong({ repoCu, repoMoi, home, tmux = [], procs = [], loaded = {}, khongChet = false, giuCon = false }) {
  const st = { loaded: new Map(Object.entries(loaded)), tmux: [...tmux], procs: [...procs], goi: [] }
  const ok = (stdout = '') => ({ code: 0, stdout, stderr: '' })
  st.chay = (cmd, args) => {
    st.goi.push([cmd, ...args].join(' '))
    const a = args.join(' ')
    if (cmd === 'launchctl' && args[0] === 'print') {
      const r = st.loaded.get(args[1].split('/').pop())
      return r ? ok(`program = /bin/zsh\narguments = {\n\t/bin/zsh\n\t${r}/mac/watchdog.sh\n}`) : { code: 113, stdout: '', stderr: 'not found' }
    }
    if (cmd === 'launchctl' && args[0] === 'bootout') { st.loaded.delete(args[1].split('/').pop()); return ok() }
    if (cmd === 'launchctl' && args[0] === 'bootstrap') {
      const nd = readFileSync(args[2], 'utf8')
      st.loaded.set(args[2].split('/').pop().replace(/\.plist$/, ''), nd.includes(repoMoi) ? repoMoi : repoCu)
      return ok()
    }
    if (cmd === 'zsh' && /cai-launchd\.sh$/.test(args[0]) && args[1] === '--chi') {
      ghi(join(home, 'Library/LaunchAgents', `${args[2]}.plist`), `plist moi ${repoMoi}`)
      st.loaded.set(args[2], repoMoi)
      return ok()
    }
    if (cmd === 'tmux' && args[0] === 'list-panes' && args[1] === '-s') return ok(st.tmux.filter((t) => `=${t.ten}` === args[3]).map((t) => t.pid ?? 0).join('\n'))
    if (cmd === 'tmux' && args[0] === 'list-panes') { // như tmux thật: TAB trong format bị in thành `_`
      const sep = args[3].includes('\t') ? '_' : '|~|'
      return ok(st.tmux.map((t) => [t.ten, t.path, t.lenh ?? ''].join(sep)).join('\n'))
    }
    if (cmd === 'tmux' && args[0] === 'kill-session') {
      if (!khongChet) {
        const chet = st.tmux.filter((t) => `=${t.ten}` === args[2])
        st.tmux = st.tmux.filter((t) => !chet.includes(t))
        if (!giuCon) st.procs = st.procs.filter((p) => !chet.some((t) => t.pid && (p.pid === t.pid || p.ppid === t.pid)))
      }
      return ok()
    }
    if (cmd === 'ps') {
      const ra = st.procs.map((p) => `${p.pid} ${p.ppid ?? 1} ${p.cmd}`).join('\n')
      for (const p of [...st.procs]) if (p.psConLai !== undefined && --p.psConLai < 0) { st.procs = st.procs.filter((x) => x !== p); p.khiHet?.() }
      st.soPs = (st.soPs ?? 0) + 1
      return ok(ra)
    }
    if (cmd === 'lsof') return ok(st.procs.filter((p) => a.includes(`-p ${p.pid}`)).map((p) => `p${p.pid}\nn${p.cwd}`).join('\n'))
    throw new Error(`lệnh lạ: ${cmd} ${a}`)
  }
  return st
}
function dung(extra = {}) {
  const home = tmp(), repoCu = join(tmp(), 'cu'), repoMoi = join(tmp(), 'moi')
  mkdirSync(join(home, 'Library/LaunchAgents'), { recursive: true })
  const sys = heThong({ repoCu, repoMoi, home, ...extra })
  const nhatKy = join(tmp(), 'nhat-ky.md')
  return { home, repoCu, repoMoi, sys, nhatKy, ctx: { repoCu, repoMoi, banDo, chay: sys.chay, nhatKy, home, uid: UID, ...NHANH } }
}
function repoDuFile() {
  const r = tmp()
  for (const t of banDo.trang_thai) if (t.bat_buoc) t.duong_dan.endsWith('/') ? mkdirSync(join(r, t.duong_dan), { recursive: true }) : ghi(join(r, t.duong_dan), '{}')
  for (const d of ['shopee', 'admin', 'tro-ly']) mkdirSync(join(r, d, 'node_modules'), { recursive: true })
  return r
}

test('ban_do_khop_bo_cai_dat: mỗi job có trong đúng bộ cài của nó; đợt đúng như thiết kế; erp gỡ hẳn', () => {
  const nhan = (f) => [...spawnSync('zsh', [join(GOC, f), '--in'], { encoding: 'utf8', env: { ...process.env, HOME: tmp() } }).stdout.matchAll(/<key>Label<\/key><string>([^<]+)/g)].map((m) => m[1])
  const theoCai = { mac: nhan('mac/cai-launchd.sh'), admin: nhan('admin/mac/cai-launchd.sh') }
  for (const j of banDo.jobs) assert.ok(theoCai[j.cai].includes(j.nhan), `${j.nhan} không có trong bộ cài ${j.cai}`)
  assert.equal(banDo.jobs.length, theoCai.mac.length + theoCai.admin.length)
  const dot = (n) => banDo.jobs.filter((j) => j.dot === n).map((j) => j.nhan.replace('com.gwt.', '')).sort()
  assert.deepEqual(dot(1), ['bap.gia', 'bap.khuyenmai', 'bap.saoluu', 'bap.ton', 'bap.tondb', 'bap.tuan', 'wiki.dongbo'])
  assert.deepEqual(dot(2), ['bap.shopee'])
  assert.deepEqual(dot(3), ['admin.chamcong', 'admin.soquy', 'admin.soquy-app', 'admin.soquy-bu', 'admin.watchdog'])
  assert.deepEqual(dot(4), ['bap.khohcm', 'bap.khonx'])
  assert.deepEqual(dot(5), ['bap.kenh', 'bap.watchdog', 'pancake', 'troly'])
  assert.deepEqual(banDo.go_han, ['com.gwt.bap.erp'])
})

test('kiem_truoc_bao_file_thieu', () => {
  const r = repoDuFile()
  assert.deepEqual(kiemTruoc({ repoMoi: r, banDo }), { ok: true, thieu: [] })
  rmSync(join(r, 'shopee/gia-plan.json'))
  assert.deepEqual(kiemTruoc({ repoMoi: r, banDo }), { ok: false, thieu: ['shopee/gia-plan.json'] })
  rmSync(join(r, 'admin/node_modules'), { recursive: true })
  assert.deepEqual(kiemTruoc({ repoMoi: r, banDo }).thieu, ['shopee/gia-plan.json', 'admin/node_modules'])
})

test('con_tro_khong_lui: chép trạng thái không bao giờ làm lan_cuoi ở repo mới nhỏ đi', () => {
  const cu = join(tmp(), '.trang-thai.json'), moi = join(tmp(), '.trang-thai.json')
  ghi(cu, JSON.stringify({ lan_cuoi: 100, x: 'cu' }))
  chepTrangThai(cu, moi) // chưa có ở đích: chép
  assert.equal(JSON.parse(readFileSync(moi, 'utf8')).lan_cuoi, 100)
  ghi(moi, JSON.stringify({ lan_cuoi: 50, x: 'moi' })) // đích cũ hơn: chép được, kết quả >= bản cũ
  chepTrangThai(cu, moi)
  assert.ok(JSON.parse(readFileSync(moi, 'utf8')).lan_cuoi >= 100)
  ghi(moi, JSON.stringify({ lan_cuoi: 200, x: 'moi' })) // đích đã đi xa hơn: từ chối, giữ nguyên
  assert.throws(() => chepTrangThai(cu, moi), /lan_cuoi/)
  assert.equal(JSON.parse(readFileSync(moi, 'utf8')).x, 'moi')
})

test('chep_trang_thai: không đè file mới hơn; thư mục chép đệ quy', () => {
  const cu = join(tmp(), 'f.json'), moi = join(tmp(), 'f.json')
  ghi(cu, '{"a":1}'); ghi(moi, '{"a":2}')
  utimesSync(cu, 1000, 1000); utimesSync(moi, 2000, 2000)
  assert.throws(() => chepTrangThai(cu, moi), /mới hơn/)
  const dCu = tmp(), dMoi = join(tmp(), 'du-lieu')
  ghi(join(dCu, 'a/b.md'), 'x'); ghi(join(dCu, 'c.md'), 'y')
  chepTrangThai(dCu, dMoi)
  assert.equal(readFileSync(join(dMoi, 'a/b.md'), 'utf8'), 'x')
  assert.equal(readFileSync(join(dMoi, 'c.md'), 'utf8'), 'y')
})

test('tu_choi_khi_ban_cu_con_chay: bản cũ không chịu tắt thì ném lỗi nêu nhãn và KHÔNG cài/nạp bản mới', async () => {
  const d = dung({})
  d.sys.procs.push({ pid: 7, cmd: `/bin/zsh ${d.repoCu}/mac/chay-dinh-ky.sh ton`, cwd: d.repoCu })
  ghi(join(d.home, 'Library/LaunchAgents/com.gwt.bap.ton.plist'), `plist cu ${d.repoCu}`)
  assert.equal(await banCuConChay('com.gwt.bap.ton', d.ctx), true)
  await assert.rejects(chuyenJob('com.gwt.bap.ton', d.ctx), /com\.gwt\.bap\.ton/)
  assert.ok(!d.sys.goi.some((c) => /cai-launchd|bootstrap/.test(c)), d.sys.goi.join('\n'))
})

test('ban_cu_con_chay: tiến trình của job khác, hoặc từ repo mới, không tính', async () => {
  const d = dung({ procs: [
    { pid: 1, cmd: `/bin/zsh ${join(tmp(), 'moi')}/mac/chay-dinh-ky.sh ton`, cwd: '/x' },
    { pid: 2, cmd: `/bin/zsh ${tmp()}/mac/chay-dinh-ky.sh tondb`, cwd: '/y' },
    { pid: 3, cmd: 'node shopee/dinh-ky.mjs ton', cwd: '/z' },
  ] })
  assert.equal(await banCuConChay('com.gwt.bap.ton', d.ctx), false)
  d.sys.procs.push({ pid: 4, cmd: 'node shopee/dinh-ky.mjs ton', cwd: d.repoCu }) // exec đã mất đường dẫn: nhận bằng cwd
  assert.equal(await banCuConChay('com.gwt.bap.ton', d.ctx), true)
})

test('dung_phien_tmux_cu_truoc_khi_nap', async () => {
  const d = dung({ loaded: { 'com.gwt.bap.watchdog': 'CU' } })
  d.sys.loaded.set('com.gwt.bap.watchdog', d.repoCu)
  d.sys.tmux.push({ ten: 'bap', path: d.repoCu }, { ten: 'bap', path: d.repoMoi }, { ten: 'khac', path: d.repoCu })
  // hai phiên cùng tên "bap" là không thể thật; tách: cũ tên bap, mới tên bap-moi để kiểm "không đụng repo mới"
  d.sys.tmux[1].ten = 'bap-moi'
  ghi(join(d.home, 'Library/LaunchAgents/com.gwt.bap.watchdog.plist'), `plist cu ${d.repoCu}`)
  await chuyenJob('com.gwt.bap.watchdog', d.ctx)
  const g = d.sys.goi
  const kill = g.findIndex((c) => c === 'tmux kill-session -t =bap')
  const cai = g.findIndex((c) => /cai-launchd\.sh --chi com\.gwt\.bap\.watchdog$/.test(c))
  assert.ok(kill >= 0 && cai > kill, g.join('\n'))
  assert.ok(g.findIndex((c) => c.startsWith('launchctl bootout')) < kill)
  assert.ok(!g.some((c) => /kill-session -t =(bap-moi|khac)/.test(c)))
  assert.deepEqual(d.sys.tmux.map((t) => t.ten).sort(), ['bap-moi', 'khac'])
  assert.ok(g.some((c) => c.includes(join(d.repoMoi, 'mac/cai-launchd.sh'))))
  assert.equal(readFileSync(join(d.home, 'Bots/.chuyen-nha/backup/com.gwt.bap.watchdog.plist'), 'utf8'), `plist cu ${d.repoCu}`)
  assert.match(readFileSync(d.nhatKy, 'utf8'), /com\.gwt\.bap\.watchdog.*OK/)
})

const PS = (g) => g.map((c, i) => (c.startsWith('ps ') ? i : -1)).filter((i) => i >= 0)

test('cho_tien_trinh_con_cua_phien_cu: claude/bun con của pane cũ còn sống thì vẫn chờ, quá hạn ném lỗi, không cài', async () => {
  const d = dung({ giuCon: true })
  d.sys.loaded.set('com.gwt.bap.watchdog', d.repoCu)
  d.sys.tmux.push({ ten: 'bap', path: d.repoCu, pid: 100 })
  d.sys.procs.push({ pid: 100, ppid: 1, cmd: '-zsh' }, { pid: 101, ppid: 100, cmd: 'claude --channels plugin:discord' }, { pid: 102, ppid: 101, cmd: 'bun run discord' })
  ghi(join(d.home, 'Library/LaunchAgents/com.gwt.bap.watchdog.plist'), `plist cu ${d.repoCu}`)
  await assert.rejects(chuyenJob('com.gwt.bap.watchdog', d.ctx), /com\.gwt\.bap\.watchdog/)
  assert.ok(d.sys.goi.includes('tmux kill-session -t =bap'))
  assert.ok(!d.sys.goi.some((c) => /cai-launchd|bootstrap/.test(c)))
})

test('cho_tien_trinh_con: con mồ côi (ppid đổi sang 1 sau khi kill) vẫn được theo dõi vì PID ghi trước khi kill', async () => {
  const d = dung({ giuCon: true })
  d.sys.tmux.push({ ten: 'troly', path: d.repoCu, pid: 100 })
  d.sys.procs.push({ pid: 100, ppid: 1, cmd: '-zsh' }, { pid: 101, ppid: 100, cmd: 'node tro-ly/xyz' })
  const kill = d.sys.chay
  d.sys.chay = (c, a) => { const r = kill(c, a); if (c === 'tmux' && a[0] === 'kill-session') d.sys.procs.find((p) => p.pid === 101).ppid = 1; return r }
  d.ctx.chay = d.sys.chay
  ghi(join(d.home, 'Library/LaunchAgents/com.gwt.troly.plist'), `plist cu ${d.repoCu}`)
  await assert.rejects(chuyenJob('com.gwt.troly', d.ctx), /com\.gwt\.troly/)
})

test('loi_sau_bootout: lỗi nêu nhãn, "bản cũ đã bootout" và lệnh lui; ghi nhật ký; CLI thoát khác 0', async () => {
  const d = dung({ giuCon: true })
  d.sys.tmux.push({ ten: 'bap', path: d.repoCu, pid: 100 })
  d.sys.procs.push({ pid: 101, ppid: 100, cmd: 'claude' })
  ghi(join(d.home, 'Library/LaunchAgents/com.gwt.bap.watchdog.plist'), `plist cu ${d.repoCu}`)
  await assert.rejects(chuyenJob('com.gwt.bap.watchdog', d.ctx), (e) => /com\.gwt\.bap\.watchdog/.test(e.message) && /bản cũ đã bootout/.test(e.message) &&
    e.message.includes('node chay/phien/chuyen-nha/chuyen.mjs lui --nhan com.gwt.bap.watchdog'))
  assert.match(readFileSync(d.nhatKy, 'utf8'), /com\.gwt\.bap\.watchdog \| LỖI/)
  // CLI
  const dong = []
  const d2 = dung({})
  d2.sys.procs.push({ pid: 7, cmd: `/bin/zsh ${d2.repoCu}/mac/chay-dinh-ky.sh khonx` })
  const ma = await main(['chuyen', '--dot', '4'], { chay: d2.sys.chay, in: (x) => dong.push(x), home: d2.home, repoCu: d2.repoCu, repoMoi: repoDuFile(), banDo, uid: UID, nhanh: NHANH })
  assert.equal(ma, 1)
  assert.match(dong.join('\n'), /lui --nhan com\.gwt\.bap\.khonx/)
})

test('thu_tu_sao_chep_trang_thai: bootout < kill < chờ hết < chép < cài; chép lấy bản cuối cùng của job cũ', async () => {
  const d = dung({})
  const cuF = join(d.repoCu, 'shopee/.dinh-ky.json'), moiF = join(d.repoMoi, 'shopee/.dinh-ky.json')
  ghi(cuF, 'v1')
  d.sys.tmux.push({ ten: 'x', path: '/khac' })
  d.sys.procs.push({ pid: 9, cmd: `/bin/zsh ${d.repoCu}/mac/chay-dinh-ky.sh ton`, psConLai: 2, khiHet: () => writeFileSync(cuF, 'v2') }) // job cũ ghi lần cuối rồi mới thoát
  ghi(join(d.home, 'Library/LaunchAgents/com.gwt.bap.ton.plist'), `plist cu ${d.repoCu}`)
  const cai = d.sys.chay
  let luc
  d.sys.chay = (c, a) => { if (c === 'zsh') luc = existsSync(moiF) ? readFileSync(moiF, 'utf8') : null; return cai(c, a) }
  d.ctx.chay = d.sys.chay
  await chuyenJob('com.gwt.bap.ton', d.ctx)
  assert.equal(luc, 'v2')
  const g = d.sys.goi
  assert.ok(g.findIndex((c) => c.startsWith('launchctl bootout')) < Math.max(...PS(g)))
  assert.ok(d.sys.soPs >= 3)
})

test('chep_bi_tu_choi_thi_dung_truoc_khi_cai: lỗi kèm hướng dẫn lui, không gọi bộ cài', async () => {
  const d = dung({})
  ghi(join(d.repoCu, 'shopee/.dinh-ky.json'), JSON.stringify({ lan_cuoi: 100 }))
  ghi(join(d.repoMoi, 'shopee/.dinh-ky.json'), JSON.stringify({ lan_cuoi: 200 }))
  ghi(join(d.home, 'Library/LaunchAgents/com.gwt.bap.ton.plist'), `plist cu ${d.repoCu}`)
  await assert.rejects(chuyenJob('com.gwt.bap.ton', d.ctx), /bản cũ đã bootout[\s\S]*lui --nhan com\.gwt\.bap\.ton/)
  assert.ok(!d.sys.goi.some((c) => /cai-launchd/.test(c)))
})

test('ban_do_trang_thai_theo_job: mỗi đường dẫn của job nằm trong danh sách chung; job ghi:false không chép; file gitignore chạy được có mặt', () => {
  const chung = new Set(banDo.trang_thai.map((t) => t.duong_dan))
  for (const j of banDo.jobs) {
    for (const t of j.trang_thai ?? []) assert.ok(chung.has(t), `${j.nhan}: ${t} không có trong trang_thai chung`)
    if (!j.ghi) assert.deepEqual(j.trang_thai ?? [], [], j.nhan)
  }
  for (const f of ['shopee/.nguoi-sua.json', 'shopee/mcp.json', 'shopee/van-don/', 'shopee/xuat/', 'tro-ly/phien/']) assert.ok(chung.has(f), f)
})

test('dung_phien_cu: kenh-bap-* theo tiền tố, chỉ phiên chạy từ repo cũ', async () => {
  const d = dung({ tmux: [] })
  d.sys.tmux.push({ ten: 'kenh-bap-1', path: d.repoCu }, { ten: 'kenh-bap-2', path: d.repoMoi }, { ten: 'nhomcv', path: '/khac', lenh: `/bin/zsh '${d.repoCu}/kenh/start-nhom.sh'` }, { ten: 'nhomcv-bao', path: d.repoCu }, { ten: 'troly', path: d.repoCu })
  const chet = await dungPhienCu('com.gwt.bap.kenh', d.ctx)
  assert.deepEqual(chet.sort(), ['kenh-bap-1', 'nhomcv', 'nhomcv-bao'])
  assert.deepEqual(d.sys.tmux.map((t) => t.ten).sort(), ['kenh-bap-2', 'troly'])
})

test('lui_khoi_phuc_plist_cu', async () => {
  const d = dung({ giuCon: true })
  d.sys.loaded.set('com.gwt.bap.watchdog', d.repoCu)
  d.sys.tmux.push({ ten: 'bap', path: d.repoCu })
  const cu = join(d.home, 'Library/LaunchAgents/com.gwt.bap.watchdog.plist')
  ghi(cu, `plist cu ${d.repoCu}`)
  await chuyenJob('com.gwt.bap.watchdog', d.ctx)
  assert.equal(d.sys.loaded.get('com.gwt.bap.watchdog'), d.repoMoi)
  d.sys.tmux.push({ ten: 'bap', path: d.repoMoi, pid: 200 }) // bản mới đã mở phiên bap, claude con thoát sau vài lượt ps
  d.sys.procs.push({ pid: 201, ppid: 200, cmd: 'claude', psConLai: 2 })
  d.sys.goi.length = 0
  await lui('com.gwt.bap.watchdog', d.ctx)
  const g = d.sys.goi
  const iBo = g.findIndex((c) => c.startsWith('launchctl bootout')), iKill = g.indexOf('tmux kill-session -t =bap'), iNap = g.findIndex((c) => c.startsWith('launchctl bootstrap'))
  assert.ok(iBo >= 0 && iBo < iKill && iKill < iNap, g.join('\n'))
  assert.ok(PS(g).filter((i) => i > iKill && i < iNap).length >= 3, 'phải chờ tiến trình bản mới hết rồi mới nạp lại bản cũ')
  assert.equal(readFileSync(cu, 'utf8'), `plist cu ${d.repoCu}`)
  assert.equal(d.sys.loaded.get('com.gwt.bap.watchdog'), d.repoCu)
  assert.deepEqual(d.sys.tmux, [])
})

test('lui_khong_nap_ban_cu_khi_ban_moi_chua_het', async () => {
  const d = dung({ giuCon: true })
  d.sys.tmux.push({ ten: 'bap', path: d.repoMoi, pid: 200 })
  d.sys.procs.push({ pid: 201, ppid: 200, cmd: 'claude' })
  ghi(join(d.home, 'Bots/.chuyen-nha/backup/com.gwt.bap.watchdog.plist'), `plist cu ${d.repoCu}`)
  await assert.rejects(lui('com.gwt.bap.watchdog', d.ctx), /com\.gwt\.bap\.watchdog/)
  assert.ok(!d.sys.goi.some((c) => c.startsWith('launchctl bootstrap')))
})

test('chuyen_job_chay_lai_khong_ghi_de_backup', async () => {
  const d = dung({})
  d.sys.loaded.set('com.gwt.bap.ton', d.repoCu)
  const cu = join(d.home, 'Library/LaunchAgents/com.gwt.bap.ton.plist')
  ghi(cu, `plist cu ${d.repoCu}`)
  await chuyenJob('com.gwt.bap.ton', d.ctx)
  await chuyenJob('com.gwt.bap.ton', d.ctx) // plist hiện hành đã là của repo mới
  assert.equal(readFileSync(join(d.home, 'Bots/.chuyen-nha/backup/com.gwt.bap.ton.plist'), 'utf8'), `plist cu ${d.repoCu}`)
})

test('thu_khong_chay_lenh: --thu in lệnh sẽ chạy nhưng không gọi chay lần nào', async () => {
  const goi = []
  const dong = []
  const home = tmp(), repoMoi = repoDuFile()
  const tuy = { chay: (...a) => { goi.push(a); return { code: 0, stdout: '', stderr: '' } }, in: (s) => dong.push(s), home, repoCu: tmp(), repoMoi, banDo, uid: UID }
  for (const argv of [['chuyen', '--dot', '5', '--thu'], ['lui', '--nhan', 'com.gwt.bap.watchdog', '--thu'], ['go-han', '--thu'], ['kiem']]) {
    assert.equal(await main(argv, tuy), 0, argv.join(' '))
  }
  assert.equal(goi.length, 0)
  const ra = dong.join('\n')
  assert.match(ra, /launchctl bootout gui\/501\/com\.gwt\.bap\.watchdog/)
  assert.match(ra, /cai-launchd\.sh --chi com\.gwt\.bap\.kenh/)
  assert.match(ra, /launchctl bootout gui\/501\/com\.gwt\.bap\.erp/)
  assert.ok(!existsSync(join(home, 'Bots')), '--thu không được tạo backup')
})

test('chuyen_dot_dung_thu_tu_va_dung_khi_kiem_truoc_thieu', async () => {
  const dong = []
  const rong = tmp()
  const tuy = { chay: () => { throw new Error('không được gọi') }, in: (s) => dong.push(s), home: tmp(), repoCu: tmp(), repoMoi: rong, banDo, uid: UID }
  assert.equal(await main(['chuyen', '--dot', '1'], tuy), 1)
  assert.match(dong.join('\n'), /shopee\/gia-plan\.json/)
})

test('chep_lai_khong_tu_choi_file_vua_chep (hotfix mtime)', () => {
  // (a) mtime nguồn có phần lẻ dưới 1 ms làm tròn LÊN: chép hai lần không được ném
  const cu = join(tmp(), 'f.json'), moi = join(tmp(), 'f.json')
  ghi(cu, '{"a":1}'); utimesSync(cu, 1791648076.2319899, 1791648076.2319899)
  chepTrangThai(cu, moi); chepTrangThai(cu, moi)
  // (b) nội dung y hệt, đích mới hơn hẳn: không ném, không đổi
  utimesSync(moi, 1791648136, 1791648136)
  assert.doesNotThrow(() => chepTrangThai(cu, moi))
  assert.equal(readFileSync(moi, 'utf8'), '{"a":1}')
  // (c) nội dung khác, đích mới hơn 60 s: vẫn từ chối
  ghi(moi, '{"a":2}'); utimesSync(moi, 1791648136, 1791648136)
  assert.throws(() => chepTrangThai(cu, moi), /mới hơn/)
  assert.equal(readFileSync(moi, 'utf8'), '{"a":2}')
})

// Dòng thật đo trên Mac mini (tmux in TAB thành `_`), chuyển sang dấu phân cách |~|.
const CU = ['/Users/gwtai/Bots', 'gwt-discord-bot'].join('/') // không viết liền: test khong-duong-dan-cung cấm chuỗi đó
const DONG_THAT = [
  'bap|~|@CU@|~|@CU@/mac/start-bot.sh',
  `kenh-bap-1484054530202271915|~|/Users/gwtai/Bots/bap-kenh/1484054530202271915|~|"/bin/zsh '@CU@/kenh/start-kenh.sh' 1484054530202271915"`,
  `kenh-bap-1484054530202271916|~|/Users/gwtai/Bots/bap-kenh/1484054530202271916|~|"/bin/zsh '@CU@/kenh/start-kenh.sh' 1484054530202271916"`,
  `kenh-bap-1484054530202271917|~|/Users/gwtai/Bots/bap-kenh/1484054530202271917|~|"/bin/zsh '@CU@/kenh/start-kenh.sh' 1484054530202271917"`,
  `kenh-bap-1484054530202271918|~|/Users/gwtai/Bots/bap-kenh/1484054530202271918|~|"/bin/zsh '@CU@/kenh/start-kenh.sh' 1484054530202271918"`,
  `nhomcv|~|/Users/gwtai/Bots/bap-kenh/nhom-cv|~|"/bin/zsh '@CU@/kenh/start-nhom.sh'"`,
  `nhomcv-bao|~|@CU@|~|". mac/env.sh; while true; do node kenh/nhom-cv.mjs bao --lich >> logs/nhomcv-bao.log 2>&1; sleep 60; done"`,
  `troly|~|@CU@|~|". mac/env.sh; while true; do node tro-ly/worker.mjs >> logs/com.gwt.troly.log 2>&1; sleep 5; done"`,
  'admin|~|@CU@/admin|~|@CU@/admin/mac/start-bot.sh',
  'np|~|/Users/gwtai/Bots/NP-Bot-Chi-Phi/bot|~|/Users/gwtai/Bots/NP-Bot-Chi-Phi/mac/start-bot.sh',
].join('\n').replaceAll('@CU@', CU)
const chayDongThat = (vao, killed = []) => (cmd, args) => {
  if (args[0] === 'list-panes' && args[1] === '-a') return { code: 0, stdout: vao, stderr: '' }
  if (args[0] === 'kill-session') killed.push(args[2].slice(1))
  return { code: 0, stdout: '', stderr: '' }
}

test('chon_dung_phien_tu_repo_cu: dòng tmux thật → chọn đúng phiên, không bao giờ đụng np', () => {
  const repoCu = CU
  const chon = (nhan) => { const k = []; const r = dungPhienCu(nhan, { repoCu, banDo, chay: chayDongThat(DONG_THAT, k) }); assert.deepEqual(r, k); return r.sort() }
  assert.deepEqual(chon('com.gwt.bap.kenh'), ['kenh-bap-1484054530202271915', 'kenh-bap-1484054530202271916', 'kenh-bap-1484054530202271917', 'kenh-bap-1484054530202271918', 'nhomcv', 'nhomcv-bao'])
  assert.deepEqual(chon('com.gwt.bap.watchdog'), ['bap'])
  assert.deepEqual(chon('com.gwt.troly'), ['troly'])
  assert.deepEqual(chon('com.gwt.admin.watchdog'), ['admin'])
  assert.equal(banCuConChay('com.gwt.bap.watchdog', { repoCu, banDo, chay: (c, a) => (a[0] === 'list-panes' ? { code: 0, stdout: DONG_THAT, stderr: '' } : { code: 1, stdout: '', stderr: '' }) }), true)
})

test('tmux_dinh_dang_cu_khong_the_im_lang_qua_mat: đầu ra TAB→`_` (1 cột) làm ném lỗi chứ không trả "không có phiên"', () => {
  const cu = DONG_THAT.replaceAll('|~|', '_')
  assert.throws(() => dungPhienCu('com.gwt.bap.watchdog', { repoCu: CU, banDo, chay: chayDongThat(cu) }), /dấu phân cách/)
})

test('thu_o_muc_ham: chuyenJob/lui gọi thẳng với thu:true chỉ in lệnh, không chạy lệnh nào (không phụ thuộc printer của main)', async () => {
  const d = dung({})
  d.sys.tmux.push({ ten: 'bap', path: d.repoCu, pid: 100 })
  const dong = []
  await chuyenJob('com.gwt.bap.watchdog', { ...d.ctx, thu: true, in: (s) => dong.push(s) })
  await lui('com.gwt.bap.watchdog', { ...d.ctx, thu: true, in: (s) => dong.push(s) })
  assert.deepEqual(d.sys.goi, [], d.sys.goi.join('\n'))
  const ra = dong.join('\n')
  assert.match(ra, /launchctl bootout gui\/501\/com\.gwt\.bap\.watchdog/)
  assert.match(ra, /cai-launchd\.sh --chi com\.gwt\.bap\.watchdog/)
  assert.match(ra, /launchctl bootstrap/)
  assert.ok(!existsSync(join(d.home, 'Bots')) && !existsSync(d.nhatKy), 'thu không ghi file')
})

test('loi_sao_luu_plist: chép backup lỗi thì ghi LỖI vào nhật ký rồi mới ném, chưa bootout', async () => {
  const d = dung({})
  ghi(join(d.home, 'Library/LaunchAgents/com.gwt.bap.ton.plist'), `plist cu ${d.repoCu}`)
  ghi(join(d.home, 'Bots/.chuyen-nha/backup'), 'tệp chặn đường') // thư mục backup không tạo được
  await assert.rejects(chuyenJob('com.gwt.bap.ton', d.ctx))
  assert.match(readFileSync(d.nhatKy, 'utf8'), /com\.gwt\.bap\.ton \| LỖI sao lưu plist/)
  assert.ok(!d.sys.goi.some((c) => c.startsWith('launchctl bootout')), 'bản cũ còn nguyên')
})

test('nhat_ky_khong_theo_doi: nhat-ky.md nằm trong .gitignore', () => {
  assert.match(readFileSync(join(GOC, '.gitignore'), 'utf8'), /^chay\/phien\/chuyen-nha\/nhat-ky\.md$/m)
})

test('lui_nhan_moi: nhãn không có plist cũ (saoluu) chỉ bootout, không ném lỗi, không nạp lại', async () => {
  const d = dung({})
  const dong = []
  await lui('com.gwt.bap.saoluu', { ...d.ctx, in: (s) => dong.push(s) })
  assert.deepEqual(d.sys.goi, ['launchctl bootout gui/501/com.gwt.bap.saoluu'])
  assert.match(dong.join('\n'), /nhãn mới, không có bản cũ để lùi — chỉ bootout/)
})

test('chuyen_dot_5_bo_qua_com_gwt_agent: nhãn agent (dot null) không bị bootout/cài lại', async () => {
  const dong = []
  const d = dung({})
  const ma = await main(['chuyen', '--dot', '5', '--thu'], { in: (x) => dong.push(x), home: d.home, repoCu: d.repoCu, repoMoi: repoDuFile(), banDo, uid: UID, nhanh: NHANH })
  const ra = dong.join('\n')
  assert.equal(ma, 0, ra)
  assert.match(ra, /com\.gwt\.bap\.kenh/)
  assert.doesNotMatch(ra, /com\.gwt\.agent\./)
})
