// Serial trong tin kênh kho (Đợt 2, duyệt 04/11/2026). Danh sách chuẩn = serial_registry của app GWT (2.394 serial);
// bot CHỈ ghi lịch sử máy (serial_su_dung: kho_nhap / kho_xuat / tinh_trang), không đổi trạng thái. Serial lạ → hàng chờ /serial.
// Hai kiểu tin:
//   1) Phiếu kho:  "kho xuất" ↵ "CTS10NB : 1 cho anh Huy, serial F00000270UC600010040"  → serial gắn vào dòng xuất/nhập đó
//   2) Tình trạng: "CTS10 đen (CTS10NB) - F00000270UC600010040: thu hồi, thiếu bình tạo gas" → sự kiện "tình trạng"
// Hàm thuần (test: kho-nx-serial.test.mjs) + kết nối DB (role kho_bot_serial, chỉ gọi hàm kho_bot_*).

const bo = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')

/** Các chuỗi trông như serial: 12–24 ký tự chữ+số liền nhau, có ≥ 1 chữ cái và ≥ 6 chữ số (loại số điện thoại, id Discord, mã nội bộ có gạch). */
export function timSerial(text) {
  const sach = String(text ?? '').replace(/https?:\/\/\S+/g, ' ')
  const ra = []
  for (const m of sach.matchAll(/(?<![A-Za-z0-9])[A-Za-z0-9]{12,24}(?![A-Za-z0-9])/g)) {
    const t = m[0]
    if (!/[A-Za-z]/.test(t) || (t.match(/\d/g) ?? []).length < 6) continue
    if (!ra.includes(t.toUpperCase())) ra.push(t.toUpperCase())
  }
  return ra
}

/**
 * Khớp một chuỗi với danh sách chuẩn `chiMuc` (Map serial → {internal_code, ten, trang_thai, cho_duyet}).
 * Đúng y → {serial, info}. Gõ sai MỘT chỗ (thiếu / thừa một ký tự, nhầm 1↔I, 0↔O) mà chỉ ra ĐÚNG MỘT serial → {serial, info, sua_tu}.
 * Không ra hoặc ra nhiều → null.
 */
export function khopSerial(tok, chiMuc) {
  const t = String(tok).toUpperCase()
  if (chiMuc.has(t)) return { serial: t, info: chiMuc.get(t) }
  const thu = new Set()
  const NHAM = { I: '1', 1: 'I', O: '0', 0: 'O', L: '1' }
  for (let i = 0; i <= t.length; i++) {
    thu.add(t.slice(0, i) + '0' + t.slice(i))                      // thiếu một số 0 (lỗi hay gặp nhất)
    if (i < t.length) {
      thu.add(t.slice(0, i) + t.slice(i + 1))                       // thừa một ký tự
      if (NHAM[t[i]]) thu.add(t.slice(0, i) + NHAM[t[i]] + t.slice(i + 1))
    }
  }
  const trung = [...thu].filter((x) => chiMuc.has(x))
  return trung.length === 1 ? { serial: trung[0], info: chiMuc.get(trung[0]), sua_tu: t } : null
}

/**
 * Tin TÌNH TRẠNG MÁY (không phải phiếu kho): mỗi dòng "<tên> (<mã>) - <serial>: <tình trạng>" hoặc "<tên> <serial>: <tình trạng>".
 * Bắt buộc có dấu ":" sau serial (tránh ghi nhầm câu hỏi han có nhắc serial). Trả [{serial, ma?, ten, tinh_trang, dong_goc}].
 */
export function tachTinhTrang(noiDung) {
  const ra = []
  for (const goc of String(noiDung ?? '').split(/\r?\n/)) {
    const dong = goc.trim()
    const m = /^(.*?)[\s\-–—:]*\b([A-Za-z0-9]{12,24})\s*[:：]\s*(.+)$/.exec(dong)
    if (!m || !timSerial(m[2]).length) continue
    const truoc = m[1].trim()
    const ma = /\(([A-Za-z0-9][A-Za-z0-9-]{2,30})\)/.exec(truoc)?.[1]?.toUpperCase()
    ra.push({ serial: m[2].toUpperCase(), ma, ten: truoc.replace(/\([^)]*\)/g, '').replace(/[\s\-–—]+$/, '').trim(), tinh_trang: m[3].trim(), dong_goc: dong })
  }
  return ra
}

const ngayVi = (iso) => String(iso ?? '').slice(0, 10).split('-').reverse().slice(0, 2).join('/')

/**
 * Sự kiện serial của một tin (thuần). `tach` = tachTin(); `dongSo` = dòng wh_master vừa dựng (để biết mã đã ghép của từng món);
 * `chiMuc` = danh sách chuẩn. Trả { su_kien, cho_duyet, canh_bao, so_serial }.
 *  - Serial khớp danh sách → sự kiện. Gõ sai nhẹ → sửa về serial đúng, ghi chú lại.
 *  - Serial lạ → đưa vào hàng chờ duyệt (kèm mã nếu biết) + vẫn ghi sự kiện (hàm DB cho phép serial đang chờ).
 *  - Serial thuộc mã khác với mã của dòng / mã trong ngoặc → cảnh báo "lệch mã".
 */
