// Luật bản tin đơn Shopee 7h/18h (HÀM THUẦN: nhận now + dữ liệu, không gọi mạng). Spec §4.
// Giờ VN = UTC+7 cố định (Việt Nam không đổi giờ mùa hè).
const VN = 7 * 3600e3
const NGAY = 86400e3
const GIO_BAN_TIN = [7, 18]
export const CHO_XU_LY = new Set(['READY_TO_SHIP', 'PROCESSED', 'RETRY_SHIP'])
const KET_SAU = 7 * NGAY
const GIU_DA_BAO = 60 * NGAY // quên mã đã báo sau 60 ngày (cửa sổ kéo đơn chỉ 30 ngày)
// 🆕 luôn xét lại 24h qua (2026-11-17): đơn trả tiền ngay trước lượt chạy mà Shopee chưa trả về kịp vẫn được báo ở lượt sau.
// Chống trùng nhờ daBao.moi.
const XET_LAI = 24 * 3600e3
// ⚠️ Rủi ro lấy trễ (Dũng chốt 2026-12-15): ĐVVC chưa lấy mà còn ≤ 24h tới hạn giao — cả đơn chưa chuẩn bị (vd đặt khuya)
// lẫn đơn đã chuẩn bị mà ĐVVC chưa tới. Từ 28/12/2026 (Dũng: không đợi cuối ngày) nhắc lại ở MỖI mốc còn 24/12/6/1 giờ và lúc quá hạn:
// 1 lần mỗi (đơn, trạng thái, mốc). Đơn hỏa tốc hạn ~3 giờ → vào mốc 6 giờ nên báo ngay lượt đầu.
const MOC_NHAC = [0, 1, 6, 12, 24] // giờ còn lại
const mocNhac = (d, nowMs) => MOC_NHAC.find((h) => msS(d.ship_by_date) - nowMs <= h * 3600e3)
// ĐVVC hỏa tốc đo 28/12: "SPX Instant". Tên lạ vẫn được báo ngay nhờ mốc giờ, chỉ thiếu nhãn ⚡ và không báo đêm.
const HOA_TOC = /instant|h(?:ỏa|oả) tốc|siêu tốc/i
const laHoaToc = (d) => HOA_TOC.test(d.shipping_carrier || '')
// 22h–7h không nhắc đơn thường (hạn hầu hết 23:59, có nhắc cũng không ai gọi được ĐVVC) → dồn sang bản 7h. Hỏa tốc vẫn báo.
const laDem = (ms) => { const h = vnDate(ms).getUTCHours(); return h >= 22 || h < 7 }
const CHUA_LAY = new Set(['READY_TO_SHIP', 'PROCESSED'])
const HUY = new Set(['IN_CANCEL', 'CANCELLED'])
const keyTT = (d) => `${d.order_sn}:${d.order_status}`
const keyNhac = (d, nowMs) => `${keyTT(d)}:${mocNhac(d, nowMs)}`
// Mốc hành trình ĐVVC (d._hanhTrinh do bản tin gắn cho đơn đã chuẩn bị / đang giao). Khớp chữ mô tả — đo 15/12 trên 65 đơn.
export const THEO_DOI_HT = new Set(['PROCESSED', 'SHIPPED', 'RETRY_SHIP'])
const LAY_HUT = /lấy hàng không thành công/i
const SE_HOAN = /hoàn trả|chuyển hoàn|hoàn hàng/i
const GIAO_HUT = /giao hàng không thành công/i
const keyMoc = (d) => (d._suKien ? `${d.order_sn}:${d._suKien.update_time}` : d.order_sn)

const NHAN = { READY_TO_SHIP: 'Chờ chuẩn bị hàng', PROCESSED: 'Đã xử lý', RETRY_SHIP: 'Giao lại', SHIPPED: 'Đang giao',
  TO_CONFIRM_RECEIVE: 'Chờ khách nhận', IN_CANCEL: 'Khách xin huỷ', CANCELLED: 'Đã huỷ', TO_RETURN: 'Trả hàng',
  COMPLETED: 'Hoàn thành', INVOICE_PENDING: 'Chờ hoá đơn', UNPAID: 'Chưa thanh toán' }
