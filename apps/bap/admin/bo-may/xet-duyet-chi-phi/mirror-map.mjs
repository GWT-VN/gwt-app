// bots/xet-duyet-chi-phi/mirror-map.mjs
// Map 1 dòng sheet (đọc UNFORMATTED_VALUE + dateTimeRenderOption FORMATTED_STRING) -> entry cashbook_entry.
// Layout cột: 0 STT,1 Ngày,2 Diễn giải,3 Người,4 Hóa đơn,5 Thu,6 Chi,7 Tồn quỹ,8 Đã hoàn ứng,
//             9 Ngày hoàn,10 Link chứng từ,11 Link hóa đơn,12 Ghi chú.
export function toISODate(cell) {
  const s = String(cell ?? '').trim()
  const m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/)
  if (!m) return null
  return `${m[3]}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`
}
export function toNum(cell) {
  if (cell === '' || cell == null) return null
  if (typeof cell === 'number') return cell
  // '.' trong chuỗi là dấu ngăn nghìn kiểu VN (vd '3.840.000') -> bỏ hết trước khi Number(),
  // không thì nhiều dấu chấm làm Number() trả NaN. Chỉ giữ chữ số + dấu trừ.
  const n = Number(String(cell).replace(/\./g, '').replace(/[^\d-]/g, ''))
  return Number.isFinite(n) ? n : null
}
const str = (cell) => { const s = String(cell ?? '').trim(); return s === '' || s === '—' ? null : s }
export function rowToEntry(row, { fund, book, sheetRow }) {
  const r = Array.isArray(row) ? row : []
  const seq = toNum(r[0])
  const amount_in = toNum(r[5])
  const amount_out = toNum(r[6])
  const description = str(r[2])
  // Dòng rỗng: không STT, không số thu/chi, không diễn giải -> bỏ.
  if (seq == null && amount_in == null && amount_out == null && description == null) return null
  return {
    fund, book, seq: seq ?? null,
    entry_date: toISODate(r[1]),
    description,
    person: str(r[3]),
    has_invoice: str(r[4]),
    amount_in, amount_out,
    balance: toNum(r[7]),
    refunded: str(r[8]),
    refund_date: toISODate(r[9]),
    voucher_url: str(r[10]),
    invoice_url: str(r[11]),
    note: str(r[12]),
    sheet_row: sheetRow,
  }
}
