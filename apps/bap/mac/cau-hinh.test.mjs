// node --test mac/cau-hinh.test.mjs : cấu hình Bắp phải chạy được trên Mac mini (không còn đường dẫn D:\ cứng)
// và vẫn khoá các chỗ chứa bí mật trên Mac. Sinh ra khi chuyển Bắp từ máy Windows sang Mac mini (2026-10-05).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const GOC = join(dirname(fileURLToPath(import.meta.url)), '..')
const doc = (f) => readFileSync(join(GOC, f), 'utf8')
const settings = JSON.parse(doc('bot-settings.json'))
const lenhHook = Object.values(settings.hooks).flat().flatMap((h) => h.hooks).map((h) => [h.command, ...(h.args ?? [])].join(' '))

test('không còn đường dẫn ổ D:\\ cứng trong cấu hình và CLAUDE.md', () => {
  assert.doesNotMatch(doc('bot-settings.json'), /D:\\\\/)
  assert.doesNotMatch(doc('CLAUDE.md'), /D:\\/)
})

test('hook gọi theo $CLAUDE_PROJECT_DIR và trỏ tới file có thật', () => {
  assert.ok(lenhHook.length >= 3)
  for (const l of lenhHook) {
    const m = l.match(/\$CLAUDE_PROJECT_DIR\/(hooks\/[\w-]+\.mjs)/)
    assert.ok(m, `hook phải dùng $CLAUDE_PROJECT_DIR: ${l}`)
    assert.ok(existsSync(join(GOC, m[1])), `không có file ${m[1]}`)
  }
})

test('chặn đọc chỗ chứa bí mật trên Mac', () => {
  const deny = settings.permissions.deny
  for (const d of ['Read(//Users/*/.ssh/**)', 'Read(//Users/*/Bots/.secrets/**)', 'Read(//Users/*/Bots/NP-Bot-Chi-Phi/**)',
    'Read(**/token.json)', 'Read(**/credentials.json)', 'Read(**/.env*)'])
    assert.ok(deny.includes(d), `thiếu deny ${d}`)
})

test('Xem ảnh: mọi phiên Bắp tải được tệp, đọc đúng inbox của mình; bí mật trong ~/.claude vẫn deny', () => {
  const D = 'mcp__plugin_discord_discord__download_attachment'
  for (const f of ['bot-settings.json', 'kenh/bot-settings.json']) {
    const { allow, deny } = JSON.parse(doc(f)).permissions
    assert.ok(allow.includes(D) && !deny.includes(D), f)
    for (const t of ['Read', 'Grep']) {
      assert.ok(!deny.includes(`${t}(//Users/*/.claude/**)`), `${f}: deny nguyên cụm ~/.claude che luôn ảnh inbox`)
      for (const p of ['//**/.env*', '//Users/*/.claude/*.json*', '//Users/*/.claude/.credentials*', '//Users/*/.claude/channels/*/*.json*', '//Users/*/.claude/projects/**'])
        assert.ok(deny.includes(`${t}(${p})`), `${f}: thiếu deny ${t} ${p}`)
    }
  }
  assert.ok(!JSON.parse(doc('.claude/settings.json')).permissions.deny.includes(D), 'Bắp chung chạy trong repo: deny ở đây cũng chặn')
  assert.match(doc('mac/start-bot.sh'), /INBOX="\$HOME\/\.claude\/channels\/discord\/inbox"/)
  assert.match(doc('kenh/start-nhom.sh'), /--add-dir "\$DISCORD_STATE_DIR\/inbox"/)
  for (const f of ['CLAUDE.md', 'kenh/huong-dan.md', 'kenh/huong-dan-nhom.md']) assert.match(doc(f), /download_attachment\(chat_id, message_id\)/, f)
})

// Chuyển hẳn sang Masterdata (2026-10-06): tri thức chỉ qua 3 lệnh bap_doc; bản sao file ERP không còn là nguồn của Bắp.
test('Tri thức chỉ từ Masterdata: không còn --add-dir bản sao ERP, không còn lịch com.gwt.bap.erp, CLAUDE.md không trỏ thư mục file', () => {
  assert.doesNotMatch(doc('mac/start-bot.sh').replace('--add-dir "$INBOX"', ''), /--add-dir|gwt-discord-bot-erp/)
  assert.doesNotMatch(doc('mac/cai-launchd.sh'), /viet com\.gwt\.bap\.erp\b/)
  const c = doc('CLAUDE.md')
  assert.doesNotMatch(c, /gwt-discord-bot-erp|dự phòng/)
  assert.match(c, /tim_tri_thuc/)
})

