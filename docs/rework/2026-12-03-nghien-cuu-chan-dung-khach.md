# Chân dung khách (tab "Insight") — trường nào có sẵn, bổ sung thế nào, AI tự bổ sung ra sao (nghiên cứu 03/12/2026)

Câu hỏi CEO: tab "Insight" dạng bento trên trang khách — "từ các thông tin đã có thì sẽ có những trường thông tin nào và làm
sao để bổ sung thêm và AI cũng có thể tự bổ sung thêm".

Không lặp lại nghiên cứu đã có, chỉ dẫn chiếu: bố cục hồ sơ CRM → [`2026-11-30-nghien-cuu-crm-ho-so-khach.md`](2026-11-30-nghien-cuu-crm-ho-so-khach.md);
HubSpot thao tác thật → [`2026-12-02-rea-hubspot-crm.md`](2026-12-02-rea-hubspot-crm.md); nghiệp vụ khách → [`2026-12-02-spec-nghiep-vu-khach.md`](2026-12-02-spec-nghiep-vu-khach.md);
Pancake API → [`2026-12-02-nghien-cuu-pancake-crm-api.md`](2026-12-02-nghien-cuu-pancake-crm-api.md); trường tuỳ biến →
[`2026-11-30-thiet-ke-truong-tuy-bien.md`](2026-11-30-thiet-ke-truong-tuy-bien.md); đối tượng CEO chốt → [`2026-12-02-nghien-cuu-ooux.md`](2026-12-02-nghien-cuu-ooux.md) §6f.

**Cách kiểm:** đọc code nhánh `rework/v2.0.0` (`apps/web/app/khach/[id]/page.tsx`, `components/khach/HoSoKhach.tsx`,
`app/actions.ts` các hàm `getCustomer` · `ticketsOfCustomer` · `machinesOfCustomer` · `baoTriCuaKhach`, migration) + đọc
**cấu trúc** DB live qua Supabase MCP chỉ-đọc (catalog + số đếm, không đọc nội dung dòng): GWT-SalesTracking
`bwzmqfbcgouhvhoslmmm` (nguồn ghi CSKH hiện nay) và GWT-Masterdata `qynpywysgltspmgnhhga`. Worktree không có `.codegraph/`
→ đọc bằng grep/Read. Nguồn ngoài: chỉ tài liệu chính chủ, URL ở mục 7.

---

## 1. Câu chốt

1. **Tab Insight P1 làm được ngay mà không thêm bảng nào**: ~15 trường chân dung tính thẳng từ dữ liệu trang khách đã tải
   (máy, bảo hành, ticket, lần lỗi, bảo trì) + 2 nguồn có sẵn chưa nối: `v_core_forecast` (hạn thay lõi theo máy) và bảng
   khách Sales `customers` (số đơn, đơn đầu/cuối). DB ST còn có sẵn view **`v_customer_360`** (migration `db/cs/34`) mà app
   **không dùng** — đúng tinh thần "chân dung", nhưng cột `tong_chi_vat` đang `NULL`.
2. **Lỗ hổng dữ liệu lớn nhất**: không có tổng tiền theo khách (dòng đơn Sheet `sales_order_lines` không có mã khách), không
   có lịch sử hội thoại (Pancake chưa nối), không có ghi chú khách (Nhật ký chưa có nơi lưu), email/ngày sinh/phụ trách 0%.
   Các trường nhân khẩu học (nghề, giới, tuổi, loại nhà) **có cột** ở `sales_orders` nhưng gần như trống.
3. **Bổ sung bằng tay = đi đúng cơ chế trường tuỳ biến đã chốt 30/11** (`field_defs` + bảng mở rộng 1–1 `customer_extras`),
   không đẻ cơ chế thứ hai. "Thông tin khác" (nhãn + nội dung tự do) giữ cho thứ lẻ; nhãn nào lặp nhiều thì quản lý nâng thành trường.
4. **AI tự bổ sung = AI chỉ ĐỀ XUẤT, có nguồn + độ tin cậy + hạn dùng**, người bấm nhận/bác; **không bao giờ đè giá trị người
   nhập** (chuẩn HubSpot "Fill empty values only", Intercom ghi ai đặt giá trị cuối). Tự nhận chỉ cho trường được quản lý bật
   "AI tự điền" và độ tin cậy cao.