export const nhanTrangThai = (s) => NHAN[s] || s

const pad = (n) => String(n).padStart(2, '0')
const vnDate = (ms) => new Date(ms + VN) // đọc bằng getUTC* = giờ VN
export const gioNgay = (ms) => { const d = vnDate(ms); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} ${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}` }
const ngayThang = (ms) => { const d = vnDate(ms); return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}` }
const msS = (s) => Number(s || 0) * 1000

/** Mốc bản tin kế tiếp (7h hoặc 18h giờ VN) SAU nowMs. */
export function gioBanTinKeTiep(nowMs) {
  const d = vnDate(nowMs)
  const nuaDem = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - VN
  for (const ngay of [0, 1]) for (const h of GIO_BAN_TIN) {
    const m = nuaDem + ngay * NGAY + h * 3600e3
    if (m > nowMs) return m
  }
}

export const tenBanTin = (nowMs) => `${vnDate(nowMs).getUTCHours()}h`
/** Lịch bản tin (Dũng 2026-10-10; launchd gọi mỗi giờ): giờ VN ngoài lịch → null (không chạy); 7h/18h → 'day' (bản đầy đủ);
 *  giờ lẻ trong lịch → 'moi' (chỉ đăng cái mới — ⏰ lặp mỗi lần nên chỉ ở bản đầy đủ).
 *  Chạy mỗi 15 phút (28/12/2026): bản đầy đủ đã đăng trong giờ này (tt.banTruoc) → các lượt sau của giờ đó là 'moi'. */
export function cheDo(lich, nowMs, tt = null) {
  const h = vnDate(nowMs).getUTCHours()
  const daDang = Math.floor((tt?.banTruoc || 0) / 3600e3) === Math.floor(nowMs / 3600e3)
  return !lich.includes(h) ? null : GIO_BAN_TIN.includes(h) && !daDang ? 'day' : 'moi'
}
export const trangThaiMoi = (banTruoc = 0) => ({ banTruoc, daBao: { moi: {}, giaoLai: {}, ket: {}, layTre: {}, layHut: {}, huy: {}, hoan: {} } })
// File trạng thái cũ thiếu khoá mới → bù rỗng.
const daBaoCua = (tt) => ({ ...trangThaiMoi().daBao, ...(tt?.daBao || {}) })

/** Thời gian giao (ĐVVC lấy → tới khách) trung vị theo ĐVVC, từ đơn "Chờ khách nhận" (update_time ≈ lúc giao tới).
 *  ĐVVC < 3 mẫu → trung vị chung; không mẫu nào → 3 ngày. Shopee VN không trả ngày dự kiến (edt_from/edt_to = 0, đo 15/12).
 *  ponytail: update_time là xấp xỉ; cần chuẩn thì đọc tracking_info từng đơn. */
export function bangGiao(dons) {
  const g = {}
  for (const d of dons) {
    const lay = msS(d.pickup_done_time), toi = msS(d.update_time)
    if (d.order_status === 'TO_CONFIRM_RECEIVE' && lay && toi > lay) (g[d.shipping_carrier || ''] ||= []).push(toi - lay)
  }
  const tv = (a) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)]
  const tat = Object.values(g).flat()
  return { theoDvvc: Object.fromEntries(Object.entries(g).filter(([, a]) => a.length >= 3).map(([k, a]) => [k, tv(a)])), chung: tat.length ? tv(tat) : 3 * NGAY }
}
/** Đã qua hết NGÀY dự kiến (giờ VN)? So theo ngày: dự kiến hôm nay thì chưa tính là trễ dù đã qua giờ ước. */
const ngayVN = (ms) => Math.floor((ms + VN) / 86400e3)
/** Số ngày (theo lịch VN) đã qua ngày dự kiến; 0 = chưa trễ (hôm nay vẫn tính là kịp). */
export const ngayTre = (ms, nowMs) => Math.max(0, ngayVN(nowMs) - ngayVN(ms))
/** " · trễ N ngày" khi đã qua ngày dự kiến mà chưa giao tới (Dũng 16/12: "(đã quá)" khó hiểu). */
export const chuTre = (ms, nowMs) => (ngayTre(ms, nowMs) ? ` · ⚠️ trễ ${ngayTre(ms, nowMs)} ngày` : '')
/** Ngày dự kiến tới khách: edt Shopee nếu có, không thì lúc lấy + thời gian giao điển hình. Chưa lấy → null. */
export function duKienGiao(d, bang) {
  if (msS(d.edt_to)) return { ms: msS(d.edt_to), nguon: 'Shopee' }
  if (!msS(d.pickup_done_time)) return null
  return { ms: msS(d.pickup_done_time) + (bang.theoDvvc[d.shipping_carrier || ''] ?? bang.chung), nguon: 'ước' }
}

