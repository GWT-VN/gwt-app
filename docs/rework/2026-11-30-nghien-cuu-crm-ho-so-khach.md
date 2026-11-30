# Hồ sơ MỘT khách trong CRM — các hãng tổ chức màn chi tiết thế nào (nghiên cứu, 30/11/2026)

Mục đích: làm rõ tab "Tổng quan" hồ sơ khách (hiện là 8 thẻ "nhãn: giá trị", nhiều dòng "Chưa có" → bị chê "thô").
Chỉ học **hành vi/cách tổ chức**, không chép giao diện. Nguồn: chỉ tài liệu chính hãng (help center, Trailhead,
changelog, blog sản phẩm) + mã nguồn Twenty (`twentyhq/twenty` commit `c0837dd`, AGPL-3.0, chỉ đọc hành vi).
Ý nào tài liệu hãng KHÔNG nói → ghi "không thấy trong tài liệu", không đoán.

Viết tắt link Twenty: `TW/` = `https://github.com/twentyhq/twenty/blob/c0837ddb112ed4ee48a2a120e5a202c521825120/`

---

## 1. HubSpot (contact record)

| Câu | Phát hiện | Nguồn |
|---|---|---|
| Khối trên cùng | Header bản ghi: avatar, **tối đa 5 thuộc tính** do admin chọn + thứ tự (vd tên, email), 2 nút hoạt động nhanh + "+" tạo/ghi hoạt động, menu Actions (Xem tất cả thuộc tính, Gộp, Xoá…), nhãn loại bản ghi, mũi tên sang bản ghi kế. | [understand-the-default-record-layout](https://knowledge.hubspot.com/records/understand-the-default-record-layout) |
| Highlights | Thẻ **Data highlights: tối đa 4 thuộc tính**, nằm trong tab Overview mặc định (cùng thẻ liên lạc gần đây + thẻ liên kết). Tiêu chí: admin tự chọn, tài liệu không nêu tiêu chí. | [create-cards-on-records](https://knowledge.hubspot.com/object-settings/create-cards-on-records), [use-cards-on-records](https://knowledge.hubspot.com/records/use-cards-on-records), [customize-records](https://knowledge.hubspot.com/object-settings/customize-records) |
| Trường trống | Header (title card, beta): 2 công tắc **"Show property labels"** và **"Show empty property labels"** (phải bật nhãn trước) → mặc định không hiện nhãn của thuộc tính trống. Thẻ thuộc tính ở sidebar: KHÔNG có công tắc ẩn trống trong tài liệu chính thức (chỉ có hiện thẻ theo điều kiện). | [customize-records](https://knowledge.hubspot.com/object-settings/customize-records) |
| Nhóm thuộc tính | Thẻ "Key information/About this contact": tối đa **50** thuộc tính, kéo đổi thứ tự, "Reset to system defaults"; người dùng tự đổi cho riêng mình, admin đặt cho cả đội. Có thể thêm **section gập được** ở cột giữa. Thẻ hiện/ẩn theo điều kiện thuộc tính (vd SĐT bắt đầu bằng mã vùng X). | [customize-properties-in-record-sections](https://knowledge.hubspot.com/object-settings/customize-properties-in-record-sections), [customize-records](https://knowledge.hubspot.com/object-settings/customize-records) |
| Bản ghi liên kết | Sidebar phải: **thẻ liên kết** mỗi loại đối tượng (Deals, Tickets…), mỗi bản ghi tối đa **6 thuộc tính** xem trước, lọc nhanh, sắp xếp, đổi giữa **List** (mở rộng) và **Chips** (gọn); thẻ gập được. Cột giữa: **bảng liên kết** tối đa 12 cột + 5 lọc nhanh. "Review associations" mở bảng toàn bộ. Tài liệu không nêu số dòng mặc định. | [understand-the-default-record-layout](https://knowledge.hubspot.com/records/understand-the-default-record-layout), [create-cards-on-records](https://knowledge.hubspot.com/object-settings/create-cards-on-records) |
| Hoạt động | Tab **Activities**: dòng thời gian GỘP (hoạt động, đổi giai đoạn, form, sự kiện), lọc nhanh theo loại (Emails, Notes…) + "All activities", tìm, khoảng thời gian; cuộc gọi/họp/ghi chú hiện xem trước, loại khác thu gọn tới khi mở. Tab Activities không sửa/xoá được. | như trên |
| Nhiều kênh | Định danh kênh (email, SĐT) là thuộc tính, có thể đưa lên header. Không thấy mô tả riêng cho kênh chat/social trong bài. | như trên |
| Bố cục | Bản hiện tại: header trên + vùng chính có tab (tối đa 5 tab gồm Overview) + sidebar phải (About + thẻ liên kết + đính kèm), sidebar ẩn được để vùng chính rộng hết. Bài cũ hơn mô tả 3 cột trái/giữa/phải. | [understand-the-default-record-layout](https://knowledge.hubspot.com/records/understand-the-default-record-layout), [customize-records](https://knowledge.hubspot.com/object-settings/customize-records) |

## 2. Attio (record page)

| Câu | Phát hiện | Nguồn |
|---|---|---|
| Khối trên cùng | Sau bản thiết kế lại 2026: tên bản ghi + **thông tin chính + hành động chính gom ở góc trên trái**; nút hành động dưới tên (Soạn email, Thêm vào list, Ghi chú, Task…). Có thể bật **tóm tắt AI** ở đầu trang. | [record-page-redesign](https://attio.com/changelog/2026/record-page-redesign), [create-and-view-records](https://attio.com/help/reference/managing-your-data/records/create-and-view-records) |
| Highlights | Tab Overview có mục highlights: **tối đa 6 thuộc tính dạng widget** ("+ Add widget"). Tiêu chí: admin chọn. | [understanding-records](https://attio.com/help/reference/attio-101/attios-data-model/understanding-records), [configure-record-pages](https://attio.com/help/reference/managing-your-data/records/configure-record-pages) |
| Trường trống | Không thấy trong tài liệu. Cơ chế liên quan: Record Details chỉ hiện thuộc tính đã chọn (mặc định **5 thuộc tính đầu**), phần còn lại sau **"View all values"** + ô tìm thuộc tính. | [configure-record-pages](https://attio.com/help/reference/managing-your-data/records/configure-record-pages), [create-and-view-records](https://attio.com/help/reference/managing-your-data/records/create-and-view-records) |
| Nhóm thuộc tính | Panel trái: "Record Details" (bắt buộc, đổi tên được) + section tự thêm, kéo đổi thứ tự; mỗi list chứa bản ghi = một section hiện **3 thuộc tính đầu** của list; chế độ thẻ list Compact/Standard; kéo co dãn section. Admin cấu hình → áp cho cả workspace. | như trên, [record-page-redesign](https://attio.com/changelog/2026/record-page-redesign) |
| Bản ghi liên kết | **Tab quan hệ** (vd "Team", "Company") hiện bảng; người dùng lọc/sắp/thêm cột nhưng không lưu. | [configure-record-pages](https://attio.com/help/reference/managing-your-data/records/configure-record-pages) |
| Hoạt động | Overview = tóm tắt hoạt động gần đây. Tab **Activity** = dòng thời gian gộp (lịch, ghi chú, đổi thuộc tính, đổi list, tạo bản ghi, hoạt động ghi tay, task sắp tới), "View settings" chọn loại sự kiện; sự kiện tự động **gập mặc định** để giảm nhiễu. Tab riêng: Emails, Notes, Files, Tasks, Calls. | [create-and-view-records](https://attio.com/help/reference/managing-your-data/records/create-and-view-records), [record-page-redesign](https://attio.com/changelog/2026/record-page-redesign) |
| Nhiều kênh | Email/cuộc gọi có tab riêng; tab Emails lấy thư theo **thuộc tính email/tên miền** làm nguồn, một đối tượng có thể nhiều tab Emails. Record Details có thể chứa thông tin liên lạc + hồ sơ mạng xã hội (dữ liệu làm giàu). | như trên |
| Bố cục | 2 vùng: **panel chi tiết bên trái** (co dãn được) + vùng tab bên phải; bình luận mở ở sidebar. | [record-page-redesign](https://attio.com/changelog/2026/record-page-redesign) |

## 3. Salesforce Lightning

| Câu | Phát hiện | Nguồn |
|---|---|---|
| Khối trên cùng | **Highlights panel** lấy "vài trường đầu" của **compact layout**; trường đầu hiện to/đậm ở trên. Lời khuyên: đặt thứ người dùng "cần thấy trong nháy mắt", nghĩ tới màn nhỏ, ưu tiên trường giúp **nhận ra bản ghi** (account: SĐT, vùng; cơ hội: giai đoạn, số tiền, người phụ trách). | [Trailhead – compact layouts](https://trailhead.salesforce.com/content/learn/modules/lex_customization/lex_customization_compact_layouts) |
| Trường trống | Không thấy công tắc "ẩn trường trống" trong tài liệu chính hãng. Cơ chế có: **Dynamic Forms** — trường/section là component riêng, **visibility rule** hiện trường khi trường khác mang giá trị X, theo thiết bị, theo quyền. | [Trailhead – Dynamic Forms](https://trailhead.salesforce.com/content/learn/modules/lightning_app_builder/get-started-with-dynamic-forms-lab), [Trailhead – visibility rules](https://trailhead.salesforce.com/content/learn/modules/lightning_app_builder/add-visibility-rules-for-dynamic-pages-lab) |
| Nhóm thuộc tính | Field Section đặt ở bất kỳ đâu/trong tab; trường ít quan trọng để trong **accordion đóng khi tải trang**. | [Trailhead – Dynamic Forms](https://trailhead.salesforce.com/content/learn/modules/lightning_app_builder/get-started-with-dynamic-forms-lab) |
| Bản ghi liên kết | **Dynamic Related List**: số bản ghi hiển thị (ví dụ 6), chọn/sắp cột, sắp xếp, **lọc sẵn** (vd chỉ cơ hội đang mở), nhãn mô tả ("Open Opportunities by Stage"), dạng List hoặc Tile, **"View All"** ở đáy mở danh sách đầy đủ. | [Trailhead – customize dynamic related lists](https://trailhead.salesforce.com/content/learn/projects/upgrade-to-dynamic-related-lists/customize-dynamic-related-lists), [Admin blog – View All](https://admin.salesforce.com/blog/2023/view-all-for-dynamic-related-lists-learn-moar-spring-23) |
| Hoạt động | **Activity Timeline** gộp việc đã qua và sắp tới (thay 2 related list cũ): khối **"Upcoming & Overdue"** ở trên, dưới là **từng tháng đã qua**, gập/mở theo tháng; "View More" xem hết việc sắp tới. | [Trailhead – NPSP tasks/events/email](https://trailhead.salesforce.com/content/learn/modules/moves-management-with-nonprofit-success-pack/manage-donors-tasks-events-and-email), [Admin blog – activity timeline](https://admin.salesforce.com/blog/2017/tailor-activity-timeline-lightning-experience-users) |
| Nhiều kênh | Không thấy mô tả riêng (kênh = trường trong highlights/compact layout). | — |
| Bố cục | Highlights ngang trên cùng; Activity Timeline **ở cột phải** của contact/account/opportunity (trang mặc định); trang tuỳ biến bằng Lightning App Builder. | [Trailhead – NPSP](https://trailhead.salesforce.com/content/learn/modules/moves-management-with-nonprofit-success-pack/manage-donors-tasks-events-and-email) |

## 4. Pipedrive (person detail view)

| Câu | Phát hiện | Nguồn |
|---|---|---|
| Khối trên cùng | **Summary cố định** đầu sidebar, luôn đúng **4 thứ: nhãn, email, SĐT, tổ chức liên kết**; "không di chuyển/chỉnh được". | [contact-detail-view](https://support.pipedrive.com/en/article/contact-detail-view), [blog](https://www.pipedrive.com/en/blog/contact-detail-view) |
| Trường trống | Nút **"Show only filled fields"** ở góc sidebar ẩn trường trống; bấm lại "Show all fields" để hiện. | [detail-view-sidebar](https://support.pipedrive.com/en/article/detail-view-sidebar) |
| Nhóm thuộc tính | Sidebar chia section: Details (chọn trường), Overview (hoạt động đã tạo, ai đã tương tác), Linked items, dữ liệu marketing… Mỗi section **gập được** (mũi tên); "Manage sidebar sections" ẩn/hiện + đổi thứ tự, **chỉ áp cho tài khoản mình**, ẩn không xoá dữ liệu. | [detail-view-sidebar](https://support.pipedrive.com/en/article/detail-view-sidebar), [contact-detail-view](https://support.pipedrive.com/en/article/contact-detail-view) |
| Bản ghi liên kết | Section "Linked items" ở sidebar: lead, deal, contact, project liên kết. Rê chuột lên tên → **hover card** xem nhanh. Tài liệu không nêu số dòng/"xem tất cả". | [contact-detail-view](https://support.pipedrive.com/en/article/contact-detail-view), [detail-view](https://support.pipedrive.com/en/article/detail-view) |
| Hoạt động | Vùng chính: bộ soạn (ghi chú, hoạt động, gọi, email, tệp) → **Focus** (hoạt động sắp tới, nháp email, **ghi chú ghim**) gập được → **History** chia mục để lọc + **Changelog** (ai đổi gì, khi nào). | [contact-detail-view](https://support.pipedrive.com/en/article/contact-detail-view) |
| Nhiều kênh | Email, SĐT ngay trong Summary; gọi/gửi email từ bộ soạn. | như trên |
| Bố cục | **2 vùng**: vùng chính + sidebar, **mỗi vùng thanh cuộn riêng**; các nhóm ở cả hai vùng gập được. | [blog](https://www.pipedrive.com/en/blog/contact-detail-view) |

## 5. Twenty (record show page — đọc mã nguồn)

| Câu | Phát hiện | Nguồn (`TW/…`) |
|---|---|---|
| Khối trên cùng | Header trang = breadcrumb hoặc tên bản ghi + nút hành động. Trang Person mặc định gồm tab **Home** (widget Fields + widget quan hệ Company, Opportunities, Lists), Timeline, Tasks, Notes, Files, Messages, Conversations, Calendar. Không có khối "highlights" riêng. | `packages/twenty-front/src/modules/object-record/record-show/components/RecordShowPageHeader.tsx`, `packages/twenty-server/src/engine/workspace-manager/twenty-standard-application/utils/page-layout-config/standard-person-page-layout.config.ts`, `…/constants/standard-page-layout-tabs.template.ts` |
| Trường trống | **Vẫn hiện**, ô trống ghi **chính tên trường** màu nhạt (không ghi "Chưa có"); rê chuột → nền nhạt, bấm sửa tại chỗ. Trường bị ẩn khỏi widget (nếu bật cho xem) gom vào nhóm **"More (N)" gập sẵn** ở cuối. | `…/object-record/record-inline-cell/components/RecordInlineCellDisplayMode.tsx`, `…/page-layout/widgets/fields/components/FieldsWidget.tsx` |
| Nhóm thuộc tính | Widget Fields có chế độ **grouped**: chỉ vẽ tiêu đề nhóm khi > 1 nhóm; tiêu đề nhóm bấm để **gập/mở** (mặc định mở). Danh sách cũ (không layout) sắp trường theo tên A→Z, bỏ createdAt/deletedAt. | `FieldsWidget.tsx`, `…/fields/components/FieldsWidgetGroupContainer.tsx`, `…/record-field-list/hooks/useFieldListFieldMetadataItems.ts` |
| Bản ghi liên kết | Thẻ quan hệ hiện **5 bản ghi đầu**, "xem thêm" +5 mỗi lần, hết bản đã tải thì nhảy sang **trang "xem tất cả"** đã lọc; bấm một dòng để mở rộng tại chỗ; **không có bản ghi → khối danh sách không vẽ gì**. Ngoài ra có widget bảng/kanban bản ghi liên quan. | `…/page-layout/widgets/field/components/FieldWidgetRelationRecordsCard.tsx`, `…/constants/FieldWidgetRelationCardInitialVisibleItems.ts` |
| Hoạt động | Tab Timeline: một danh sách **gộp mọi sự kiện**, **nhóm theo tháng, mới nhất trên**, tải thêm khi cuộn; rỗng → trạng thái trống "No activity yet". Tasks/Notes/Files/Messages là tab riêng. | `…/activities/timeline-activities/components/TimelineCard.tsx`, `…/utils/groupEventsByMonth.ts` |
| Nhiều kênh | Trường EMAILS/PHONES = **1 giá trị chính + danh sách phụ**, hiện thành chip nối tiếp, tràn thì "Show all items" kèm số đếm; LINKS nhận ra link mạng xã hội → icon riêng. | `…/ui/field/display/components/EmailsDisplay.tsx`, `PhonesDisplay.tsx`, `LinksDisplay.tsx` |
| Bố cục | Mỗi tab mặc định là **danh sách dọc widget (1 cột)**; có chế độ lưới 12 cột cho tab tuỳ biến; widget hiện/ẩn theo thiết bị (mobile/desktop). | `standard-page-layout-tabs.template.ts`; [docs record pages](https://docs.twenty.com/user-guide/layout/capabilities/record-pages) |

## 6. Zoho CRM

| Câu | Phát hiện | Nguồn |
|---|---|---|
| Khối trên cùng | **Business card**: tối đa **5 trường** chuẩn/tuỳ biến, kéo đổi thứ tự, theo từng layout; tắt được. Điểm bản ghi cạnh tên; trạng thái quy trình/giai đoạn deal đặt trên business card. | [business-card-view](https://help.zoho.com/portal/en/kb/crm-v2-1/customize-crm-account/record-level-customization/articles/crm-v2-business-card-view), [bài giới thiệu giao diện mới (cộng đồng Zoho)](https://help.zoho.com/portal/en/community/topic/new-look-for-the-record-details-page) |
| Trường trống | Không thấy tuỳ chọn chính thức; có luồng đề nghị "Hide empty fields" trên cộng đồng Zoho (chưa phải tính năng xác nhận). Canvas chỉ có luật **đổi kiểu** theo điều kiện, ẩn nhãn trường. | [Canvas](https://help.zoho.com/portal/en/kb/crm/customize-crm-account/managing-module-views/articles/customize-record-detail-page-canvas) |
| Nhóm thuộc tính | Tab Overview (trước tên Info) chứa trường theo section của page layout; Canvas cho tự thiết kế section/tab/lưới. | như trên |
| Bản ghi liên kết | **Related list ở panel trái**, "Organize [Module] Details" ẩn/hiện + đổi thứ tự; mặc định: Notes, Attachments, Products, Open Activities, Closed Activities, Invited Meetings, Emails, Social; mỗi related list chọn cột. Open activities có dạng Cột/Theo thời gian/Tab. | [page-level customization](https://help.zoho.com/portal/en/kb/crm-v2-1/customize-crm-account/record-level-customization/articles/crm-v2-page-level-customization) |
| Hoạt động | Tab **Timeline** tách khỏi Overview: thứ tự thời gian **chia theo ngày**, gồm đổi trường, ghi chú, đính kèm, task, họp, gọi, email; lọc theo module / người / thời gian / nguồn (tay, API…); giữ 3 năm; có "Upcoming Automated Actions". | [timeline](https://help.zoho.com/portal/en/kb/crm-v2-1/manage-crm-data/timeline/articles/crm-v2-timeline-in-record-detail-page) |
| Nhiều kênh | Related list "Emails" (trạng thái gửi, cảm xúc, ý định) và "Social". | [page-level customization](https://help.zoho.com/portal/en/kb/crm-v2-1/customize-crm-account/record-level-customization/articles/crm-v2-page-level-customization) |
| Bố cục | Panel trái (related list, tag) + vùng chính có tab Overview / Timeline / Data Privacy. | [bài giới thiệu giao diện mới](https://help.zoho.com/portal/en/community/topic/new-look-for-the-record-details-page) |

## 7. Intercom & Front (hồ sơ khách gắn nhiều kênh hội thoại)

| Câu | Intercom | Front |
|---|---|---|
| Khối trên cùng | Avatar + chấm xanh "đang online", "Last Seen". Hồ sơ trả lời: khách từng liên hệ chưa, cùng vấn đề không; còn hoạt động hay đang rời; ở đâu, công ty nào. [6988783](https://www.intercom.com/help/en/articles/6988783-get-context-fast-with-user-and-company-profiles), [211](https://www.intercom.com/help/en/articles/211-know-every-user-and-company-personally) | Header: tên, account (công ty), avatar, rê chuột để sửa. [2211](https://help.front.com/en/articles/2211) |
| Trường trống | Không thấy trong tài liệu. | Không thấy trong tài liệu. |
| Nhóm thuộc tính | Cột trái "About" (lần hoạt động cuối, ngôn ngữ, số phiên, thuộc tính tuỳ biến) → Segments → Events → Tags → Notes. Sidebar hộp thư: **ghim** thuộc tính muốn thấy qua "See all" (theo từng người), section gập được, admin đặt bố cục theo vai trò. [211](https://www.intercom.com/help/en/articles/211-know-every-user-and-company-personally), [7911926](https://www.intercom.com/help/en/articles/7911926-customize-help-desk-to-suit-you-and-how-you-work-best) | About = trường mặc định + tuỳ biến ("Add"). [2211](https://help.front.com/en/articles/2211) |
| Liên kết / hội thoại | Bên phải hồ sơ: **25 tin gần nhất** khách nhận từ workspace. [6988783](https://www.intercom.com/help/en/articles/6988783-get-context-fast-with-user-and-company-profiles) | Panel có **lịch sử hội thoại** với khách + ghi chú. [2211](https://help.front.com/en/articles/2211) |
| Nhiều kênh | WhatsApp: mặc định tạo **lead mới**; bật "Identify existing users" thì số WhatsApp trùng SĐT khách cũ → **tự gộp**; hoặc gộp qua API / đổi email trùng. [WhatsApp channel](https://www.intercom.com/help/en/articles/9881312-using-whatsapp-as-a-channel) | Khách định danh bằng **email hoặc SĐT, mỗi định danh chỉ thuộc 1 khách**; một khách có **nhiều email/SĐT/X** (nút "+"); nguồn handle: email, phone, twitter, facebook, intercom, front_chat, custom. **Gộp** khách để dồn lịch sử hội thoại; gộp giữ mọi handle, ghi chú. [2211](https://help.front.com/en/articles/2211), [2334 merge](https://help.front.com/en/articles/2334), [API changelog](https://dev.frontapp.com/changelog/core-api-allow-contact-merging) |
| Bố cục | Hồ sơ: cột trái About + phần nội dung bên phải; trong hộp thư, thông tin khách là **cột phải** cạnh hội thoại. | Panel Contact Details cạnh hội thoại / Contact Manager. |

**Intercom — soi ảnh giao diện thật (Mobbin, 30/11, theo link CEO gửi):**

- Hồ sơ khách ([ảnh](https://mobbin.com/screens/e11680aa-38be-4090-b2be-94e866558a3c)): đầu trang tên + vai (User/Lead) + vị trí · giờ địa phương · chủ sở hữu, nút chính "New conversation". Cột trái "Details" chỉ ~6 trường + **"See 30 more"** + Edit; dưới là **User notes** (ô nhập ghi chú nền vàng ngay tại chỗ), **Qualification** (danh sách trường cần cho bán hàng: có dữ liệu → dấu ✓ xanh, chưa có → chữ **"Add"** sửa tại chỗ). Giữa: "Their messages & conversations" (rỗng → một câu + gợi ý bấm nút). Phải: Recent events, Recent content (rỗng → "No recent …" một dòng).
- Trang công ty ([ảnh](https://mobbin.com/screens/211bbb33-b824-4733-9d5f-e548a0683aea)): thuộc tính "See 7 more", **Tags dạng chip + "Add tag"**, Notes nhập tại chỗ; khối liên hệ hiện 5 con số hoạt động (Signed up · Web sessions · Last seen · Last contacted · Last heard from).
- Hồ sơ của mình ([ảnh](https://mobbin.com/screens/f41007bf-c596-4922-8f6f-295bcc3dec1b)): "Your conversations" = **mỗi kênh một thẻ** (Messenger, Email, WhatsApp & Social, Phone & SMS): chữ cái màu của kênh, câu trả lời gần nhất, số tin, "1d ago".
- **Luồng CSKH (Mobbin flows, 30/11):** hộp thư 3 cột (view: hộp của tôi · nhắc tên · chưa giao · theo đội · **view theo loại ticket** Support Request / Bug report / Feature request / Internal task — đếm số mỗi view) → danh sách hội thoại (đếm "N Open", sắp Newest/Last activity, dòng xem trước ghi cả sự kiện ticket "Ticket moved to 'Submitted'") → hội thoại (nút Call · Snooze · Close; ⌘K: "Send a ticket form", **"Convert to Customer ticket"**, "Create side conversation"; AI tóm tắt "Question / Summary" thành ghi chú vàng) → cột Details: Assignee, Team, **Links: Tracker ticket · Back-office tickets · Side conversations** (mỗi loại có "+"). Ba loại ticket: **Customer ticket** (khách thấy trạng thái), **Back-office ticket** (việc nội bộ gắn với hội thoại), **Tracker ticket** (gom nhiều hội thoại cùng một vấn đề). Tạo tracker: panel phải, **điền sẵn từ hội thoại** (tiêu đề, mô tả, loại), cờ "Not shared". Workflow: "Customer sends any message" → luật giao đội → **"Convert to <loại ticket>"** → chờ khách trả lời → chấm điểm hài lòng. ([gửi form ticket](https://mobbin.com/flows/574c49c3-e5e5-4a5e-af4b-328d90dabf6e), [workflow chuyển ticket](https://mobbin.com/flows/2c86fe31-29c3-451e-b054-a6b99eb49b3c), [thêm ticket](https://mobbin.com/flows/69c3232c-7d11-4e18-944f-009329f43afa))
  - Ánh xạ GWT (đề xuất, chưa chốt): tin nhắn Pancake ↔ hội thoại; ticket CSKH ↔ Customer ticket; lịch KTV / việc nội bộ ↔ Back-office ticket; lỗi hàng loạt cùng mã máy + mã lỗi ↔ Tracker ticket.
- Hộp thư ([ảnh](https://mobbin.com/screens/3e62661f-4671-4234-b8d2-603067b35efe)): cột phải "Details" — Assignee, Team inbox, **Links** (ticket theo dõi, ticket back-office, + thêm), Conversation attributes (5 trường + "See all"), rồi các section gập: Lead data, Recent conversations, Lead notes, Lead tags, Lead segments; "Edit apps" để mỗi người sắp/ẩn section.

---

## Bảng so sánh

| | Khối đầu (số chỉ số) | Trường trống | Liên kết | Hoạt động | Cột |
|---|---|---|---|---|---|
| HubSpot | header ≤5 thuộc tính + Data highlights ≤4 | header mặc định không hiện nhãn trống (bật được) | thẻ sidebar ≤6 thuộc tính/dòng, List/Chips; bảng ≤12 cột | 1 tab gộp + lọc theo loại | header + tab + sidebar phải |
| Attio | thông tin chính cạnh tên + highlights ≤6 widget | không nêu; 5 thuộc tính đầu + "View all values" | tab quan hệ = bảng | Overview tóm tắt + tab Activity gộp, tự động gập | panel trái + tab phải |
| Salesforce | highlights = vài trường đầu compact layout | không có ẩn trống; visibility rule theo giá trị | related list N dòng + View All, lọc sẵn | timeline gộp: Sắp tới & quá hạn trên, tháng cũ gập | highlights ngang + timeline cột phải |
| Pipedrive | Summary cố định 4 thứ | nút "Show only filled fields" | section Linked items + hover card | Focus (sắp tới, ghim) trên History lọc được | chính + sidebar, cuộn riêng |
| Twenty | không có highlights | hiện tên trường mờ, sửa tại chỗ; ẩn → "More (N)" gập | 5 dòng, +5, rồi "xem tất cả"; rỗng = không vẽ | tab Timeline gộp, nhóm tháng | 1 cột widget/tab |
| Zoho | business card ≤5 trường | không có chính thức | related list panel trái, chọn cột | tab Timeline riêng, chia ngày, 4 bộ lọc | panel trái + tab |
| Intercom/Front | avatar, online/last seen | không nêu | tin/hội thoại gần nhất (25) | — | cột phải cạnh hội thoại |

## Những mẫu chung đáng học (hành vi, không chép giao diện) — áp cho khách máy lọc nước nhiều kênh

1. **Khối nhận diện cố định, rất ít trường** (Pipedrive 4, Zoho ≤5, HubSpot ≤5): tên + SĐT chính + kênh gốc + khu vực. Tiêu chí (Salesforce): trường giúp **nhận ra đúng khách trong nháy mắt**, đủ gọn cho mobile.
2. **Highlights 4–6 con số trả lời "khách này đang thế nào"** (HubSpot 4, Attio 6): số máy đang dùng · bảo hành gần hết hạn nhất · lần bảo trì tới/quá hạn · ticket đang mở · lần liên hệ cuối. Là số/trạng thái, không phải "nhãn: giá trị".
3. **Không in "Chưa có"**: ẩn trường trống (Pipedrive "Show only filled fields", HubSpot ẩn nhãn trống mặc định) hoặc gom vào "Thêm (N)" gập (Twenty). Cần nhập thì để ô trống mang tên trường mờ, bấm sửa tại chỗ (Twenty), không phải dòng chữ "Chưa có".
4. **Bản ghi liên kết = thẻ tóm tắt vài dòng + "Xem tất cả (N)"** (Twenty 5 + thêm, Salesforce N dòng + View All, HubSpot List/Chips): máy đã mua, ticket, lịch bảo trì, đơn hàng — mỗi loại một khối, mỗi dòng 1–2 thuộc tính then chốt, **lọc sẵn thứ đang cần** (ticket đang mở, bảo trì sắp tới — kiểu "Open Opportunities"). Khối rỗng: không vẽ danh sách, chỉ còn tiêu đề + nút thêm (Twenty).
5. **Việc sắp tới/quá hạn đặt trên cùng, lịch sử bên dưới** (Salesforce Upcoming & Overdue, Pipedrive Focus): bảo trì đến hạn, hẹn gọi lại, ticket chờ — ngay trong Tổng quan; ghi chú quan trọng **ghim** được.
6. **Một dòng thời gian gộp, lọc theo loại, nhóm theo tháng/ngày** (HubSpot, Attio, Twenty, Zoho): ghi chú, cuộc gọi, tin từng kênh, đổi trạng thái ticket, lắp máy, bảo trì. Sự kiện tự động (bot, hệ thống) **gập mặc định** (Attio). Tổng quan chỉ trích vài mục gần nhất; đầy đủ ở tab Hoạt động.
7. **Nhiều kênh = nhiều định danh trên MỘT khách** (Front, Twenty EMAILS/PHONES): 1 SĐT chính + SĐT phụ + Zalo + Facebook + tài khoản Shopee, hiện thành chip có icon kênh, tràn thì "+N". Mỗi định danh chỉ thuộc 1 khách; trùng thì gợi ý **gộp** và dồn lịch sử (Front, Intercom gộp WhatsApp theo SĐT khi bật).
8. **Bố cục 2 vùng, cuộn riêng** (Pipedrive, Attio, HubSpot): một bên nhận diện + thuộc tính (gập theo nhóm), một bên tab Tổng quan / Hoạt động. Nhóm thuộc tính gập được, thứ tự do admin đặt, người dùng chỉ ẩn/hiện cho riêng mình (Pipedrive, HubSpot).

## Chưa kiểm / giới hạn

- Không đăng nhập thử app nào — chỉ đọc tài liệu + mã Twenty; ảnh giao diện thực tế chưa đối chiếu.
- HubSpot: bài "default layout" mới (header + tab + sidebar phải) và bài "customize records" (3 cột) mô tả hai thời điểm khác nhau.
- Salesforce: số trường highlights chính xác (Trailhead chỉ nói "vài trường đầu"); không tìm được bài help.salesforce.com tải được (trang JS).
- Attio: highlights mặc định gồm gì — không xác nhận được trên trang chính hãng.
- Zoho: bài mô tả giao diện mới đăng trên cộng đồng Zoho, không rõ vai trò người đăng.