5. Nguồn cho AI theo thứ tự rẻ → đắt: ghi chú ticket + lần lỗi (đã có) → tóm tắt hội thoại Pancake (webhook, chưa làm) → web
   (không cần cho khách lẻ, bỏ).

---

## 2. Bảng chính — trường chân dung

Nguồn: **Có sẵn** = cột có giá trị, hiện thẳng · **Suy ra** = tính từ dữ liệu đã có · **Cần nhập** = chưa có dữ liệu, người
nhập · **AI** = AI đề xuất từ văn bản. Fill = tỉ lệ có dữ liệu đo 03/12 trên `cs_customers` (475 khách chưa xoá) hoặc ghi chú khác.
Ưu tiên: **P1** làm ngay cho tab Insight · **P2** cần nối thêm nguồn/bảng · **P3** để sau.

### 2a. Định danh / phân loại

| Trường | Nguồn | Bảng-cột / cách tính | Ưu tiên |
|---|---|---|---|
| Loại khách CSKH / Sales | Suy ra | có máy (`installed_base.customer_id`) hoặc có đơn → CSKH, chưa mua → Sales (luật CEO 02/12, `LoaiKhach.tsx`). 364/475 khách có máy | P1 |
| Cá nhân / doanh nghiệp | Suy ra | `cs_customers.mst` hoặc `ten_cty` có giá trị → DN (fill MST 73/475) | P1 |
| Tỉnh / khu vực | Có sẵn | `cs_customers.province` (382/475) | P1 |
| Kênh bán + nhóm kênh | Có sẵn | `channel_id` → `dim_channel.channel_l1/l2` (188/475); `channel_tu_dong` = máy tự điền, cần soát | P1 |
| Nguồn khách | Có sẵn | `cs_customers.source` (191/475) — đang là dấu vết hệ thống (CRM Odoo, CSKH đăng ký…), không phải kênh marketing | P2 (chuẩn hoá danh mục) |
| Bậc đối tác (NPP / Đại lý / Giới thiệu) | Có sẵn | `sales_bac_khach.bac` theo `customer_code`, hiệu lực từ–đến (4 dòng); không có dòng = khách lẻ | P2 |
| Đại lý bán máy | Có sẵn | `installed_base.dai_ly_ten` (theo máy) | P2 |
| Email · ngày sinh | Cần nhập | `cs_customers.email`, `ngay_sinh` — **0/475** | P3 |
| Người phụ trách (Sales/CS) | Cần nhập | `sales_owner` 0/475; hồ sơ v2 để `phuTrach: null` | P2 |

### 2b. Vòng đời

| Trường | Nguồn | Bảng-cột / cách tính | Ưu tiên |
|---|---|---|---|
| Khách từ khi nào | Suy ra | min(`customer_purchases.order_date` theo `customer_code`, `installed_base.install_date`, `cs_customers.created_at`) | P1 |
| Tuổi máy lâu nhất / mới nhất | Suy ra | `now − install_date` theo máy (`v_installed_base`); hiện "máy cũ nhất 3 năm 2 tháng" | P1 |
| Giai đoạn vòng đời | Suy ra | đề xuất 5 nấc: *Đang sales* (chưa mua) → *Mới mua* (máy đầu ≤ 90 ngày) → *Đang dùng – còn BH* → *Hết BH* (mọi máy hết `warranty_full_end`) → *Ngủ* (không tương tác > 12 tháng). Học HubSpot lifecycle (chỉ tiến, lùi phải xoá tay) | P1 |
| Lượt bán đang mở | Cần nhập | demo `LoaiKhach.tsx` (giữ trên trang); bảng `luot_ban` đi cùng đợt 2 | P2 |

### 2c. Giá trị