/** Chọn đơn vào 4 mục. 🆕 = trả tiền trong khoảng max(bản trước, 24h qua) và chưa có trong daBao.moi
 *  (mất file trạng thái → 24h qua; báo thừa, không báo thiếu). */
export function chonMuc(dons, { nowMs, trangThai }) {
  const tt = trangThai || trangThaiMoi()
  const banTruoc = Math.min(tt.banTruoc || nowMs, nowMs - XET_LAI)
  const daBao = daBaoCua(tt)
  const keTiep = gioBanTinKeTiep(nowMs)
  const quaHan = dons.filter((d) => CHO_XU_LY.has(d.order_status) && msS(d.ship_by_date) && msS(d.ship_by_date) <= keTiep)
    .sort((a, b) => a.ship_by_date - b.ship_by_date)
  const daO = new Set(quaHan.map((d) => d.order_sn))
  const moi = dons.filter((d) => {
    if (['CANCELLED', 'UNPAID'].includes(d.order_status) || daO.has(d.order_sn) || daBao.moi[d.order_sn]) return false
    const moc = msS(d.pay_time) || msS(d.create_time) // COD không có pay_time
    return moc > banTruoc && moc <= nowMs
  }).sort((a, b) => (a.pay_time || a.create_time) - (b.pay_time || b.create_time))
  const giaoLai = dons.filter((d) => d.order_status === 'RETRY_SHIP' && !daO.has(d.order_sn) && !daBao.giaoLai[d.order_sn])
  const ket = dons.filter((d) => d.order_status === 'SHIPPED' && !daBao.ket[d.order_sn]
    && nowMs - (msS(d.update_time) || msS(d.ship_by_date)) > KET_SAU)
  // Cần dòng số tiền: 🆕 + đơn MỚI mà gấp (vào ⏰ thay vì 🆕) — không thì đơn gấp không bao giờ có số tiền.
  const canTien = [...moi, ...quaHan.filter((d) => (msS(d.pay_time) || msS(d.create_time)) > banTruoc && !daBao.moi[d.order_sn])]
  const layTre = dons.filter((d) => CHUA_LAY.has(d.order_status) && !msS(d.pickup_done_time) && msS(d.ship_by_date)
    && mocNhac(d, nowMs) !== undefined && (laHoaToc(d) || !laDem(nowMs)) && !daBao.layTre[keyNhac(d, nowMs)]).sort((a, b) => a.ship_by_date - b.ship_by_date)
  const huy = dons.filter((d) => HUY.has(d.order_status) && msS(d.update_time) > banTruoc && !daBao.huy[keyTT(d)])
  // Mốc mới nhất khớp re, trong cửa sổ xét lại (mất trạng thái / lần đầu chạy không báo lại chuyện cũ).
  const moc = (d, re) => (d._hanhTrinh || []).filter((e) => re.test(e.description) && msS(e.update_time) > banTruoc)
    .sort((a, b) => b.update_time - a.update_time)[0]
  const layHut = dons.filter((d) => d.order_status === 'PROCESSED').map((d) => ({ d, e: moc(d, LAY_HUT) }))
    .filter(({ d, e }) => e && !daBao.layHut[`${d.order_sn}:${e.update_time}`])
    .map(({ d, e }) => Object.assign(d, { _suKien: e, _lanHut: (d._hanhTrinh || []).filter((x) => LAY_HUT.test(x.description)).length }))
  const giaoHut = dons.filter((d) => ['SHIPPED', 'RETRY_SHIP'].includes(d.order_status)).map((d) => {
    const e = moc(d, SE_HOAN); if (e) return { d, e, kieu: 'se_hoan' }
    const g = moc(d, GIAO_HUT); return g && { d, e: g, kieu: 'giao_hut' }
  }).filter((x) => x && !daBao.hoan[`${x.d.order_sn}:${x.e.update_time}`]).map(({ d, e, kieu }) => Object.assign(d, { _suKien: { ...e, kieu } }))
  const hoan = [...dons.filter((d) => d.order_status === 'TO_RETURN' && !daBao.hoan[d.order_sn]), ...giaoHut]
  const bang = bangGiao(dons)
  const dangGiao = dons.filter((d) => d.order_status === 'SHIPPED').map((d) => Object.assign(d, { _duKien: duKienGiao(d, bang) }))
    .sort((a, b) => (a._duKien?.ms ?? Infinity) - (b._duKien?.ms ?? Infinity))
  return { quaHan, moi, giaoLai, ket, canTien, layTre, layHut, huy, hoan, dangGiao }
}

