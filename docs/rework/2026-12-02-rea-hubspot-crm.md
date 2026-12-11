# REA HubSpot CRM — học hành vi cho GWT App (02/12/2026)

> Học **hành vi + bố cục + số đo**, không chép giao diện. Nguồn: HubSpot bản Free thật đã đăng nhập (portal 248137865,
> `app-na2.hubspot.com`), Chrome riêng cổng 9333, viewport 1920×945, chỉ xem — không tạo/sửa/xoá/lưu gì.
> Dữ liệu thử: contact "Khach Thu REA 01", company example.com, deal + ticket "REA Test…", 1 note, 1 call, 1 task.
>
> **Ảnh:** `C:/Users/Duncr/AppData/Local/Temp/claude/d2fa843791a29a0f/9d5dc202-19a7-43e4-bf9a-2b7a84a1d1c8/scratchpad/hubspot/`
> (dưới đây chỉ ghi tên file, vd `(ảnh 01)` = `01-activities.png`). Ảnh ở scratchpad, không vào repo.
>
> Quy ước: **[thấy]** = đã thấy/đo trên màn thật (kèm ảnh); **[đoán]** = suy luận, chưa kiểm.

---

## 0. Khung chung (token đo được)

| Thứ | Giá trị | Nguồn |
|---|---|---|
| Font | Lexend Deca | [thấy] đo trước |
| Nền vùng nội dung | `#F0F0F0`, đệm 16 | [thấy] (ảnh 21) |
| Thẻ | nền trắng, viền 1px `#CCCCCC`, bo 16, bóng `rgba(20,20,20,.08) 0 1px 8px` | [thấy] |
| Trang danh sách | 1 thẻ trắng lớn bo 16 (`main` 1652×869, cách mép 16) | [thấy] (ảnh 21) |
| Chữ thân | 14/400 `#333`; nhãn phụ `#666` | [thấy] |
| Link/tên bản ghi | 14/600 teal `#006162` | [thấy] (ảnh 21) |
| Nút viên (pill) | cao 32, bo 9999, viền 1px `#8A8A8A`, đệm 0 16 | [thấy] (Sort by, ảnh 21) |
| Nút đang bật (Filter) | nền `#B3F0ED` | [thấy] (ảnh 21) |
| Tab view đang chọn | nền `#E6E6E6` bo 6, cao 32, đệm 1/12 | [thấy] (ảnh 21) |
| Panel trượt phải (All properties, Details) | rộng 600 (properties) / 900 (history), bóng `0 16px 32px .08`, **không phủ tối** nền | [thấy] (ảnh 11, 18) |
| Modal (Edit columns) | nền sau **làm mờ (blur)** | [thấy] (ảnh 29) |

---

## 1. Hồ sơ contact

### 1.1 Bố cục (đã đo trước, chép lại)
- 3 cột: **trái 421** · **giữa co giãn** · **phải 421** [thấy] (ảnh 00).
- Trái, thẻ đầu: avatar + tên 20/500, domain, email (nút mở ngoài + copy), hàng **5 nút hoạt động tròn** Note/Email/Call/Task/Meeting + More. Thẻ "Key information": nhãn trên (14/400 `#666`) – giá trị dưới (14/400 `#333` lh22), trường trống hiện `--` [thấy].
- Giữa: tab **Catch-up | Activities** + nút Customize. Catch-up = mục "Overview" gập được: thẻ AI "Contact insights", "Recent interactions" (2 ô Inbound/Outbound viền 1px `#ccc` bo 16 đệm 16) [thấy] (ảnh 00).
- Phải: thẻ liên kết Companies/Deals/Tickets/Payments/Attachments, mỗi thẻ có `(N)`, **+ Add**, bánh răng, gập được; mỗi bản ghi liên kết hiện 3 thuộc tính + "View all associated …" [thấy].
- Nút ◧ ở mép cột giữa/phải **thu gọn cột phải** → cột giữa giãn ra full (ảnh 62); bấm lại mở [thấy].

