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
function heThong({ repoCu, repoMoi, home, tmux = [], procs = [], loaded = {}, khongChet = false }) {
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
    if (cmd === 'tmux' && args[0] === 'list-panes') return ok(st.tmux.map((t) => `${t.ten}\t${t.path}\t${t.lenh ?? ''}`).join('\n'))
    if (cmd === 'tmux' && args[0] === 'kill-session') {
      if (!khongChet) st.tmux = st.tmux.filter((t) => `=${t.ten}` !== args[2])
      return ok()
    }
    if (cmd === 'ps') return ok(st.procs.map((p) => `${p.pid} ${p.cmd}`).join('\n'))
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
  assert.deepEqual(dot(1), ['bap.gia', 'bap.khuyenmai', 'bap.ton', 'bap.tondb', 'bap.tuan', 'wiki.dongbo'])
  assert.deepEqual(dot(2), ['bap.shopee'])
  assert.deepEqual(dot(3), ['admin.chamcong', 'admin.soquy', 'admin.soquy-bu', 'admin.watchdog'])
  assert.deepEqual(dot(4), ['bap.khonx'])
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

test('dung_phien_cu: kenh-bap-* theo tiền tố, chỉ phiên chạy từ repo cũ', async () => {
  const d = dung({ tmux: [] })
  d.sys.tmux.push({ ten: 'kenh-bap-1', path: d.repoCu }, { ten: 'kenh-bap-2', path: d.repoMoi }, { ten: 'nhomcv', path: '/khac', lenh: `/bin/zsh '${d.repoCu}/kenh/start-nhom.sh'` }, { ten: 'nhomcv-bao', path: d.repoCu }, { ten: 'troly', path: d.repoCu })
  const chet = await dungPhienCu('com.gwt.bap.kenh', d.ctx)
  assert.deepEqual(chet.sort(), ['kenh-bap-1', 'nhomcv', 'nhomcv-bao'])
  assert.deepEqual(d.sys.tmux.map((t) => t.ten).sort(), ['kenh-bap-2', 'troly'])
})

test('lui_khoi_phuc_plist_cu', async () => {
  const d = dung({})
  d.sys.loaded.set('com.gwt.bap.watchdog', d.repoCu)
  d.sys.tmux.push({ ten: 'bap', path: d.repoCu })
  const cu = join(d.home, 'Library/LaunchAgents/com.gwt.bap.watchdog.plist')
  ghi(cu, `plist cu ${d.repoCu}`)
  await chuyenJob('com.gwt.bap.watchdog', d.ctx)
  assert.equal(d.sys.loaded.get('com.gwt.bap.watchdog'), d.repoMoi)
  d.sys.tmux.push({ ten: 'bap', path: d.repoMoi }) // bản mới đã mở phiên bap
  await lui('com.gwt.bap.watchdog', d.ctx)
  assert.equal(readFileSync(cu, 'utf8'), `plist cu ${d.repoCu}`)
  assert.equal(d.sys.loaded.get('com.gwt.bap.watchdog'), d.repoCu)
  assert.deepEqual(d.sys.tmux, [])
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