/** Ghi nhớ đã báo (🆕/🔁/🐢 báo 1 lần; ⏰ KHÔNG ghi nhớ — lặp tới khi giao). */
export function capNhatDaBao(tt, muc, nowMs) {
  const cu = daBaoCua(tt)
  const giu = (o) => Object.fromEntries(Object.entries(o).filter(([, t]) => nowMs - t < GIU_DA_BAO))
  const them = (o, ds, k = (d) => d.order_sn) => { const r = giu({ ...o }); for (const d of ds) r[k(d)] = nowMs; return r }
  return { banTruoc: nowMs, daBao: {
    moi: them(cu.moi, muc.canTien || muc.moi), // canTien ⊇ moi: ghi cả đơn mới mà gấp (ở ⏰), không thì giao xong lại hiện 🆕
    giaoLai: them(cu.giaoLai, [...muc.giaoLai, ...muc.quaHan.filter((d) => d.order_status === 'RETRY_SHIP')]),
    ket: them(cu.ket, muc.ket),
    layTre: them(cu.layTre, muc.layTre || [], (d) => keyNhac(d, nowMs)),
    huy: them(cu.huy, muc.huy || [], keyTT),
    layHut: them(cu.layHut, muc.layHut || [], keyMoc),
    hoan: them(cu.hoan, muc.hoan || [], keyMoc),
  } }
}

// Tên Shopee dài ("Máy lọc nước để bàn GE CTD50 - Hai chế độ…") → mã "GE CTD50" (lõi: "Lõi GE CTS10"); không có mã GE thì 40 ký tự đầu.
export function tenGon(ten) {
  ten = String(ten || '')
  const ma = /\bGE\s+[A-Z]+\d+[A-Z0-9]*/.exec(ten)?.[0]
  return ma ? `${/^\s*lõi/i.test(ten) ? 'Lõi ' : ''}${ma}` : ten.slice(0, 40)
}
// Tên ĐVVC bỏ đuôi loại dịch vụ: "GHN - Hàng Cồng Kềnh" → "GHN" (Dũng 16/12).
export const dvvc = (c) => String(c || '').replace(/\s*-\s*hàng cồng kềnh/i, '').trim()

// Tên SP: ghép được plan → tên gọn theo plan ("GE CTD50", "Lõi CFNC GE CTS10"); không thì tenGon.
function tenSp(d) {
  const items = d.item_list || []
  if (!items[0]) return '(không rõ SP)'
  const ten = d._tien?.plan.ten || tenGon(items[0].item_name)
  return `${ten} ×${items[0].model_quantity_purchased ?? 1}${items.length > 1 ? ` (+${items.length - 1} SP khác)` : ''}`
}
function mocDon(d, nowMs, kieu) {
  if (kieu === 'ket') return `giao từ ${gioNgay(msS(d.update_time) || msS(d.ship_by_date))}`
  if (!msS(d.ship_by_date)) return ''
  return msS(d.ship_by_date) < nowMs ? `⚠️ QUÁ HẠN ${gioNgay(msS(d.ship_by_date))}` : `hạn ${gioNgay(msS(d.ship_by_date))}`
}
const vanDon = (d) => (d.package_list || []).map((p) => p.tracking_number).filter(Boolean)[0] || d._vanDon