### 1.2 Tab Activities — dòng thời gian [thấy] (ảnh 01)
```
[All activities | Notes | Emails | Calls | Tasks | Meetings]   ← tab con, gạch chân 3px
[ô Search activities (pill 200×32)]              [Collapse all ▾]
[Activity (25/35) ▾ ×] [Activity date ▾] [Activity assigned to ▾] [Clear all]
Overdue                       ← nhóm "quá hạn" luôn ghim trên đầu
  thẻ Task quá hạn
November 2026                 ← nhóm theo THÁNG, tiêu đề 18/400
  thẻ Ticket Activity / Contact Activity / Deal Activity …
```
- **Thẻ hoạt động**: `article` trắng, viền 1px `#CCC`, bo 16, đệm 16, **không bóng**; dòng đầu = loại (14/600) + icon + giờ bên phải ("Nov 26, 2026 at 12:46 PM GMT+7"); dòng 2 = câu sự kiện có link bản ghi + "View details" [thấy].
- **Sự kiện hệ thống tự sinh vào timeline**: đổi stage ticket/deal, đổi lifecycle contact, tạo ticket → mỗi cái 1 thẻ [thấy] (ảnh 01).
- **Lọc theo loại**: chip "Activity (25/35)" mở popover lớn có ô tìm, checkbox theo 3 nhóm *Communication / Contact activity / Updates* (+ Team activity: Meetings/Notes/Tasks); số trên chip = số loại đang bật / tổng [thấy] (ảnh 02). Lọc này nhớ theo người dùng [đoán].
- **Tab con** (Notes/Calls/Tasks/Meetings) đổi ô tìm thành "Search notes…", thêm nút "Filters" và **nút tạo đúng loại bên phải** ("Create a note", "Log a call" + "Make a phone call", "Create a task", "Log a meeting" + "Schedule a meeting") [thấy] (ảnh 03, 06, 07, 08).
- **Gập/mở**: mỗi thẻ có chevron ›; mặc định gập (1–2 dòng xem trước); "Collapse all ▾" gập/mở hết [thấy] (ảnh 03→04).
- **Ghim**: có trong menu Actions của note ("Pin | History | Copy link | View all properties | Delete") [thấy menu, chưa bấm Pin] (ảnh 04/05).
- **Trạng thái rỗng** tab Meetings: hình minh hoạ + "No meetings." căn giữa, nút tạo vẫn ở trên [thấy] (ảnh 08).

### 1.3 Mở chi tiết note / call / task (mở rộng TẠI CHỖ, không sang trang) [thấy]
- **Note** mở ra: nội dung đầy đủ + "Add comment" (bình luận trên note) + "**2 associations ▾**" bên phải + "Actions •" cạnh giờ (ảnh 04).
- **Associations popover**: trái = danh sách loại đối tượng kèm số (Selected 2, Carts 0, Companies 1, Contacts 1, …), phải = ô tìm + checkbox bản ghi đang gắn → 1 hoạt động gắn nhiều bản ghi cùng lúc (ảnh 05).
- **Call** mở ra: mô tả + lưới 4 trường sửa được tại chỗ *Contacted ▾ / Call outcome / Call direction / Activity date* + comment + associations (ảnh 06).
- **Task** mở ra: Due date (ô ngày + ô giờ), Reminder ▾, Set to repeat; hàng *Task stage (pill "Not Started" ▾) / Task Type / Priority (chấm đỏ High) / Queue ▾ / Assigned to*; Task Notes "Add description"; vòng tròn ✓ trước tiêu đề để hoàn thành (ảnh 07).

### 1.4 Sửa tại chỗ 1 thuộc tính [thấy] (ảnh 09)
- Bấm vào vùng giá trị (City `--`) → thành `textarea` cùng chỗ (331×30, bo 6, **không viền, chỉ hiện gạch chân xanh** dưới hàng); không có nút Save/Cancel hiện ngay. Esc → huỷ, không lưu (đã kiểm: không còn ô focus, không có thanh Save).
- Hover thẻ → hiện **tay nắm kéo ⋮⋮** bên trái tiêu đề thẻ (đổi thứ tự thẻ) (ảnh 09/12).
- Mỗi hàng thuộc tính khi hover có nút ẩn: "View property history", "Copy value", "More actions" [thấy trong DOM, ảnh 00 danh sách nút].
- Cách lưu sau khi gõ (Enter/blur/thanh Save) **chưa kiểm** (không gõ để khỏi sửa dữ liệu).

