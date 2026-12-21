# Bắp × Shopee — sửa sản phẩm, giảm giá, chuẩn bị đơn (bổ sung spec 2026-10-05)

Dũng chốt 2026-10-06. Spec gốc (`2026-10-05-bap-shopee-design.md` §5) để Shopee CHỈ ĐỌC; spec này mở **ghi có rào**.

## Vì sao có rào, rào nằm ở đâu

Ghi lên Shopee là đụng shop thật: đổi giá sai một chữ số là khách đặt ngay, chuẩn bị đơn là gọi đơn vị vận chuyển tới
lấy hàng (không lùi được). Claude có thể đọc nhầm hoặc bị dụ, nên **mọi rào nằm trong code lệnh MCP**, không trong lời
dặn Claude:

1. **Người**: chỉ 3 ID Discord được sửa — Dũng `1199368921485164674`, chị Tuyết Trang `1479777814046834750`,
   Thanh Hiền `1481522492966305882` (Dũng xác nhận từng người 2026-10-06; tài khoản "Bella Nguyen" cố ý KHÔNG có).
   Lệnh tự đọc tin yêu cầu từ Discord để lấy tác giả — Claude không khai người được.
2. **Kênh**: như tra đơn — #e-com, #ai, #bắp-mkt (và thread trong đó).
3. **Hai bước**: `de_xuat_sua_shop` đọc giá trị hiện tại trên Shopee → **MCP tự đăng** bản xem trước "trước → sau"
   (mã 6 ký tự, hết hạn 30 phút) và lưu id tin đó. `thuc_hien_sua_shop` chỉ chạy khi có tin **Reply** của CHÍNH người
   yêu cầu, nội dung ĐÚNG "xác nhận" (± mã), trả lời vào **đúng tin xem trước đó**. Mã và tin xác nhận đều dùng 1 lần,
   chiếm mã nguyên tử. Tin yêu cầu phải mới (≤ 10 phút). Vì sao MCP tự đăng: nếu Claude đăng, Claude (bị dụ) viết được
   chữ "đổi giá" kèm mã của một thao tác khác, người xác nhận theo chữ là chạy thao tác kia (review C1).
4. **Đọc lại trước khi ghi**: giá trị trên Shopee khác lúc xem trước (ai sửa trên Seller Center) → dừng, đề xuất lại.
5. **Cảnh báo to**: giá lệch > 30%, giá giảm < 50% giá gốc, tồn về 0, ẩn sản phẩm.
6. **Nhật ký**: mỗi lần ghi (cả thất bại) → `logs/shopee-sua.jsonl` (ai, lúc nào, thao tác, trước, sau, kết quả).

## Thao tác đợt 1

| Nhóm | Thao tác | API Shopee |
|---|---|---|
| Sản phẩm | giá (từng phân loại) | `product/update_price` |
| | tồn kho (kho VNZ, từng phân loại) | `product/update_stock` |
| | tên | `product/update_item` |
| | mô tả — chỉ khi mô tả toàn chữ (có ảnh xen thì từ chối, để không mất ảnh) | `product/update_item` |
| | ẩn / hiện | `product/unlist_item` |
| Giảm giá | tạo chương trình + sản phẩm | `discount/add_discount` + `add_discount_item` |
| | sửa giá giảm | `discount/update_discount_item` |
| | bỏ sản phẩm khỏi chương trình | `discount/delete_discount_item` |
| | kết thúc (đang chạy) / xoá (chưa chạy) | `discount/end_discount` / `delete_discount` |
| Đơn | chuẩn bị đơn (lấy tại shop / mang ra bưu cục) — khung giờ/địa chỉ chốt ở bản xem trước, lúc thực hiện gửi đúng cái đó | `logistics/get_shipping_parameter` + `ship_order` |
| | in phiếu vận đơn PDF (2 bước như trên) | `get_shipping_document_parameter` → `create_shipping_document` → `get_shipping_document_result` → `download_shipping_document` |

Lệnh đọc kèm (không cần quyền sửa, chỉ cần đúng kênh): `tim_san_pham`, `xem_giam_gia`, `xem_cach_giao`.

**Phiếu vận đơn** (Dũng cho phép gửi PDF 2026-10-06) có tên/SĐT/địa chỉ người nhận: ghi `shopee/van-don/<mã>.pdf` + thẻ
`<mã>.json` {kênh, hạn 30 phút}. Hook `chan-discord.mjs` chỉ cho đính kèm đúng file đó, đúng kênh, còn hạn (so realpath).
Bắp bị deny Read/Grep thư mục này (không chép thông tin người nhận ra chữ). File quá 1 ngày tự xoá ở lần in sau.

Ngoài phạm vi: voucher, thêm sản phẩm mới.

## Review độc lập (2026-10-06, trước khi push)

Đã sửa, mỗi mục một test tái hiện: C1 (MCP tự đăng bản xem trước), I1 (gọi song song cùng mã ghi 2 lần), I2 (tin yêu cầu
cũ làm bình phong; in phiếu không xác nhận), I3 (phiếu gửi sang kênh khác / gửi lại / đọc ra chữ), I4 ("đừng xác nhận"
lọt), I5 (tạo giảm giá dở dang để lại chương trình rỗng), I6 (khung giờ lấy hàng chọn lại lúc thực hiện), M1 (gộp phân
loại cùng sản phẩm), M2 (lỗi phiếu trong result_list). Chưa làm (chấp nhận): đơn tách nhiều kiện (`ship_order` chưa gửi
package_number), tồn nhiều kho (ghi kho đầu), giới hạn độ dài tên/mô tả theo Shopee VN (Shopee tự từ chối).

## Đã đo trước khi code (API đọc, 2026-10-06)

App "GWT Sales Tracking" đọc được product / discount / voucher / bundle / add-on / flash sale. Shop 21 sản phẩm;
mô tả ở dạng `extended_description`; tồn ở `stock_info_v2.seller_stock[].location_id = "VNZ"`. Lúc đo không có giảm
giá đang chạy, không có đơn READY_TO_SHIP → giảm giá và chuẩn bị đơn code theo tài liệu, thử thật khi có dữ liệu.