const BOI = { buyer: 'khách', seller: 'shop', system: 'hệ thống' }
const conGio = (ms, nowMs) => {
  const phut = Math.round((ms - nowMs) / 60e3)
  return phut <= 0 ? `⚠️ QUÁ HẠN ${gioNgay(ms)}` : `hạn ${gioNgay(ms)} (còn ${phut < 90 ? `${phut} phút` : `${Math.round(phut / 60)} giờ`})`
}
// Phần sau tên SP cho các mục theo dõi vận chuyển; null = dùng mốc mặc định.
function chiTiet(d, nowMs, kieu) {
  if (kieu === 'layTre') return (laHoaToc(d) ? '⚡ hỏa tốc · ' : '') + (d.order_status === 'READY_TO_SHIP'
    ? `chưa chuẩn bị · đặt ${gioNgay(msS(d.create_time))} · ${conGio(msS(d.ship_by_date), nowMs)} → chuẩn bị ngay`
    : `đã chuẩn bị, ĐVVC chưa lấy${d.shipping_carrier ? ` (${dvvc(d.shipping_carrier)})` : ''} · ${conGio(msS(d.ship_by_date), nowMs)} → gọi ĐVVC hoặc mang ra bưu cục`)
  if (kieu === 'huy') {
    const lyDo = d.buyer_cancel_reason || d.cancel_reason
    if (d.order_status === 'IN_CANCEL') return `Khách xin huỷ${lyDo ? ` · ${lyDo}` : ''} → đồng ý/từ chối trên Seller Center`
    if (/fail/i.test(String(d.cancel_reason))) return `Đã huỷ · giao thất bại, hàng hoàn về shop`
    return ['Đã huỷ', BOI[d.cancel_by] && `bởi ${BOI[d.cancel_by]}`, lyDo].filter(Boolean).join(' · ')
  }
  if (kieu === 'layHut') return `${dvvc(d.shipping_carrier) || 'ĐVVC'} tới lấy không thành công lúc ${gioNgay(msS(d._suKien.update_time))} (lần ${d._lanHut}, shop hẹn lại) · ${conGio(msS(d.ship_by_date), nowMs)} → đóng gói sẵn chờ lấy lại hoặc mang ra bưu cục`
  if (kieu === 'hoan' && d._suKien?.kieu === 'se_hoan') return `Giao thất bại, ĐVVC sẽ hoàn hàng về shop (${gioNgay(msS(d._suKien.update_time))})`
  if (kieu === 'hoan' && d._suKien) return `Giao không thành công lúc ${gioNgay(msS(d._suKien.update_time))} — ĐVVC sẽ giao lại`
  if (kieu === 'hoan') return `Khách yêu cầu trả hàng/hoàn tiền${d._lyDoTra ? ` · ${d._lyDoTra}` : ''} → xử lý trên Seller Center`
  if (kieu === 'dangGiao') {
    const dk = d._duKien
    return [dvvc(d.shipping_carrier), msS(d.pickup_done_time) && `lấy ${ngayThang(msS(d.pickup_done_time))}`,
      dk ? `dự kiến ${dk.nguon === 'ước' ? '~' : ''}${ngayThang(dk.ms)}${chuTre(dk.ms, nowMs)}` : 'chưa rõ ngày dự kiến'].filter(Boolean).join(' · ')
  }
  return null
}

function dongDon(d, { nowMs, kieu }) {
  const ct = chiTiet(d, nowMs, kieu)
  if (ct) return ['•', `\`${d.order_sn}\``, '·', tenSp(d), '·', ct].join(' ')
  const moc = mocDon(d, nowMs, kieu), vd = vanDon(d)
  return ['•', `\`${d.order_sn}\``, '·', tenSp(d), '·', nhanTrangThai(d.order_status), moc ? `· ${moc}` : '', vd ? `· VĐ ${vd}` : '']
    .filter(Boolean).join(' ')
}

