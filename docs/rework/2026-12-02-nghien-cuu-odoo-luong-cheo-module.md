# Nghiên cứu: Odoo tổ chức dữ liệu quanh khách hàng và chuyền dữ liệu chéo module

Ngày: 2026-12-02 · Phiên bản tra: **Odoo 18.0** (docs + mã nguồn nhánh `18.0`). Helpdesk, Field Service, Subscriptions là
module **Enterprise (mã đóng)** → chỉ dựa docs chính thức. Mỗi khẳng định có nguồn `[n]` (danh sách cuối file).

## Kết luận

- **Một khách = một dòng `res.partner`** dùng chung cho mọi module; công ty/người liên hệ/địa chỉ giao/xuất hoá đơn đều là
  dòng `res.partner` con qua `parent_id` + `type` [1][2].
- **Tự động mạnh ở chuỗi kho**: xác nhận đơn bán → tự sinh phiếu xuất (`stock.picking`) qua stock rule; xác nhận phiếu →
  tự trừ tồn (`stock.quant`) [3][4][5]. **Hoá đơn và phần hậu mãi phần lớn là BẤM TAY** (nút trên chứng từ, form điền sẵn) [6][7].
- Chứng từ nối nhau bằng **khoá ngoại + trường "Source Document" (`origin`/`invoice_origin`) = mã chứng từ gốc**, và hiện
  ra dưới dạng **smart button** đếm/mở bản ghi liên quan [4][8][9][7].
- Bảo trì định kỳ máy của KHÁCH: Odoo không có mẫu sẵn; module Maintenance là cho **thiết bị nội bộ** (có recurring tự sinh
  lần sau) [10][11]; với khách thường dùng **task lặp (Project/FSM)** hoặc Subscriptions [12][13].
- Phần "tự trôi" khác là **automation rules / scheduled actions / activity chaining** do người cấu hình [14][15][16].

## 1. Khách hàng `res.partner`

| Bước / khía cạnh | Tự động hay tay | Bản ghi tạo ra / trường | Nguồn |
|---|---|---|---|
| Một bản ghi chung mọi module (CRM, Sales, Helpdesk, Kế toán đều Many2one tới `res.partner`) | Thiết kế sẵn | `sale.order.partner_id`, `account.move.partner_id`, `repair.order.partner_id`… | [1][8][9][17] |
| Công ty vs cá nhân | Tay (chọn loại) | `is_company`, `parent_id` ("Related Company"), `child_ids` | [1][2] |
| Địa chỉ giao / xuất hoá đơn / follow-up / khác | Tay (tab Contacts & Addresses) | dòng con `type` = contact/invoice/delivery/other… | [1][2] |
| Pháp nhân thương mại | **Tự** (compute, stored) | `commercial_partner_id`; MST/`vat`, `company_registry`, `industry_id` đồng bộ từ công ty mẹ | [1] |
| Đơn bán tự chọn địa chỉ giao/xuất HĐ | **Tự** (compute, sửa được) | `partner_invoice_id`, `partner_shipping_id` lấy từ địa chỉ con theo `type` | [8] |
| Smart buttons trên form khách | **Tự hiện** khi cài app | Opportunities, Meetings, Sales, Subscriptions, Project Tasks, Helpdesk, Invoiced, Partner Ledger, Deliveries… | [2] |
| Số đếm đơn bán trên khách | **Tự**, cộng dồn từ liên hệ con lên công ty mẹ | `sale_order_count` (search `child_of`, đi ngược `parent_id`) | [18] |
| Con số chính xác từng nút khác | — | **chưa xác nhận** (docs không nêu) | [2] |

## 2. Bán hàng → Kho → Kế toán

