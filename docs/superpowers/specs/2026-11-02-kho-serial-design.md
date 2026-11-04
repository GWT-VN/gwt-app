# Kho theo serial — Discord → xác nhận → DB → Google Sheets (Bắp)

> Chốt nghiệp vụ 2026-11-02 (ai@gwt.vn, ba lượt). Repo gwt-discord-bot, nhánh `feat/kho-serial`. DB: GWT-Masterdata
> (`qynpywysgltspmgnhhga`) — cùng DB với kho v2 của GWT-Admin-Portal (`bots/kho`, bảng `wh_*`). Migration ở `db/kho-serial/`,
> CHƯA áp DB thật (chuyển sang repo GWT-Masterdata + CI + `apply_migration` do anh Dũng). Hướng dẫn dùng: `docs/kho-serial-huong-dan.md`.

## 1. Quyết định đã chốt

| # | Quyết định |
|---|---|
| D1 | DB là nguồn; Google Sheet là bảng theo dõi đồng bộ một chiều (trừ tab nháp kiểm kê có kiểm tra + xem trước). Không có sổ tồn thứ hai. |
| D2 | Máy theo serial phản ánh vào sổ số lượng kho v2 (`wh_master`) để Portal khớp. Một nghiệp vụ chỉ tính tồn MỘT lần. |
| D3 | Điều chuyển kho→kho: Xuất + Nhập, tổng công ty không đổi. Xuất tạm: giảm kho nguồn, máy vẫn của công ty ở nơi ngoài. Bán/tặng: rời tồn, hồ sơ vẫn theo dõi. |
| D4 | Tồn sổ lệch danh sách serial → báo chênh, không tự ghi đè. Máy tồn chưa serial = "chờ định danh"; gắn serial sau (định danh/kiểm kê) KHÔNG tăng tồn. Không tạo serial giả. |
| D5 | Kiểm kê: sổ chưa có số → khởi tạo số dư đầu kỳ; sổ đã có → đối soát (đếm đủ thì 0). Chênh lệch là bút toán "Điều chỉnh" có lý do + người xác nhận. |
| D6 | Serial cấu hình TỪNG MÃ, 2 chế độ: `chuan_bi` (chỉ đăng ký/đối soát serial, Portal vẫn ghi sổ, KHÔNG chặn) → `bat_buoc` (chỉ khi đã đối soát + quản trị xác nhận sẵn sàng; từ đó chỉ luồng serial ghi sổ mã đó). Bảng rỗng = không đổi gì. |
| D7 | Người đề xuất ≠ người xác nhận (lưu cả hai). Quyền ở người xác nhận; tự xác nhận được nếu đủ vai và `wh_cau_hinh.tu_xac_nhan = true`. Vai: `kho`, `kiem_ke` (chị Hiền), `quan_tri` (anh Dũng). Cấp quyền hiện tài khoản Discord thật trước khi xác nhận. |
| D8 | Ngày nghiệp vụ tách khỏi thời điểm ghi nhận; mặc định = ngày gửi tin theo giờ VN, ghi rõ trong bản xem trước. Lưu message ID, channel ID, link, nội dung tin lúc đề xuất. Sửa/xoá tin sau đó không đổi phiếu. |
| D9 | Không tự chuyển "cũ" khi nhập lại: người nhận khai tình trạng (được khai `chua_xac_nhan`). |
| D10 | Liên kết `installed_base` chỉ khi quản trị xác nhận; trùng chuỗi serial chỉ là gợi ý. |
| D11 | Kênh kho chỉ ghi máy theo serial (`cho_hang_khong_serial: false`): hàng số lượng vẫn ghi ở luồng cũ, tránh một việc ghi hai nơi. |

## 2. Dữ liệu (bảng mới `wh_*`, không ALTER bảng masterdata gốc)

`wh_dia_diem` (kho NX/HCM có `warehouse` nối sổ; nơi ngoài tạo trong phiếu) · `wh_ma_serial(internal_code, che_do)` · `wh_vai` ·
`wh_cau_hinh` (`tu_xac_nhan`) · `wh_may` (khoá `id`; `serial_norm` UNIQUE; tách `tinh_trang`, `trang_thai`, `dia_diem_ma`,
`muc_dich_hien_tai`, `so_huu`, `phuong_an`, `installed_serial`) · `wh_giao_dich` (`ma` UNIQUE = khoá chống ghi đôi; `ngay`
nghiệp vụ vs `created_at`; người đề xuất/xác nhận; nguồn tin) · `wh_may_su_kien` (ảnh trước/sau mỗi máy) · `wh_nhat_ky_sua` ·
`wh_kiem_ke_dot/dong/khong_serial` · `wh_dong_bo` (hàng đợi Sheet, ghi CÙNG transaction với phiếu).