### 1.5 "View all properties" [thấy] (ảnh 11)
- Panel phải 600px: tiêu đề "<tên> - All Properties", ô **Search property**, "Manage properties ↗", checkbox **Hide blank properties**; nhóm gập được kèm số — đủ 13 nhóm (đọc lại 02/12): Contact information 75 · Email information 27 · Web analytics history 22 · Contact activity 19 · Conversion information 17 · Contact Lifecycle Stage Properties 16 · Facebook Ads properties 14 · Deal information 8 · Sales properties 5 · Order Information 3 · Prospecting Agent Information 3 · Calculated Contact Information 2 · Social media information 1; mỗi trường nhãn trên – giá trị dưới, trống `--`.
- Tên bản ghi bên trái hiện bút ✎ khi panel mở (sửa tên tại chỗ) [thấy].

### 1.6 Menu Actions [thấy]
- Actions của bản ghi (ảnh 10): Unfollow · View all properties · View property history · View association history · Review associations · ✦ Summarize · Search in Google · Opt out of email · Restore activity · Merge · Clone · Delete · Export contact data — chia nhóm bằng vạch.
- Actions của thẻ Key information (ảnh 12): Customize properties · View all properties · View property history · (khoá) Enrich record · Fill smart properties.

### 1.7 Customize (chỉ xem) [thấy] (ảnh 13, 14, 15)
- Customize → Settings › Objects › Contacts › **Record Customization**: bảng "view" (Default view, gán cho team/user; "Create team view" bị khoá ở Free).
- Trình sửa bố cục (ảnh 14): thanh đen trên (Exit · undo/redo · "Contact record page | Default view" · Save · Save and exit); 3 cột y như trang thật nhưng mỗi thẻ là hộp "Tên thẻ / loại (default)" có ⋮⋮ kéo, ✎, ⋯; cột giữa: tab (Catch-up ▾ | Activities | + | ⇄), **mục (section) gập được chứa thẻ** (Overview: Contact insights, Recent interactions; Health: Sentiment, Challenges, Positive feedback), nút + chèn thẻ giữa các thẻ.
- Tab Settings (ảnh 15): "User customization — cho phép người dùng tự sắp lại thẻ ở Left sidebar / Right sidebar (ON/ON)"; thẻ mới admin thêm vẫn hiện dù user đã tự sắp.
- Thoát bằng Exit, không đổi gì → không hỏi lưu.

---

## 2. Company / Deal / Ticket — khác contact chỗ nào

| | Contact | Company (ảnh 20) | Deal (ảnh 19) | Ticket (ảnh 16) |
|---|---|---|---|---|
| Đầu thẻ trái | tên + email | tên (`--` nếu trống) + domain | tên 22/500 + Amount, Close Date, **Pipeline (chip xám)**, **Deal Stage (pill màu ▾)** | tên 22/500 + Create date, **Pipeline**, **Ticket status (pill màu ▾)** |
| Thẻ thuộc tính | Key information | Key information | About this deal | About this ticket: Ticket description, owner, create date, **Last customer reply date**, Priority (chấm màu) |
| Tab giữa | Catch-up \| Activities | Catch-up \| Activities | Catch-up (Record summary AI) \| Activities | **chỉ Activities** |
| Cột phải | Companies/Deals/Tickets/Payments/Attachments | Contacts/Deals/Tickets… | Contacts/Companies/Tickets/Payments | Contacts/Companies/Deals/Attachments |
| Timeline | hoạt động của chính nó | **gộp hoạt động của contact liên kết** (note/call/task của contact hiện ở company) | | chỉ sự kiện ticket (Created, moved stage); note/call không gắn ticket thì không hiện |

Chi tiết ticket [thấy]:
- **Đổi trạng thái** = bấm pill "Waiting on us ▾" → dropdown có ô tìm + danh sách stage mỗi cái là pill màu riêng: New (xanh `#016DE1`), Waiting on contact (vàng `#F7C03E`), Waiting on us (đỏ cam `#C93700`), Closed (xám) (ảnh 17). Chưa chọn (không đổi dữ liệu).
- Thẻ ticket ở cột phải của contact hiện **"Open 6 days"** (tuổi ticket), owner, status pill có ▾ đổi ngay tại thẻ (ảnh 01).
- "View details" trên sự kiện đổi stage → panel phải 900px **lịch sử thuộc tính** "Ticket status": bảng *Changed To (pill) | Date | Source (CRM UI by AI GWT)*, lọc Source/Date, nói có thể **khôi phục giá trị cũ** (ảnh 18).
- **Không có** thanh pipeline dạng mũi tên, **không thấy SLA/đồng hồ** trên ticket Free [thấy: không có]; SLA nằm ở Help desk/Conversations (ảnh 58 tab Automate ghi "SLAs… Go to conversations") — Free không có.
- Thẻ liên kết rỗng: hình minh hoạ + 1 câu giải thích ("Track the revenue opportunities associated with this record.") [thấy] (ảnh 16, 19).
- Deal stage cũng là pill màu ▾ (Closed Won xanh lá) [thấy] (ảnh 19).