// ── Số tiền mỗi đơn mới so plan (Dũng chốt 2026-11-11: đăng CÔNG KHAI ở #e-com) ───────────────────────────────
// Plan = shopee/gia-plan.json, xuất từ artifact "Bảng giá Shopee – Facebook" bằng shopee/xuat-plan.mjs. Mọi đơn so cột "Shop"
// (API không tách đơn Hannah Olala). Dịp theo ngày đặt giờ VN: ngày = tháng → Ngày đôi; 15, 25 → 15/25; còn lại Ngày thường.
export function dipCua(ms) {
  const d = vnDate(ms), ngay = d.getUTCDate()
  return ngay === d.getUTCMonth() + 1 ? 'Ngày đôi' : ngay === 15 || ngay === 25 ? '15/25' : 'Ngày thường'
}
// Có đúng "từ" mã (CTS20 không khớp CTS200, PCF không khớp PCFB).
const coMa = (chu, ma) => ` ${chu.replace(/[^A-Z0-9]+/g, ' ')} `.includes(` ${ma.replace(/[^A-Z0-9]+/g, ' ').trim()} `)
function planDong(it, plan, dip, aff) {
  const chu = [it.item_sku, it.model_sku, it.item_name, it.model_name].filter(Boolean).join(' ').toUpperCase()
  // Lõi lọc = tên BẮT ĐẦU bằng "Lõi" (bỏ tag [..] đầu) — tên máy hay ghi "tặng lõi PCF". Bảng lõi theo máy + mã lõi
  // ("CPF/PCF" = một trong hai), không theo dịp.
  if (/^(\s*[[(【][^\])】]*[\])】])*\s*LÕI/.test(String(it.item_name || '').toUpperCase())) {
    const cuaMay = (plan.loi || []).filter((x) => coMa(chu, String(x.may).toUpperCase()))
    const maLoi = (x) => String(x.loi).toUpperCase().split('/')
    // Tên KHÔNG ghi mã lõi nào mà máy chỉ có 1 lõi (CTS10 = CFNC, Dũng 2026-11-11) → lấy dòng đó; ghi mã lạ / máy nhiều lõi → không đoán.
    const khongGhiMa = !(plan.loi || []).some((x) => maLoi(x).some((l) => coMa(chu, l)))
    const r = cuaMay.find((x) => maLoi(x).some((l) => coMa(chu, l))) || (khongGhiMa && cuaMay.length === 1 ? cuaMay[0] : null)
    return r && { khach: r.khach, nhan: r.nhan, ten: `Lõi ${r.loi} GE ${r.may}` }
  }
  const r = (plan.may || []).find((x) => x.dip === dip && coMa(chu, String(x.ma).toUpperCase()))
  return r && { khach: r.khach, nhan: aff && r.nhan_aff ? r.nhan_aff : r.nhan, ten: `GE ${r.ma}` }
}
/** Plan cả đơn = Σ plan từng SP × số lượng. Thiếu plan 1 SP → không có tổng (không đoán), ghi tên SP thiếu. */
export function planDon(d, plan, { aff = false } = {}) {
  const dip = dipCua(msS(d.pay_time) || msS(d.create_time))
  const items = d.item_list || []
  let khach = 0, nhan = 0, ten = null
  const thieu = items.length ? [] : ['(không rõ SP)']
  for (const [i, it] of items.entries()) {
    const p = plan && planDong(it, plan, dip, aff)
    if (i === 0) ten = p?.ten || null // tên gọn của SP đầu (dòng đơn chỉ hiện SP đầu)
    if (!p) { thieu.push(String(it.item_name || it.model_sku || '?').slice(0, 40)); continue }
    const sl = Number(it.model_quantity_purchased) || 1
    khach += p.khach * sl; nhan += p.nhan * sl
  }
  return thieu.length ? { dip, ten, khach: null, nhan: null, thieu } : { dip, ten, khach, nhan, thieu }
}
/** Escrow Shopee → khách trả (bỏ ship khách trả) + GWT nhận (escrow_amount). Chưa có escrow_amount → null (chờ Shopee). */
export function tienThuc(e) {
  const i = e?.order_income || {}
  const n = (k) => Number(i[k]) || 0
  if (!n('escrow_amount')) return { khach: null, nhan: null, aff: false }
  return { khach: n('buyer_total_amount') ? n('buyer_total_amount') - n('buyer_paid_shipping_fee') : null,
    nhan: n('escrow_amount'), aff: n('order_ams_commission_fee') > 0 }
}
/** Gắn d._tien cho từng đơn. escrows = { order_sn: escrow }; plan null (đọc lỗi) → "chưa có plan". */
export function ganTien(dons, escrows, plan) {
  for (const d of dons) {
    const thuc = tienThuc(escrows?.[d.order_sn])
    d._tien = { thuc, plan: planDon(d, plan, { aff: thuc.aff }), capNhat: plan?.cap_nhat || '' }
  }
  return dons
}
const dongVN = (n) => `${Math.round(n).toLocaleString('vi-VN')}đ`
const chenh = (a, b) => (a === b ? 'khớp' : `${a > b ? '+' : '−'}${dongVN(Math.abs(a - b))}`)
// ── Thẻ (embed) cho đơn có số tiền — mẫu anh Dũng chốt 2026-11-11 (đã thử trên tin thật ở #e-com):
//   **GE CTD50 ×1**                                           ← tên ô (Discord tự in đậm)
//   Trả **13.059.750đ**  `−1.000.250đ` `plan 14.060.000đ`
//   Nhận **13.273.892đ**  `−1đ` `plan 13.273.893đ`
//   -# 2611110UQS6XTX · Đang giao · hạn 23:59 13/11 · dịp Ngày đôi   ← chữ nhỏ mờ
const MAU_THE = 0xEE4D2D // cam Shopee
const DON_MOI_THE = 20 // ponytail: ≤ 25 ô/thẻ và ≤ 6000 ký tự/tin của Discord; 20 ô × ~220 ký tự còn dư
function oThe(d, nowMs) {
  const { thuc, plan } = d._tien
  const so = (nhan, a, b) => `${nhan} ${a == null ? 'chờ Shopee' : `**${dongVN(a)}**`}${b == null ? '' : `  ${a == null ? '' : `\`${chenh(a, b)}\` `}\`plan ${dongVN(b)}\``}`
  const moc = mocDon(d, nowMs), vd = vanDon(d)
  const mo = [d.order_sn, nhanTrangThai(d.order_status), moc, vd && `VĐ ${vd}`, plan.thieu.length ? `chưa có plan: ${plan.thieu.join(', ')}` : `dịp ${plan.dip}`]
  return { name: tenSp(d), value: [so('Trả', thuc.khach, plan.khach), so('Nhận', thuc.nhan, plan.nhan), `-# ${mo.filter(Boolean).join(' · ')}`].join('\n') }
}

