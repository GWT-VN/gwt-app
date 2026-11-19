// thu-vien/chia-tin.mjs — chia chữ thành các phần ≤ tran đơn vị UTF-16 (trần tin Discord), ưu tiên cắt ở ranh giới dòng.
// ponytail: bản sao của kenh/nhom-cv.mjs chiaTin — gộp sau 7 ngày theo dõi (kenh/ đang đóng băng)
// Khác bản gốc: dòng dài hơn trần không bị cắt giữa cặp surrogate (emoji).
export function chiaTin(s, tran = 1900) {
  const ra = []; let cur = ''
  for (const dong of String(s).split('\n')) {
    for (let d = dong; ;) {
      const them = cur ? `${cur}\n${d}` : d
      if (them.length <= tran) { cur = them; break }
      if (cur) { ra.push(cur); cur = ''; continue }
      let n = tran
      if (/[\ud800-\udbff]/.test(d[n - 1])) n-- // chữ cái cuối là nửa đầu cặp surrogate → để cả cặp sang phần sau
      ra.push(d.slice(0, n)); d = d.slice(n); if (!d) break
    }
  }
  if (cur) ra.push(cur)
  return ra
}