| Trường | Nguồn | Bảng-cột / cách tính | Ưu tiên |
|---|---|---|---|
| Số máy đang dùng | Suy ra | count `installed_base` theo khách, `status` đang dùng | P1 |
| Danh mục máy (âm tủ / để bàn / lọc tổng) | Suy ra | `v_installed_base.category_l1/l2` | P1 |
| Số đơn · đơn đầu · đơn gần nhất | Có sẵn (chưa nối) | bảng khách Sales `customers.total_orders`, `first_order_date`, `last_order_date` qua `customer_code` (141/475 khách CS có mã Sales); `customer_purchases` 2024-01 → nay | P1 |
| Có quà tặng / đơn quà | Có sẵn | `customers.total_gift_orders`, `customer_purchases.is_gift` | P2 |
| Tổng chi (VAT) | **Thiếu** | `v_customer_360.tong_chi_vat` = `NULL`; `sales_order_lines.amount_vat` không có mã khách (chỉ `customer_name`) → cần nối mã khách vào dòng đơn khi gộp khách | P2 |
| Doanh thu dịch vụ CSKH | Suy ra | sum `ticket_muc.so_tien` where `tinh_phi` theo ticket của khách (mới 3 dòng có phí) | P3 |
| Gói bảo trì còn lại | Suy ra | logic `v_customer_360.bao_tri_con_lai` = tổng `tong_lan` gói đang hoạt động − số lượt đã làm | P1 |

### 2d. Sức khoẻ / rủi ro

| Trường | Nguồn | Bảng-cột / cách tính | Ưu tiên |
|---|---|---|---|
| Ticket đang mở + tuổi ticket cũ nhất | Suy ra | `tickets.state` ∉ (Done, Cancel); `now − created_at` (HubSpot hiện "Open 6 days") | P1 |
| Lỗi lặp | Suy ra | cùng `serial` + cùng `loi_code` ở ≥ 2 ticket (`ticket_may`), hoặc ticket có `ticket_lan_loi.lan` ≥ 2. Toàn DB: 14 serial có ≥ 2 ticket | P1 |
| Số ticket 12 tháng | Suy ra | count `tickets.created_at` ≥ now − 365 ngày (3 khách có ≥ 3 ticket) | P1 |
| BH sắp hết | Suy ra | máy có `warranty_full_end` trong 60 ngày tới (toàn DB 48 máy) | P1 |
| Máy chưa kích hoạt BH | Suy ra | `warranty_activated = false` hoặc cờ chờ serial (`cho_serial`) | P1 |
| Bảo trì quá hạn | Suy ra | lượt `maintenance_visit.due_date < hôm nay` và `completed_at is null` (toàn DB 111 lượt) | P1 |
| Lõi lọc tới hạn / quá hạn | Có sẵn (chưa nối vào trang KH) | `v_core_forecast.tinh_trang` ∈ {QUÁ HẠN, sắp đến hạn (≤30 ngày)}, `han_som`/`han_muon` theo máy (176 khách có lõi tới hạn) | P1 |
| Im lặng lâu | Suy ra | ngày tương tác cuối = max(`ticket_note.created_at` của ticket khách, `tickets.updated_at`, `maintenance_visit.completed_at`, `lich_ky_thuat.ngay`, `audit_log.luc` với `doi_tuong = 'khach:<id>'`) → "N ngày chưa liên hệ" | P1 |
| Thiếu SĐT | Có sẵn | `needs_phone` (71/475) | P1 |
| Cảm xúc khách gần nhất | AI | từ ghi chú ticket / tóm tắt Pancake (Pancake API có sẵn `sentiment_analysis`, xem nghiên cứu Pancake) | P2 |
| Điểm sức khoẻ tổng | Suy ra | **không làm điểm số ở P1** — hiện từng cờ đỏ/vàng; điểm gộp chỉ khi CEO chốt trọng số | P3 |

### 2e. Hành vi liên hệ

| Trường | Nguồn | Bảng-cột / cách tính | Ưu tiên |
|---|---|---|---|
| Người liên hệ chính + vai trò | Có sẵn | `customer_contacts.is_primary`, `role`, `contact_name` | P1 |
| Dùng Zalo | Có sẵn | `customer_contacts.zalo_ok` | P1 |
| Giờ hay nghe / ghi chú gọi | Có sẵn (chữ tự do) | `customer_contacts.ghi_chu` ("giờ gọi được, số của ai" — chú thích code) | P1 (hiện nguyên văn) / AI chuẩn hoá P2 |
| Người quyết định (DN) | Có sẵn | `nguoi_dai_dien`, `chuc_vu_dai_dien` | P1 |
| Kênh khách hay nhắn (FB/Zalo/gọi) | Cần nguồn | chưa có bảng hội thoại; Pancake webhook `messaging` | P2 |
| Kỹ thuật viên quen | Suy ra | KTV xuất hiện nhiều nhất ở `lich_ky_thuat.ky_thuat_id` của khách (mới 2 chuyến) / `tickets.ky_thuat` | P3 |

