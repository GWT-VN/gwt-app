// admin/chung/link-sheet.mjs — link Sheet theo dõi gắn vào MỌI tin bot trả lời / báo thông tin
// (Hiệp chốt 12/11/2026: người đọc tin phải mở được sổ bot vừa ghi / vừa đọc để tự kiểm).

/** ID các Sheet dùng ở nhiều bot. Sheet riêng của từng bot vẫn nằm trong cấu hình của bot đó. */
export const SHEET = {
  SALES: '1Ih-aXvN2nmqQ5LjNBmhQ4BQ4H3MzQ9qS57263yL2Hpk',
}

/** Link mở Sheet; có gid → nhảy thẳng tab. */
export const urlSheet = (id, gid) => `https://docs.google.com/spreadsheets/d/${id}/edit${gid != null ? `#gid=${gid}` : ''}`

/** Dòng cuối tin Discord: "📊 [Mở <tên>](<link>)". Link bọc <> để Discord không bung khung xem trước. Thiếu id → ''. */
export const dongSheet = (ten, id, gid) => (id ? `📊 [Mở ${ten}](<${urlSheet(id, gid)}>)` : '')