---

## 3. Danh sách (Contacts / Companies / Deals / Tickets)

### 3.1 Bố cục bảng [thấy] (ảnh 21)
```
Contacts ▾                                    [⋮] [⑂] [Add contacts ▾]
[All contacts] My contacts  Unassigned contacts  +        ← tab view
[Search ( / )] [Filter] [Sort by]              [board|table] [⚙] [^]
Contact owner ▾  Create date ▾  Last activity date ▾  Lead status ▾  (+) (✎)  Advanced filters
☐ | Name | Email | Phone | Contact owner | Primary company | Last Activity Date | … | +
…hàng 40px…
[3 contacts]                                   [⟳] [Export] [Clone]
```
- Hàng cao **40**, td đệm 2/24, kẻ dưới 1px `#CCC`, tiêu đề cột 14/400 `#666` nền trắng [thấy đo].
- Tên = link teal 14/600, có avatar chữ tắt/logo; email/website có icon ↗ mở ngoài [thấy].
- "Search ( / )" → phím tắt `/` focus ô tìm [thấy nhãn; chưa bấm thử phím].
- Ô **Filter** bật/tắt hàng lọc nhanh (đang bật = nền `#B3F0ED`) [thấy]. Tasks: "Filter (2)" có số bộ lọc [thấy] (ảnh 43).
- Đếm bản ghi ở **chân trang trái** ("3 contacts"), chân phải Refresh/Export/Clone [thấy].
- Cột cuối "+" = thêm cột nhanh [thấy].

### 3.2 Hành vi [thấy]
- **Hover hàng**: nền `#E6E6E6`; tên bị cắt → tooltip tên đầy đủ; hiện nút **Preview** (◧) cạnh tên (ảnh 22).
- **Preview**: panel 420px bên phải **đẩy bảng hẹp lại** (không phủ): avatar, tên, email, 5 nút hoạt động, Key information, Recent activities (tìm, Add activities, Collapse all), nút dính đáy **"View record"** (ảnh 23).
- Bấm 1 ô → ô được **chọn kiểu bảng tính** (viền ô + nút copy nổi) (ảnh 23).
- Chevron › đầu hàng = "Expand inline associations" → popover "Show associated object" (tìm + danh sách loại) để bung bản ghi liên kết ngay dưới hàng (ảnh 24; chưa chọn loại).
- **Chọn nhiều**: tick 1 hàng → **thanh hành động chèn vào giữa hàng lọc và bảng** (đẩy bảng xuống ~52px, không nổi): "1 contact selected · Assign · Edit · Delete · Review Associations · Create tasks · Enroll in sequence · Check enrichment coverage · More ▾ · ×"; checkbox đầu cột thành trạng thái "−" (ảnh 25). Tasks có thêm **"Start 1 task"**, Mark as completed/incomplete, Change queue (ảnh 44).
- **Tiêu đề cột** hover: nền xám + icon sort ⇅ + ⋮ → menu *Sort ascending / Sort descending / Filter by this column / Set up smart property / Freeze column / Add column / Remove column* (ảnh 35, 36).
- **Sort by** popover: chọn thuộc tính + nút đôi **"Most recent | Oldest"** cho ngày (không dùng chữ asc/desc) (ảnh 33).
- **Lọc nhanh** (vd Contact owner): "is any of ▾" + multi-select có tìm, mục động **"Me"** ("áp theo người đang xem"), "All deactivated and removed owners" (ảnh 32).
- **Advanced filters**: panel phải "All filters" — khối *Association: Filter by associated object [+ Add filter]* **AND** *Advanced filters [+ Add filter]*; Add filter → popover tìm thuộc tính, lọc theo kiểu trường, nhóm theo nhóm thuộc tính (ảnh 30, 31).
- **View settings** (⚙): panel phải: Name, View type (Table/Board), Table settings ›, Data: Filters › / Sort by ›, Sharing: Copy link / Manage sharing / Export (Ctrl+Shift+X), Actions: Save changes (Ctrl+S) / Reset to last save / Clone to new view / Delete view (ảnh 26).
- **Table settings ›**: "For this view: Edit columns (Ctrl+Shift+L)" + "Across all views: Pagination ›, Row height ›, Zebra striping" (ảnh 27, 28).
- **Edit columns** (modal): trái = tìm + danh sách thuộc tính tick (có nhóm ASSOCIATIONS "Contact → Companies"…), phải = "SELECTED COLUMNS (7)" kéo ⋮⋮ sắp xếp, × bỏ; cột Name khoá; **Frozen columns [0 ▾]**; Apply/Cancel/Remove all; link "Create a property" (ảnh 29).
- **+ view** (tab +): "Create new view: Table | Board" + "Add existing view ›" + "All views ↗" (ảnh 34).
- **Rỗng do lọc/tìm**: ẩn cả tiêu đề cột, hình minh hoạ + "No Contacts match the current filters." + 1 câu phụ, chân "0 contacts" (ảnh 37).
- Phân trang: không thấy với 3 bản ghi; Tasks queue có "‹ 1 › · 50 per page ▾" (ảnh 46). Pagination là cài đặt "across all views" (ảnh 27).