### 2f. Nhu cầu / cơ hội

| Trường | Nguồn | Bảng-cột / cách tính | Ưu tiên |
|---|---|---|---|
| Thay lõi tới hạn (cơ hội bán lõi) | Có sẵn | `v_core_forecast` (máy · lõi · hạn) | P1 |
| Gia hạn BH / bán gói bảo trì | Suy ra | máy hết BH ≤ 60 ngày mà không có `maintenance_plan` đang hoạt động | P1 |
| Máy cũ có thể đổi | Suy ra | tuổi máy > N năm (CEO đặt N) hoặc lỗi lặp trên máy hết BH. Hiện 0 máy > 5 năm → ngưỡng phải nhỏ hơn | P2 |
| Bán thêm theo nhà (lọc tổng / để bàn) | Suy ra + AI | khách chỉ có 1 loại máy; nước giếng/nhà mới từ ghi chú (AI) — đo nước `maintenance_visit.tds_*` có sẵn | P2 |
| Hồ sơ nhà (loại nhà, tình trạng nhà, nguồn nước) | Cần nhập / AI | `sales_orders.loai_nha`, `tinh_trang_nha` có cột nhưng **0 dòng có giá trị**; nguồn nước không có cột | P2 |
| Nhân khẩu (nghề, giới, độ tuổi) | Cần nhập | `sales_orders.nghe_nghiep`, `gioi_tinh`, `do_tuoi` — 0 dòng có giá trị | P3 |
| Mối quan tâm hiện tại (đang hỏi gì) | AI | tóm tắt hội thoại Pancake / ghi chú gần nhất | P2 |

---

## 3. Bổ sung trường bằng tay — gắn vào thiết kế trường tuỳ biến, không cơ chế thứ hai

Thiết kế 30/11 đã chốt Option A (`field_defs` + `field_options` + bảng mở rộng 1–1 + `field_audit`), "làm ticket trước, ổn
rồi đẩy khuôn sang bảng khác", quyền `<khu>.bang.cau_hinh`. Chân dung khách chỉ cần **áp đúng khuôn đó cho `bang = 'customers'`**:

| Việc | Cách | Ghi chú |
|---|---|---|
| Chỗ lưu | `customer_extras` (1–1 khách bảng tổng, Masterdata, schema module GWT-App), `gia_tri jsonb` | Luật Masterdata #3: không thêm cột vào `customers` |
| Ai tạo trường | người có `cs.bang.cau_hinh` / `sales.bang.cau_hinh` (trường khách dùng chung 2 khu → **câu hỏi mở 3**) | HubSpot: tạo chỉ cần Nhãn + Kiểu |
| Nhóm trường | thêm `nhom` vào `field_defs` (Nhà & nước · Gia đình · Doanh nghiệp…) | HubSpot property groups (§7 [H2]) |
| Đo dùng thật | hiện "Tỉ lệ có dữ liệu %" cạnh mỗi trường, như HubSpot Fill rate | trường < 10% sau 1 tháng → xem lại |
| "Thông tin khác" | **giữ** `customer_thong_tin_khac` (nhãn + nội dung tự do, CEO 03/12) cho thứ lẻ từng khách. Nhãn lặp ≥ N khách → gợi ý quản lý "nâng thành trường" (chép giá trị sang `customer_extras`, giữ dòng cũ tới khi xác nhận) | không để 2 nơi cùng giữ một sự thật lâu dài |
| Hỏi dần (progressive profiling) | thẻ Insight có ô "**Còn thiếu**": tối đa 3 trường trống quan trọng nhất (vd nguồn nước, loại nhà, người quyết định), bấm điền tại chỗ; trường đã có thì ô sau thay vào | học "queued progressive fields" của HubSpot (§7 [H6]) — chỉ hiện trường khách chưa có |