/** Tin để đăng: chuỗi (≤ 2000 ký tự) hoặc { content, embeds:[1 thẻ] }. Không có gì và không cảnh báo → [] (không gửi).
 *  Đơn có số tiền (d._tien: 🆕 + đơn mới mà gấp) vào THẺ; ⏰/🔁/🐢 và 🆕 chưa gắn số vẫn là dòng chữ. */
export function dinhDang(muc, { nowMs, canhBao = null }) {
  const MUC = [['quaHan', '⏰ **Sắp / đã quá hạn giao**'], ['layHut', '📭 **ĐVVC lấy hàng không thành công**'], ['layTre', '⚠️ **Rủi ro lấy trễ** (ĐVVC chưa lấy, ≤ 24 giờ tới hạn)'],
    ['moi', '🆕 **Đơn mới**'], ['huy', '❌ **Huỷ đơn**'], ['hoan', '↩️ **Trả hàng / hoàn hàng**'], ['giaoLai', '🔁 **Giao lại**'], ['ket', '🐢 **Kẹt vận chuyển (> 7 ngày)**'],
    ['dangGiao', '🚚 **Đang giao — dự kiến tới khách**']]
  // ⚠️ không lặp đơn đã ở ⏰ hoặc 📭 trong cùng tin.
  const dong = [], oQuaHan = new Set([...(muc.quaHan || []), ...(muc.layHut || [])].map((d) => d.order_sn))
  for (const [k, tieuDe] of MUC) {
    const ds = (muc[k] || []).filter((d) => !(k === 'moi' && d._tien) && !(k === 'layTre' && oQuaHan.has(d.order_sn)))
    if (ds.length) dong.push('', `${tieuDe} (${ds.length})`, ...ds.map((d) => dongDon(d, { nowMs, kieu: k })))
  }
  // Đơn gấp (⏰) đứng đầu thẻ, rồi tới 🆕.
  const theDon = [...new Map([...(muc.quaHan || []), ...(muc.moi || [])].filter((d) => d._tien).map((d) => [d.order_sn, d])).values()]
  if (!dong.length && !theDon.length && !canhBao) return []
  if (canhBao) dong.push('', canhBao)
  const tin = []
  let cur = `📦 **Shopee GWT — bản tin ${tenBanTin(nowMs)} ${ngayThang(nowMs)}**`
  for (const l of dong) {
    if (cur.length + 1 + l.length > 1900) /* chừa chỗ cho dòng tag */ { tin.push(cur); cur = l || '​' } else cur += '\n' + l
  }
  tin.push(cur)
  if (!theDon.length) return tin
  const cn = /^(\d{4})-(\d{2})-(\d{2})/.exec(theDon.find((d) => d._tien.capNhat)?._tien.capNhat || '')
  const chan = `${cn ? `plan: bảng giá Shopee cập nhật ${cn[3]}/${cn[2]}/${cn[1]}` : 'chưa đọc được plan'} · khách trả không tính ship`
  const so = Math.ceil(theDon.length / DON_MOI_THE)
  const the = Array.from({ length: so }, (_, i) => ({ title: `🆕 Đơn mới (${theDon.length})${so > 1 ? ` · ${i + 1}/${so}` : ''}`, color: MAU_THE,
    fields: theDon.slice(i * DON_MOI_THE, (i + 1) * DON_MOI_THE).map((d) => oThe(d, nowMs)), footer: { text: chan } }))
  tin[tin.length - 1] = { content: tin[tin.length - 1], embeds: [the[0]] } // thẻ đầu đi cùng tin chữ cuối
  return [...tin, ...the.slice(1).map((e) => ({ embeds: [e] }))]
}

