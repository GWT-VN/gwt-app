# Ticket trong hồ sơ MỘT khách — các hãng làm gì + 5 mô hình cho GWT (nghiên cứu, 03/12/2026)

Câu hỏi: tab **Ticket** trên trang khách (danh sách ticket của khách + xem một ticket) nên thể hiện thế nào.
Bối cảnh GWT: ticket = 1 máy · 1 mã lỗi, nhiều **lần lỗi**; khách 1–3 máy, mỗi máy 0–5 ticket (≤ ~15 ticket/khách).
Tab Máy + Đơn hàng vừa làm: DS Table, bấm dòng → chi tiết bung dưới dòng, giữ trong URL, một dòng mở một lúc.

Chỉ đọc tài liệu chính chủ + ảnh Mobbin; không đăng nhập app nào. Không chép lại phần đã có — dẫn chiếu:
`2026-11-25-nghien-cuu-cskh-ho-so-may.md` (gọi tắt **[HSM]**), `2026-11-26-ref-mobbin-shopify-helpdesk.md` (**[MOB]**),
`2026-11-30-nghien-cuu-crm-ho-so-khach.md` (**[CRM]**), `2026-12-02-rea-hubspot-crm.md` (**[HUB]**).

---

## 1. Các app làm thế nào

| App | Ticket nằm ở đâu trong hồ sơ | Danh sách dạng gì | Mở chi tiết | Nhóm theo | Trường trên một dòng | Nguồn |
|---|---|---|---|---|---|---|
| **Zendesk** (trang user) | Tab **Tickets** của hồ sơ người; ô chọn Requested / CC'd / Assigned | **Bảng** | Rê → xem trước; bấm → sang ticket (tab làm việc mới trong Agent Workspace) | Không nhóm; sắp ID/Requested/Updated, lọc thành chip "Clear filters" | Ticket status · ID · Subject · Requested · Updated · Group · Assignee | [Z1], [ảnh Mobbin](https://mobbin.com/screens/323a0408-9096-4a46-8878-a96d53e755b6) |
| **Zendesk** (cạnh ticket) | Context panel phải → **Interaction history** | Danh sách sự kiện dọc | Rê tiêu đề → xem trước; bấm → mở ticket | Theo thời gian, lọc theo app/loại sự kiện | tiêu đề · ngày giờ · Status | [Z2], [ảnh](https://mobbin.com/screens/a5855ce7-b82b-4d19-b206-4842759e7d75) |
| **Freshdesk** | Hồ sơ contact: mục **Tickets** (chỉ ticket) tách khỏi **Timeline** (ticket + forum); cạnh ticket: "Recent timeline" + "View all activity" | Danh sách | Sang trang ticket | Thời gian | (tài liệu không nêu cột) | [F1], [F2] |
| **Freshservice** | (a) Panel requester: tab **Timeline** cạnh Recent tickets / Assets · (b) **trang Asset → tab Requests** = mọi ticket gắn tài sản đó | (a) Dòng thời gian 12 tháng · (b) danh sách | (a) **Chevron bung tại chỗ** "without leaving the panel"; bấm mã → mở ở panel phải | (a) Mới → cũ, lọc loại sự kiện + khoảng ngày · (b) **theo tài sản** | (a) giờ · icon · tiêu đề ngắn · vài chi tiết | [FS1], [FS2] |
| **HubSpot** | Sidebar phải hồ sơ contact: **thẻ liên kết Tickets** (List/Chips, ≤ 5–6 thuộc tính); cột giữa có bảng liên kết | Thẻ xem trước | Bấm → panel xem trước / trang ticket | Không | tên · trạng thái (pill đổi ngay) · "Open 6 days" · owner | [CRM §1], [HUB §2] |
| **Salesforce** (Account/Contact) | **Related list Cases** (Dynamic Related List) | Bảng N dòng hoặc Tile + "View All" | Bấm → trang Case (console: tab con) | **Lọc sẵn** (vd chỉ đang mở), sắp theo cột | cột admin chọn | [CRM §3] |
| **Salesforce** (Asset) | Trang **Asset**: tab Cases; Account có related list **Assets**, **Work Orders**; asset thay thế nối "Primary/Related Assets" | Related list + **dòng thời gian work order kèm tổng chi phí từng lần** (Automotive Cloud) | Trang bản ghi | **Theo tài sản** | — | [SF1], [SF2] |
| **Intercom** | Hồ sơ người: cột phải "Their messages & conversations"; cạnh hội thoại: Recent conversations 3 → 20 | Dòng hội thoại | Bấm → sang hội thoại | Thời gian | trạng thái · người nhận · tuổi | [CRM §7], [HSM] |
| **Plain** | Bấm tên khách ở sidebar thread → **trang khách = danh sách MỌI thread** (Todo/Snoozed/Done), lọc/sắp như hàng đợi; sidebar có "Recent threads" 5 cái | Danh sách như queue | Mở thread | Trạng thái (tài liệu không nói tách mục hay trộn) | — | [P1], [ảnh](https://mobbin.com/screens/1975a882-9caf-4208-acb7-9c1dcf48776b) |
| **Gorgias** | Trang khách: cột giữa = **thẻ ticket**, cột phải = thông tin khách + "2 tickets, 2 open" | Thẻ 3 dòng | Bấm → ticket | Lọc chip **Date · Interaction type · Ticket status** + sắp | tiêu đề · badge OPEN · lý do liên hệ · kết quả · mã · số tin | [ảnh](https://mobbin.com/screens/ab8e44d8-8701-4d0b-b88d-39ef5957264b) |
| **Linear** (Customer page) | Trang khách: mọi issue/project có request của khách | Danh sách issue | Sang issue | **Group + order** (quan trọng, đang làm) | mã · tiêu đề · trạng thái · ưu tiên | [L1] |
| **Plane** (Customers) | Trang khách: 2 tab **Requests · Linked work items** + thuộc tính bên phải | Danh sách 1 dòng | Sang work item | — | mã · tiêu đề · Backlog · Low · người | [ảnh](https://mobbin.com/screens/66424318-82e2-4180-86f7-ec30d292543a) |
| **Pipedrive** (Organization) | Sidebar: mục **Deals — "Open deals (2)"** chỉ hiện cái đang mở + "See all deals" | Thẻ nhỏ | Sang deal | **Chỉ đang mở** | tên · giá trị · cờ quá hạn | [ảnh](https://mobbin.com/screens/88631280-beda-4e91-b556-6c4a7630bf4a) |
| **Shopify** (khách) | Thẻ **"Last order placed"** + "View all orders" (đơn ≈ ticket) | 1 thẻ đơn mới nhất | Sang danh sách đơn đã lọc theo khách | — | mã · 2 badge trạng thái · tiền · dòng hàng | [MOB], [ảnh](https://mobbin.com/screens/46de7047-d628-4cf6-9a5a-bc6984f22a76) |
| **Odoo** | Form khách: **smart button "Helpdesk"** (đếm) → danh sách ticket đã lọc | List/Kanban | Sang form ticket | Theo stage | — | [O1], [O2] |
| **ServiceTitan** ⭐ | Lịch sử **gắn với thiết bị ở địa điểm**, không gắn khách: Location → tab Equipment (bảng: lọc, Edit Columns, tuổi máy + màu theo tuổi thay) → chi tiết thiết bị → **service history ở cuối** | Bảng thiết bị; lịch sử = danh sách job đã xong | Chi tiết thiết bị (mobile: từ job → Equipment tab) | **Theo thiết bị** | thiết bị: tuổi · ngày lắp · trạng thái (Installed/Replaced) · hãng · model · serial · bảo hành | [ST1], [ST2] |
| **Housecall Pro** ⭐ | Hồ sơ khách **tab Jobs** = mọi job của khách; Property Profile = thiết bị theo địa chỉ | **Bảng** (Edit columns) | (tài liệu không nói trang/ngăn) | Lọc theo ngày hẹn, nguồn, **địa chỉ** | ngày tạo/xong/hẹn · địa chỉ · người làm · tiền · trạng thái · thanh toán · tag · ghi chú | [HC1], [HC2] |
| **Jobber** | App: hồ sơ khách 3 tab **Client · Work · Notes**; Work = "recently active work" | Danh sách việc | Sang việc | — | — | [J1] |
| **Dynamics 365 FS** | Lịch sử dịch vụ dựng từ **work order incident gắn asset** (mỗi incident một asset) | Danh sách work order của asset | Trang work order | **Theo tài sản** | — | [D1] |
| **ServiceMax Asset 360** | **Timeline tài sản**: dải (bảo hành, ngừng máy) · sự kiện (case, work order) · mốc (ngày lắp, bảo trì tới) | Trục thời gian | (tài liệu cấu hình không nói) | **Theo tài sản**, trục thời gian | icon theo loại, màu dải | [SM1] |

**Rút ra (≥ 3 app cùng làm):**

1. **Bảng nhiều cột, mỗi ticket một dòng** ở trang khách: Zendesk, Housecall Pro, Salesforce, (ServiceTitan cho thiết bị).
2. **Chỉ hiện cái đang mở / vài cái gần nhất + "Xem tất cả"**: Pipedrive "Open deals", Salesforce lọc sẵn, Plain/Intercom/Zendesk "recent", Shopify "Last order".
3. **Ngành hiện trường gắn lịch sử vào THIẾT BỊ, không vào khách**: ServiceTitan, Freshservice asset, Salesforce Asset, Dynamics, ServiceMax.
4. **Mở chi tiết = sang trang khác** là mặc định của hầu hết; **bung tại chỗ** chỉ thấy ở Freshservice Timeline (chevron) và HubSpot activity [HUB §1.3].
5. Nhóm/lọc bằng **trạng thái** là phổ biến nhất (Gorgias chip, Linear group, Plain Todo/Done, Pipedrive open).

---

## 2. Năm mô hình cho GWT

Ký hiệu DS: ✅ có sẵn · ➕ phải bổ sung vào DS trước (luật "DS thiếu → build vào DS rồi mới dùng").
Đã soi `apps/web/ds/nguon/components/` (nhánh `rework/v2.0.0`): Table/ListView **chưa có hàng tiêu đề nhóm, chưa có hàng con**;
Timeline có (nhóm "Detail page").

### M1 · Bảng ticket + bung dòng (đồng bộ Máy/Đơn hàng)

- **Mô tả:** một DS Table phẳng, mỗi ticket 1 dòng: `Mã · Máy (model · serial) · Mã lỗi · Trạng thái (chip duy nhất) · Số lần · Báo gần nhất · CS`.
  Bấm dòng → bung dưới dòng (URL `?ticket=`), nội dung bung = **danh sách lần lỗi, mỗi lần 1 dòng** (Ngày · Khách báo · Xử lý · KTV · trạng thái)
  + 1 dòng meta (Loại · Chi phí · Ghi chú) + nút "Thêm lần lỗi" / "Mở trang ticket". Biến thể: nút "Nhóm theo máy" (khi DS có hàng nhóm).
- **Tham chiếu:** Zendesk tab Tickets [Z1] · Housecall Pro tab Jobs [HC1] · bung tại chỗ: Freshservice [FS1].
- **Khác 11 bản cũ:** gần **bản 1** (khối gập) nhất — khác ở chỗ: không còn thẻ máy, máy thành **một cột**; có **đầu cột, lọc/sắp ở nhãn cột y bảng Máy/Đơn**;
  phần bung là **danh sách dòng**, không phải khối văn bản/tab con (khác bản 2).
- **DS:** ✅ Table + inline expand (đã dùng ở Máy/Đơn), ✅ ListView cho lần lỗi, ✅ Badge (chỉ trạng thái), ✅ Tabs không cần.
- **Rủi ro overload:** thấp. Chỗ dễ phình: phần bung — giữ ≤ 5 cột, không nhãn "Khách báo:" lặp từng dòng.

### M2 · Bảng cây: lần lỗi là HÀNG CON của ticket

- **Mô tả:** cùng một bảng, cột chung `Ngày · Nội dung · Người · Trạng thái`. Hàng ticket có mũi tên + "↳ 3"; mở ra là các hàng con thụt lề
  (mỗi lần lỗi một hàng: ngày báo · "khách báo → xử lý" · KTV · trạng thái). **Không có khối chi tiết**; loại/chi phí/ghi chú xem bằng rê (HoverCard) hoặc trang ticket.
- **Tham chiếu:** Canny bảng ý tưởng có hàng con "↳2" ([ảnh](https://mobbin.com/screens/f9f94e4a-3cfa-4911-8147-47e5391596f7)) · Asana subtask
  ([ảnh](https://mobbin.com/screens/2af90759-4ce5-4763-a3d0-796f38cb18e8)) · Quicken hàng lồng ([ảnh](https://mobbin.com/screens/2aa52db4-b273-4e90-abb6-8e4edf333bcc)).
- **Khác 11 bản cũ:** khác bản 5 (chỉ lần lỗi) vì vẫn giữ hàng ticket làm cha; khác bản 1/2 vì **không có vùng chi tiết nào** — chi tiết chính là các hàng.
  Mở được nhiều ticket cùng lúc để so lần lỗi giữa các máy.
- **DS:** ➕ hàng con (expand/collapse, thụt lề, `aria-expanded`, `role="treegrid"`) cho Table. ✅ HoverCard.
- **Rủi ro overload:** thấp–vừa: ít chữ nhất, nhưng cột "Nội dung" phải gánh 2 nghĩa (ticket = mã lỗi + máy; lần lỗi = khách báo → xử lý) → dễ khó đọc nếu cắt chữ.

### M3 · "Đang mở" trên, lịch sử gập (lọc sẵn theo trạng thái)

- **Mô tả:** hai mục trong tab: **Đang mở (n)** luôn hiện đủ dòng; **Đã xử lý · Đã huỷ (n)** gập thành 1 dòng, bấm mới xổ. Khách không có ticket mở → mục trên
  biến mất, chỉ còn một dòng "Không có ticket đang mở · 7 đã xử lý ▸". Từng dòng mở chi tiết như M1.
- **Tham chiếu:** Pipedrive "Open deals (2) + See all deals" ([ảnh](https://mobbin.com/screens/88631280-beda-4e91-b556-6c4a7630bf4a)) · Salesforce
  Dynamic Related List lọc sẵn "Open…" [CRM §3] · Railway "Active" trên + "History" dưới ([ảnh](https://mobbin.com/screens/4cf04ea1-134b-4256-b677-00e9a74db42d))
  · Plain Todo/Snoozed/Done [P1] · Asana mục theo trạng thái.
- **Khác 11 bản cũ:** bản 10/11 tối giản **bên trong một ticket** (chỉ lần mới nhất / việc tiếp) — M3 tối giản **danh sách** (ẩn ticket đã xong), chi tiết giữ nguyên.
  Nguyên tắc chia là **trạng thái**, không phải máy (bản hiện tại).
- **DS:** ✅ Table + inline expand, ✅ Collapsible/Accordion cho mục gập, ✅ Count. Không cần thành phần mới.
- **Rủi ro overload:** thấp nhất khi khách đa số không có ticket mở; rủi ro ngược: CS mất bối cảnh "máy này lỗi lặp" vì lịch sử bị gập.

### M4 · Lịch sử dịch vụ theo MÁY (ngành hiện trường) ⭐

- **Mô tả:** ticket **sống trong tab Máy**: bung dòng máy (đã làm) → mục **"Lịch sử dịch vụ"** = một Timeline mới → cũ trộn *ticket · lần lỗi · bảo trì / thay lõi · lắp đặt*,
  mỗi sự kiện 1 dòng (ngày · loại · nội dung ngắn · người · trạng thái), 5 dòng gần nhất + "Xem tất cả". Tab Ticket còn lại = bảng phẳng M1 (cho người tra theo ticket)
  hoặc bỏ hẳn tab Ticket.
- **Tham chiếu:** ServiceTitan "service history at the bottom" của thiết bị [ST2], thiết bị gắn địa điểm [ST1] · Freshservice Asset → Requests [FS2] · Salesforce Asset →
  Cases + timeline work order kèm chi phí [SF2] · Dynamics service history từ incident gắn asset [D1].
- **Khác 11 bản cũ:** bản hiện tại ("mỗi máy một thẻ" trong tab Ticket) vẫn là **danh sách ticket chia theo máy**; M4 đổi đơn vị: đọc **lịch sử của máy**, ticket chỉ là
  một loại sự kiện cạnh bảo trì/thay lõi — trả lời "máy này đã bị gì, sửa gì" trong một trục. Không phải dòng hoạt động chung của khách (bản 8) vì tách theo từng máy.
- **DS:** ✅ Table + inline expand (tab Máy), ✅ Timeline/TimelineItem, ✅ TheGap (nếu là khoảng trống thời gian giữa 2 lần). Cần dữ liệu bảo trì + lắp đặt cùng trục (đã có trong app).
- **Rủi ro overload:** vừa: phần bung của máy vốn đã có thông tin máy + BH, thêm lịch sử dễ dài → bắt buộc trần 5 dòng; trộn nhiều loại sự kiện → chỉ phân biệt bằng icon, không thêm màu.

### M5 · Trục thời gian bảo hành theo máy (asset timeline)

- **Mô tả:** đầu tab Ticket là một dải: **mỗi máy một hàng ngang**; thanh nền = thời hạn bảo hành (lắp → hết hạn), chấm = lần lỗi (màu chỉ theo trạng thái ticket),
  mốc = ngày lắp / bảo trì tới, vạch đứng = hôm nay. Rê chấm → HoverCard (ngày · khách báo · xử lý); bấm chấm → bảng ticket dưới (M1) bung đúng ticket đó.
- **Tham chiếu:** ServiceMax Asset 360 timeline (dải bảo hành · sự kiện case/work order · mốc lắp đặt) [SM1], [HSM D5] · Salesforce timeline work order theo asset [SF2].
- **Khác 11 bản cũ:** không bản nào có dạng hình; đây là **tổng quan bằng hình** trả lời 1 giây "lỗi trong hay ngoài BH, lỗi có dồn dập không"; chi tiết vẫn ở bảng.
- **DS:** ➕ thành phần trục thời gian mới (chưa có trong DS); ✅ HoverCard, Table.
- **Rủi ro overload:** vừa–cao: thêm một hình mới lạ cho nhân viên; khách 1 máy 1 lỗi thì dải gần như trống (lãng phí chỗ) → chỉ hiện khi có ≥ 2 lần lỗi. Đắt nhất trong 5.

### So nhanh

| | M1 Bảng + bung | M2 Bảng cây | M3 Mở trên / lịch sử gập | M4 Lịch sử theo máy | M5 Trục BH |
|---|---|---|---|---|---|
| Đồng bộ khuôn Máy/Đơn | ✔ y hệt | gần (thêm hàng con) | ✔ (thêm mục gập) | ✔ (nằm trong Máy) | ✗ (hình mới) |
| Lượng chữ khi mở | ít | ít nhất | ít | vừa | ít (hình) |
| DS phải thêm | không | hàng con | không | không | trục thời gian |
| Trả lời "máy này lỗi lặp?" | phải lọc/nhóm | tốt | kém (lịch sử gập) | **tốt nhất** | tốt (hình) |
| Công làm | thấp | vừa | thấp | vừa | cao |

---

## 3. Đề xuất mặc định: **M1** (có thể bật "chỉ đang mở" của M3 làm lọc mặc định khi khách có > 5 ticket)

- Cùng một khuôn với Máy/Đơn hàng — đúng luật CEO "mọi bảng/danh sách cùng một khuôn, mỗi hàng một dòng, chỉ chip cho trạng thái"; DS có sẵn, không đẻ thành phần mới.
- Khách GWT chỉ ≤ ~15 ticket nên bảng phẳng đủ; nếu CEO muốn đọc theo máy thì bước sau là **M4** (đặt lịch sử vào tab Máy), không quay lại thẻ máy.

Câu hỏi nên hỏi CEO khi đưa bản: *"11 bản cũ sai ở vị trí (khối nào), lượng chữ, hay đơn vị đọc (theo ticket vs theo máy)?"* — trả lời chọn giữa M1 và M4.

---

## 4. Chưa kiểm

- Không đăng nhập thử app nào; mọi mô tả từ help center + ảnh Mobbin.
- **Zendesk**: ticket mở từ tab Tickets của hồ sơ có thành tab làm việc mới hay không — tài liệu không nói (ghi theo hiểu biết Agent Workspace, chưa kiểm).
- **Freshdesk**: bài "Timeline vs Tickets" chỉ đọc qua trích đoạn tìm kiếm (trang sandbox); cột danh sách không có trong tài liệu.
- **Plain**: thread trên trang khách tách mục theo trạng thái hay trộn — tài liệu không nói.
- **Housecall Pro**: job mở thành trang hay ngăn — tài liệu không nói. **Jobber**: bản thiết kế lại trang Clients ra 01/2026, tài liệu web desktop chưa khớp; chỉ xác nhận được 3 tab trên app.
- **Salesforce help.salesforce.com** không mở được (trang JS / 403) — dùng Trailhead. Phần "Cases tab + timeline work order" thuộc Automotive Cloud, không phải Service Cloud chuẩn.
- **ServiceMax**: chỉ đọc trang cấu hình timeline; hành vi bấm/zoom chưa kiểm. **ServiceTitan**: cột bảng service history không có trong tài liệu.
- **Odoo**: liên kết thiết bị ↔ ticket chỉ có ở module bên thứ ba (Probuse `helpdesk_assets_equipment`), không phải Odoo chính chủ.
- **Front, Attio**: không tìm thêm ngoài [CRM]. Mobbin không có màn ServiceTitan/Housecall Pro/Jobber/Odoo FSM.

## Nguồn (truy cập 03/12/2026)

- [Z1] Zendesk — Viewing tickets in a Support profile. https://support.zendesk.com/hc/en-us/articles/4408829574810-Viewing-tickets-in-a-Support-profile
- [Z2] Zendesk — Viewing customer context for user history and device information. https://support.zendesk.com/hc/en-us/articles/4408829170458
- [F1] Freshdesk — Understand the Ticket Details View. https://support.freshdesk.com/en/support/solutions/articles/37588
- [F2] Freshdesk — Timeline vs Tickets under contact (sandbox, trích). https://supportsandbox.freshdesk.com/support/solutions/articles/11000000029742
- [FS1] Freshservice — Monitor requester activity from a single timeline. https://support.freshservice.com/support/solutions/articles/50000013974
- [FS2] Freshservice — Viewing information about configuration items (tab Requests) https://support.freshservice.com/support/solutions/articles/164413 · Associating assets to incidents https://support.freshservice.com/support/solutions/articles/234440-associating-assets-to-incidents (bài cũ, đọc qua trích đoạn tìm kiếm; giao diện hiện tại chưa kiểm)
- [SF1] Trailhead — Track Customer Assets (Field Service). https://trailhead.salesforce.com/content/learn/modules/field_service_maint/field_service_maint_assets
- [SF2] Trailhead — Review Asset and Vehicle Records (Automotive Cloud). https://trailhead.salesforce.com/content/learn/modules/vehicle-and-asset-management-in-automotive-cloud/review-asset-and-vehicle-records
- [P1] Plain — How to view all threads for a customer. https://help.plain.com/article/how-to-view-all-threads-for-a-customer-bhffzsdvkfm2ixzwoslrxyb1
- [L1] Linear — Customer Requests. https://linear.app/docs/customer-requests
- [O1] Odoo 18 — Contacts (smart buttons). https://www.odoo.com/documentation/18.0/applications/essentials/contacts.html
- [O2] Odoo 18 — Helpdesk After-Sales. https://www.odoo.com/documentation/18.0/applications/services/helpdesk/advanced/after_sales.html
- [ST1] ServiceTitan — Track & manage installed equipment. https://help.servicetitan.com/docs/track-and-manage-installed-equipment
- [ST2] ServiceTitan — Manage equipment in ServiceTitan Mobile. https://help.servicetitan.com/residential-s-r/docs/manage-equipment-in-servicetitan-mobile
- [HC1] Housecall Pro — Customer job history. https://help.housecallpro.com/en/articles/682495-customer-job-history
- [HC2] Housecall Pro — Property Profile. https://help.housecallpro.com/en/articles/3703307-property-profile
- [J1] Jobber — Client information in the Jobber app. https://help.getjobber.com/en/articles/client-information-in-the-jobber-app/
- [D1] Microsoft Learn — Build a service history for assets. https://learn.microsoft.com/en-us/dynamics365/field-service/service-history
- [SM1] PTC ServiceMax Asset 360 — Selecting objects for the timeline configuration. https://support.ptc.com/help/servicemax_asset360/en/articles/asset-360/selecting-objects-for-the-timeline-configuration.html
- Mobbin: link ảnh ghi ngay tại dòng dùng.