Không làm: trình dựng form riêng; trường riêng cho từng người; công thức/rollup (thiết kế 30/11 đã loại khỏi đợt đầu) — các
chỉ số mục 2 là **trường tính** trong view, không phải trường tuỳ biến.

---

## 4. AI tự bổ sung

### 4a. Các hãng làm thế nào

| Hãng | AI điền gì | Có đè người nhập? | Nguồn / độ tin cậy hiện ra sao | Người sửa |
|---|---|---|---|---|
| **HubSpot** data enrichment | thuộc tính contact/company (tên, chức danh, ngành…) | **Luật theo từng thuộc tính**: "Fill empty values only" / ghi đè / không điền; giá trị người, workflow, tích hợp đặt được bảo vệ khi bật "Overwrite incorrect enrichment values" — **trừ** conversational enrichment và action "Enrich record" vẫn đè [H3] | nhật ký enrichment có nguồn, người, số bản ghi; **"Revert enrichment"** [H3] | lịch sử thuộc tính ghi Source, có loại "HubSpot AI" [H5] |
| **HubSpot** smart properties | trường do admin viết prompt; AI đọc web, website công ty, 1 thuộc tính khác, **cuộc gọi · email · ghi chú gắn bản ghi** [H4] | điền tay / khi tạo bản ghi / theo lịch ngày-tuần-tháng [H4] | nút **AI → View all details → tab Sources** [H4]; tốn credit kể cả không ra giá trị | sửa như trường thường |
| **Intercom** Fin attributes | phân loại hội thoại theo tên + mô tả trường và mô tả từng giá trị [I2] | **lượt sau đè lượt trước** (last-write-wins) [I2] | rê chuột thấy **ai đặt cuối** (teammate / Fin / workflow / API / khách) + lời giải thích của Fin [I3] | teammate sửa ở sidebar [I3] |
| **Salesforce** Data Cloud | không "điền" trường mà **gộp hồ sơ** theo luật khớp + luật hoà giải (mới nhất / nhiều nhất / thứ tự nguồn), **giữ mọi giá trị gốc** [S1]; calculated insight = chỉ số tính theo lô [S2]; Einstein scoring = điểm 0–100 + yếu tố đẩy lên/kéo xuống [S3] | không đè — bản ghi nguồn giữ nguyên, nối qua unified link [S1] | top yếu tố dự đoán [S3] | — |
| **Zendesk** intelligent triage | topic (ý định), cảm xúc, ngôn ngữ trên ticket, mỗi trường kèm **độ tin cậy Cao/Trung bình/Thấp**; hầu hết chỉ dựa tin đầu [Z2] | agent sửa được; báo cáo lọc được các lần sửa tay để tìm phân loại sai [Z3] | trường confidence riêng [Z2] | có |
| **Segment** Unify | computed traits (đếm sự kiện, tổng/TB, giá trị hay gặp nhất, đầu/cuối) + predictive traits (khả năng mua, rời bỏ, LTV) làm mới 7 ngày/lần [G1][G2] | hai hồ sơ gộp mà trait xung đột → lấy giá trị **mới nhất** [G3] | Profile API `verbose` trả nguồn + thời điểm từng trait [G4] | — |

Mẫu chung: (1) tách **trường tính** (công thức, luôn đúng theo dữ liệu) khỏi **trường AI** (suy đoán từ văn bản);
(2) mỗi giá trị mang **nguồn + thời điểm + ai/cái gì đặt**; (3) có đường **lùi** (revert / lịch sử); (4) người sửa luôn thắng
trừ khi admin cố ý cho AI đè.

### 4b. Luồng đề xuất cho GWT

```
Nguồn văn bản ──► Trích ──► Đề xuất ──► Duyệt / tự nhận ──► Lưu kèm provenance ──► Hết hạn / làm mới
ticket_note       LLM đọc     1 dòng mỗi    người bấm ✓/✕;      ghi_truong(...)         het_han theo trường
ticket_lan_loi    + schema    trường: giá   tự nhận chỉ khi     field_audit.nguon='ai'  → về "cần xác nhận
tóm tắt Pancake   field_defs  trị · trích   trường bật "AI tự   + đề xuất id            lại", không tự xoá
(sau)             của khách   dẫn · độ tin  điền" VÀ tin cậy
                              cậy · model   = cao VÀ ô đang trống
```

