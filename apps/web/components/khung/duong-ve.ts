// Dấu vết trang trước trong app — cho đường dẫn "Nơi vừa đến / Bản ghi" ở đầu trang chi tiết (học hành vi Notion: breadcrumb
// về chỗ cha; app mình lấy chỗ VỪA ĐẾN thật, vì một khách mở được từ Khách hàng, Ticket, Máy…). Thuần, không đụng DOM.

export type Trang = { path: string; url: string }
export type DauVet = { truoc: Trang | null; hien: Trang }

/** Đi sang trang mới → trang đang đứng thành "trước". Cùng đường dẫn (F5, đổi ?lọc / ?tab) → chỉ cập nhật url hiện tại. */
export function buocDi(cu: DauVet | null, hien: Trang): DauVet {
  if (!cu) return { truoc: null, hien }
  if (cu.hien.path === hien.path) return { truoc: cu.truoc, hien }
  return { truoc: cu.hien, hien }
}

/** Đọc dấu vết đã lưu; hỏng / không đọc được (chế độ riêng tư) → null. */
export function docDauVet(raw: string | null): DauVet | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as DauVet
    return v && typeof v.hien?.path === 'string' && typeof v.hien?.url === 'string' ? v : null
  } catch {
    return null
  }
}
