# REA · Intercom (workspace "DC") — luồng CSKH, ticket, hồ sơ khách

> Ngày 2026-11-30. Mục đích: học **hành vi + mô hình dữ liệu** của Intercom cho module CSKH / hồ sơ khách GWT
> (máy lọc nước: khách nhắn Facebook/Zalo/Shopee/hotline, ticket bảo hành, lần lỗi, lịch KTV, bảo trì định kỳ).
> **Không chép giao diện.** Không ghi PII: workspace mới (trial), dữ liệu thấy được là 4 hội thoại demo của Intercom
> ("[Demo]", user "Messenger/Email/WhatsApp & Social/Phone & SMS") + cấu hình mặc định.

**Cách đo:** REA `capture_browser_scenario` chế độ CONNECT tới Chrome riêng (CDP `127.0.0.1:9333`, đúng 1 target).
Mỗi kịch bản: goto/click/Escape → chụp accessibility tree + ảnh + metadata network (URL, method, tên tham số — không
body). Chỉ XEM: mở menu/dropdown/palette rồi Escape; không bấm Save/Send/Create/Close/Assign; không gõ chữ.

Nhãn: **[QS]** quan sát trực tiếp (a11y/ảnh/URL request) · **[SL]** suy luận · **[?]** chưa biết.

## Mục lục