### 3.3 Board (kanban pipeline) [thấy] (ảnh 38–42)
- Cột rộng **280**, nền `#F0F0F0` bo 16, đầu cột = **pill màu stage + số**; thẻ 264 rộng, trắng viền `#CCC` bo 16 bóng nhẹ (đo) [thấy].
- Thẻ ticket: tên link, "Open for 6 days", ngày tạo, mã, owner, mô tả, priority; đáy thẻ: nút note / task + ô **"— | No upcoming"** (việc kế tiếp) viền vàng (ảnh 38).
- Hover thẻ: viền đậm + nút ⋮ (Preview · Open in new tab · Delete); **"+ Ticket" hiện ở đáy cột** để thêm nhanh vào đúng stage (ảnh 39, 40).
- Chọn pipeline ở dropdown "Support Pipeline ▾" cạnh nút đổi Board/Table [thấy].
- **Board settings: "Group board by" = Pipeline stage** (chọn thuộc tính khác để nhóm cột) (ảnh 41).
- Deals board: chân mỗi cột **tổng tiền + tiền có trọng số (% xác suất stage)** ("$2.5M | Total amount / $1.5M (60%) | Weighted amount"); cột Closed Won "Won (100%)"; cuộn ngang khi nhiều stage (ảnh 42).
- Kéo thẻ đổi stage: **chưa thử** (sẽ đổi dữ liệu).

---

## 4. Tasks · Help desk · Home

- **Tasks** (ảnh 43): danh sách + tab view sẵn **All tasks / Due today / Overdue / Upcoming**; chip lọc đang áp có "×" ("Assigned to (1) ×", "Advanced filters ×", "Clear all"); cột Task Title (vòng ✓ hoàn thành ngay trong hàng), Task stage pill, Task → Contacts, Task → Companies, Last contacted, Last engagement [thấy].
- **Chế độ làm lần lượt (queue)**: chọn task → "Start 1 task" → mở **trang bản ghi liên kết** (contact) với thanh trên: "‹ Tasks | tên task | Task 1/1 ‹ › | Reschedule | ✓ Complete | ×"; nút ◧ mở **danh sách task bên trái** ("0 of 1 completed or rescheduled" + thanh tiến độ, từng task kèm contact | company | priority) (ảnh 45, 46). Thoát bằng × về bản ghi. Không bấm Complete.
- **Help desk**: bản Free **không có** — "You don't have access to help desk… requires Sales Access or Service Access" (ảnh 47).
- **Home**: bản này chỉ hiện màn chào "Start growing your pipeline" đòi **Connect Google** → dashboard thật **chưa xem được** (ảnh 48).

## 5. Settings (chỉ xem)