test('Shopee: Bắp gọi đúng các lệnh đã duyệt (sửa shop từ 2026-10-06), MCP được nạp, lịch 7h/18h', () => {
  const allow = settings.permissions.allow
  const BAP = ['tra_don', 'don_can_xu_ly', 'don_dang_giao', 'cap_nhat_khuyen_mai', 'mo_thread', 'tim_tri_thuc', 'doc_tai_lieu', 'so_lieu_may',
    'tim_san_pham', 'xem_giam_gia', 'xem_cach_giao', 'de_xuat_sua_shop', 'thuc_hien_sua_shop', 'bao_cao_ban_hang', 'xuat_don_hang', 'chuyen_cho_dung', 'suc_khoe_shop', 'quang_cao', 'xem_voucher', 'xem_gian_hang']
  // Phiếu vận đơn có thông tin người nhận: Bắp chỉ GỬI file qua hook, không được đọc nội dung ra chữ (review I3).
  for (const t of ['Read', 'Grep']) for (const d of ['van-don', 'xuat'])
    assert.ok(settings.permissions.deny.includes(`${t}(//Users/*/Bots/bap/apps/bap/shopee/${d}/**)`), `thiếu deny ${t} ${d}`)
  for (const t of BAP) assert.ok(allow.includes(`mcp__bap__${t}`), `thiếu allow mcp__bap__${t}`)
  assert.ok(!allow.some((t) => t.startsWith('mcp__bap__') && !BAP.includes(t.slice(10))), 'không allow lệnh bap nào khác')
  assert.ok(!allow.some((t) => t.startsWith('mcp__shopee__')), 'tên cũ mcp__shopee__ phải bỏ')
  assert.match(doc('mac/start-bot.sh'), /--mcp-config "\$DIR\/shopee\/mcp\.json"/)
  const cai = doc('mac/cai-launchd.sh')
  assert.match(cai, /com\.gwt\.bap\.shopee\s+phut:0,15,30,45 /) // mỗi 15 phút (28/12/2026: đơn hỏa tốc hạn 3 giờ); script tự lọc theo lịch
  assert.match(doc('mac/chay-dinh-ky.sh'), /shopee\)\s+exec node shopee\/ban-tin\.mjs/)
})

test('Khuyến mại: tra cứu nội bộ, chỉ nói đúng chữ trong file — không còn câu tự thêm về FB/tin nhắn riêng', () => {
  // Bản 2026-09-30 tự thêm "giá FB GWT chỉ gửi khách qua tin nhắn riêng" — sheet không có, Bắp nói như luật (Dũng bắt 2026-10-05).
  const c = doc('CLAUDE.md')
  assert.doesNotMatch(c, /tin nhắn riêng|không đăng công khai/); assert.match(c, /tra cứu NỘI BỘ/)
  assert.match(c, /Mẫu trả lời giá/) // trả lời dồn khối khó đọc (Dũng 2026-10-05)
  assert.doesNotMatch(doc('scripts/xuat-khuyen-mai.py'), /tin nhắn riêng/)
})

test('Khuyến mại: Shopee đọc trực tiếp TRƯỚC, bảng CTKM xếp thứ 2, có mục lõi Facebook (Dũng chốt 2026-10-07)', () => {
  // Bản cũ "CHỈ lấy từ file này" → Bắp báo giá ngày thường theo bảng CTKM trong khi Shopee đang bán rẻ hơn (2026-10-07).
  const c = doc('CLAUDE.md')
  const dau = c.indexOf('## Khuyến mại'), cuoi = c.indexOf('## Trả lời câu hỏi sản phẩm')
  assert.ok(dau > 0 && cuoi > dau, 'thiếu mục ## Khuyến mại đứng trước mục sản phẩm')
  const muc = c.slice(dau, cuoi)
  const shopee = muc.indexOf('tim_san_pham'), ctkm = muc.indexOf('du-lieu/khuyen-mai.md')
  assert.ok(shopee > 0 && ctkm > shopee, 'Shopee đọc trực tiếp phải đứng trước bảng CTKM')
  assert.match(muc, /xem_giam_gia/)
  assert.doesNotMatch(muc, /CHỈ lấy từ file này/)
  assert.match(muc, /Lõi POU/)
  assert.match(doc('scripts/xuat-khuyen-mai.py'), /TAB_LOI_GID = 381671627/)
})