Chi tiết:

| Bước | Quyết định đề xuất | Lý do |
|---|---|---|
| Nguồn | P2: `ticket_note.noi_dung`, `ticket_lan_loi.mo_ta/xu_ly`, `customer_contacts.ghi_chu`; sau đó tóm tắt Pancake (Nhật ký nguồn `ai`, webhook `messaging`) | đã có trong DB, không tốn tích hợp mới |
| Trích | LLM chạy khi có ghi chú mới (không quét định kỳ cả DB); chỉ điền **trường đã khai trong `field_defs`** có cờ `ai_duoc_de_xuat` + mô tả cho AI (như Intercom dùng mô tả trường/giá trị) | AI không tự tạo trường — khớp quyết định 15 (30/11) |
| Đề xuất | bảng mới `field_suggestions`: `bang, dong_id, field_id, gia_tri, trich_dan` (≤ 200 ký tự trích nguyên văn), `nguon_loai` (ticket_note / lan_loi / pancake), `nguon_id`, `do_tin_cay` (cao/tb/thấp — như Zendesk), `model`, `tao_luc`, `trang_thai` (cho / nhan / bac / het_han), `duyet_boi`, `duyet_luc` | tách đề xuất khỏi giá trị thật → bác bỏ không để lại rác |
| Không đè người nhập | ô có giá trị mà `field_audit` dòng cuối `nguon ≠ 'ai'` → AI **chỉ được đề xuất**, không bao giờ tự nhận, kể cả tin cậy cao. Đề xuất bị bác → không đề xuất lại cùng giá trị cho cùng nguồn | HubSpot "Fill empty values only" + bảo vệ giá trị người đặt |
| Tự nhận | mặc định **tắt**; quản lý bật theo từng trường, chỉ áp ô trống + tin cậy cao; mọi lần tự nhận vẫn ghi `field_audit` và hiện "AI suy ra" | Intercom/HubSpot cho tự điền nhưng luôn ghi nguồn |
| Lưu | đi đúng RPC `ghi_truong` của thiết kế 30/11; thêm cột `nguon` (`nguoi` / `ai` / `he_thong`) + `de_xuat_id` vào `field_audit` | một đường ghi duy nhất |
| Hết hạn | `field_defs.ai_han_ngay` (vd "đang quan tâm mua gì" 30 ngày, "nguồn nước" không hết hạn). Quá hạn → chip đổi "cần xác nhận lại", **không tự xoá** | dữ liệu suy đoán cũ dần sai |
| Trường tính (mục 2) | **không qua AI**, tính bằng SQL/code mỗi lần mở trang | luôn đúng, không cần duyệt |

### 4c. Hiện trên UI (dùng component DS sẵn có)

- Giá trị AI: chữ thường + chip nhỏ "✦ AI suy ra" màu `info` (không đỏ/vàng), rê chuột → popover: trích dẫn, nguồn (link
  ticket/ghi chú), độ tin cậy, thời điểm, model. Học Intercom: hover thấy ai đặt giá trị cuối.
- Đề xuất chờ duyệt: hiện dưới ô, nút **✓ Nhận** / **✕ Bỏ**; trên tab Insight có ô "AI đề xuất (N)" gom tất cả để duyệt một lượt.
- Người sửa tay một giá trị AI → chip biến mất, `nguon = 'nguoi'` (từ đó AI không đè).
- Không chèn tóm tắt AI khắp nơi — nghiên cứu HubSpot 02/12 đã ghi "AI chèn khắp nơi" là điều **không nên học**: chỉ một ô
  "Tóm tắt khách" trên tab Insight.

---

## 5. Bento P1 — tab Insight

Chỉ dùng dữ liệu đã có (mục 2, P1). Dữ liệu trang đã tải sẵn (`tickets`, `may`, `baoTri`, `lienHe`, `khach.cty`) → không
truy vấn thêm, trừ 2 nguồn ghi rõ. Ô rỗng → ẩn ô (không in "Chưa có", luật nghiên cứu 30/11 mục 3).

