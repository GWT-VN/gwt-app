# Nghiên cứu: Notion cho người dùng tuỳ biến database tới đâu (30/11/2026)

Mục đích: CEO muốn ticket (và sau này mọi bảng) có trạng thái, nhãn, cột tuỳ biến kiểu Notion, và agent tạo được view
riêng theo ý từng người. File này ghi **Notion thực sự làm gì** — hành vi, không phải giao diện (luật "học hành vi, không
chép giao diện").

**Nguồn:** (1) tài liệu chính thức Notion (link ở cuối); (2) REA (`capture_browser_scenario`, Chrome 158, profile tạm,
đã đăng nhập) thao tác thật trên một trang thử trong workspace riêng: gõ "/", tạo database, thêm property Status, mở menu
cột, Edit property, đổi tên option, mở Settings của view, mở Add view. Ký hiệu: **[REA]** = thấy tận mắt qua cây
accessibility; **[Doc]** = tài liệu chính thức.

## 1. Kết luận cho GWT App

| Notion | Ý nghĩa với app mình |
|---|---|
| Option (tag) lưu theo **id**; đổi tên → mọi trang tự theo tên mới [Doc] | Bảng option: `id` cố định + `nhan` sửa được. Dữ liệu ticket lưu `id`, không lưu chữ |
| Status = **3 nhóm cố định** (To-do / In progress / Complete), option trong nhóm thêm / đổi tên / đổi màu / xoá / **chuyển nhóm** / đặt mặc định [REA][Doc] | Đúng hướng B đã đề xuất: nhóm `Open/Done/Cancel` giữ cho bot + báo cáo; option trong nhóm ("Mới", "Chờ mình", "Chờ khách"…) do người dùng / agent quản |
| Tên cột (property), loại, danh sách option ở **tầng dữ liệu, dùng chung** mọi view [Doc] | Đổi tên cột = đổi cho cả team; không có "tên cột riêng từng người" |
| **Tầng view**: bố cục, cột hiện/ẩn, lọc, sắp, nhóm, nhóm con, tô màu theo điều kiện, ẩn/đổi thứ tự cột kanban [Doc][REA] | Đúng thứ `bang_view` đang lưu (lọc + tìm + sắp + cột) → mở rộng thêm nhóm, ẩn nhóm, bố cục |
| Lọc / sắp mặc định **chỉ của mình**, phải chọn "Save for everyone" mới áp cả team [Doc] | Agent tạo view riêng cho từng người = ghi một dòng `bang_view` của người đó |
| Tiêu đề cột kanban = **tên option** [Doc] | Muốn đổi tiêu đề cột kanban → đổi nhãn option (dùng chung), không đổi riêng từng view |

## 2. Loại property tạo được — đủ danh sách [REA, menu "Add property" → "Select type"]

Text · Number · Select · Multi-select · Status · Date · Person · Files & media · Checkbox · URL · Phone · Email ·
Relation · Rollup · Formula · Button · ID · Place · Created time · Last edited time · Created by · Last edited by
(22 loại; [Doc] liệt kê cùng bộ, tối đa 500 property / database).

Thêm hai nhóm trong cùng menu:
- **AI Autofill**: Summarize, Translate (cột do AI tự điền).
- **Skills** (tích hợp): Description, Files, Google Drive File, Figma File, GitHub Pull Requests, Zendesk Ticket.

Menu có ô "Search types…" để gõ tìm loại.

## 3. Thao tác trên một cột (menu tiêu đề cột) [REA]

Đổi tên ngay tại chỗ (ô "Property name") · đổi icon · thêm mô tả cột · Edit property · Property access (ai được sửa) ·
**Change type** (đổi loại sau khi tạo) · AI Autofill · Filter · Sort · Group · Calculate · Freeze · Hide · Wrap/Unwrap ·
"Display as …" (Status hiện dạng Select hoặc Checkbox) · Insert left / right · Duplicate · Delete.

## 4. Status — chi tiết [REA]

Edit property của Status mở danh sách theo nhóm:

```
To-do        [+ Add an option]   Not started (Default)
In progress  [+ Add an option]   In progress
Complete     [+ Add an option]   Done
```

Bấm một option → đổi tên (ô chữ, tối đa 180 ký tự), thêm mô tả, Delete, **Set as default**, **Group → chuyển sang nhóm
khác**, 10 màu (Default, Gray, Brown, Orange, Yellow, Green, Blue, Purple, Pink, Red). REA đã đổi "In progress" →
"Cho minh xu ly": option giữ nguyên vị trí trong nhóm.
Không thấy nút thêm / đổi tên **nhóm** — API cũng ghi nhóm do Notion quản [Doc].

## 5. Tầng view [REA — menu Settings của view]

Tên view · mô tả view · **Layout** · **Property visibility** (ẩn / hiện cột, có đếm) · Filter · Sort · Group ·
Conditional color · Copy link to view. Phần "Data source settings" (dùng chung): Source, Edit properties, Automations,
AI Autofill, Turn into, More settings, Manage data sources, Lock database.

Loại view thêm được (menu "Add view"): Table · Board · Gallery · List · Chart · Dashboard · Timeline · Feed · Map ·
Calendar · Form (+ "New data source").

Board [Doc]: mặc định nhóm theo Status; nhóm theo select / person / multi-select / relation được, **không** nhóm theo
formula; ẩn cột ("Hide group"), kéo đổi thứ tự cột, đếm số thẻ, tô màu cột — đều theo từng view.

## 6. Lệnh "/" (khối chèn vào trang) [REA — menu cuộn, có ô gõ để lọc]

- **Suggested:** AI Meeting Notes, HTML · Embeds.
- **Basic blocks:** Text, Heading 1–4, Bulleted list, Numbered list, To-do list, Toggle list, Page, Callout, Quote,
  Table, Divider, Link to page. (Mỗi mục kèm phím tắt markdown: `#`, `-`, `1.`, `[]`, `>`, `"`, `---`.)
- **Media:** Image, Video, Audio, Code, File, Web bookmark.
- **Database:** Table / Board / Gallery / List / Feed / Dashboard / Calendar / Timeline / Map view; biểu đồ Vertical bar,
  Horizontal bar, Line, Donut, Number; Form; Database - Inline; Database - Full page; Linked view of data source.
- **Advanced blocks:** Table of contents, Block equation, Button, Breadcrumb, Tabs, Synced block, Toggle heading 1–3,
  2 / 3 / 4 / 5 columns, AI Meeting Notes, Code - Mermaid, AI Block.
- **Inline:** Mention a person, Mention a page or data source, Date or reminder, Emoji, Inline equation.
- **Embeds:** Embed, HTML, Google Drive, Tweet, GitHub Gist, Google Maps, Figma, Abstract, Invision, Mixpanel, Framer,
  Whimsical, Miro, Sketch, Excalidraw, PDF, Loom, Typeform, CodePen, Replit, Hex, Deepnote, Slack, Trello, Pitch, OneDrive,
  Dropbox, Amplitude, Claap, Box, Linear, Lucidchart, Lucidspark, Eraser, ClickUp, Plus, Dovetail, Streak…
  (**chưa chắc đã hết** — REA cuộn bằng phím xuống tới "Streak"; menu không nhận PageDown/End).

## 7. Chưa kiểm được

- Network khi đổi tên option: lượt ghi network bị trang tải chiếm hết hạn mức 1024 request → dựa vào [Doc] cho việc option
  giữ id (API ghi rõ).
- Kanban thao tác thật (ẩn nhóm, kéo cột) — chỉ có [Doc].
- Change type giữ / mất dữ liệu thế nào — tài liệu không nói, chưa thử.
- Đuôi danh sách Embeds.

## Nguồn

- https://www.notion.com/help/database-properties
- https://www.notion.com/help/views-filters-and-sorts
- https://www.notion.com/help/boards
- https://developers.notion.com/reference/property-object
- https://developers.notion.com/reference/page-property-values
