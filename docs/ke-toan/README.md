# Khu Kế toán

Hiện có phần **hoá đơn**: mỗi tháng kế toán dịch vụ gửi một thư mục hoá đơn, app gán mã chi phí / mã hàng cho từng dòng, người xem lại, tải Excel gửi trả. Sao kê ngân hàng chưa có màn (bảng `accounting.bank_lines` đã tạo sẵn, chưa có dòng nào).

Vào được khu này: quản trị, hoặc vai trò có quyền `accounting` (màn Nhân viên).

## Quy trình một tháng

| Bước | Ở đâu |
|---|---|
| 1. Thả thư mục kế toán gửi | `/ke-toan` › **Nhập kỳ**. Tháng lấy từ nội dung tệp, không từ tên. Xem trước số dòng, tổng tiền rồi mới nhập |
| 2. Xem lại mã | `/ke-toan/hoa-don/<YYYY-MM>` › tab **Cần xem**. Bấm ô Mã để đổi, hoặc chuột phải › **Mã này đúng** |
| 3. Bên bán lặp lại hằng tháng | chuột phải › **Đặt luật theo bên bán / tên hàng**. Có hiệu lực từ lần nhập sau |
| 4. Gửi | **Tải Excel** (chính tệp kế toán gửi, thêm cột mã), rồi ⋯ › **Đánh dấu đã gửi** |

Kế toán gửi lại tệp sửa: ⋯ › **Nhập lại thư mục**. Dòng đã sửa tay giữ nguyên; dòng không còn trong tệp mới bị đánh dấu "Không còn trong tệp", không xoá.

## Cách chạy

- Đọc Excel, gán mã, điền Excel đều chạy **trong trình duyệt** (`lib/ke-toan/`). Server chỉ gác quyền, cấp link tải tệp, gọi một hàm DB. Lý do: Cloudflare chỉ cho mỗi lượt khoảng 10 ms CPU.
- `exceljs` (1 MB) không được vào gói server: nơi gọi viết `typeof window === 'undefined' ? CHI_TRINH_DUYET() : import(…)`. Chỉ `await import()` là chưa đủ. Kiểm sau khi build: `grep -rlF exceljs/exceljs .next/server` phải trống.
- Kỳ đã gửi mà nhập lại tệp có thêm / bớt dòng thì trạng thái thành "Đã gửi, sửa thêm N"; mã máy gán không tự đổi nữa.
- Mọi lần nhập là **một** lần gọi `accounting.nhap_ky` = một giao dịch: đứt giữa chừng thì kỳ còn y như cũ. Các dòng gửi dưới dạng một chuỗi JSON (server không phải đọc lại).
- Dữ liệu: schema `accounting` ở GWT-Masterdata, tệp ở bucket riêng tư `accounting`.

## Thứ tự gán mã mua vào (`lib/ke-toan/dau-vao.ts`)

Hàng có trong danh mục → luật đặt trên app (mới nhất trước) → luật chốt tay → luật bên bán → luật từ khoá → học từ các lần sửa tay. Bán ra chỉ dùng luật tên sản phẩm, không ghi tài khoản.

## Bẫy

- Danh mục hàng còn chép cả mã `cp.*` cũ. Mã chi phí chỉ lấy ở `expense_category`, cộng `cp.muahang` (TK 156).
- Dịch vụ không có trong danh mục chi phí thì TK Nợ để trống, không phải 1561.
- `line_key` (khoá nhận ra cùng một dòng giữa hai lần nhập) không được đổi công thức: đổi là mất hết phần sửa tay khi nhập lại.
- Thư mục `data/ke-toan/` có thông tin riêng, git đã bỏ qua. Không chép tên bên bán hay số tiền vào code, test, tài liệu (repo này công khai).

## Kiểm

```bash
cd apps/web
npx vitest run lib/ke-toan app/ke-toan                     # hàm thuần + giao diện
CSKH_NGUON=md npx vitest run lib/ke-toan/ke-toan-md.local.test.ts   # đủ đường ghi, DB trên máy
KE_TOAN_DU_LIEU=<thư mục dữ liệu thật> npx vitest run lib/ke-toan/so-that.local.test.ts
```

Kế hoạch và việc áp lên dữ liệu thật: GWT-Masterdata `docs/2026-12-30-plan-dot-7-ke-toan.md`.