- **Properties** (ảnh 52): chọn object ("Ticket properties"); tab *Properties (73) | Conditional logic | Groups | Archived (0)*; lọc *All groups / All field types / All users / All properties*; bảng *Name (+ kiểu trường dòng 2) | Group | Created by | **Used In** | **Fill Rate %*** [thấy].
- Kiểu trường (lọc, ảnh 53) [thấy]: *Text input*: Single-line, Multi-line, Phone number · *Choosing options*: Single checkbox, Multiple checkboxes, Date picker, Date and time picker, Dropdown select, Radio select · *Values*: Number · *Other*: Property sync, File, HubSpot user, Rich text, URL, Email. Ngoài ra thấy loại **Calculation** và **Rollup** trên trường hệ thống (ảnh 52).
- **Groups** (ảnh 54): nhóm thuộc tính + số trường (Ticket information 45, Ticket activity 26…), "Create group".
- **Create property** (ảnh 55): panel phải chỉ 2 trường bắt buộc **Property label + Field type**, "Add property description", "Require unique values (0 of 10)", "Edit more options"; Cancel [thấy, đã Cancel].
- **Objects › Tickets** (ảnh 56): tab *Setup | Pipelines | Record Customization | Preview Customization | Index Customization*. Setup: link quản lý thuộc tính/associations, "Customize the 'Create Ticket' form", tự động "Associate Ticket to a Contact's Primary Company" (bật).
- **Pipelines** (ảnh 57, 58): chọn **kiểu hiển thị màu stage**: Text (no color) / Text with colored dot / **Text in colored badge**; bảng pipeline (Free chỉ 1 — "Create pipeline" bị tắt). Stage ticket: *Status name | description | Color | **Open or closed ▾** | Used in | Conditional logic rules (Add rule) | Status ID*, kéo ⋮⋮ sắp thứ tự. Tab Automate: "Set the close date to today when moving ticket to closed status" (ON), SLA → Conversations.
- Stage deal (ảnh 59): giống nhưng cột **Probability** (20/40/60…%) thay Open/closed.
- **Preview Customization**: cấu hình riêng nội dung panel Preview (view mặc định/team) [thấy chữ]; **Index Customization**: cấu hình tab view mặc định trang danh sách cho user mới [thấy chữ].
- "Conditional logic rules" của stage = bắt nhập trường khi chuyển stage [đoán — chưa mở Add rule].

## 6. Điều hướng chung

- **Thanh trái** 236px nền tối: Home · Contacts · Companies · Deals · Tasks · Segments · nhóm gập (Marketing, Sales, Platform) · More › · nút Upgrade; mục đang ở có nền xám bo tròn và nút ⋮ khi hover (ảnh 43); đáy có ✎ (Manage navigation – tự sắp menu) và ◧ thu gọn [thấy].
- **Tìm toàn cục** (ảnh 49a, 49): bấm ô "Find in HubSpot" → bảng 612px thả xuống; rỗng = "Start typing to find what you need."; chip lọc loại *Companies / Contacts / Deals / ⚙*; gõ "Khach" → kết quả trộn **contact, deal, call, note** (tìm cả nội dung ghi chú), phần khớp **in đậm**, dòng phụ "Loại • liên quan • ngày"; dòng cuối "See more results for 'Khach'"; chân có gợi ý phím **↑↓ Select · ↵ Open · / Commands**; nút "Ask Breeze Assistant"; nút ◧ xem trước. Esc đóng [thấy].
- **Create new (+)**: menu tối ngắn Contact / Company / Deal / Ticket / Task (ảnh 50).
- **Thông báo** (chuông): panel phải 476px, tab *Unread (1) / All / Trash*, Select all, Type: All ▾, mục "1 task(s) are now overdue" + thời gian "14h" (ảnh 51).
- Popup gợi ý/upsell xuất hiện tự động ở góc phải dưới (Pro tip, Install sales extension) — đã đóng [thấy] (ảnh 00, 45).

---

## Nên học cho GWT App (≤10)