## 3. Luồng ghi (hàm DB, một transaction)

`wh_ghi_giao_dich(p, p_chi_kiem)` / `wh_kiem_ke_ap` / `wh_cap_quyen` / `wh_cau_hinh_ma_serial`: `p_chi_kiem=true` chạy y hệt
rồi hoàn tác (bản xem trước = đúng cái sẽ ghi, không cần người xác nhận). Ghi thật bắt buộc `xac_nhan_id`; kiểm vai người xác
nhận. Phiếu đã có → trả kết quả cũ. Sổ số lượng tính MỘT chỗ (`wh__ghi_so`): khoá máy = (kho, mã) khi máy thuộc công ty và ở
kho; mã `chuan_bi` không ghi sổ. Trigger `wh_master_chan_tinh_doi` chặn dòng `approved` không đến từ luồng serial CHỈ với mã
`bat_buoc`.

## 4. Bot (phiên Bắp kênh kho, `shopee/kho.mjs`)

`kho_phan_tich` (tách tin tự do — `shopee/kho-phan-tich.mjs`, có test các câu mẫu) → `kho_tim_ma` / `kho_tra_serial` → hỏi ý
thiếu → `kho_de_xuat` (lệnh tự đăng bản xem trước có MÃ) → `kho_xac_nhan` (tin "xác nhận" thật; so lại bản xem trước, đổi thì
từ chối; ghi; đồng bộ Sheet; đăng kết quả: mã, người đề xuất/xác nhận, trạng thái đồng bộ, link) · `kho_dong_bo` (thử lại).
Đọc: `kho_tra_serial`, `kho_ton`, `kho_may_can_xu_ly`, `kho_doi_chieu_so`, `kho_dia_diem`, `kho_kiem_ke_doi_chieu`, `kho_nhat_ky`
(quản trị). Kiểm kê nháp: `kho_kiem_ke_nhap`, `kho_kiem_ke_tu_sheet`.

## 5. Google Sheets (`shopee/kho-sheet.mjs`, io `admin/kho/google.mjs`)

| Tab | Ai ghi | Cách ghi |
|---|---|---|
| Giao dịch | bot | chỉ THÊM dòng, khoá cột A `<mã>#<n>`; khoá có rồi thì bỏ qua |
| Danh sách máy | bot | cập nhật đúng dòng theo khoá `ID máy` (sửa serial không thêm dòng) |
| Kiểm kê | bot | cập nhật theo khoá `Đợt\|Model` |
| Tồn kho, Máy cần xử lý | bot | dựng lại vùng A2:cột cuối của bot mỗi lượt (tổng hợp từ DB) |
| Nháp kiểm kê | người kiểm kê | bot chỉ đọc đúng đợt + ghi cột "Trạng thái nạp" |

Tiêu đề lệch mẫu → dừng, không ghi. Cột/tab ngoài vùng bot không đụng. Ghi RAW (serial giữ nguyên chữ). Lỗi → tác vụ giữ `cho`
trong DB + ghi lỗi; lượt sau ghi theo khoá → không trùng. Một khoá file chung cho mọi tiến trình ghi Sheet.

## 6. Bảo mật

Role `kho_serial_writer` CHỈ EXECUTE hàm `wh_*` cổng (không phải `wh__*`); thu EXECUTE khỏi public/anon/authenticated. Google
dùng OAuth sẵn của Admin, nạp trong tiến trình MCP, không trả cho model.

## 7. Rủi ro / còn chặn

- G1 Schema `wh_master`/`catalog_item`/`installed_base` dựng theo tài liệu Portal (repo GWT-Masterdata không có trên máy, không
  thấy URL) → phải đối chiếu `current_schema.sql` trước khi áp.
- G2 Portal: cách Portal tính tồn (`v_wh_stock` = Nhập + Điều chỉnh − Xuất, chỉ `approved`) đã theo đúng trong `wh__ghi_so`; chưa
  chạy với dữ liệu thật.
- G3 Bot hiểu câu tự do nhờ Claude + `kho_phan_tich`; bộ tách đã test câu mẫu, nhưng chưa chạy với Claude trên kênh Discord thật.
- G4 Sheet thật: chưa có ID/quyền → đồng bộ thật chưa chạy.
