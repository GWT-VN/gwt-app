# Shopee Open API — shop GWT gọi được gì (đo 2026-10-10)

Đo bằng token thật của shop GWT (app Bắp), mỗi nhóm một lệnh CHỈ ĐỌC. Danh sách đầy đủ ~450 lệnh / 30 nhóm:
mục lục https://open.shopee.com/documents/v2/v2.order.get_order_list?module=94&type=1 (cột trái).
Bảng chọn việc Dũng tích (2026-10-10): https://claude.ai/artifact/S62htoBcmNitweagkHPZ32

## Gọi được
Order · Logistics · Product · Payment (get_escrow_*, ví, thu nhập, trả góp) · Discount · Voucher · Bundle Deal · Add-On
Deal · Shop Flash Sale · Follow Prize · Top Picks · Shop Category · Returns · Account Health · Ads · Shop · SellerChat
(không có trong mục lục công khai nhưng get_conversation_list trả về được) · SBS (đọc được nhưng GWT không dùng kho Shopee).

## Không dùng được — vì sao
- **AMS (affiliate)**: `error_api_permission` — loại app không có quyền. Giá live/affiliate ghi vào sheet CTKM.
- **Livestream, Video**: đòi `user_id` — token của tài khoản người dùng (creator), không phải token shop app đang có.
- **payment.get_payout_detail**: chỉ cho shop bán xuyên biên giới. Thực nhận lấy từ get_escrow_detail theo đơn (đủ dùng).
- **Merchant, GlobalProduct, FirstMile, FBS, Buybox, BrandPortal, BusinessInsights**: cho tài khoản nhiều shop / CB / Brazil.

## Bẫy dữ liệu đã gặp
- `sellerchat.last_message_timestamp` tính bằng **nano giây**.
- Account health `unit`: 1 = số đếm, 2 = %, 4 = ngày. `current_period: null` = chưa có số (không phải 0).
- `ads.get_product_level_campaign_id_list` chỉ có quảng cáo SẢN PHẨM; tổng chi (`get_all_cpc_ads_daily_performance`) gồm cả
  quảng cáo shop/GMS → tổng chi các chiến dịch < tổng chi shop. `broad_gmv` tính cả đơn gián tiếp.
- `product.get_comment` / `returns.*` với tham số giả trả `error_param` / `return_not_found` = CÓ quyền (chỉ sai tham số).