/** Tin → chữ đọc được (cho --dry và log). */
export function xemTin(m) {
  if (typeof m === 'string') return m
  const the = (m.embeds || []).flatMap((e) => [`[thẻ] ${e.title}`, ...e.fields.flatMap((f) => [`**${f.name}**`, f.value]), `[chân thẻ] ${e.footer?.text || ''}`])
  return [m.content, ...the].filter(Boolean).join('\n')
}

/** Dòng nhắc gia hạn Partner Key khi còn ≤ 14 ngày (bài học app Sales Tracking hết hạn 22/09 không ai biết). */
export function canhBaoKey(hetHan, nowMs) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(hetHan || ''))
  if (!m) return null
  const het = Date.UTC(+m[1], +m[2] - 1, +m[3]) - VN
  const con = Math.ceil((het - nowMs) / NGAY)
  const ngay = `${m[3]}/${m[2]}/${m[1]}`
  if (con < 0) return `🔑 Partner Key Shopee của Bắp ĐÃ HẾT HẠN ngày ${ngay} — gia hạn trên Shopee Open Platform rồi chạy lại shopee/cap-quyen.mjs.`
  if (con > 14) return null
  return `🔑 Partner Key Shopee của Bắp hết hạn ngày ${ngay} (còn ${con} ngày) — gia hạn trên Shopee Open Platform rồi chạy lại shopee/cap-quyen.mjs.`
}