| # | Ô | Hiện gì | Trường / nguồn |
|---|---|---|---|
| 1 | **Khách là ai** (ô rộng) | Loại CSKH/Sales · Cá nhân/DN · tỉnh · kênh (nhãn "máy tự điền" nếu `channel_tu_dong`) · khách từ tháng/năm | loại khách suy ra; `mst`/`ten_cty`; `province`; `dim_channel`; min(ngày đơn, ngày lắp, ngày tạo) |
| 2 | **Giai đoạn** | 1 chip: Đang sales / Mới mua / Còn BH / Hết BH / Ngủ + "N ngày chưa liên hệ" | luật 2b + ngày tương tác cuối (2d) |
| 3 | **Máy** | số máy đang dùng · danh mục · máy cũ nhất (tuổi) · số máy chưa kích hoạt BH | `machinesOfCustomer` (đã tải) |
| 4 | **Cần chú ý** (cờ đỏ/vàng, ô ưu tiên trên cùng) | ticket mở + tuổi cũ nhất · lỗi lặp · bảo trì quá hạn · BH hết ≤ 60 ngày · thiếu SĐT | `tickets`, `dongLoi`, `baoTri`, `may` (đã tải); `needs_phone` |
| 5 | **Lõi lọc** | lõi quá hạn / sắp hạn theo máy, hạn sớm–muộn | **truy vấn thêm** `v_core_forecast` theo `customer_id` |
| 6 | **Mua hàng** | số đơn · đơn đầu · đơn gần nhất · có quà | **truy vấn thêm** bảng khách Sales `customers` theo `customer_code` (chỉ khi khách có mã Sales); tổng chi **để trống** tới khi nối được |
| 7 | **Bảo trì** | gói đang hoạt động · lượt đã làm/tổng · lượt kế tiếp | `baoTri` (đã tải) + logic `bao_tri_con_lai` |
| 8 | **Liên hệ** | người chính + vai trò · Zalo · ghi chú giờ gọi (nguyên văn) · người đại diện DN | `lienHe`, `khach.cty` (đã tải) |
| 9 | **Cơ hội** | thay lõi tới hạn · gia hạn/bán gói bảo trì (hết BH ≤ 60 ngày, không có gói) | ô 5 + ô 3 + ô 7 |

P2 thêm sau: "Tóm tắt khách" (AI), "AI đề xuất (N)", "Còn thiếu" (hỏi dần), "Mối quan tâm hiện tại" (Pancake).

---

## 6. Câu hỏi mở cho CEO

1. **Giai đoạn vòng đời** dùng 5 nấc đề xuất (Đang sales → Mới mua → Còn BH → Hết BH → Ngủ) hay bộ khác? "Ngủ" = bao nhiêu tháng không tương tác?
2. **"Máy cũ có thể đổi"**: ngưỡng tuổi máy bao nhiêu năm (DB hiện không máy nào > 5 năm)?
3. **Trường tuỳ biến của khách** (dùng chung CSKH + Sales) — ai có quyền tạo: trưởng CSKH, trưởng Sales, hay chỉ admin?
4. **AI tự nhận** có được bật cho trường nào không, hay mọi giá trị AI đều phải có người bấm nhận?
5. **Tổng chi của khách** có cần ở P1 không? Nếu cần thì phải gắn mã khách vào dòng đơn Sheet (`sales_order_lines`) — làm cùng đợt gộp khách.

---

## 7. Nguồn

Nội bộ (đọc 03/12): `apps/web/app/khach/[id]/page.tsx` · `apps/web/components/khach/HoSoKhach.tsx` (TAB, `TongQuan`) ·
`apps/web/components/khach/LoaiKhach.tsx` · `apps/web/app/actions.ts` (`getCustomer`, `machinesOfCustomer`,
`ticketsOfCustomer`, `baoTriCuaKhach`, type `Customer`/`Machine`/`Ticket`) · `apps/web/app/khach/[id]/thong-tin-khac-actions.ts` ·
`supabase/migrations/20261203095102_cs_thong_tin_khac.sql` · `db/cs/migrations/34_v_customer_360.sql` · catalog live
SalesTracking `bwzmq…` (bảng/view/cột + số đếm) · catalog live Masterdata `qynpy…` (`public.customers` cùng cột `cs_customers`;
`customer_care` live chỉ có `audits`, `change_requests`, `staff_links`, `ticket_counters`, `ticket_notes`; chưa có schema
`customization` — khớp "đợt 1 chưa áp live").