| Bước | Tự động hay tay | Bản ghi tạo ra | Nguồn |
|---|---|---|---|
| Xác nhận báo giá (`action_confirm`) | Tay (bấm) | `state=sale`, khách thành follower | [8] |
| → sinh phiếu xuất | **Tự**: `sale_stock._action_confirm` gọi `order_line._action_launch_stock_rule()` | `stock.picking` + `stock.move`, `origin = tên SO` | [3][4] |
| Sửa số lượng dòng SO đã xác nhận | **Tự** chạy lại stock rule | phiếu/move điều chỉnh | [4] |
| Xác nhận phiếu xuất (Validate) | Tay (bấm) | — | [6] |
| → trừ tồn | **Tự**: `stock.move.line._action_done` → `_synchronize_quant` (trừ vị trí nguồn, cộng vị trí đích) | cập nhật `stock.quant` | [5] |
| Trạng thái giao trên SO | **Tự** (compute stored) | `delivery_status` pending/started/partial/full, `delivery_count` | [3] |
| Chính sách hoá đơn | Cấu hình theo sản phẩm | "Ordered" (HĐ ngay khi xác nhận) / "Delivered" (phải giao trước mới HĐ) | [6] |
| Tạo hoá đơn | **Tay** (nút Create Invoice → nháp → Confirm); tự động chỉ khi thanh toán online + policy Ordered | `account.move` `move_type=out_invoice`, `invoice_origin = tên SO` | [6][8][9] |
| SL đã giao / đã HĐ trên dòng SO | **Tự** | `invoice_status` (to invoice / invoiced / upselling / no) | [6][8] |
| Trạng thái thanh toán | **Tự** trên hoá đơn | `account.move.payment_state` (not_paid/in_payment/paid/partial/reversed…) | [9] |
| Trạng thái thanh toán trên SO | Không có trường riêng; chỉ `amount_paid` từ giao dịch cổng thanh toán | — | [8] |

## 3. Serial/lô `stock.lot` và bảo hành

| Bước | Tự động hay tay | Bản ghi / trường | Nguồn |
|---|---|---|---|
| Bật theo dõi serial | Tay: bật "Lots & Serial Numbers" + từng sản phẩm "By Unique Serial Number" | cấu hình sản phẩm | [19] |
| Gán serial khi nhập/xuất | Tay (gõ / Generate theo mẫu / Import danh sách) | `stock.move.line.lot_id` | [19] |
| Serial ↔ khách sau giao | **Tự (compute, không lưu)**: lấy partner của phiếu xuất xong gần nhất | `stock.lot.last_delivery_partner_id`, `delivery_ids`, `delivery_count` | [20] |
| Trường "Customer" lưu cứng trên lot | **Không có** trong `stock` 18.0 | — | [20] |
| Hạn dùng | Module `product_expiry` (cho hàng hết hạn, KHÔNG phải bảo hành) | `expiration_date`, `use_date`, `removal_date`, `alert_date` | [21] |
| Ngày hết bảo hành theo serial | **chưa xác nhận** — không thấy trường chuẩn; Repair chỉ có cờ tay `under_warranty` | — | [17] |
| Trường tuỳ biến theo sản phẩm trên lot | Có sẵn `lot_properties` (định nghĩa ở sản phẩm) | dùng được để chứa "ngày lắp / hết BH" | [20] |

## 4. Helpdesk → hậu mãi (Enterprise, theo docs)

| Hành động trên ticket | Tự động hay tay | Bản ghi tạo ra (module) | Liên kết ngược | Nguồn |
|---|---|---|---|---|
| Bật từng dịch vụ | Tay ở cấu hình Team (có thể cài thêm module) | — | — | [7] |
| Refund | Tay (popup; HĐ gốc phải đã posted) | credit note nháp `out_refund` (Kế toán) | smart button Credit Notes | [7][9] |
| Coupon | Tay (chọn chương trình) | mã coupon 1 lần | smart button Coupons | [7] |
| Return (RMA) | Tay (chọn SO/phiếu giao; chỉ hiện nếu khách có phiếu giao) | phiếu nhập trả (`return_id`); "Return for Exchange" thêm phiếu xuất hàng thay | smart button Return | [7][22] |
| Repair | Tay (form điền sẵn) | `repair.order` | smart button Repairs + link trong chatter | [7] |
| Plan Intervention (FSM) | Tay (popup tiêu đề/dự án/worksheet) | task Field Service | smart button Tasks | [7] |
| Ticket tự đổi trạng thái khi Repair/FSM xong | **chưa xác nhận** — docs không nói; làm được bằng automation rule | — | — | [7][14] |

