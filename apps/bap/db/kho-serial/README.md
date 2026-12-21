# Kho theo serial — SQL

Spec: [docs/superpowers/specs/2026-11-02-kho-serial-design.md](../../docs/superpowers/specs/2026-11-02-kho-serial-design.md).

| File | Là gì |
|---|---|
| `migration.sql` | Migration THẬT (bảng `wh_*` mới, hàm, trigger chặn tính đôi trên `wh_master`, role `kho_serial_writer`). Có ghi cách lùi ở đầu file. |
| `test-co-so.sql` | CHỈ cho test: giả lập `catalog_item`, `installed_base`, `wh_master`… theo tài liệu GWT-Admin-Portal. Không áp lên DB thật. |
| `de-xuat-ma-serial.sql` | Danh sách mã máy ĐỀ XUẤT bật serial — đang comment, chờ quản trị duyệt. |

Test (Postgres 17 thật chạy trong Node bằng PGlite, không đụng DB nào): `cd shopee && node --test kho-db.test.mjs kho.test.mjs`.

## Đưa lên DB thật (anh Dũng / người có quyền — theo quy trình DDL 6 bước)

1. `git pull` repo GWT-Masterdata, **đối chiếu `schema/current_schema.sql`** với `test-co-so.sql`: tên/kiểu cột `wh_master`,
   `catalog_item."Mã nội bộ"`, `"Tên ngắn gọn (đề xuất)"`, `"Danh mục cấp 2"`, `installed_base.serial`, `wh_alias.raw_norm`.
   Lệch chỗ nào thì sửa migration + chạy lại test ở đây trước.
2. Chép `migration.sql` → `GWT-Masterdata/supabase/migrations/<UTC yyyymmddhhmmss>_wh_kho_serial.sql`, push, CI `db-reset` xanh.
3. `apply_migration` (tên khớp file) → `get_advisors` security → cập nhật docs schema.
4. Mật khẩu role (SQL Editor, chữ + số): `alter role kho_serial_writer with login password '<mk>';`
   Mac mini: `read -rs "P?Mật khẩu kho_serial_writer: " && echo && printf 'KHO_SERIAL_DB_URL=postgresql://kho_serial_writer.qynpywysgltspmgnhhga:%s@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres\n' "$P" > ~/Bots/.secrets/kho-serial.env && chmod 600 ~/Bots/.secrets/kho-serial.env && unset P`
5. Quản trị đầu tiên (một lần, SQL Editor — ID Discord anh Dũng, người dùng cung cấp 2026-11-03):
   `insert into public.wh_vai (discord_id, ten, vai) values ('1199368921485164674', 'Dũng', array['quan_tri']) on conflict (discord_id) do nothing;`
   Các quyền sau cấp QUA BOT (bản xem trước hiện tên tài khoản Discord thật, anh Dũng trả lời "xác nhận"). Đợt thử:
   Hiệp `598530482224889856` = `kiem_ke` → nhắn trong kênh kho: `Bắp cấp quyền kiểm kê cho <@598530482224889856>, lý do: thử kiểm kê`.
   Hiệp CHƯA có trong `kenh/nguoi-goi.json` → thêm `598530482224889856` vào `allowFrom` của
   `~/.claude/channels/discord-kenh-1566765911690575983/access.json` (plugin đọc lại mỗi tin), không thì Bắp không nghe Hiệp.
6. Mã máy: bật `chuan_bi` cho mã đã duyệt (`de-xuat-ma-serial.sql`) qua bot — KHÔNG chặn Portal. Kiểm kê/định danh cho tới
   khi `kho_doi_chieu_so` không còn "thừa serial", rồi mới `bat_buoc` (bot đòi `da_san_sang`). **Từ lúc `bat_buoc`, mã đó không
   vào tồn qua duyệt kho v2 / kiểm kê số lượng của Portal** (trigger báo `MA_QUAN_LY_SERIAL`) — báo thủ kho ghi qua kênh kho.
7. `wh_cau_hinh.tu_xac_nhan` mặc định `true` (người đủ vai tự xác nhận phiếu mình). Muốn bắt buộc người thứ hai:
   `update public.wh_cau_hinh set gia_tri = 'false' where khoa = 'tu_xac_nhan';`
