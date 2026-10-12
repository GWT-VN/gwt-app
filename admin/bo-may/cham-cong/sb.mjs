// Ghi Supabase bằng service_role (bot). Khuôn bots/kho/sb.mjs — REST thuần fetch, KHÔNG thêm dependency.
// Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (đọc thẳng process.env, cham-cong không có config.mjs riêng).
// Đọc LÚC GỌI, không lúc import: phiên MCP nạp bí mật (napBiMat) SAU khi đã import bộ máy.
function must() {
  const URL = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!URL || !KEY) throw new Error("Thiếu SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY");
  return { URL, KEY };
}

// resolution:
//   "merge-duplicates"  = đè cột đã có (dùng cho DỮ LIỆU ngày cham_cong — bot là nguồn sự thật).
//   "ignore-duplicates" = trùng khoá thì BỎ QUA (chỉ INSERT dòng mới).
async function upsert(table, rows, onConflict, resolution = "merge-duplicates") {
  const { URL, KEY } = must();
  if (!rows.length) return 0;
  const r = await fetch(`${URL}/rest/v1/${table}?on_conflict=${onConflict}`, {
    method: "POST",
    headers: {
      apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json",
      Prefer: `resolution=${resolution},return=minimal`,
    },
    body: JSON.stringify(rows),
  });
  if (!r.ok) throw new Error(`upsert ${table} ${r.status}: ${await r.text()}`);
  return rows.length;
}

export const upsertChamCong = (rows) => upsert("cham_cong", rows, "user_id,ngay");
// NGƯỜI: chỉ THÊM người mới, KHÔNG đè người đã có — giữ tên đầy đủ + thứ tự stt do quản lý chốt
// ở portal (members.json để tên Discord "Anh Như"…, không được ghi đè "Nguyễn Hữu Như"). Người mới
// sẽ vào với tên Discord tạm + stt trống, quản lý sửa lại trên portal. Xem CLAUDE.md / memory.
export const upsertNguoi = (rows) => upsert("cham_cong_nguoi", rows, "user_id", "ignore-duplicates");