## 5. Sửa chữa `repair.order`

| Bước | Tự động hay tay | Bản ghi | Nguồn |
|---|---|---|---|
| Khách, sản phẩm, serial, phiếu trả nguồn | Khách **tự** lấy từ phiếu trả nếu có; còn lại tay | `partner_id`, `product_id`, `lot_id`, `picking_id` | [17] |
| Dòng linh kiện Add / Remove / Recycle | Tay nhập | `move_ids` = `stock.move` có `repair_line_type` | [17][23] |
| Xác nhận → giữ hàng | **Tự** reserve linh kiện | move reserved | [23] |
| Kết thúc sửa | Tay (End Repair) → **tự** hoàn tất move, trừ kho | `stock.move` done, state=done | [17][23] |
| Báo giá/hoá đơn | Tay (Create Quotation) → **tự** điền dòng linh kiện | `sale.order` (`repair.sale_order_id`) → HĐ theo luồng mục 2 | [17][23] |
| Trong bảo hành | Tay tick `under_warranty` → **tự** đặt giá dòng SO linh kiện = 0 | `price_unit=0` | [17][23] |

## 6. Field Service (Enterprise, theo docs)

| Bước | Tự động hay tay | Bản ghi | Nguồn |
|---|---|---|---|
| Tạo task: tay / từ ticket / từ SO có sản phẩm dịch vụ | Từ SO: **tự** sinh task khi xác nhận | `project.task` (FSM) | [24] |
| KTV thêm vật tư dùng (catalog) | Tay | dòng trên SO gắn task (tạo SO mới nếu chưa có) | [25] |
| Task Mark as done | Tay → **tự** trừ kho kho mặc định của KTV | stock move | [25] |
| Đưa vật tư vào hoá đơn | **Tự** thêm vào HĐ (cần bật Time & Material Invoicing); bước tạo HĐ cụ thể **chưa xác nhận** | — | [25] |
| Worksheet, timesheet | Có trang riêng; chi tiết **chưa xác nhận** trong nghiên cứu này | — | [25] |

## 7. Bảo trì — thiết bị nội bộ hay của khách?

| Khía cạnh | Thực tế Odoo | Nguồn |
|---|---|---|
| Maintenance equipment | Thiết bị **nội bộ**: "Used By" phòng ban/nhân viên, `owner_user_id`, `partner_id` = **Vendor** (nhà cung cấp), không có trường khách | [10][11] |
| Preventive + lặp | `maintenance_type=preventive`, `recurring_maintenance`, `repeat_interval/unit` (ngày/tuần/tháng/năm), `repeat_type` forever/until | [11] |
| Sinh lần sau | **Tự**: khi request vào stage done → `copy()` với `schedule_date` mới, về stage đầu | [11] |
| Task lặp (Project/FSM) | **Tự** tạo task kế khi task trước Done/Cancel; chép khách, người làm, tag; lùi hạn theo chu kỳ | [12] |
| Subscriptions | SO có recurring plan **tự** thành subscription, xuất HĐ theo kỳ | [13] |
| Mẫu chuẩn "thay lõi lọc định kỳ cho máy khách" | **chưa xác nhận** — không có trang docs nào mô tả; ghép task lặp/subscription là suy luận | — |

## 8. Chatter, activity, tự động hoá