1. [Evidence & ảnh](#1-evidence--ảnh)
2. [a. Inbox / Help desk](#2-a-inbox--help-desk)
3. [b. Tickets (Customer / Back-office / Tracker), trạng thái](#3-b-tickets)
4. [c. Contacts: người, lead, công ty](#4-c-contacts)
5. [d. Workflows, SLA, office hours, assignment, macros, Fin](#5-d-tự-động-hoá--quy-tắc)
6. [e. Reports, Knowledge, Outbound, Workforce, Operator](#6-e-các-khu-khác)
7. [f. Channels — gộp về một khách](#7-f-channels)
8. [g. Settings CSKH](#8-g-settings-cskh)
9. [Mô hình dữ liệu suy ra](#9-mô-hình-dữ-liệu-suy-ra)
10. [Ánh xạ sang GWT](#10-ánh-xạ-sang-gwt)
11. [Cần chủ tài khoản cho phép](#11-cần-chủ-tài-khoản-cho-phép)
12. [Chưa kiểm / giới hạn](#12-chưa-kiểm--giới-hạn)
13. [Thử thật luồng ticket (dữ liệu [TEST GWT], 30/11)](#13-thử-thật-luồng-ticket-dữ-liệu-test-gwt-3011)

---

## 1. Evidence & ảnh

Ảnh + a11y text: `<scratchpad phiên, ngoài repo>/rea-ic/`
(tên `sNN-<kịch bản>-<bước>-<step>.png|.a11y.txt`; scratchpad — có thể bị dọn khi khởi động lại máy).

| # | Evidence ID (REA, phiên này) | Nội dung | Ảnh chính |
|---|---|---|---|
| E1 | `ev_ffd7b640f246…` | Inbox mặc định, sidebar view, request danh sách hội thoại | `s01-inbox-01-settle.png` |
| E2 | `ev_f5829524…` | View "All" tự mở hội thoại đầu | `s02-all-01-list.png` |
| E3 | `ev_e1e484f6f036…` | Hội thoại demo: panel Details mở hết, More options, Assign, Team, menu trạng thái, Sort, Reply/Note, ⌘K | `s03-conv-08-w1.png`, `-09-more`, `-13-w3`, `-18-state`, `-21-sort`, `-24-replymode`, `-28-w8` |
| E4 | `ev_63441727f6ed…` | Settings home (bản đồ mọi mục cài đặt) | (a11y trong evidence) |
| E5 | `ev_02197d3de46e…` | Settings: Tickets, SLAs, Assignments, Team inboxes, Macros, Office hours, Customizations | `s05-set-01-tickets.png` … `s05-set-13-custom.png` |
| E6 | `ev_9bacb4d7885b…` | Tickets → Ticket states, Customer portal | `s06-tk-03-w1.png`, `s06-tk-05-w2.png` |
| E7 | `ev_163bcde4aedd…` | Chi tiết ticket type (Customer, Tracker), People/Company/Conversation attributes, Tags, Custom objects, All channels, Teammates | `s07-01-tt_cust.png`, `s07-03-tt_track.png`, `s07-05-ppl.png`, `s07-07-comp.png`, `s07-09-conv.png`, `s07-11-tags.png`, `s07-15-ch.png` |
| E8 | `ev_22fb21042715…` | Contacts list, hồ sơ user demo, danh sách công ty, hồ sơ công ty | `s08-01-users.png`, `s08-03-prof.png`, `s08-07-cp.png` |
| E9 | `ev_b4bcf060cba6…` | View Tickets, Table view, Search, Dashboard (khoá gói), Fin view | `s09-01-tview.png`, `s09-03-table.png`, `s09-05-search.png` |
| E10 | `ev_7fea0191411e…` | Reports, Knowledge hub, Outbound, Workforce, Operator, Fin AI Agent, Workflows, Getting started | `s10-01-reports.png` … `s10-15-gs.png` |
| E11 | `ev_9863a5b46345…` | Trang JSON `ticket_types` (cấu hình, không PII) — dùng để đọc kiểu thuộc tính ticket | — |
| E12 | `ev_0b9af35eabaa…` | Simple automations, People segments/events, Social, WhatsApp, Phone, Inbox AI, **trả tab về Inbox** | `s11-01-basics.png`, `s11-09-wa.png`, `s11-13-ai.png` |

---

## 2. a. Inbox / Help desk

URL gốc: `/a/inbox/q3467xdi/inbox/...` (route inbox tách khỏi `/a/apps/...`). [QS E1]

### 2.1 Sidebar — các "hộp"/view [QS E1, E3]

| Nhóm | Mục (đếm) | URL | Ghi chú |
|---|---|---|---|
| Hệ thống | Search · Your inbox · Mentions · Created by you · All · Unassigned · Spam · Dashboard | `inbox/admin/<adminId>`, `inbox/shared/{mentions,created_by_you,all,unassigned}`, `/spam`, `/dashboard` | Có badge đếm (All 4, Unassigned 4). Dashboard = khoá gói ("Get feature") |
| Fin for Service | All conversations · Resolved · Needs teammate input · Escalated & Handoff · Pending · Spam | `inbox/view/<viewId>` | View hệ thống theo trạng thái xử lý của AI agent |
| Team inboxes | (trống) + nút Add | — | Mỗi team = một hộp chung |
| Teammates | (trống) + Add | — | Ghim hộp của từng nhân viên |
| Views | Messenger 1 · Email 1 · WhatsApp & Social 1 · Phone & SMS 1 · Tickets 0 | `inbox/view/<id>` | **View tuỳ biến = bộ lọc lưu sẵn** (theo kênh, theo loại ticket); kéo ⠿ sắp thứ tự |
| QA reviews | All reviews · Assigned to me · Reviews received · Issues | `/reviews/*`, `view/<id>?system_view=improvement_issues` | Chấm chất lượng hội thoại |

- Các nhóm kéo ⠿ đổi thứ tự, gập/mở; nút "Manage" quản lý sidebar. Request: `GET /ember/inbox/sidebar_sections`,
  `GET /ember/inbox/inboxes/?pinned&include_folders&fields[count]&fields[at_mention_count]`, `GET /ember/inbox/inbox_folders/`. [QS E1]
- [SL] "View" là một thực thể (`inbox_type`, `inbox_id` trong query danh sách) — hộp hệ thống, hộp team, hộp người,
  view lưu đều cùng một kiểu "inbox" có bộ đếm.

### 2.2 Danh sách hội thoại [QS E1–E3, E9]

- Thanh trên: tiêu đề view · nút tìm · **nút trạng thái "4 Open"** · combobox **Sort by** · nút đảo chiều sort · chuyển **List view / Table view**.
- Menu trạng thái ("4 Open") [QS E3 `s03-conv-18-state`]: nhóm 1 **Open / Closed / Snoozed** (trạng thái hội thoại);
  nhóm 2 **Submitted / In progress / Waiting on customer / Resolved** (danh mục trạng thái ticket).
- Sort by [QS E3 `s03-conv-21-sort`]: Date started, Last activity, Waiting since, Next SLA, Reply SLAs, Priority, Snoozed until;
  nhóm General (Copilot used, Created by, Date submitted, Handed over to conversation, Has attachments, Item ID, Ticket ID);
  nhóm **Conversation data** = mọi thuộc tính hội thoại (≈70: Language, External ID, AI Title, AI Topic/Subtopic, Fin…, CX Score,
  Next FRT/NRT/TTC/TTR, Marked as spam, Incident, kênh Slack/Discord/Teams/Telegram…). → **sort được theo bất kỳ thuộc tính nào**.
- Mỗi dòng (option): chữ cái avatar · "Kênh · Công ty" · tóm tắt tin cuối · tuổi ("39m") · khi hover/chọn có nút **Close** và **Options**.
- Mở view "All" → URL tự thành `.../all/conversation/<id>` và mở hội thoại đầu (3 cột). [QS E2]
- **Table view** (`?view=Table`) [QS E9 `s09-03-table`]: cột User, Company, Subject/Title, Activity, Description, Priority,
  Waiting since, Last activity, Next SLA, **Status**, Team, Assignee, Tags + combobox **"Add columns"**; cột co dãn
  (separator); **sửa tại chỗ** Priority/Status/Team/Assignee bằng nút trong ô.
- Request danh sách (E1): `GET /ember/inbox/conversations?inbox_type&inbox_id&state&count&sort_field&sort_direction&fields[...]`
  — client **chọn trường** (sparse fieldset), xem §9.1. Có request thứ hai chỉ lấy `id,state,ticket_state,updated_at,assignee` (đồng bộ nhẹ).

### 2.3 Màn hội thoại [QS E3]

Thanh trên: tên kênh/khách · **Change priority** · Ask Operator (AI) · **More options** · **Convert to Customer ticket** · **Snooze** · **Close**.

More options (menu): Manage participants · **Merge into…** (Ctrl Shift M) · New conversation · Export as text · Export as PDF ·
**Show conversation events** (Ctrl E) · Show timestamps in customer's timezone · Collapse bot messages.

Composer: nút **Reply ▾** → menu radio **Reply (R) / Note (N)** (ghi chú nội bộ cùng khung); nút chọn **kênh trả lời** ("Messenger");
thanh inserter (macro, bài viết, emoji, gif, file…); Send (Ctrl Shift Enter = gửi và đóng). [QS `s03-conv-24-replymode`]

**⌘K / Ctrl K — Command palette** (47 lệnh) [QS `s03-conv-28-w8`]: Navigate to · Compose reply (r) · Compose note (n) ·
Use macro (#) · Ask Copilot · AI Compose · Trigger Procedure (e) · Trigger Reusable Workflow (w) · Use a data connector ·
Manage apps · Search conversations and tickets (Ctrl P) · **Send a ticket form** · Merge into… · **Convert to Customer ticket** ·
**Create side conversation** · **Create a Back-office ticket** · Close (Ctrl Shift Y) · Snooze (z) · Upload attachment/image ·
**Assign to** · Change priority (p) · Go to (g) · theme/ngôn ngữ · New conversation (c) · Switch to table layout (l) ·
Insert article · Insert table · Jump to app details · **Tag message (first/most recent) · Tag user · Tag company · Tag conversation** ·
Manage tags · Manage macros · Create new macro · Manage data connectors · Keyboard shortcuts (?) · Manage participants ·
Manage assignment rules · Insert emoji/gif · Use Content Showcase.

- Assign: palette con "Assign to" có ô tìm, gợi ý **You / Unassigned / Fin** (AI là một "người nhận"). Team: palette tương tự. [QS `-13-w3`, `-15-team`]
  Request khi mở: `POST /ember/inbox/quick_search/search_by_type`. [QS E3]
- Request chi tiết: `GET /ember/inbox/conversations/<id>?fields[...]` + `GET /ember/inbox/conversations/<id>/stream` (dòng thời gian các "part"). [QS E3]

### 2.4 Panel Details (cột phải) [QS E3 `s03-conv-08-w1.png`]

Tab **Details | Copilot**; nút mở cửa sổ mới, ẩn panel. Mỗi khối gập/mở + kéo ⠿ đổi thứ tự (cá nhân hoá), cuối có **Edit apps**.

| Khối | Nội dung quan sát |
|---|---|
| Assignee / Team Inbox | nút đổi (mặc định Unassigned) |
| **Links** | **Tracker ticket** (một, nút Create) · **Back-office tickets** (nhiều, nút Create) · **Side conversations** (nút Create) |
| Conversation attributes | AI Title (+Add) · ID · Created · Company · Brand · Subject (+Add) · Followers (Follow) · CX Score rating/explanation · Topics (+) · See all |
| User data | Name (sửa) · User actions · mở hồ sơ tab mới · Company (link) · Type (User/Lead) · Location · Owner (combobox) · Email · User id · See all. Request `GET /ember/users/duplicates.json?id` khi mở [SL: kiểm trùng người] |
| Recent conversations | "No previous conversations." |
| User notes | ô "Add a note" (ghi chú gắn **người**, không gắn hội thoại) |
| User tags / Conversation tags | Add tag (tag 2 cấp riêng) — `GET /ember/inbox/users/<id>/tags`, `/companies/<id>/tags` |
| User segments | Active, New |
| Recent page views · Similar conversations | gập |

---

## 3. b. Tickets

### 3.1 Ba loại (category) [QS E5 `s05-set-01-tickets`, E7, E11]

| Category (UI) | `category` API | Mô tả Intercom | Chia sẻ với khách | Quan hệ với hội thoại |
|---|---|---|---|---|
| **Customer** | `request` | yêu cầu khách không giải quyết ngay; khách theo dõi tiến độ | **luôn chia sẻ**, cho phép trả lời khách | "Convert to Customer ticket" từ hội thoại; field `linked_customer_ticket_ids` |
| **Back-office** | [?] (chưa có type nào) | việc nội bộ / follow-up cho team hậu trường, ghi chú riêng tư | không (nội bộ) | tạo từ panel Links (nhiều cái/hội thoại); [SL] field `parent` trỏ về hội thoại gốc |
| **Tracker** | `tracker` | gom mọi hội thoại cùng một sự cố lan rộng vào 1 ticket | **không bao giờ** chia sẻ | Links → Tracker ticket (1/hội thoại); [SL] `linked_conversation_ids` = danh sách hội thoại gắn vào |

Demo có 2 type: **"🎟 Tickets"** (Customer) và **"🔧 Issue"** (Tracker, `internal=true`, category khoá). Back-office: "You haven't created any".

### 3.2 Ticket type = khuôn [QS E7 `s07-01`, `s07-03`; E11]

Màn chi tiết type: tên + emoji · **Ticket Category** · Description (giới hạn ký tự) · Ticket sharing settings · **Fin AI Autofill**
(AI tự điền title/description từ hội thoại, tắt được) · **States** (chọn tập trạng thái áp cho type) · **Attributes** (danh sách thuộc tính).

Thuộc tính ticket ("descriptor") — đọc từ E11:

| Type | Thuộc tính | Kiểu | Ghi chú |
|---|---|---|---|
| Tickets | `_default_title_`, `_default_description_` | string (desc multiline) | built-in |
| Tickets | Platforms, Root cause | string | custom |
| Issue | Issue type | **list**: Content / Guidance / Attributes / Escalation / Procedure / Workflow / Internal process / Other | custom |

Cờ trên mỗi descriptor [QS E11, shape]: `required`, `required_to_create`, `visible_on_create`, `visible_to_users`,
`required_to_create_for_users`, `description_visible_to_users`, `allow_multiple_values`, `multiline`, `list_options`,
`order`, `archived`, `visible_to_team_ids`, `is_built_in`, `editable`, `is_system_managed`, **`conditions` / `dependent_conditions`**
(trường hiện có điều kiện). → Mỗi trường biết: **ai thấy (khách/nhân viên/team nào), bắt buộc lúc tạo bởi nhân viên hay bởi khách, thứ tự, điều kiện hiện**.

### 3.3 Ticket states [QS E6 `s06-tk-03-w1`]

- 4 **danh mục cố định**: **Submitted · In progress · Waiting on customer · Resolved**. Trong mỗi danh mục có thể "Create ticket state" (trạng thái con tuỳ biến).
- Mỗi state: **Label visible internally** · **Label visible to your customers** (vd nội bộ "Waiting on customer" ↔ khách thấy "Waiting on you") ·
  **Notifications** (On = báo khách khi đổi) · **Connected ticket types**.
- Mặc định: Submitted, In progress, Waiting on customer, Resolved (cả 2 type) + **Won't fix** (danh mục Resolved, chỉ Tracker).
- Tuỳ chọn "Enable ticket state filters in the inbox" (lọc theo danh mục). Ticket lưu `ticket_custom_state_id` (state cụ thể) + `ticket_state` (danh mục). [QS E1 query]
- Hội thoại có trạng thái riêng **open / closed / snoozed** (+ `snoozed_until`). [SL] Ticket là hội thoại có thêm lớp trạng thái ticket.

### 3.4 Khách xem ticket ở đâu [QS E6 `s06-tk-05-w2`, E8, E12]

- **Customer portal**: trong Help Center (`…/tickets-portal`), khách xem **mọi ticket của công ty mình**; điều kiện: Messenger cài cho user đăng nhập,
  Help Center domain riêng + cookie forwarding, **JWT messenger security**, khoá sửa thuộc tính Company từ messenger (chống mạo danh). Có "Manage notification emails".
- Messenger (widget) — tab ticket [SL, theo mô tả "track progress"].
- Kênh social: "Ticket status updates — share status updates for shared tickets with customers over Facebook" (bật/tắt theo kênh). [QS E12 `s11-07-soc`]
- Hồ sơ **công ty** có tab **People / Conversations / Tickets** (`/companies/<id>/tickets`). [QS E8]

---

## 4. c. Contacts

### 4.1 Danh sách [QS E8 `s08-01-users`]

- URL `/a/apps/<app>/users/segments/<segment>`; nav: People → **All users · All leads · Active · New** (đếm) · Companies · Conversations.
- Bộ lọc dạng chip: "Last seen · less than 30 days ago" + **Add filter**; banner "4 users" + New message · Add tag · More.
- Cột: Name (kèm "at <Company>"), Last seen, **Type (User/Lead)**, First seen, Signed up, Web sessions, City.
- Tìm kiếm qua `POST /ember/users/search.json` (body = bộ lọc); `POST /ember/display_attribute_settings` (cột hiển thị). [QS]
- Segment = bộ lọc lưu; 4 segment "Predefined" (Active, All Leads, All Users, New). [QS E12 `s11-03-seg`]

### 4.2 Hồ sơ người [QS E8 `s08-03-prof`]

URL `/users/<id>/all-conversations`. Bố cục 2 cột: cột trái các khối, cột phải **dòng hoạt động "Their messages & conversations"**.

Khối trái: header (tên, User/Lead, công ty, vị trí, **Owner**, nút New conversation) · **Details** (Email, User id, "See 38 more", Edit) ·
**User notes** · **Qualification** (Name, Email, Phone, Company name/size/website/industry) · Recent page views · **External profiles** ·
**Latest conversations** (trạng thái + người nhận + tuổi) · **User tags** · Series · **User segments** · **Total events** ·
**Subscription preferences** (Unsubscribed from all emails, Opted out of Fin proactive) · Email issues / SMS issues · thẻ **Company**.

Request khi mở: `users/<id>`, `users/segments.json`, `users/series.json`, `users/receipts.json` (tin outbound đã gửi),
`conversations/for_user.json?user_id&scope&assignee_identifier[&before]` (phân trang lùi), `users/<id>/granted_companies`,
`events.json`, `outbound_subscriptions/subscription_types`, `inbox/snooze_preset_lists`. [QS E8]

### 4.3 Thuộc tính người (People attributes) [QS E7 `s07-05-ppl`]

Cột: Attribute name · **Attribute protections** (Enabled/Disabled — Email, Phone, Name) · **Format** · Created.
Format quan sát: **Text, Date, Number, Decimal number, List (có option), Teammate, Account, Conversation rating**.
Thuộc tính chuẩn: Name, Account/Account name, **Owner** (Teammate), Owner name, Lead category, **Qualification status** (List: Disqualified, Pending…),
Conversation Rating, Email, Email domain, Phone, User ID, First Seen, Signed up, Last seen (+ nhiều, danh sách cuộn ảo).
Tab khác: Segments · **Events** (sự kiện hành vi, chưa có) · **Lead qualification** · Delete data · **Blocked**.

### 4.4 Công ty [QS E7 `s07-07-comp`, E8 `s08-07-cp`]

Thuộc tính: Company name, Company ID, last seen, created at, **People (số người)**, web sessions, Plan, Monthly Spend (Decimal), size, industry, website.
Hồ sơ công ty: Message company · details · **Company segments · Company tags · Company notes** · tab **People / Conversations / Tickets** · Delete company.
User ↔ Company **nhiều-nhiều** (`user_summary.company_ids`, `first_company`, `companies`; `granted_companies`). [QS query E1, E8]

---

## 5. d. Tự động hoá & quy tắc

| Khu | URL | Quan sát | Nhãn |
|---|---|---|---|
| **Assignments** | `settings/helpdesk/assignments` (tab General / Workload management / Teammate assignment) | Default assignee khi Workflow không gán; **Self-assign by replying** (gán cho mình khi trả lời / giữ nguyên); Teammate presence (thấy ai đang xem — chống trùng việc); **Away mode**: lý do vắng (bắt buộc chọn), tự chuyển Away khi không hoạt động, tự **pause** việc đang giữ; **Reassignment**: khách trả lời thì giao lại nếu người giữ Away; điều kiện "đạt giới hạn assignment"; Unsnoozes | QS E5 |
| Away status (cá nhân) | `GET /ember/admins/away_settings.json` | `away_mode_enabled`, `away_status_reason_id`, `reassign_conversations`, `channel_availability`, `available_channels[]` (email/messenger/sms/phone), `wrap_up_timeout_seconds` | QS E5 |
| Capacity | `GET /ember/app_conversation_capacity_limits/<app>` | giới hạn số hội thoại/nhân viên | QS E1 (tên), [?] cấu trúc |
| **Office hours** | `settings/workspace/office-hours` (General / Custom office hours) | giờ mặc định theo múi giờ; **Holidays & Closures**; "team usually replies" (kỳ vọng thời gian phản hồi hiển thị cho khách); Fin ngoài giờ qua Workflows | QS E5 |
| **SLAs** | `settings/helpdesk/sla` | "No SLAs created yet", cấu hình **trong Workflows**, khoá gói. Field `conversation_sla_states`, `next_breach_time`; sort Next SLA/Reply SLAs; metric Next FRT/NRT/TTC/TTR | QS E5, E1, E3 |
| **Macros** | `settings/helpdesk/macros` (Macros / Macro folders / Usage) | 4 macro mẫu ("Close conversation", "Bug report", "Billing", "Feature Request"); thân có **chèn thuộc tính** ("Hi {First name}"); **kèm hành động** (vd Close); **Available for** (Everyone/team); **Available when**: starting conversations, replying, adding notes; Export usage/content | QS E5 |
| **Workflows** | `automation/workflows-overview` | builder kéo-thả; template: "Triage customer conversations before Fin replies", "Use Fin over Messenger", "Route customer conversations to the right team" | QS E10 (chưa mở builder) |
| **Simple automations** | `automation/basics` | theo đối tượng Users/Leads: khi gửi tin đầu → chờ 2 phút rồi "Get context about issues upfront" (Off), "Share your typical reply time" (On); khi hội thoại đóng → 1 hành động | QS E12 |
| **Fin AI Agent** | `automation/fin-ai-agent/*` | vai trò (Service, Ecommerce), Train/Test/Deploy/Analyze, release "Fin Main Live"; Fin xuất hiện như một **assignee** | QS E10, E3 |
| Inbox AI | `settings/ai-automation/helpdesk-ai` | Copilot (trợ lý nhân viên), AI Compose & Summarize, **AI Autofill** (tự điền thuộc tính) | QS E12 |

---

## 6. e. Các khu khác (khái quát)

- **Reports** [QS E10]: nav AI Insights · Overview · All reports (28) · Your reports · Saved filters · Custom metrics · Dataset export · Manage schedules.
  Overview: volume theo thời gian (All/Fin/Chatbot/Teammate/No reply), **new conversations by channel**, **median time to close by channel**,
  deflection rate, resolution rate, CX Score, median first response time / response time / time to close / **handling time**,
  teammate performance, CSAT (tổng, Fin, teammate). Khung ngày mặc định ~12 tuần.
- **Knowledge hub** [QS E10]: Sources (Public articles, Internal articles, Conversations, Macros, Websites, snippet, upload document) — một kho tri thức dùng chung cho AI agent, Copilot, Help Center.
- **Outbound** [QS E10]: Messages · Series · Settings; template phổ biến. [SL] dùng cho nhắc bảo trì định kỳ.
- **Workforce** [QS E10]: My schedule (tuần, múi giờ) · Staffing · Forecast · Team Performance · Configure: **Workstreams, Activity Types, Calendar, Schedule Templates**. → mô hình lịch ca nhân viên.
- **Operator** [QS E10]: chat AI quản trị ("Help me get started", "Set up my inbox", "Migrate…"), Routines, Artifacts.

---

## 7. f. Channels

Danh sách kênh [QS E7 `s07-15-ch`]: Messenger (live chat), Email, Phone; WhatsApp, Instagram, Facebook, SMS, Switch (gọi → chuyển chat),
Slack, Discord, Microsoft Teams, Telegram. Tất cả đổ về **một Inbox**.

Gộp về một khách:
- [QS] Mỗi hội thoại có `channel`, `external_reference`, `is_inbound_conversation`, `can_reply_to_user`; người là `user_summary` (id, name, **pseudonym**, email, user_id, role).
- [QS] Panel User data gọi `users/duplicates.json` → [SL] Intercom phát hiện người trùng (lead ẩn danh vs user đã định danh) để **merge**.
- [QS] Lead vs User: Lead = "anyone who starts a conversation with you or replies to an outbound message"; User = đã đăng ký/đăng nhập. [E12 `s11-01-basics`]
- [QS] Composer có nút chọn **kênh trả lời** → một hội thoại có thể trả lời qua kênh khác. WhatsApp có "Switch from Messenger to WhatsApp".
- [QS] **WhatsApp: "Open new conversations after N (5) days"** sau khi đóng — tin mới sau ngưỡng thành hội thoại mới, trước ngưỡng thì **mở lại** hội thoại cũ. [E12 `s11-09-wa`]
- [QS] WhatsApp cần **message templates** để nhắn sau 24h kể từ tin cuối của khách (luật nền tảng).
- [QS] Mỗi kênh social có công tắc "chia sẻ cập nhật trạng thái ticket với khách qua kênh này".
- [?] Cách khớp cụ thể Facebook PSID / số WhatsApp với user có sẵn (theo phone? email?) — chưa thấy, cần kết nối kênh thật.

---

## 8. g. Settings CSKH

Bản đồ Settings (E4): Workspace (General, **Teammates**, Workspace owners, **Office hours**, Brands, Security, Multilingual) ·
Subscription · Channels · **Inbox** (Team inboxes, Assignments, Macros, Customizations, **Tickets**, **SLAs**) ·
AI & Automation (Fin, Audiences, Voice, Inbox AI, Automation) · Integrations (App Store, Data connectors, Authentication, Fin Agent API, Developer Hub) ·
**Data** (**Tags**, **People**, **Companies**, **Conversations** (attributes), **Custom Objects**, Imports & exports, Topics) · Help Center · Outbound · Personal.

| Mục | Quan sát |
|---|---|
| Teammates | cột Name, Status, **Seat**, Copilot access, **Permission** ("Complete Access"), Teams, 2fa, Alias; tab Teammates/Invited/**Roles**/SCIM/**Activity logs**; lọc Status/Seat/Team inbox/Copilot/Alias; Export CSV [QS E7] |
| Team inboxes | trống; tìm team inbox [QS E5] |
| Tags | một danh sách tag dùng chung; cột đếm theo đối tượng: **People · Companies · Conversations · Messages · Articles · Answers**; Created by [QS E7] |
| Conversation data | thuộc tính tuỳ biến hội thoại mẫu: **Type** (question/bug/feature request), **Product area**, **Urgency** [QS E7] |
| Custom Objects | "Create new object" (Live) — đối tượng dữ liệu tuỳ biến gắn vào người/hội thoại [QS E7; SL quan hệ] |
| Customizations | tắt @mention team trong note; ẩn emoji picker [QS E5] |
| Topics | chủ đề AI sinh cho hội thoại [QS E4] |

---

## 9. Mô hình dữ liệu suy ra

### 9.1 Conversation (= cũng là Ticket) — trường client xin [QS E1, E3 query `fields[...]`]

`id, title, state, priority, created_at, updated_at, sorting_updated_at, conversation_started_at, waiting_since,
snoozed_until, last_seen_by_admin_at, latest_admin_visible_comment_at, last_renderable_part, channel, external_reference,
is_inbound_conversation, can_reply_to_user, redacted, brand_name, conversation_language, attributes, taggings,
admin_assignee, team_assignee, participant_summaries, user_summary{id,name,pseudonym,email,user_id,role,image_url,company_ids,first_company,companies},
company_id, merged_into_conversation_id, visible_to_user, can_make_visible,
ticket_id, ticket_type{id,name,category,description,emoji,archived,internal,disable_ai_assist}, ticket_category, ticket_state,
ticket_custom_state_id, ticket_created_at, linked_conversation_ids, linked_customer_ticket_ids, parent{id,ticket_type.name,user_summary},
conversation_sla_states, next_breach_time, copilot_activity, last_lba_decision, hitl_card_state, translated_conversations_count_by_admin`.

**Suy luận chính [SL]:**
1. Ticket không phải bảng tách rời: là **conversation có `ticket_type`** (cùng endpoint `/inbox/conversations`, cùng list/sort/assign). Ticket ID riêng (`ticket_id`) để hiển thị cho khách.
2. Liên kết: Customer ticket ↔ hội thoại gốc (`linked_customer_ticket_ids`); Tracker ↔ nhiều hội thoại (`linked_conversation_ids`); Back-office → `parent`.
3. Hai lớp trạng thái: hội thoại (open/closed/snoozed) và ticket (category + custom state).
4. `merged_into_conversation_id` — gộp hội thoại giữ dấu vết.
5. `attributes` = map thuộc tính tuỳ biến (conversation data + ticket descriptors), định nghĩa ở `conversation_attributes/descriptors`.
6. Dòng thời gian = `/conversations/<id>/stream` gồm các "part" (tin khách, trả lời, note, sự kiện gán/đổi trạng thái — "Show conversation events").

**Đã kiểm bằng thao tác thật (§13, 30/11) — sửa/bổ sung các suy luận trên:**
- (1) đúng một nửa: **Customer ticket = CHÍNH hội thoại** (convert giữ nguyên conversation id, chỉ gắn thêm `ticket_id` #…, `ticket_type`, `ticket_state`). **Tracker và Back-office = bản ghi hội thoại MỚI** (id riêng, ticket_id riêng, hiện thành dòng riêng trong Inbox). [QS T3, T6, T11]
- `ticket_category` API: Customer=`request`, Tracker=`tracker`, **Back-office=`task`**. [QS T11]
- (2) Back-office: `parent` = hội thoại gốc + `linked_conversation_ids=[gốc]`; Tracker: `linked_conversation_ids` = mọi hội thoại/ticket gắn vào ("N customer reports"). Gắn = `POST /conversations/<conv>/link_ticket {ticket_id:<id hội thoại của tracker>, conversation_id}`. [QS T6]
- Title/Description **cũng là descriptor** (thuộc tính built-in) → gửi trong mảng `attributes[{descriptor_id, value}]`; description lưu dạng chuỗi JSON khối rich-text. [QS T3, T11]
- (3) đúng: ticket Resolved **không** đóng hội thoại (vẫn "Open"); đóng hội thoại là lệnh riêng, bị chặn bởi thuộc tính "bắt buộc khi đóng". [QS T4, T13]
- (6) kiểu part đo được: `1` tin khách · `5` gán người · `6` đổi trạng thái hội thoại (`change` 0=mở, 1=đóng, 2=snooze + `change_context.duration`, 3=bỏ snooze) · `14` đặt thuộc tính (vd Language do Fin) · `41` đổi trạng thái ticket (`ticket_state`, `previous_ticket_state`, `admin_label`, `ticket_custom_state_id`, `previous_…`, **`admin_only`**, **`is_shared`**, `ticket_title`) · `55` liên kết (`linked_entity_action` = `linked_existing_ticket` / `linked_ticket_to_conversation`, `user_facing_ticket_id`) · `84` gắn công ty. [QS T3–T12]

### 9.2 Thực thể khác

| Thực thể | Trường/khái niệm thấy được | Nguồn |
|---|---|---|
| TicketType | id, name, emoji, category (request/tracker/back-office), description, internal, archived, disable_ai_assist, ticket_custom_state_ids[], descriptors[] | E11 |
| TicketCustomState | id, category (4 cố định), label nội bộ, label khách, notifications, connected types | E6, E11 |
| Descriptor (thuộc tính) | name, data_type (string/list/…), list_options, required*, visible*, order, conditions | E11 |
| Contact (user/lead) | role, name, email, phone, user_id, owner, qualification status, location, first/last seen, signed up, segments, tags, notes, events, subscriptions, companies (n–n) | E7, E8 |
| Company | name, company_id, plan, monthly spend, size, industry, website, people count, tags, notes, segments | E7, E8 |
| Tag | dùng chung cho people/companies/conversations/messages/articles/answers | E7 |
| Segment | bộ lọc lưu (predefined + tuỳ biến) | E8, E12 |
| Inbox/View | hệ thống, team, teammate, view lưu, folder, count, at_mention_count | E1 |
| Admin (teammate) | seat, permission/role, teams, away settings, capacity | E5, E7 |
| Macro | body có placeholder, actions, available_for, available_when, folder | E5 |
| TicketType (tạo) [QS T9] | `name, category, description, emoji, internal, disable_ai_assist, require_resolved_state_to_close, ticket_custom_state_ids, descriptors` | §13 |
| TicketCustomState (tạo) [QS T10] | `system_state` (submitted/in_progress/waiting_on_customer/resolved), `admin_label`, `user_label`, `user_notifications_enabled`; `ticket_type_ids` = null tới khi gắn vào type | §13 |
| Descriptor (tạo) [QS T9] | **cùng endpoint với thuộc tính hội thoại** `/conversation_attributes/descriptors` + `ticket_type_id`; `data_type`; `required` (= bắt buộc khi đóng), `required_to_create`, `visible_on_create`, `visible_to_users`, `required_to_create_for_users`, `conditions`, `hide_from_reporting/automation/inbox_views/inbox_search` | §13 |
| Event (part) | `renderable_type` + `renderable_data` (payload theo kiểu) + `created_at`, `entity_type`; xem danh sách kiểu ở §9.1 | §13 |

---

## 10. Ánh xạ sang GWT

| Intercom | GWT (đề xuất) | Ghi chú hành vi đáng học |
|---|---|---|
| Conversation (mọi kênh, một Inbox) | **Hội thoại Pancake** (FB/Zalo/Shopee) + **cuộc gọi hotline** | 1 danh sách chung, cột kênh; trạng thái open/closed/snoozed + `waiting_since`; luật **mở lại vs tạo mới theo ngưỡng N ngày** (như WhatsApp) cho Zalo/FB |
| Customer ticket | **Ticket CSKH / bảo hành** khách thấy được | sinh từ hội thoại ("Convert") và giữ link 2 chiều; label nội bộ ≠ label khách; báo khách khi đổi trạng thái (cờ per-state, per-channel) |
| Back-office ticket | **Lịch KTV / việc nội bộ** (đi lắp, thay lõi, đổi máy, xin linh kiện kho) | nhiều việc con trên 1 hội thoại/ticket; không lộ cho khách; giao cho team khác (kỹ thuật, kho) |
| Tracker ticket | **Lỗi hàng loạt cùng mã máy + mã lỗi** | 1 tracker gom N hội thoại/ticket; đóng tracker → [SL] cập nhật mọi hội thoại gắn vào; category khoá, không chia sẻ |
| Ticket type + descriptors | Loại ticket GWT (Bảo hành, Lắp đặt, Bảo trì định kỳ, Khiếu nại…) + **trường tuỳ biến** | mỗi trường: kiểu, list option, bắt buộc khi tạo (nhân viên/khách), khách thấy hay không, **hiện có điều kiện**, thứ tự → khớp hướng "Trường tuỳ biến kiểu Notion" đã grilling 30/11 |
| Ticket states (4 danh mục cố định + state con) | Trạng thái GWT nhóm **Open / Done / Cancel** | giữ danh mục cố định để báo cáo/lọc ổn định; state con tuỳ biến theo loại ticket; "Won't fix" thuộc nhóm kết thúc ↔ "Cancel" |
| Conversation attributes (Type, Product area, Urgency) | Phân loại hội thoại: lý do liên hệ, nhóm sản phẩm, mức gấp | sort/lọc được theo mọi thuộc tính |
| Contact profile (user/lead) | **Hồ sơ khách** | lead (chưa định danh, chỉ có PSID/SĐT kênh) → user (có SĐT/mã KH); kiểm trùng + merge; Owner (NV phụ trách); notes gắn người; tags; segments; dòng hoạt động hợp nhất bên phải |
| Company | [SL] Hộ gia đình / doanh nghiệp / đại lý mua nhiều máy | user–company n–n; tab Tickets theo công ty |
| Custom Objects | **Máy đã lắp (installed_base)**, lần lỗi, lần bảo trì | Intercom cho gắn đối tượng tuỳ biến vào người/hội thoại — GWT đã có bảng thật, chỉ học cách hiển thị trong panel |
| Panel Details (khối gập/kéo thứ tự) | Panel bên phải màn hội thoại/ticket GWT | Links (tracker/back-office/side conv), thuộc tính, dữ liệu khách, hội thoại gần đây, ghi chú, tag |
| ⌘K command palette | Thanh lệnh GWT | mọi thao tác (gán, đổi trạng thái, tạo ticket, macro, tag) qua bàn phím |
| Macros | Mẫu trả lời CSKH | placeholder thuộc tính + hành động kèm + phạm vi team + bối cảnh dùng |
| Assignment (default, self-assign khi trả lời, away/reassign, capacity) | Phân việc CSKH/KTV | tự gán khi trả lời; vắng mặt thì chuyển lại; giới hạn tải |
| Office hours + holidays + reply time | Giờ làm việc, ngày nghỉ, cam kết phản hồi | gắn SLA tính theo giờ làm việc |
| SLA (FRT/NRT/TTC/TTR, next breach) | Cam kết phản hồi/xử lý ticket bảo hành | sort theo "Next SLA" |
| Outbound Series | Nhắc **bảo trì định kỳ** / thay lõi | chuỗi tin theo lịch/sự kiện |
| Workforce (schedule, workstream, calendar) | Lịch ca KTV | tham khảo mô hình ca/lịch, không bắt buộc |
| Reports | Báo cáo CSKH: volume theo kênh, FRT, time to close, CSAT | chia theo kênh + theo người xử lý |

**Bổ sung sau khi thử thật (§13) [QS]:**

| Hành vi Intercom đã kiểm | Gợi ý cho GWT |
|---|---|
| Customer ticket = lớp phủ lên **đúng hội thoại** (cùng id, cùng dòng thời gian); Back-office/Tracker = **bản ghi riêng** có link | Ticket bảo hành khách thấy: 1–1 với hội thoại gốc (khoá ngoại `conversation_id`), không nhân bản tin nhắn. Việc KTV/kho (back-office) và lỗi hàng loạt (tracker) = bảng/bản ghi riêng + bảng liên kết n–n |
| Hai trục trạng thái độc lập: ticket Resolved mà hội thoại vẫn Open; đóng hội thoại là lệnh riêng | Giữ 2 cột: `trang_thai_ticket` (4 nhóm cố định + state con) và `trang_thai_hoi_thoai` (open/closed/snoozed). Không tự đóng hội thoại khi ticket xong |
| Thuộc tính "bắt buộc khi đóng" chặn **Close** (panel "Required details", nút Close mờ) nhưng **không** chặn chuyển sang Resolved | Cờ `bat_buoc_khi_dong` cho trường như *serial máy*, *mã lỗi*, *linh kiện đã thay*: KTV chỉ đóng việc khi đã nhập. Server kiểm (`check_required_attributes`) chứ không chỉ UI |
| Tracker đổi trạng thái → **tự chèn sự kiện `admin_only`** vào dòng thời gian mọi hội thoại/ticket gắn vào; trạng thái của chúng **không đổi**, khách không được báo | "Lỗi hàng loạt" GWT: khi cập nhật, ghi 1 sự kiện nội bộ vào từng hồ sơ liên quan để CSKH biết; việc báo khách là thao tác có chủ đích (Intercom có nút "Reply all") |
| Mỗi state có `admin_label` ≠ `user_label` + cờ báo khách; menu đổi trạng thái hiện luôn "Customer sees …" | Trạng thái GWT: nhãn nội bộ + nhãn khách thấy + cờ báo khách; hiển thị nhãn khách ngay trong menu để NV biết khách sẽ thấy gì |
| AI tự điền tiêu đề + mô tả khi convert ("Pre-filled"), tắt được theo type | Tuỳ chọn sau: gợi ý tiêu đề ticket từ hội thoại Zalo/FB; không bắt buộc |
| Mọi thao tác (state, snooze, close, link) ghi **part có kiểu** vào một dòng thời gian; người xem lọc theo nhóm sự kiện (Status changes, Assignment, SLA, Priority, Tags, Attributes & title, Tickets, …) | Bảng `su_kien` chung: `loai` + `payload jsonb` + `chi_noi_bo`; UI dòng thời gian có bộ lọc nhóm sự kiện, mặc định ẩn sự kiện hệ thống |
| Một registry thuộc tính cho hội thoại + mọi loại ticket (cùng endpoint, phân biệt bằng `ticket_type_id`) | Khớp hướng "Trường tuỳ biến kiểu Notion" (30/11): một bảng định nghĩa trường dùng chung, phạm vi theo loại |
| Snooze dùng preset (Later today / Tomorrow / Monday / One week / One month / Custom) gửi dạng **mã preset** + múi giờ | Hẹn gọi lại khách: preset + tuỳ chỉnh, lưu theo giờ làm việc |
| Workflow trigger riêng cho ticket: "When a ticket is created", "If teammate changes the state of a ticket"; hành động có "Set ticket state", "Add a note", "Close", "Ask for CSAT"… | Tự động hoá GWT giai đoạn sau: khi ticket bảo hành chuyển trạng thái → ghi chú/nhắn mẫu; khi tạo → gán theo khu vực |

---

## 11. Cần chủ tài khoản cho phép

Các luồng cần **tạo dữ liệu thử** hoặc **gọi API trực tiếp** mới hiểu đủ. Trạng thái sau phiên thử thật 30/11 (§13):

1. ✅ **Convert to Customer ticket** — đã làm (T1–T3).
2. ✅ **Create back-office ticket** (sau khi tạo type Back-office thử) + ✅ **Create tracker ticket** (T5, T6, T9, T11). ⏭ **Create side conversation** — không làm (gửi email ra người thứ ba).
3. ✅ Gắn 3 hội thoại/ticket vào 1 tracker rồi đổi trạng thái tracker (T6, T7, T8).
4. ✅ Đổi trạng thái Submitted → In progress → Waiting on customer → Resolved (T4). ⚠ Phần **khách thấy** chỉ quan sát được nhãn "Customer sees …" + cờ `is_shared/admin_only`; chưa xem được portal/Messenger (chưa cài, cần Help Center).
5. ✅ Workflow builder — tạo **bản nháp** (không Set live), xem trigger + danh sách bước (T14).
6. ✅ Create ticket type / ticket state / attribute — đã tạo mỗi loại 1 bản thử (T9, T10).
7. ✅ Snooze (preset) + Close + Re-open + Unsnooze (T12). ⚠ **Merge into…**: palette "Select a primary conversation" báo **No conversations found** (mỗi user demo chỉ có 1 hội thoại) → chưa merge được. ⏭ Manage participants chưa thử.
8. ⛔ Kết nối kênh thật — CẤM trong lần cho phép này, chưa làm.
9. ✅ Table view + lọc theo danh mục trạng thái ticket ("3 Resolved") trong Inbox, đã trả về "Open" + List view (T15). ⏭ **Không** bật công tắc workspace "Enable ticket state filters in the inbox" (là cài đặt workspace).
10. ✅ một phần — có **shape (khoá/kiểu) của body request/response** cho mọi lệnh ghi do UI phát ra (convert, link, state, snooze, close, open, tạo type/state/descriptor, AI autofill, search). Vẫn không gọi API trực tiếp ngoài UI.

---

## 12. Chưa kiểm / giới hạn

- **Không có body JSON** cho hầu hết endpoint: mô hình dữ liệu suy từ **tên trường client xin trong query** (`fields[...]`) + UI. Ngoại lệ:
  `ticket_types` (E11) — trang khởi đầu kịch bản, chỉ cấu hình. Lần thử bắt body toàn bộ (E2) tràn ngân sách vì ~800 file script tĩnh.
- (Trước §13) Workspace là trial mới: chỉ 4 hội thoại demo, 0 ticket, 0 team, 0 SLA, 0 Back-office type → nhiều màn ở trạng thái rỗng (§13 đã thêm dữ liệu thử, xem §13.4); Dashboard, SLA, Automatic away… **khoá gói**.
- Danh sách People attributes cuộn ảo — a11y chỉ thấy ~15 dòng đầu ("See 38 more" trong hồ sơ).
- Chưa mở: Help Center/Messenger phía khách (portal), Series builder, Reports chi tiết từng báo cáo, Roles/permission chi tiết, Lead qualification, Custom object form, QA reviews, Workforce Staffing/Forecast.
- Viewport: REA đặt 1440×900 nhưng ảnh connect-mode ra 1920×945 (giữ kích thước cửa sổ Chrome).
- Metadata network có thể bị cắt ở vài kịch bản (E5 chạm trần 1024 transaction; đã nâng trần ở kịch bản sau).
- Evidence ID thuộc phiên REA hiện tại; file bundle trung gian đã xoá khỏi scratchpad (chứa body/ảnh có thể lẫn thông tin tài khoản).

---

## 13. Thử thật luồng ticket (dữ liệu [TEST GWT], 30/11)

> Chủ tài khoản cho phép tạo dữ liệu thử trong workspace trial "DC". Mọi thứ tạo mới mang tiền tố `[TEST GWT]`.
> Chỉ thao tác trên 4 hội thoại demo (user "Messenger / Email / WhatsApp & Social / Phone", công ty "[Demo]") và dữ liệu do mình tạo.
> **Không gửi Reply/tin ra ngoài, không kết nối kênh, không Set live/Publish, không đổi cài đặt workspace/billing.**

**Cách đo:** REA `capture_browser_scenario` chế độ connect (CDP `127.0.0.1:9333`, target Intercom), bật
`capture.network.request_body/response_body` → script cục bộ chỉ chuyển body thành **shape (khoá + kiểu, không giá trị)**;
giá trị chỉ trích khi là id/cấu hình thử (không PII). Ảnh: `scratchpad/rea-ic/t13-*.png` (25 ảnh, cùng thư mục §1).
Evidence ID: lượt T1–T14 nằm trong investigation REA đã **reset** giữa chừng (hết hạn mức ~1 GB lưu giữ) — ID dưới đây
chỉ để tra cứu; bundle trung gian (chứa body có tên tài khoản) **đã xoá**. Lượt T14b–T15 còn trong phiên REA hiện tại.

### 13.1 Từng thao tác

| # | Thao tác | Thấy gì | Payload (shape) | Evidence | Ảnh |
|---|---|---|---|---|---|
| T1 | Hội thoại Messenger demo → **Convert to Customer ticket** | Mở Command palette "Convert to Customer ticket" → chọn ticket type (chỉ type category Customer: "🎟 Tickets") | `GET /inbox/ticket_types?fields[…]`, `GET /ticket_types/<id>` | `ev_b9b99878…` | `t13-01` |
| T2 | Chọn type | Form ở **panel phải** (không modal): nhãn **Pre-filled**, "Always shared", Title + Description **AI tự điền** từ hội thoại, Ticket type, **Status = Submitted** (đổi được ngay khi tạo), các attribute (+Add), nút **Convert to ticket / Cancel** | `GET /conversations/<id>/copy_conversation_context?ticket_type_id` → `{company_id}`; `GET /conversations/<id>/generate_ticket?ticket_type_id` → `{<descriptor_id>: string}` (AI điền theo từng descriptor) | `ev_b086a147…` | `t13-02` |
| T3 | Sửa title "[TEST GWT] May loc nuoc ro ri - ticket thu" → Convert | **Cùng URL/ID hội thoại**; header đổi: tiêu đề = title ticket, nút Convert + Close biến mất, thay bằng nút trạng thái **Submitted** và chip **#161214440** (ticket id hiển thị); dòng "Shared with customer"; panel phải có khối **Ticket attributes** (Ticket type đổi được, Submission date, attribute). Toast "Conversation converted to ticket". View Tickets 0→1. Preview danh sách: `#161214440 moved to "Submitted" by you` | `POST /conversations/<id>/create_ticket_from_conversation` REQ `{ticket_type_id:num, ticket_attributes:[{descriptor_id:num, value:str}], visible_to_user:bool, company_id:str, ticket_custom_state_id:num}` · RES = conversation đầy đủ + `ticket_type{…, descriptors[]}`, `ticket_id`, `ticket_state`, `ticket_category:"request"`, `ticket_created_at`, `help_center_id`, `can_share_linked_ticket` | `ev_250ff572…` | `t13-03` |
| T4 | Submitted → In progress → Waiting on customer → Resolved | Nút trạng thái mở palette "Update ticket state": mỗi option ghi **`Customer sees "…"`** (Waiting on customer → "Waiting on you") + mục **Close (Ctrl Shift Y)**. Sau Resolved: hội thoại **vẫn ở "Open"**. Sự kiện trạng thái **ẩn** trong dòng thời gian mặc định | `POST /conversations/<id>/change_ticket_state?wrap` REQ `{ticket_state:num (= id custom state), client_assigned_uuid:str}` · RES `{updated_at, parts:[part]}`. Mỗi lần thêm part `41` `{ticket_state, previous_ticket_state, admin_only:false, is_shared:true, admin_label, ticket_custom_state_id, previous_ticket_custom_state_id, ticket_title}` | `ev_3085c504…`, `ev_73259e81…` | `t13-04`, `t13-05` |
| T5 | Email demo → Links → **Create tracker ticket** | Palette "Create a linked ticket": ô **Search Tracker tickets** + nút **Create new Tracker ticket** → chọn "🔧 Issue" → form panel phải "Tracker ticket · **Not shared**", Title, Description, Issue type (list), **Create ticket**. **Không** có AI pre-fill | — | `ev_7cd0cf0f…`, `ev_8d65397c…` | `t13-06` |
| T5b | Điền "[TEST GWT] Loi hang loat - may A ro nuoc", Issue type = Other → Create | Tracker **#161215118 là dòng mới** trong Inbox (All 4→5); Email demo có "Links 1" → tracker + trạng thái. Toast "Issue linked · View ticket" | `POST /conversations/<email>/create_linked_ticket` REQ `{ticket_type_id, visible_to_user:false, attributes:[{descriptor_id, value}], original_conversation_id:num, user_id:null, company_id}` · RES = conversation mới (`ticket_category:"tracker"`, `linked_conversation_ids`), part đầu `55`. Palette gọi `POST /conversations/search` `{query, inbox_type:"all", predicates:{predicates:[{identifier, type, attribute:"ticket_category", comparison:"eq", value:"tracker"}, {attribute:"ticket_type_id", comparison:"known"}]}, sort_key, sort_direction, count, fields[], search_source:"tickets-command-k"}` | `ev_6d15cf6b…` | `t13-07` |
| T6 | WhatsApp demo + customer ticket Messenger → Links → chọn tracker có sẵn | Hộp xác nhận **"Link to Tracker ticket — Are you sure…?"** → toast "Ticket linked". Customer ticket gắn được vào tracker | `POST /conversations/<conv>/link_ticket` REQ `{ticket_id:num (= id **hội thoại** của tracker, không phải # hiển thị), conversation_id:num}` | `ev_02ddac2a…`, `ev_178133fa…`, `ev_5cb00142…` | `t13-08` |
| T7 | Mở tracker → In progress → Resolved | Header tracker: link **"3 customer reports"** (`/inbox/tickets/<id>/linked-conversations`), "Not shared with customer", attribute ngay dưới tiêu đề; panel **Links 3**: WhatsApp *Open*, Email *Open*, customer ticket *Resolved* + **See all** + **Reply all**; composer chỉ **Add note** + **Cross-post note** (không Reply). Đổi trạng thái tracker: **không hỏi xác nhận, không đổi trạng thái** hội thoại/ticket gắn vào | `change_ticket_state` như T4; part `41` của tracker `admin_only:true, is_shared:false` | `ev_0bed032f…`, `ev_faab8fcd…` | `t13-09` |
| T8 | Kiểm stream Email demo sau T7 | Stream Email có **bản sao part `41` của tracker** (submitted → in_progress → resolved, `admin_only:true`) + part `55 linked_existing_ticket`; preview danh sách của Email, WhatsApp và **cả customer ticket** hiện `#161215118 moved to "Resolved" by you` → **lan truyền = sự kiện nội bộ fan-out, không lan trạng thái**. More options → **Show conversation events** = menu lọc: All, Status changes, Assignment, SLA, Priority, Tags, Attributes & title, Participants, Fin & AI, Workflows & actions, Calls, Channels & forwarding, Tickets, Other (mặc định tắt hết) | `GET /conversations/<id>/stream` | `ev_b1f2d518…` | `t13-10` |
| T9 | Settings → Tickets → Create ticket type Back-office "[TEST GWT] Lich KTV di bao hanh" | Form: Ticket Category, Icon, Name, Description (255 ký tự), **Customer sharing**: "Can't be shared" / "Can be optionally shared" (Back-office không bao giờ cho trả lời khách; trả lời qua hội thoại liên kết). Trang type sau khi tạo: Fin AI Autofill, States (Back-office: 4 state mặc định, không Won't fix), Attributes (Title, Description) | `POST /inbox/ticket_types` REQ `{name, category, description, emoji, created_at:null, archived, internal, disable_ai_assist, require_resolved_state_to_close:bool, ticket_custom_state_ids:null, system_key:null, descriptors:[]}` | `ev_1e579edc…`, `ev_4c6df318…` | `t13-11`, `t13-12` |
| T9b | Add attribute "[TEST GWT] Ma may (serial)" + tick **required to close** | Form: tab General / Conditions (khoá tới khi lưu); **Format**: Text, List, Number, Decimal Number, Boolean, Date & Time, File upload; Multiline; Name; Description; Customer options (ẩn khi type không chia sẻ); Teammate options: visible when creating · required to create · **required to close**. Bảng attribute có cột Required / Teammate options / Customer options / Conditions | `POST /conversation_attributes/descriptors` REQ `{name, data_type:"string", list_options:[], multiline, allow_multiple_values, required:true (= bắt buộc khi đóng), required_to_create, required_to_resolve:null, visible_on_create, visible_to_users, required_to_create_for_users, description_visible_to_users, is_built_in, editable, hide_from_automation/reporting/inbox_views/inbox_search, category:"conversation", ticket_type_id:"<id>", order, conditions:[], dependent_conditions:[], templatable, …}` | `ev_3a996c55…`, `ev_344f4ae4…` | `t13-13`, `t13-14` |
| T10 | Ticket states → Create ticket state → nhóm **In progress** → "[TEST GWT] Cho linh kien" / khách thấy "[TEST GWT] Dang dat linh kien" | Chọn nhóm (4 nhóm cố định) → form: Label visible internally, Label visible to your customers, **Notify customer when a ticket moves to this state** (bật sẵn). State mới **chưa gắn type nào** | `POST /inbox/ticket_custom_states` REQ `{system_state:"in_progress", admin_label, user_label, user_notifications_enabled:true}` · RES `{id, …, archived, ticket_type_ids:null}` | `ev_dc49e77f…`, `ev_f7016c02…` | `t13-15`, `t13-16` |
| T11 | WhatsApp demo → Links → Create back-office ticket → type T9 | Trước khi có type: palette "No Back-office ticket types created" + nút tạo type. Sau: form "Back-office ticket · Not shared", **Pre-filled** (AI), attribute serial (không bắt buộc khi tạo). Tạo xong: **dòng mới #161216204**; hội thoại gốc "Links 2"; trong back-office, Links ghi **"Customer conversation"** → WhatsApp *Open* | `create_linked_ticket` như T5b nhưng `user_id:<id khách>`. RES `ticket_category:"task"`, `parent:{id hội thoại gốc,…}`, `linked_conversation_ids:[gốc]`, part `55 linked_ticket_to_conversation` | `ev_593dcd0d…` | `t13-17`, `t13-18` |
| T12 | Phone demo: **Snooze** → Tomorrow; Email demo: **Close** → **Re-open**; Phone: bỏ snooze | Snooze = palette có ô gõ ("Try: 1 minute, 1 hour…") + preset Later today, Tomorrow 9:00, Monday 9:00, One week, One month, Custom. Snooze/Close xong Inbox **tự nhảy sang hội thoại kế tiếp** (bẫy: lần đầu bấm Close trúng Email thay vì Phone — đã mở lại). Hội thoại đóng có nút **Re-open**. **Merge into…**: "Select a primary conversation" → *No conversations found* | `POST …/snooze?wrap` `{snoozed_until:num (mã preset), author_timezone:str, client_assigned_uuid}`; `POST …/close?wrap` `{client_assigned_uuid, check_required_attributes:true}`; `POST …/open` `{client_assigned_uuid}`. Part `6`: `change` 2 kèm `change_context.duration{type, timezone, time}`, 3 = bỏ snooze, 1 = close, 0 = open | `ev_a5786edd…`, `ev_e3aa9439…`, `ev_bf874297…`, `ev_e95320d8…` | `t13-19`, `t13-20` |
| T13 | Back-office: → Resolved, rồi **Close** khi serial trống | Resolved **được** (không kiểm thuộc tính). Close → panel **"Required details — The following attributes are required before closing the conversation"** + nút **Close conversation (disabled)** tới khi điền serial. Không đóng (để nguyên) | `change_ticket_state` như T4 | `ev_81e49d33…`, `ev_bec36965…` | `t13-21` |
| T14 | Automation → Workflows → New workflow → **Create from scratch** | Chọn trigger theo nhóm: **Start of conversation** (visits page, clicks element, opens new conversation, sends first message, Reusable), **During conversation** (customer/teammate sends message, teammate changes conversation state, CX Score rating, team assignment change, customer/teammate unresponsive), **Internal process** (+ teammate adds a note, ticket created), **Customer facing**, **Ticket-only** (*When a ticket is created*, *If teammate changes the state of a ticket*). Chọn trigger = **tạo ngay bản nháp** (id 73965037) | (REA hết hạn mức ở bước này, payload không giữ) | `ev_d815da12…`, `ev_a98c1e40…` (không lưu) | `t13-22` |
| T14b | Builder bản nháp → đổi tên "[TEST GWT] Nhap - doi trang thai ticket" → **Save** (không Set live) | Panel trigger: chọn **loại ticket áp dụng** (Customer / Back office / Tracker), Channels, Audience, Scheduling. "Add step → View more": *Content*: Message, Collect data, Pass to reusable workflow, Show expected reply time, Collect customer reply, **Ask for conversation rating (CSAT)**, Send an app; *Paths*: Reply buttons, Buttons from Custom Objects, Fin outcome limit reached, Branches, Escalation triggered; *Actions*: Let Fin answer, Apply rules, Tag person, Set brand override, Assign, Snooze, Wait, Wait for webhook, Change priority, Data connector, Verify email with OTP, Add a note, Disable customer reply, Close, **Set ticket state**, Add summary note. Không thấy bước SLA / Convert ở trigger ticket-only | — | `ev_dbf744ae…`, `ev_2a001664…` | `t13-23` |
| T15 | Inbox **Table view** + lọc danh mục trạng thái ticket "Resolved" | "3 Resolved": back-office, tracker (User = "3 users"), customer ticket — **cả 3 Status hội thoại = Open**. Cột: User, Company, Subject/Title, Activity (sự kiện cuối), Description, Priority, Waiting since, Last activity, Next SLA, Status, Team, Assignee, Tags + Add columns; sửa tại chỗ Priority/Status/Team/Assignee. Đã trả bộ lọc về **Open** + **List view** | — | `ev_3f444fc4…`, `ev_b4cdec12…` | `t13-24`, `t13-25` |

### 13.2 Quan sát phụ (đang đoán)

- [SL] View "Messenger" tăng 1→3 sau khi tạo tracker + back-office → hai loại này có lẽ mặc định kênh Messenger.
- [?] Sau T12–T13 sidebar "Your inbox" = 1 dù header các ticket ghi Unassigned — chưa rõ hội thoại nào bị gán (có thể do bỏ snooze/re-open).
- [?] Cờ type `require_resolved_state_to_close` — chưa bật thử; tên gợi ý: bắt Resolved trước khi Close.
- [?] Phía khách (Messenger / portal / email báo trạng thái) **chưa xem được**: chưa cài Messenger, chưa có Help Center; chỉ biết `is_shared`, `admin_only`, `user_label`, `user_notifications_enabled`.

### 13.3 Bị chặn / không làm

| Việc | Lý do |
|---|---|
| Create side conversation, Reply all, Reply | Gửi tin ra ngoài — cấm |
| Merge into… | UI không có hội thoại ứng viên (mỗi user demo 1 hội thoại); không lách |
| Bật "Enable ticket state filters in the inbox" | Cài đặt workspace — không đổi |
| Set live workflow, kết nối kênh, mời teammate | Cấm |
| Giữ payload bước tạo nháp workflow | REA hết hạn mức lưu (~1 GB) → reset investigation; thao tác vẫn đã chạy |

### 13.4 Dữ liệu thử còn lại trong workspace (KHÔNG tự xoá — chủ tài khoản quyết)

| # | Loại | Tên / ID | Trạng thái | Gắn với |
|---|---|---|---|---|
| 1 | Customer ticket trên hội thoại demo Messenger (conv `215477079667520`) | "[TEST GWT] May loc nuoc ro ri - ticket thu" · #161214440 | Resolved, hội thoại Open | Tracker #161215118 |
| 2 | Tracker ticket (conv `215477080364549`) | "[TEST GWT] Loi hang loat - may A ro nuoc" · #161215118, Issue type = Other | Resolved, Open | 3 báo cáo: Email demo, WhatsApp demo, ticket #1 |
| 3 | Back-office ticket (conv `215477080507741`) | "[TEST GWT] KTV den thay loi loc - viec noi bo" · #161216204 | Resolved, Open (Close bị chặn vì serial trống) | Hội thoại gốc WhatsApp demo |
| 4 | Ticket type Back-office (`4667059`) | "[TEST GWT] Lich KTV di bao hanh" | Live (Settings → Tickets) | Thuộc tính #5 |
| 5 | Ticket attribute | "[TEST GWT] Ma may (serial)" (Text, required to close) | Live | Type #4 |
| 6 | Ticket state (nhóm In progress) | "[TEST GWT] Cho linh kien" / khách thấy "[TEST GWT] Dang dat linh kien", notify On | Live, chưa gắn type | — |
| 7 | Workflow (`73965037`) | "[TEST GWT] Nhap - doi trang thai ticket" (trigger: teammate changes ticket state) | **Draft**, chưa có bước | — |
| 8 | Liên kết trên hội thoại demo | Email + WhatsApp demo gắn tracker #2; WhatsApp demo có back-office #3 | — | — |
| 9 | Dấu vết sự kiện trên hội thoại demo | Email demo: 1 lần Close + Re-open; Phone demo: 1 lần Snooze + Unsnooze; các part `41/55` | các hội thoại demo đều Open | — |

Ghi chú dọn: type/attribute/state trong Settings thường chỉ archive được; ticket #1 chính là hội thoại demo (không xoá riêng, chỉ đổi type/đóng).

---

## 14. Áp dụng cho GWT — nên làm / chưa nên làm (đề xuất 30/11, CHƯA CHỐT)

Nguyên tắc: học HÀNH VI, không chép giao diện. Bối cảnh GWT: chat ở Pancake (FB/Zalo/Shopee), đội CSKH nhỏ, nghiệp vụ là bảo
hành/bảo trì máy (lần lỗi, KTV, linh kiện), trạng thái ticket kiểu Notion 3 nhóm Open/Done/Cancel đã chốt, kế hoạch "trường tuỳ
biến" (field_defs) + mốc dòng thời gian lần lỗi đang làm.

### 14.1 Nên áp dụng (xếp theo lợi/chi phí)

| # | Điểm hay (đã kiểm ở §13) | Áp vào GWT thế nào | Chi phí |
|---|---|---|---|
| 1 | Trạng thái có **tên nội bộ + tên khách thấy + bật báo khách** | Thêm 2 trường cho mỗi option trạng thái (bảng option đã có) | Thấp |
| 2 | Cờ theo **từng trường**: hiện khi tạo / bắt buộc khi tạo / **bắt buộc khi đóng** / khách thấy / điều kiện hiện | Gộp vào field_defs của plan trường tuỳ biến; luật "đóng phải ghi xử lý" (Task 2) thành một cờ chung thay vì viết cứng | Thấp–vừa (cùng plan) |
| 3 | Dòng thời gian = **mốc có kiểu**; sự kiện hệ thống ẩn mặc định, lọc theo nhóm | Đúng mô hình bảng "mốc" cho timeline lần lỗi: kiểu mốc khách báo / xử lý / đổi trạng thái / gán KTV / liên kết | Vừa (đã định làm) |
| 4 | **Tracker = sự cố gom nhiều ticket**, trạng thái tracker KHÔNG ép trạng thái ticket con, chỉ ghi mốc nội bộ vào từng ticket | "Sự cố hàng loạt" theo mã máy + mã lỗi: gom ticket, ghi chú một chỗ hiện ở mọi ticket, làm báo cáo chất lượng / đòi hãng | Vừa |
| 5 | **Back-office = việc nội bộ gắn ticket** (một ticket nhiều việc) | Liên kết ticket ↔ việc ở khu Việc / lịch KTV / đặt linh kiện — KHÔNG đẻ loại ticket mới | Thấp–vừa |
| 6 | Khách báo lại trong **N ngày** sau đóng → mở lại cái cũ, quá N ngày → tạo mới | Khớp "lần lỗi": báo lại trong N ngày = lần mới trên ticket cũ; tránh trùng ticket | Thấp (luật) |
| 7 | Ghi chú + tag **gắn với khách** (tách khỏi tag/ghi chú ticket) | Hồ sơ khách có ghi chú khách riêng (bảng mới, chỉ bổ sung) | Thấp–vừa |
| 8 | **Macro** = câu trả lời mẫu kèm hành động | Câu mẫu CSKH (hướng dẫn xả nước, hẹn KTV…) + hành động đổi trạng thái | Vừa |
| 9 | ⌘K có đủ thao tác ticket | Thêm lệnh ticket vào CommandPalette DS sẵn có | Thấp |

### 14.2 Chưa nên áp dụng (để sau / không làm)

| # | Điểm của Intercom | Vì sao chưa | Khi nào xét lại |
|---|---|---|---|
| 1 | **Ticket = hội thoại**, hộp thư đa kênh trong app | Chat đang sống ở Pancake; tự dựng inbox đa kênh là cả một sản phẩm. Chỉ lưu id hội thoại Pancake trên ticket | Khi có tích hợp API Pancake |
| 2 | **Hai lớp trạng thái** (ticket vs hội thoại) | GWT không sở hữu hội thoại → lớp thứ hai vô nghĩa, gây rối | Cùng mục 1 |
| 3 | **4 nhóm cố định** Submitted/In progress/Waiting/Resolved, "Won't fix" nằm trong Resolved | Đã chốt 3 nhóm Open/Done/Cancel; "Chờ khách", "Chờ linh kiện" là option trong Open; giữ Cancel riêng để báo cáo không lẫn ca huỷ vào ca xong | Không đổi |
| 4 | **Cổng khách tự xem ticket** | Khách VN dùng Zalo, không vào portal; báo trạng thái qua Zalo (ZNS) dùng "tên khách thấy" ở 14.1#1 | Khi có ZNS |
| 5 | **Reply all từ tracker** (nhắn hàng loạt) | Rủi ro nhắn nhầm nhiều khách; cần kênh gửi + duyệt | Sau ZNS + quy trình duyệt |
| 6 | **AI tự điền ticket từ chat** | Cần dữ liệu chat trong app + chi phí model | Cùng mục 1 |
| 7 | **Workflow builder tổng quát** | Quá nặng cho đội nhỏ; viết cứng 2–3 luật (giao việc, hỏi hài lòng sau khi đóng) rẻ hơn | Khi luật > 5–6 cái |
| 8 | **SLA FRT/NRT/TTC/TTR** đầy đủ | Chưa có dữ liệu chat để đo phản hồi; trước mắt chỉ cần tuổi ticket / quá hạn đóng | Khi có chat trong app |
| 9 | **Lead → User, segments, events** | Lead/bán hàng đang ở Pancake + khu Sales; CSKH lo hậu mãi | Khi gom CRM |
| 10 | Ca làm (Workforce), giới hạn tải, chế độ vắng mặt, AI là người nhận việc | Đội nhỏ, chưa cần | Khi đội > ~8 người |
| 11 | Snooze theo mã preset + múi giờ | Chưa có nhu cầu "hoãn" ticket; dùng "hẹn liên hệ lần sau" | — |