Ngoài (chính chủ; [H…] HubSpot, [I…] Intercom, [S…] Salesforce, [Z…] Zendesk, [G…] Segment):

- [H1] Lifecycle stages — https://knowledge.hubspot.com/records/use-lifecycle-stages
- [H2] Property groups, fill rate — https://knowledge.hubspot.com/properties/organize-and-export-properties ; kiểu trường — https://knowledge.hubspot.com/properties/property-field-types-in-hubspot
- [H3] Data enrichment settings (overwrite rule, auto/continuous, revert) — https://knowledge.hubspot.com/records/manage-data-enrichment-settings
- [H4] Smart properties (nguồn AI, lịch điền, tab Sources) — https://knowledge.hubspot.com/properties/create-smart-properties
- [H5] Nguồn thay đổi trong lịch sử thuộc tính (có "HubSpot AI") — https://knowledge.hubspot.com/properties/hubspots-change-sources
- [H6] Progressive fields (chỉ editor cũ) — https://knowledge.hubspot.com/forms/use-progressive-fields-in-forms
- [I1] Custom data attributes — https://www.intercom.com/help/en/articles/179-create-and-track-custom-data-attributes-cdas
- [I2] Fin attributes (phân loại theo mô tả, last-write-wins) — https://www.intercom.com/help/en/articles/11680403-how-to-create-fin-attributes
- [I3] Fin attributes trong inbox (sửa, hover thấy ai đặt) — https://www.intercom.com/help/en/articles/12397045-using-fin-attributes-in-workflows-reports-and-the-inbox
- [S1] Identity resolution match/reconciliation rules — https://trailhead.salesforce.com/content/learn/modules/data-and-identity-in-salesforce-cdp/select-identity-resolution-match-rules ; https://trailhead.salesforce.com/content/learn/projects/explore-data-cloud-core-functionality/unify-your-data
- [S2] Calculated / streaming insights — https://trailhead.salesforce.com/content/learn/modules/customer-data-platform-insights/learn-about-customer-data-platform-insights
- [S3] Einstein scoring (điểm + yếu tố dự đoán) — https://trailhead.salesforce.com/content/learn/modules/lead-scoring-and-grading-in-account-engagement/einstein-scoring-in-account-engagement
- [Z1] Kiểu trường user/organization — https://support.zendesk.com/hc/en-us/articles/4408838961562-About-custom-field-types
- [Z2] Intelligent triage predictions (độ tin cậy, tin đầu) — https://support.zendesk.com/hc/en-us/articles/4685355428250-Viewing-intelligent-triage-predictions ; https://support.zendesk.com/hc/en-us/articles/4550640560538
- [Z3] Agent sửa trường triage — https://support.zendesk.com/hc/en-us/articles/6298065502874-Configuring-how-agents-can-see-and-update-intelligent-triage-fields
- [G1] Computed traits — https://www.twilio.com/docs/segment/unify/traits/computed-traits
- [G2] Predictions — https://www.twilio.com/docs/segment/unify/traits/predictions
- [G3] Gộp trait xung đột (lấy mới nhất) — https://www.twilio.com/docs/segment/unify/faqs
- [G4] Profile API — https://www.twilio.com/docs/segment/unify/profile-api

**Chưa xác nhận / giới hạn:** trang help.salesforce.com (dựng JS) và segment.com/docs (403) không đọc được → dùng Trailhead và
twilio.com/docs/segment; Salesforce Prediction Builder ghi vào trường nào chưa xác nhận; HubSpot smart property có nhãn
"AI-generated" trên bản ghi hay không — tài liệu không nói (chỉ có nút AI → Sources); Fin có đè lại sau khi người sửa không —
không nói. Số đếm mục 2 đo trên SalesTracking 03/12, Masterdata chưa nhận dữ liệu CSKH đợt 1. URL Segment/Salesforce/Zendesk
do subagent tìm và đã fetch; tôi kiểm lại trực tiếp [H3] [H4] [I3] [Z2].