| Cơ chế | Tự động hay tay | Tác dụng | Nguồn |
|---|---|---|---|
| Chatter (`mail.thread`) | Tự ghi thay đổi trường `tracking` | vd `state` repair, `invoice_origin` có tracking | [9][17] |
| Activity | Tay lên lịch (loại, hạn, người) | màu xanh/cam/đỏ theo hạn | [16] |
| Activity chaining | **Tự** (Trigger) hoặc gợi ý (Suggest) activity kế, hạn tính theo hạn/ngày xong activity trước | — | [16] |
| Automation rules (`base.automation`) | Cấu hình 1 lần rồi tự chạy | Trigger: đổi giá trị, stage set, lưu, theo ngày/sau tạo/sau sửa (bộ lập lịch quét mặc định 240 phút), email, webhook. Action: sửa bản ghi, tạo activity, gửi mail/SMS, tạo bản ghi, chạy code, webhook | [14] |
| Scheduled actions (`ir.cron`) | Tự theo chu kỳ | `interval_number`, `interval_type`, `nextcall`, `model_id`, `code`; code nghiệp vụ gọi `_trigger` để chạy sớm | [15] |

## 9. Nguyên tắc chung — "chuỗi chứng từ"

- **Một DB, module phụ thuộc nhau** qua `depends` trong manifest: module phụ thuộc được cài/nạp trước [26]. Module cầu nối
  (vd `sale_stock`) override hàm của module gốc để nối luồng (`_action_confirm` → stock rule) [3].
- **Mỗi bước sinh chứng từ mới**, giữ: (a) khoá ngoại tới chứng từ trước (`sale_id`, `sale_line_id`, `repair_id`,
  `return_id`, `backorder_id`, `reversed_entry_id`); (b) chuỗi `origin`/`invoice_origin` = mã chứng từ gốc để người đọc [4][9][22].
- **Trạng thái tổng hợp ngược** là trường compute (`delivery_status`, `invoice_status`, `payment_state`) — không ghi tay [3][8][9].
- **Smart button** = đếm + mở bản ghi liên quan qua khoá ngoại [2][7].
- Chuỗi: `res.partner` → `sale.order` → `stock.picking`/`stock.move` → `stock.quant` + `stock.lot` → `account.move` →
  thanh toán; nhánh hậu mãi: `helpdesk.ticket` → `repair.order`/return picking/credit note/FSM task.

## So với GWT App

| Khoảng trống GWT | Odoo làm thế nào | Gợi ý cho GWT |
|---|---|---|
| Ticket ghi vật tư nhưng không trừ kho | Repair: dòng Add là `stock.move`, End Repair hoàn tất move [17][23]; FSM: Mark done tự trừ kho kho KTV [25] | Vật tư trên ticket/việc = dòng xuất trong sổ kho, ghi khi "xong" |
| Lắp máy không tự kích hoạt bảo hành | Serial tự biết khách qua phiếu xuất cuối (`last_delivery_partner_id`) [20]; ngày hết BH chuẩn **chưa xác nhận**; bảo hành ở Repair là cờ tay [17] | Lưu ngày lắp + hạn BH trên máy (serial) lúc xác nhận lắp; cờ "trong BH" tính tự |
| Lắp máy không tự trừ kho | Validate phiếu xuất → `_action_done` trừ `stock.quant` [5] | Xác nhận lắp = xác nhận phiếu xuất serial đó |
| Lắp máy không tự tạo gói bảo trì | Maintenance recurring tự `copy()` lần sau [11]; task lặp tự tạo khi Done [12] | Xác nhận lắp sinh lịch thay lõi; mỗi lần xong tự sinh lần kế |
| Đổi máy trong ticket chỉ ghi chữ | Return for Exchange: phiếu nhập trả + phiếu xuất hàng thay, smart button trên ticket [7] | Đổi máy = 2 dòng sổ kho (thu cũ, xuất mới) gắn ticket + chuyển serial trên hồ sơ khách |
| Đơn hàng không tạo phiếu xuất kho | Confirm SO → stock rule tự sinh picking, `origin`=mã SO [3][4] | Chốt đơn tự sinh phiếu xuất (nháp) gắn khoá `order_id` |
| Đơn hàng không tạo lịch lắp | SO có sản phẩm dịch vụ tự sinh task FSM [24] | Dòng "lắp đặt" trên đơn tự sinh việc lắp |
| Đơn hàng không tạo hoá đơn | Odoo cũng tạo HĐ **bằng tay** từ SO; chỉ trạng thái `invoice_status` tự tính [6][8] | Khi làm Kế toán: nút "Tạo hoá đơn" từ đơn + `origin`; không cần tự động hoàn toàn |
| Việc (task) xong không cập nhật ngược ticket | Odoo chỉ nối bằng smart button; tự đổi trạng thái ticket **chưa xác nhận** — làm bằng automation rule [7][14] | Trigger DB/app: việc con xong → ghi chatter ticket, gợi ý đóng (không tự đóng) |
| Hồ sơ khách CSKH và Sales là hai bảng | Một `res.partner` cho mọi module, con qua `parent_id`/`type` [1][2] | Gộp về một bảng khách (Masterdata `customers`); module khác chỉ khoá ngoại |