1. **Dòng thời gian nhóm theo tháng + nhóm "Quá hạn" ghim đầu + thẻ gập mặc định, "Gập tất cả"** → tab Lịch sử/Hoạt động trong **hồ sơ khách** và **chi tiết ticket**.
2. **Sự kiện hệ thống tự ghi vào timeline** (đổi trạng thái ticket, đổi giai đoạn khách, tạo ticket) kèm "Xem chi tiết" = lịch sử thuộc tính (cũ→mới, ai, nguồn) → **tab Ticket** và hồ sơ khách; thay việc phải đọc log riêng.
3. **Tab con theo loại hoạt động, mỗi tab có nút tạo đúng loại ở góc phải** (Ghi chú → "Tạo ghi chú", Cuộc gọi → "Ghi cuộc gọi") → hồ sơ khách.
4. **Ticket/máy ở cột phải hồ sơ khách là thẻ tóm tắt có pill trạng thái đổi ngay tại chỗ + tuổi ("Mở 6 ngày")** → thẻ máy/ticket trong **hồ sơ khách** (đi cùng hướng "một trang KH đủ tab").
5. **Hoạt động mở rộng tại chỗ có trường sửa nhanh (kết quả cuộc gọi, hạn, ưu tiên, người nhận) + "N liên kết" (1 ghi chú gắn khách + máy + ticket cùng lúc)** → ghi chú/cuộc gọi CSKH gắn nhiều đối tượng.
6. **Danh sách: hover hàng hiện nút Xem nhanh; panel 420 đẩy bảng (không phủ) có nút dính đáy "Mở hồ sơ"** → **danh sách khách/ticket** (đối chiếu với Xem nhanh kiểu Notion đang có).
7. **Chọn nhiều → thanh hành động chèn ngay trên bảng (không nổi), đếm "N đã chọn" + ×** và với Việc có **"Bắt đầu N việc"** → chế độ làm lần lượt: mở hồ sơ liên quan + thanh trên "Việc 1/N ‹ › Dời lịch · Hoàn thành" → **khu Việc**.
8. **Lọc nhanh dạng chip có số + "×" + "Xoá hết"; người phụ trách có mục động "Tôi"; sort ngày bằng "Mới nhất | Cũ nhất"** → mọi danh sách (bổ sung `CHUAN-FILTER.md`).
9. **Kanban: đầu cột pill màu stage + số đếm, chân cột tổng, "+ Thêm" ở đáy cột, "Nhóm theo" chọn thuộc tính** → kanban ticket/Việc.
10. **Trường tuỳ biến: tạo chỉ cần Nhãn + Kiểu; có nhóm trường, "Dùng ở đâu", "Tỉ lệ có dữ liệu %"; panel "Tất cả thuộc tính" có tìm + "Ẩn trường trống"** → việc "Trường tuỳ biến kiểu Notion" + hồ sơ khách.

## Không nên học (≤5)

1. **AI chèn khắp nơi** (Contact insights, Record summary, Ask a question, Breeze) và popup upsell tự bật — nhiễu, tốn chỗ cột giữa.
2. **Menu Actions dài 13 mục trộn thao tác hiếm (Opt out email, Search in Google, Restore activity…)** — GWT giữ ngắn, chỉ việc CSKH thật.
3. **Bộ lọc loại hoạt động 35 checkbox 3 nhóm** — quá chi tiết cho CRM nội bộ; tab con theo loại là đủ.
4. **Sửa tại chỗ không viền, chỉ gạch chân, không nút Lưu/Huỷ rõ** — khó biết đang sửa và khi nào đã lưu; GWT nên có trạng thái sửa/lưu rõ ràng.
5. **Trình sửa bố cục trang hồ sơ theo team/view (layout editor)** — đắt, không cần cho ~1 bố cục; chỉ nên cho người dùng gập/sắp thẻ.

## Chưa xem được

- Home/dashboard thật (đòi Connect Google) · Help desk / inbox ticket, SLA, Conversations (Free không có) · Emails tab (không có email thử).
- Cách lưu khi sửa tại chỗ (Enter/blur?), sửa tên bản ghi — không gõ để tránh đổi dữ liệu.
- Kéo thẻ kanban đổi stage, kéo đổi thứ tự thẻ hồ sơ, kéo cột trong Edit columns — sẽ lưu thay đổi.
- Bấm Pin note, Add comment, Complete/Reschedule task, chọn stage mới trong dropdown — đều ghi dữ liệu.
- Bung "inline associations" của 1 loại trong bảng; nội dung submenu Row height/Pagination (submenu không hiện trong ảnh hover).
- Hộp "Add rule" (conditional logic) của stage; trang Data model; "Create team view" (khoá).
- Phím tắt `/` và ↑↓↵ trong tìm toàn cục chưa thử bằng bàn phím; khổ 900/390 và chế độ tối không đo (HubSpot không có dark mode trên app này — chưa kiểm).
- Danh sách Companies/Deals dạng bảng chỉ chụp nhanh (ảnh 61), chưa thao tác riêng; trang chi tiết Segments, Workflows không xem.