export function suKienSerial(tin, tach, dongSo, chiMuc, { linkTin = '', linkAnh = '' } = {}) {
  const su_kien = [], cho_duyet = [], canh_bao = []
  const duoi = [linkAnh && `Ảnh/video: ${linkAnh}`, linkTin && `Tin: ${linkTin}`].filter(Boolean).join(' · ')
  const them = (tok, maDong, loai, moTa) => {
    const k = khopSerial(tok, chiMuc)
    const serial = k?.serial ?? tok
    if (su_kien.some((e) => e.serial === serial && e.su_kien === loai)) return
    const sua = k?.sua_tu ? ` (tin gõ "${k.sua_tu}", bot sửa thành serial đúng)` : ''
    if (!k) { cho_duyet.push({ serial, internal_code: maDong ?? null, ghi_chu: `Bot kho: ${tin.ai ?? '?'} nhắn serial chưa có trong danh sách. ${moTa}${duoi ? ' · ' + duoi : ''}` }); canh_bao.push(`serial ${serial} chưa có trong danh sách → chờ duyệt ở /serial`) }
    else if (maDong && k.info.internal_code && k.info.internal_code !== maDong) canh_bao.push(`serial ${serial} là của ${k.info.internal_code}, tin ghi ${maDong}`)
    su_kien.push({ serial, su_kien: loai, ghi_chu: `${moTa}${sua}${duoi ? ' · ' + duoi : ''}` })
  }
  if (tach?.la_phieu) {
    let i = 0
    for (const d of tach.doan) for (const h of d.hang) {
      const dong = dongSo?.find((x) => x.raw_name === h.ten && x.loai === d.loai && x.ngay === d.ngay && x.qty === h.sl) ?? dongSo?.[i]
      i++
      for (const tok of timSerial(h.dong_goc)) {
        them(tok, dong?.internal_code ?? null, d.loai === 'Xuất' ? 'kho_xuat' : 'kho_nhap',
          `${d.loai} kho ${ngayVi(d.ngay)}: ${h.ten} × ${h.sl}${h.ly_do ? ` — ${h.ly_do}` : ''}`)
      }
    }
  } else {
    for (const t of tachTinhTrang(tin.noi_dung)) them(t.serial, t.ma ?? null, 'tinh_trang', `Tình trạng${t.ten ? ` ${t.ten}` : ''}: ${t.tinh_trang}`)
  }
  return { su_kien, cho_duyet, canh_bao, so_serial: su_kien.length }
}

/** Biểu tượng cuối của tin: có serial lạ / lệch mã thì ✅ → ⏳ (❌ giữ nguyên). Tin chỉ có tình trạng máy: ✅ hoặc ⏳. */
export function bieuTuongCoSerial(bieuTuongSo, kq) {
  if (!kq.so_serial) return bieuTuongSo
  const ok = !kq.canh_bao.length
  if (bieuTuongSo === '❌') return '❌'
  if (bieuTuongSo === '⏳') return '⏳'
  return ok ? '✅' : '⏳'
}

export const laTinTinhTrang = (noiDung) => tachTinhTrang(noiDung).length > 0
export const NHAN_SU_KIEN = { kho_nhap: 'Nhập kho', kho_xuat: 'Xuất kho', tinh_trang: 'Tình trạng' }
export { bo as boDauSerial }

// ---------------------------------------------------------------- DB (role kho_bot_serial — chỉ gọi hàm kho_bot_*)
// `q` = hàm truy vấn có sẵn (pool dùng chung của vòng theo-doi, admin/kho/db-app.mjs) → không tạo pool riêng, dong() không đóng gì.
export async function ketNoiSerial(url, { q: qChung = null } = {}) {
  let pool = null
  if (!qChung) {
    const { default: pg } = await import('pg')
    const { cauHinhSsl } = await import('./tri-thuc.mjs')
    pool = new pg.Pool({ connectionString: url, ssl: cauHinhSsl().ssl, max: 2, idleTimeoutMillis: 5000, connectionTimeoutMillis: 15_000, query_timeout: 30_000, keepAlive: true })   // CA gốc Supabase (dùng chung mọi dự án)
  }
  const q = qChung ?? (async (sql, a = []) => (await pool.query(sql, a)).rows)
  return {
    // Dấu vân tay (md5 của đúng kết quả dsSerial + lichSu, tính trên DB, ~40 byte). Chưa áp hàm kho_bot_dau_van_tay → null.
    dauVanTay: async (caTest) => {
      try { return (await q('select kho_bot_dau_van_tay($1) d', [!!caTest]))[0].d }
      catch (e) { if (e?.code === '42883' || /does not exist/i.test(String(e?.message))) return null; throw e }
    },
    dsSerial: async (caTest) => q('select * from kho_bot_ds_serial($1)', [!!caTest]),
    lichSu: async (caTest) => q('select * from kho_bot_lich_su($1, 3000)', [!!caTest]),
    ghi: async (p) => (await q('select kho_bot_ghi($1::jsonb) r', [JSON.stringify(p)]))[0].r,
    xoaTin: async (id) => (await q('select kho_bot_xoa_tin($1) n', [id]))[0].n,
    donTest: async (nhan) => (await q('select kho_bot_don_test($1) n', [nhan]))[0].n,
    dong: async () => { await pool?.end() },
  }
}
export const chiMucSerial = (rows) => new Map(rows.map((r) => [r.serial, r]))