## Nguồn

1. res_partner.py 18.0 — https://github.com/odoo/odoo/blob/18.0/odoo/addons/base/models/res_partner.py
2. Contacts (18.0) — https://www.odoo.com/documentation/18.0/applications/essentials/contacts.html
3. sale_stock/models/sale_order.py — https://github.com/odoo/odoo/blob/18.0/addons/sale_stock/models/sale_order.py
4. sale_stock/models/sale_order_line.py — https://github.com/odoo/odoo/blob/18.0/addons/sale_stock/models/sale_order_line.py
5. stock/models/stock_move_line.py — https://github.com/odoo/odoo/blob/18.0/addons/stock/models/stock_move_line.py
6. Invoicing policy (18.0) — https://www.odoo.com/documentation/18.0/applications/sales/sales/invoicing/invoicing_policy.html
7. Helpdesk After-Sales (18.0) — https://www.odoo.com/documentation/18.0/applications/services/helpdesk/advanced/after_sales.html
8. sale/models/sale_order.py — https://github.com/odoo/odoo/blob/18.0/addons/sale/models/sale_order.py
9. account/models/account_move.py — https://github.com/odoo/odoo/blob/18.0/addons/account/models/account_move.py
10. Maintenance setup (18.0) — https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/maintenance/maintenance_setup.html
11. maintenance/models/maintenance.py — https://github.com/odoo/odoo/blob/18.0/addons/maintenance/models/maintenance.py
12. Recurring tasks (18.0) — https://www.odoo.com/documentation/18.0/applications/services/project/tasks/recurring_tasks.html
13. Subscriptions (18.0) — https://www.odoo.com/documentation/18.0/applications/sales/subscriptions.html
14. Automation rules (18.0) — https://www.odoo.com/documentation/18.0/applications/studio/automated_actions.html
15. Actions / ir.cron (18.0 dev) — https://www.odoo.com/documentation/18.0/developer/reference/backend/actions.html
16. Activities (18.0) — https://www.odoo.com/documentation/18.0/applications/essentials/activities.html
17. repair/models/repair.py — https://github.com/odoo/odoo/blob/18.0/addons/repair/models/repair.py
18. sale/models/res_partner.py — https://github.com/odoo/odoo/blob/18.0/addons/sale/models/res_partner.py
19. Serial numbers (18.0) — https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/product_management/product_tracking/serial_numbers.html
20. stock/models/stock_lot.py — https://github.com/odoo/odoo/blob/18.0/addons/stock/models/stock_lot.py
21. product_expiry/models/production_lot.py — https://github.com/odoo/odoo/blob/18.0/addons/product_expiry/models/production_lot.py
22. stock/models/stock_picking.py — https://github.com/odoo/odoo/blob/18.0/addons/stock/models/stock_picking.py
23. Repair orders (18.0) — https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/repairs/repair_orders.html
24. FSM creating tasks (18.0) — https://www.odoo.com/documentation/18.0/applications/services/field_service/creating_tasks.html
25. FSM product management (18.0) — https://www.odoo.com/documentation/18.0/applications/services/field_service/product_management.html
26. Module manifests (18.0 dev) — https://www.odoo.com/documentation/18.0/developer/reference/backend/module.html