test('CLAUDE.md có mục Đơn Shopee: dùng lệnh ở #e-com/#ai, kênh khác bảo sang #e-com, không thông tin khách', () => {
  const c = doc('CLAUDE.md')
  assert.match(c, /## Đơn Shopee/)
  assert.match(c, /tra_don/); assert.match(c, /don_can_xu_ly/); assert.match(c, /#e-com/); assert.match(c, /#ai/)
  assert.match(c, /cap_nhat_khuyen_mai/)
})

test('Thread trò chuyện: start-bot vá plugin TRƯỚC mỗi lần chạy claude; CLAUDE.md dạy mo_thread', () => {
  const sb = doc('mac/start-bot.sh')
  const va = sb.indexOf('mac/va-plugin.mjs'), cl = sb.indexOf('claude --channels')
  assert.ok(va > 0 && va < cl, 'phải vá plugin trước khi chạy claude')
  assert.ok(sb.indexOf('while true') < va, 'vá trong vòng lặp: plugin tự cập nhật thì lần chạy lại vẫn được vá')
  const c = doc('CLAUDE.md')
  assert.match(c, /## Thread trò chuyện/); assert.match(c, /mo_thread/)
  // Bản đầu viết "câu hỏi cần trao đổi qua lại → mở thread" → Bắp coi hỏi giá là hỏi một lần, không mở (thử thật 2026-10-05).
  assert.match(c, /LUÔN gọi\s+`mo_thread/); assert.doesNotMatch(c, /cần trao đổi qua lại → mở thread/)
})

test('Tri thức: CLAUDE.md dạy 3 lệnh đọc Masterdata, wiki là bản chuẩn; bí mật bap_doc ngoài tầm đọc của Bắp', () => {
  const c = doc('CLAUDE.md')
  for (const t of ['tim_tri_thuc', 'doc_tai_lieu', 'so_lieu_may']) assert.match(c, new RegExp(t))
  assert.match(c, /wiki là bản chuẩn/i)
  assert.ok(settings.permissions.deny.includes('Read(//Users/*/Bots/.secrets/**)'), 'bap-doc.env phải nằm trong vùng deny')
})

test('Đồng bộ wiki: lịch com.gwt.wiki.dongbo mỗi giờ, chạy LUÔN (không lọc git diff — lần trước lỗi thì lần sau thử lại), env ngoài repo', () => {
  const cai = doc('mac/cai-launchd.sh')
  assert.match(cai, /viet com\.gwt\.wiki\.dongbo\s+3600\s/)
  const chay = doc('mac/chay-dinh-ky.sh')
  assert.match(chay, /wiki\)/)
  const sh = doc('mac/dong-bo-wiki.sh')
  assert.match(sh, /GWT-ERP-dong-bo/); assert.match(sh, /ENV_FILE="\$HOME\/Bots\/\.secrets\/erp-dong-bo\.env"/)
  assert.match(sh, /git pull --ff-only/); assert.match(sh, /npm run --silent dong-bo-wiki/)
  assert.doesNotMatch(sh, /git diff/, 'không được bỏ qua lần chạy chỉ vì git không đổi')
})

// Chủ dự án 2026-10-06: Ollama và việc NHÚNG chỉ chạy khi cần. Lịch mỗi giờ: chỉ đồng bộ chữ (--chi-chu), không đụng Ollama.
// Chạy tay `zsh mac/dong-bo-wiki.sh --nhung`: tự bật ollama serve, nhúng, tắt (chỉ tắt cái chính nó bật, kể cả khi lỗi).
test('Ollama + nhúng chỉ khi cần: mặc định --chi-chu; --nhung bật/tắt ollama serve', () => {
  const sh = doc('mac/dong-bo-wiki.sh')
  assert.match(sh, /--chi-chu/)
  assert.match(sh, /--nhung/)
  assert.match(sh, /ollama serve/)
  assert.match(sh, /trap /, 'phải tắt Ollama kể cả khi đồng bộ lỗi')
  assert.doesNotMatch(sh, /exec npm run/, 'không exec — phải quay lại để tắt Ollama')
  assert.match(doc('RUNBOOK.md'), /không chạy thường trực/i)
})

test('Shopee định kỳ (2026-10-06): tồn kho 8:00 mỗi ngày, báo cáo tuần 8:00 thứ Hai; chạy thật ở #e-com từ 06/11/2026, ẩn số tài chính', async () => {
  const cai = doc('mac/cai-launchd.sh'), chay = doc('mac/chay-dinh-ky.sh')
  assert.match(cai, /com\.gwt\.bap\.ton\s+lich:8\s/); assert.match(cai, /com\.gwt\.bap\.tuan\s+thu:1:8\s/)
  assert.match(chay, /ton\)\s+node admin\/sales\/ctkm-thang\.mjs; exec node shopee\/dinh-ky\.mjs ton/); assert.match(chay, /tuan\)\s+exec node shopee\/dinh-ky\.mjs tuan/)
  const { KENH_DICH, TAI_CHINH_TUAN } = await import('../shopee/dinh-ky.mjs')
  assert.equal(KENH_DICH, '1484059123959205948'); assert.equal(TAI_CHINH_TUAN, false)
})

test('Trợ lý ERP (2026-10-07): launchd com.gwt.troly giữ tmux troly mỗi phút (claude treo nếu chạy thẳng dưới launchd); phiên chỉ được lệnh đọc troly + WebSearch', () => {
  assert.match(doc('mac/cai-launchd.sh'), /viet com\.gwt\.troly\s+60\s+true\s/)
  assert.match(doc('mac/chay-dinh-ky.sh'), /troly\)\s+tmux has-session -t troly .*new-session -d -s troly[\s\S]*node tro-ly\/worker\.mjs/)
  const st = JSON.parse(doc('tro-ly/settings.json'))
  const TL = ['tim_tri_thuc', 'doc_tai_lieu', 'so_lieu_may', 'doc_khuyen_mai', 'tra_don', 'don_can_xu_ly', 'tim_san_pham', 'xem_giam_gia', 'bao_cao_ban_hang', 'xuat_don_hang']
  assert.deepEqual([...st.permissions.allow].sort(), ['WebSearch', ...TL.map((t) => `mcp__troly__${t}`)].sort())
  for (const t of ['Bash', 'Edit', 'Write', 'Read', 'Grep', 'Glob', 'WebFetch', 'Agent']) assert.ok(st.permissions.deny.includes(t), t)
  assert.ok(!/sua_shop|chuan_bi|in_phieu/.test(doc('tro-ly/settings.json')), 'không lệnh sửa shop')
  assert.match(doc('tro-ly/huong-dan.md'), /CHỈ ĐỌC/)
})

test('Trợ lý ERP: khuyến mại — Shopee đọc trực tiếp TRƯỚC, bảng CTKM xếp thứ 2, có mục lõi Facebook, không lẫn lệnh của Bắp (Dũng chốt 2026-10-07)', () => {
  // Cùng quyết định với test "Khuyến mại: Shopee đọc trực tiếp TRƯỚC…" của CLAUDE.md: hai bot nội bộ đọc cùng dữ liệu nên không được trả lời ngược nhau
  // (bản đầu huong-dan.md đẩy mọi câu khuyến mại sang doc_khuyen_mai và liệt kê lệnh Shopee không thứ tự).
  const h = doc('tro-ly/huong-dan.md').replace(/\s+/g, ' ') // gộp xuống dòng: câu bị bẻ dòng trong markdown vẫn khớp
  assert.ok(h.indexOf('tim_san_pham') > 0 && h.indexOf('tim_san_pham') < h.indexOf('doc_khuyen_mai'), 'trong cả file, lệnh Shopee đọc trực tiếp nêu trước doc_khuyen_mai')
  const dau = h.indexOf('## Khuyến mại'), cuoi = h.indexOf('## Giới hạn')
  assert.ok(dau > 0 && cuoi > dau, 'thiếu mục ## Khuyến mại đứng trước mục ## Giới hạn')
  const muc = h.slice(dau, cuoi)
  const shopee = muc.indexOf('tim_san_pham'), ctkm = muc.indexOf('doc_khuyen_mai')
  assert.ok(shopee > 0 && ctkm > shopee, 'trong mục khuyến mại, Shopee đọc trực tiếp phải đứng trước bảng CTKM')
  assert.match(muc, /xem_giam_gia/)
  assert.match(muc, /Chương trình lõi Facebook/); assert.match(muc, /Chưa đọc được tab lõi/)
  assert.match(muc, /Dũng chốt 2026-10-07/)
  assert.match(muc, /chưa đọc được Shopee trực tiếp/) // lệnh Shopee lỗi → trả theo bảng CTKM, nói rõ
  assert.match(muc, /KHÔNG giải thích vì sao lệch/) // số Shopee ≠ số CTKM → ghi cả hai kèm nguồn
  // Lệnh troly không có chat_id và không có lệnh cập nhật khuyến mại (đó là của Bắp): không được dạy nhầm.
  assert.doesNotMatch(h, /cap_nhat_khuyen_mai|chat_id/)
})

test('Trợ lý ERP: tri thức nội bộ ghi nguồn bằng slug, bài hạng C/D nói cần kiểm lại, thử từ khoá khác trước khi nói kho không có (như Bắp)', () => {
  const h = doc('tro-ly/huong-dan.md').replace(/\s+/g, ' ')
  assert.match(h, /\(nguồn: wiki\/kien-thuc-nen\/clo-du\)/)
  assert.match(h, /theo wiki hạng C\/D, cần kiểm lại/)
  assert.match(h, /thử từ khoá khác/)
  assert.match(h, /kho tri thức chưa có thông tin này/)
})

// Job Pancake (spec GWT-ERP 2026-10-14-chatbot-pancake-doc-bao): launchd com.gwt.pancake mỗi phút. Script KHÔNG git pull (spec §7): job Wiki đã pull checkout dùng chung.
test('Pancake: chay-dinh-ky.sh có case pancake gọi mac/pancake-doc-bao.sh', () => {
  assert.match(doc('mac/chay-dinh-ky.sh'), /pancake\)\s+exec \/bin\/zsh mac\/pancake-doc-bao\.sh/)
})

test('Pancake: launchd com.gwt.pancake mỗi 60 giây, nhãn có trong cả hai vòng for n (bootout và bootstrap)', () => {
  const cai = doc('mac/cai-launchd.sh')
  assert.match(cai, /viet com\.gwt\.pancake 60 false \/bin\/zsh "\$DIR\/mac\/chay-dinh-ky\.sh" pancake/)
  const vong = cai.match(/^for n in .*; do$/gm) ?? []
  assert.equal(vong.length, 2)
  for (const v of vong) assert.match(v, /\bcom\.gwt\.pancake\b/)
})

test('Pancake: script không git pull (spec §7), bí mật ở ENV_FILE ngoài repo, gọi scripts/chatbot/pancake-doc-bao.mjs', () => {
  const sh = doc('mac/pancake-doc-bao.sh')
  const lenh = sh.split('\n').filter((l) => !l.trimStart().startsWith('#')).join('\n') // chú thích có nhắc "git pull": chỉ kiểm dòng lệnh
  assert.doesNotMatch(lenh, /git pull/)
  assert.match(sh, /ENV_FILE="\$HOME\/Bots\/\.secrets\/erp-pancake\.env"/)
  assert.match(sh, /scripts\/chatbot\/pancake-doc-bao\.mjs/)
})

// Phiên Bắp riêng theo kênh (spec docs/superpowers/specs/2026-10-19-bap-kenh-rieng-design.md, chủ dự án chốt 2026-10-19).
const kenhSt = JSON.parse(doc('kenh/bot-settings.json'))
test('Kênh riêng: allow lệnh chung, DON_TANG và kho serial, deny ⊇ deny của Bắp chung, không MCP bap', () => {
  const KENH = ['doc_lich_su_kenh', 'luu_tasklist', 'ghi_nho', 'tim_tri_thuc', 'doc_tai_lieu', 'so_lieu_may', 'xem_so_don_tang', 'xem_tin_don_tang', 'ghi_don_tang', 'doanh_so',
    'kho_tra_serial', 'kho_ton', 'kho_may_can_xu_ly', 'kho_doi_chieu_so', 'kho_tim_ma', 'kho_dia_diem', 'kho_kiem_ke_doi_chieu', 'kho_nhat_ky',
    'kho_kiem_ke_nhap', 'kho_kiem_ke_tu_sheet', 'kho_phan_tich', 'kho_de_xuat', 'kho_xac_nhan', 'kho_dong_bo']
  assert.deepEqual([...kenhSt.permissions.allow].sort(), ['WebSearch', ...['reply', 'fetch_messages', 'react', 'download_attachment'].map((t) => `mcp__plugin_discord_discord__${t}`),
    ...KENH.map((t) => `mcp__kenh__${t}`)].sort())
  for (const d of settings.permissions.deny) assert.ok(kenhSt.permissions.deny.includes(d), `thiếu deny ${d}`)
  assert.equal(kenhSt.permissions.defaultMode, 'dontAsk')
  for (const k of ['enabledPlugins', 'syncClaudeAiPlugins', 'syncClaudeAiSkills', 'deniedMcpServers']) assert.deepEqual(kenhSt[k], settings[k], k)
})

test('Kênh riêng: hook gọi theo $BAP_REPO (cwd phiên là thư mục kênh), trỏ file có thật, chặn Discord fail-closed', () => {
  const hooks = Object.entries(kenhSt.hooks).flatMap(([su, ds]) => ds.flatMap((h) => h.hooks.map((x) => ({ su, matcher: h.matcher, l: x.command }))))
  assert.deepEqual(hooks.map((h) => h.su).sort(), Object.keys(settings.hooks).sort())
  for (const { l } of hooks) {
    const m = l.match(/^node "\$BAP_REPO\/(hooks\/[\w-]+\.mjs)"/)
    assert.ok(m, `hook phải dùng $BAP_REPO: ${l}`); assert.ok(existsSync(join(GOC, m[1])), `không có file ${m[1]}`)
  }
  const chan = hooks.find((h) => h.su === 'PreToolUse')
  assert.equal(chan.matcher, 'mcp__plugin_discord_discord__.*')
  assert.match(chan.l, /chan-discord\.mjs" \|\| exit 2$/, 'BAP_REPO thiếu / node lỗi (exit 1 = không chặn) phải thành exit 2')
})

test('Kênh riêng: start-kenh.sh — state discord-kenh-<id>, BAP_REPO, dontAsk, vá plugin trước claude, giãn chờ, không MCP bap', () => {
  const sh = doc('kenh/start-kenh.sh')
  assert.match(sh, /DISCORD_STATE_DIR="\$HOME\/\.claude\/channels\/discord-kenh-\$ID"/)
  assert.match(sh, /BAP_REPO="\$REPO"/); assert.match(sh, /unset DISCORD_BOT_TOKEN DISCORD_ACCESS_MODE/)
  assert.match(sh, /--permission-mode dontAsk/); assert.match(sh, /--tools "WebSearch,Read"/)
  // Mặc định bot-settings.json; chỉ kênh nạp (kenh/nap.json) dùng bản sinh từ nó (thêm nap_nhap + nap_duyet + doc_training).
  assert.match(sh, /SETTINGS="\$REPO\/kenh\/bot-settings\.json"/); assert.match(sh, /--settings "\$SETTINGS"/); assert.match(sh, /shopee\/mcp-kenh\.mjs/)
  // --add-dir DUY NHẤT: inbox ảnh tải về của đúng kênh này.
  assert.doesNotMatch(sh.replace('THEM=(--add-dir "$DISCORD_STATE_DIR/inbox")', ''), /shopee\/mcp\.mjs|--strict-mcp-config|--add-dir/)
  const vong = sh.indexOf('while true'), va = sh.indexOf('mac/va-plugin.mjs'), cl = sh.indexOf('claude --channels')
  assert.ok(vong > 0 && vong < va && va < cl, 'vá plugin trong vòng lặp, trước claude')
  assert.ok(sh.indexOf('huong-dan.md', vong) < cl, 'chép huong-dan.md trước claude')
  assert.match(sh, /--permission-mode dontAsk\n\s*ma=\$\?\n/, 'lưu mã thoát NGAY sau claude')
  assert.match(sh, /SECONDS - bd >= 600/); assert.match(sh, /3600/)
})

test('Kênh riêng: launchd com.gwt.bap.kenh mỗi 120 giây, có trong cả hai vòng for n; chay-dinh-ky có case kenh', () => {
  const cai = doc('mac/cai-launchd.sh')
  assert.match(cai, /viet com\.gwt\.bap\.kenh 120 true \/bin\/zsh "\$DIR\/mac\/chay-dinh-ky\.sh" kenh/)
  const vong = cai.match(/^for n in .*; do$/gm) ?? []
  assert.equal(vong.length, 2)
  for (const v of vong) assert.match(v, /\bcom\.gwt\.bap\.kenh\b/)
  const dk = doc('mac/chay-dinh-ky.sh')
  assert.match(dk, /kenh\)[\s\S]*?-mtime \+7 -delete 2>\/dev\/null\s+node kenh\/phat-hien\.mjs; exec \/bin\/zsh mac\/chay-dinh-ky\.sh nhomcv/)
  // Phiên nhóm công việc: tmux tên đúng (=), KHÔNG bắt đầu bằng "bap" (watchdog/stop-bot khớp tiền tố).
  assert.match(dk, /has-session -t '=nhomcv' 2/); assert.match(dk, /has-session -t '=nhomcv-bao' 2/)
  assert.match(dk, /kenh\/nhom-cv\.mjs bao --lich/)
})

test('Kênh riêng: luồng Bắp chung không bị đụng — start-bot.sh không biết tới kenh/, tên tmux phiên kênh không bắt đầu bằng "bap"', async () => {
  assert.doesNotMatch(doc('mac/start-bot.sh'), /kenh\/|discord-kenh/)
  assert.doesNotMatch(doc('mac/watchdog.sh'), /kenh/)
  const { tenTmux } = await import('../kenh/phat-hien.mjs')
  assert.ok(!tenTmux('1').startsWith('bap'), 'watchdog.sh `has-session -t bap` khớp tiền tố')
})

// Tồn Shopee → Masterdata cho chatbot GWT-ERP (2026-10-23): launchd com.gwt.bap.tondb mỗi 15 phút.
test('Tồn DB: launchd com.gwt.bap.tondb mỗi 900 giây, có trong cả hai vòng for n; chay-dinh-ky có case tondb', () => {
  const cai = doc('mac/cai-launchd.sh')
  assert.match(cai, /viet com\.gwt\.bap\.tondb 900 false \/bin\/zsh "\$DIR\/mac\/chay-dinh-ky\.sh" tondb/)
  const vong = cai.match(/for n in [^;]+;/g)
  assert.equal(vong.length, 2)
  for (const v of vong) assert.match(v, /\bcom\.gwt\.bap\.tondb\b/)
  assert.match(doc('mac/chay-dinh-ky.sh'), /tondb\)\s+exec node shopee\/ton-db\.mjs/)
})

// Kho HCM (Eton): launchd com.gwt.bap.khohcm mỗi 900 giây, có trong cả hai vòng for n; chay-dinh-ky có case khohcm.
test('Kho HCM: launchd com.gwt.bap.khohcm mỗi 900 giây, có trong cả hai vòng for n; chay-dinh-ky có case khohcm', () => {
  const cai = doc('mac/cai-launchd.sh')
  assert.match(cai, /viet com\.gwt\.bap\.khohcm 900 false \/bin\/zsh "\$DIR\/mac\/chay-dinh-ky\.sh" khohcm/)
  const vong = cai.match(/for n in [^;]+;/g)
  assert.equal(vong.length, 2)
  for (const v of vong) assert.match(v, /\bcom\.gwt\.bap\.khohcm\b/)
  assert.match(cai, /\(com\.gwt\.bap\.\(watchdog\|[^)]*\bkhohcm\b[^)]*\)/)
  assert.match(doc('mac/chay-dinh-ky.sh'), /khohcm\)\s+exec node admin\/kho\/hcm-chay\.mjs luot/)
})

// Kiểm kho qua Discord (Dũng 29/12/2026): com.gwt.bap.kiemkho thường trực; tắt/bật ở kenh/kiem-kho.json.
test('Kiểm kho: launchd com.gwt.bap.kiemkho thường trực, có trong cả hai vòng for n; chay-dinh-ky có case kiemkho', () => {
  const cai = doc('mac/cai-launchd.sh')
  assert.match(cai, /viet com\.gwt\.bap\.kiemkho giu true \/bin\/zsh "\$DIR\/mac\/chay-dinh-ky\.sh" kiemkho/)
  for (const v of cai.match(/for n in [^;]+;/g)) assert.match(v, /\bcom\.gwt\.bap\.kiemkho\b/)
  assert.match(cai, /\(com\.gwt\.bap\.\(watchdog\|[^)]*\bkiemkho\b[^)]*\)/)
  assert.match(doc('mac/chay-dinh-ky.sh'), /kiemkho\)\s+exec node admin\/kho\/kiem-kho\.mjs theo-doi/)
})

// Giá Shopee ngày sale (sổ yêu cầu tính năng 26/10): launchd com.gwt.bap.gia mỗi ngày một giờ; script tự lọc ngày sale.
test('Giá ngày sale: giờ chạy đặt MỘT chỗ (GIO_GIA_SALE), launchd com.gwt.bap.gia có trong cả hai vòng for n; chay-dinh-ky có case gia', () => {
  const cai = doc('mac/cai-launchd.sh')
  assert.equal(cai.match(/^GIO_GIA_SALE=(\d+)/m)?.[1], '7') // chốt 7h 2026-11-17 (sổ yêu cầu #2), trước 9h
  assert.match(cai, /viet com\.gwt\.bap\.gia\s+lich:\$GIO_GIA_SALE false \/bin\/zsh "\$DIR\/mac\/chay-dinh-ky\.sh" gia/)
  const vong = cai.match(/for n in [^;]+;/g)
  assert.equal(vong.length, 2)
  for (const v of vong) assert.match(v, /\bcom\.gwt\.bap\.gia\b/)
  assert.match(doc('mac/chay-dinh-ky.sh'), /gia\)\s+exec node shopee\/dinh-ky\.mjs gia/)
})

test('cai-launchd --in: in plist ra stdout, không ghi file; --chi chỉ in đúng một nhãn; nhãn lạ/erp bị từ chối', async () => {
  const { execFileSync, spawnSync } = await import('node:child_process')
  const { mkdtempSync, readdirSync, existsSync: co } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const run = (home, ...a) => spawnSync('zsh', [join(GOC, 'mac/cai-launchd.sh'), ...a], { encoding: 'utf8', env: { ...process.env, HOME: home } })
  const home = mkdtempSync(join(tmpdir(), 'h-'))
  const tat = run(home, '--in')
  assert.equal(tat.status, 0)
  assert.equal([...tat.stdout.matchAll(/<key>Label<\/key><string>([^<]+)/g)].length, 15) // 19 − 5 lịch agent (Dâu, Bơ, Nho ×3) bỏ 21/12/2026 + kiemkho 29/12
  assert.ok(!co(join(home, 'Library')), '--in không được ghi gì vào HOME')
  const mot = run(home, '--in', '--chi', 'com.gwt.bap.ton')
  assert.deepEqual([...mot.stdout.matchAll(/<key>Label<\/key><string>([^<]+)/g)].map((m) => m[1]), ['com.gwt.bap.ton'])
  assert.match(mot.stdout, /chay-dinh-ky\.sh<\/string>\n\s+<string>ton</)
  for (const n of ['com.gwt.bap.erp', 'com.gwt.khong.co']) assert.equal(run(home, '--in', '--chi', n).status, 2)
})

test('sao lưu đêm: launchd com.gwt.bap.saoluu 02:30 mỗi ngày qua chay-dinh-ky saoluu, có trong cả hai vòng for n', async () => {
  const { spawnSync } = await import('node:child_process')
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const r = spawnSync('zsh', [join(GOC, 'mac/cai-launchd.sh'), '--in', '--chi', 'com.gwt.bap.saoluu'], { encoding: 'utf8', env: { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'h-')) } })
  assert.equal(r.status, 0)
  assert.equal([...r.stdout.matchAll(/<plist /g)].length, 1)
  assert.match(r.stdout, /<key>Label<\/key><string>com\.gwt\.bap\.saoluu</)
  assert.match(r.stdout, /<key>Hour<\/key><integer>2<\/integer><key>Minute<\/key><integer>30<\/integer>/)
  assert.match(r.stdout, /chay-dinh-ky\.sh<\/string>\n\s+<string>saoluu</)
  const vong = doc('mac/cai-launchd.sh').match(/for n in [^;]+;/g)
  for (const v of vong) assert.match(v, /\bcom\.gwt\.bap\.saoluu\b/)
  assert.match(doc('mac/chay-dinh-ky.sh'), /saoluu\)\s+exec \/bin\/zsh mac\/sao-luu\.sh/)
  assert.match(doc('mac/sao-luu.sh'), /# ponytail: sao lưu cùng máy/)
})

test('sao-luu.sh: tar có bộ nhớ kênh + trạng thái, KHÔNG có .env/mcp.json/token, giữ 14 bản mới nhất, ghi nhật ký JSON', async () => {
  const { spawnSync, execFileSync } = await import('node:child_process')
  const { mkdtempSync, mkdirSync, writeFileSync, readdirSync, copyFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const t = mkdtempSync(join(tmpdir(), 'sl-')), home = join(t, 'home'), repo = join(t, 'repo')
  const ghi = (f, c = 'x') => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, c) }
  mkdirSync(join(repo, 'mac'), { recursive: true }); copyFileSync(join(GOC, 'mac/sao-luu.sh'), join(repo, 'mac/sao-luu.sh'))
  for (const f of ['bap-kenh/111/nho.md', 'bap-kenh/111/tasklist.md', 'bap-kenh/222/nho.md', 'bap-kenh/111/.env', 'bap-kenh/222/mcp.json', 'bap-kenh/222/node_modules/a.js'].map((x) => join(home, 'Bots', x))) ghi(f)
  for (const f of ['shopee/.trang-thai.json', 'shopee/gia-plan.json', 'shopee/van-don/a.csv', 'shopee/xuat/b.csv', 'du-lieu/c.md', 'tro-ly/phien/p.json',
    'shopee/.env', 'shopee/mcp.json', 'du-lieu/credentials.json', 'du-lieu/token-x.json', 'du-lieu/.venv/z',
    ...['.mcp.json', '.credentials.json', '.token.json', 'my-token.json', 'x.env'].flatMap((n) => [`shopee/${n}`, `du-lieu/${n}`])]) ghi(join(repo, f))
  const chay = (ngay) => spawnSync('zsh', [join(repo, 'mac/sao-luu.sh')], { encoding: 'utf8', env: { ...process.env, HOME: home, SAO_LUU_NGAY: ngay } })
  for (let i = 1; i <= 16; i++) assert.equal(chay(`2026-11-${String(i).padStart(2, '0')}`).status, 0)
  const dem = join(home, 'Bots/.sao-luu-dem')
  const bans = readdirSync(dem).sort()
  assert.equal(bans.length, 14)
  assert.equal(bans[0], '2026-11-03.tar.gz'); assert.equal(bans.at(-1), '2026-11-16.tar.gz')
  const ds = execFileSync('tar', ['-tzf', join(dem, bans.at(-1))], { encoding: 'utf8' })
  for (const c of ['bap-kenh/111/nho.md', 'bap-kenh/111/tasklist.md', 'bap-kenh/222/nho.md', 'shopee/.trang-thai.json', 'shopee/gia-plan.json', 'shopee/van-don/a.csv', 'shopee/xuat/b.csv', 'du-lieu/c.md', 'tro-ly/phien/p.json'])
    assert.ok(ds.includes(c), `thiếu ${c}`)
  assert.doesNotMatch(ds, /\.env|mcp\.json|credentials\.json|token|node_modules|\.venv/)
  const { statSync } = await import('node:fs')
  assert.equal(statSync(join(dem, bans.at(-1))).mode & 0o777, 0o600); assert.equal(statSync(dem).mode & 0o777, 0o700)
  const dong = readFileSync(join(repo, 'logs/sao-luu.log'), 'utf8').trim().split('\n').at(-1)
  const j = JSON.parse(dong)
  assert.equal(j.ngay, '2026-11-16'); assert.ok(j.byte > 0); assert.equal(j.so_file, 9)
})

test('sao-luu.sh: tar thêm thư mục agent-* (bỏ .git) + channels/*/access.json (không .env, không inbox); thiếu đường dẫn thì vẫn chạy', async () => {
  const { spawnSync, execFileSync } = await import('node:child_process')
  const { mkdtempSync, mkdirSync, writeFileSync, copyFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const t = mkdtempSync(join(tmpdir(), 'sl-')), home = join(t, 'home'), repo = join(t, 'repo')
  const ghi = (f, c = 'x') => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, c) }
  mkdirSync(join(repo, 'mac'), { recursive: true }); copyFileSync(join(GOC, 'mac/sao-luu.sh'), join(repo, 'mac/sao-luu.sh'))
  const chay = () => spawnSync('zsh', [join(repo, 'mac/sao-luu.sh')], { encoding: 'utf8', env: { ...process.env, HOME: home, SAO_LUU_NGAY: '2026-11-20' } })
  const ds = () => execFileSync('tar', ['-tzf', join(home, 'Bots/.sao-luu-dem/2026-11-20.tar.gz')], { encoding: 'utf8' })
  ghi(join(home, 'Bots/bap-kenh/1/nho.md'))
  assert.equal(chay().status, 0) // không có agent-*, không có channels: vẫn xanh
  for (const f of ['Bots/agent-bo/nho.md', 'Bots/agent-nho/tasklist.md', 'Bots/agent-bo/.git/HEAD', 'Bots/agent-bo/.env', 'Bots/khac/x.md',
    '.claude/channels/discord/access.json', '.claude/channels/bo/access.json', '.claude/channels/x/.env', '.claude/channels/x/inbox/a', '.claude/channels/x/access.json'])
    ghi(join(home, f))
  assert.equal(chay().status, 0)
  const d = ds()
  for (const c of ['agent-bo/nho.md', 'agent-nho/tasklist.md', 'channels/discord/access.json', 'channels/bo/access.json', 'channels/x/access.json'])
    assert.ok(d.includes(c), `thiếu ${c}`)
  assert.doesNotMatch(d, /\.git\b|\.env|inbox|khac/)
})

test('cai-launchd --chi không kèm nhãn (hoặc kèm cờ khác) thì thoát khác 0, không cài gì', async () => {
  const { spawnSync } = await import('node:child_process')
  const { mkdtempSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  for (const f of ['mac/cai-launchd.sh', 'admin/mac/cai-launchd.sh'])
    for (const a of [['--in', '--chi'], ['--chi', '--in'], ['--chi']]) {
      const r = spawnSync('zsh', [join(GOC, f), ...a], { encoding: 'utf8', env: { ...process.env, HOME: mkdtempSync(join(tmpdir(), 'h-')) } })
      assert.notEqual(r.status, 0, `${f} ${a.join(' ')}`)
      assert.match(r.stderr, /--chi cần nhãn/)
    }
})

test('sao-luu.sh: tar lỗi → ghi dòng {"ngay","loi"} vào log, thoát khác 0, không để lại .tmp', async () => {
  const { spawnSync } = await import('node:child_process')
  const { mkdtempSync, mkdirSync, writeFileSync, readdirSync, copyFileSync, chmodSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const t = mkdtempSync(join(tmpdir(), 'sl-')), home = join(t, 'home'), repo = join(t, 'repo')
  mkdirSync(join(repo, 'mac'), { recursive: true }); copyFileSync(join(GOC, 'mac/sao-luu.sh'), join(repo, 'mac/sao-luu.sh'))
  mkdirSync(join(home, 'Bots/bap-kenh/1'), { recursive: true }); writeFileSync(join(home, 'Bots/bap-kenh/1/nho.md'), 'x')
  mkdirSync(join(repo, 'du-lieu')); writeFileSync(join(repo, 'du-lieu/a.md'), 'x'); chmodSync(join(repo, 'du-lieu/a.md'), 0)
  const r = spawnSync('zsh', [join(repo, 'mac/sao-luu.sh')], { encoding: 'utf8', env: { ...process.env, HOME: home, SAO_LUU_NGAY: '2026-11-20' } })
  chmodSync(join(repo, 'du-lieu/a.md'), 0o644)
  if (process.getuid() === 0) return // root đọc được mọi file: không ép được lỗi
  assert.notEqual(r.status, 0)
  const j = JSON.parse(readFileSync(join(repo, 'logs/sao-luu.log'), 'utf8').trim().split('\n').at(-1))
  assert.equal(j.ngay, '2026-11-20'); assert.ok(j.loi)
  assert.deepEqual(readdirSync(join(home, 'Bots/.sao-luu-dem')), [])
})

test('cai-launchd --in: mọi plist (cả Bắp lẫn Admin) qua được plutil -lint (25/11: KeepAlive từng in ra chữ \\n → plist hỏng)', { skip: process.platform !== 'darwin' }, async () => {
  const { execSync } = await import('node:child_process')
  for (const s of ['mac/cai-launchd.sh', 'admin/mac/cai-launchd.sh']) {
    const ra = execSync(`zsh ${s} --in`, { cwd: GOC, encoding: 'utf8' })
    for (const p of ra.split('<?xml').slice(1)) execSync('plutil -lint -s -', { input: '<?xml' + p })
  }
})
