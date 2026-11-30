# Thiết kế: trạng thái, cột tự thêm, view riêng kiểu Notion (30/11/2026)

Nghiên cứu nền: [`2026-11-30-nghien-cuu-notion-tuy-bien.md`](2026-11-30-nghien-cuu-notion-tuy-bien.md). Đã grilling 3 vòng
với CEO ngày 30/11, mọi quyết định bên dưới đều đã chốt.

## 1. Mục đích

CEO muốn ticket, và sau đó mọi bảng, tự tuỳ biến được như Notion mà không phải chờ lập trình: đổi nhãn trạng thái, thêm
trạng thái, thêm cột mới và chọn loại cho cột; sau này agent tạo được view riêng theo ý từng người. Có trạng thái theo đúng
nghiệp vụ thì cũng thấy được ticket đang kẹt ở đâu. Đo ngày 30/11: 35 ticket đang mở, 22 cái mở quá 90 ngày.

Học **hành vi** của Notion, không chép giao diện.

## 2. Quyết định đã chốt

| # | Quyết định | Nguồn |
|---|---|---|
| 1 | Trạng thái chia 3 **nhóm cố định** `Open` / `Done` / `Cancel`; option trong nhóm thêm / đổi tên / đổi màu được | CEO 28/11 |
| 2 | Lưu theo **Option A**: bảng định nghĩa trường + cột `jsonb` giá trị; xử lý đủ 7 điểm yếu (mục 6) | CEO 30/11 |
| 3 | Quyền cấu hình **theo khu, áp cho mọi bảng của khu**, không riêng ticket (mục 7) | grilling V2-Q1 |
| 4 | Làm **ticket trước**; chạy ổn rồi đẩy khuôn sang bảng khác | V1-Q3 |
| 5 | 10 loại cột đợt đầu (mục 5) | V1-Q1 |
| 6 | Bộ trạng thái theo nghiệp vụ CSKH (mục 4) | V2-Q2, Q3 |
| 7 | Chuyển nhóm = đóng / mở ticket như nút hiện nay (ghi ngày đóng, nhật ký, bot báo); đổi trong cùng nhóm chỉ ghi nhật ký | V1-Q5 |
| 8 | Đóng (nhóm Done) **bắt buộc ghi "Cách xử lý"**; huỷ thì chọn lý do = option nhóm Cancel | V3-Q1 |
| 9 | Ticket **không tự đóng**: mọi lần lỗi đã xử lý → gợi ý "đóng ticket?"; đóng ticket → hỏi đóng các lần lỗi còn mở | V3-Q2 |
| 10 | Nhãn đỏ "Nằm N ngày": "Theo dõi sau sửa" 7 ngày, trạng thái chờ khác 14 ngày; người có quyền cấu hình sửa ngưỡng; không tự chuyển | V3-Q3 |
| 11 | View mặc định của ticket là **bảng**; có sẵn view kanban "Điều phối" để chọn | V2-Q5 |
| 12 | Sửa lọc / sắp / cột trên view chung = của riêng mình ("Lưu thành view của tôi"); chỉ người có quyền cấu hình thấy "Lưu cho cả team" | V1-Q6 |
| 13 | Cột mới hiện ở view đang mở + view chung mặc định; view khác tự bật bằng "+" | V1-Q7 |
| 14 | Cột tự thêm có mặt ở Xem nhanh, chi tiết, Excel, bộ lọc (Person, Date có lọc đúng kiểu) | V1-Q8 |
| 15 | Agent lưu thẳng **view riêng** cho người nhờ; view chung phải có quyền + xác nhận; agent **không** tự tạo cột / trạng thái, chỉ đề xuất | V2-Q6 |
| 16 | Xây thẳng trên Masterdata, đi cùng đợt 2; không làm tạm trên SalesTracking | V1-Q9 |
| 17 | 35 ticket đang mở: em lập danh sách gợi ý (ticket → trạng thái + câu ghi chú làm căn cứ), CSKH duyệt từng dòng; không duyệt = "Mới tiếp nhận" | V2-Q4 |
| 18 | Cột số đếm căn trái như nhãn; chỉ số tiền căn phải (đã sửa bảng CSKH 30/11) | CEO 30/11 |

## 3. Mục tiêu, không làm, coi là hỏng

**Mục tiêu:** đổi tên option thì mọi ticket tự theo (ticket lưu `id`, không lưu chữ); cột mới dùng được ngay ở mọi chỗ
(quyết định 14); agent đi đúng RPC của màn, không có đường ghi riêng.

**Không làm đợt này:** Relation, Rollup, Formula, Button, cột AI tự điền; tên cột riêng từng người (tên cột dùng chung như
Notion); `ALTER TABLE` lúc chạy (phạm luật migration); tự đổi trạng thái theo thời gian.

**Coi là hỏng nếu:** bot / báo cáo / Sheet đang đọc `state` bị gãy; dữ liệu mất im lặng khi đổi loại cột hay ẩn option;
hai người sửa cùng lúc đè nhau.

## 4. Bộ trạng thái ticket (seed ban đầu)

Rút từ ghi chú thật của 35 ticket đang mở ngày 30/11.

| Nhóm | Option (thứ tự = cột kanban) |
|---|---|
| Open | **Mới tiếp nhận** (mặc định) · CSKH đang xử lý · Chờ kỹ thuật · Máy tại trung tâm BH · Chờ linh kiện / hãng · Chờ khách · Theo dõi sau sửa |
| Done | **Đã sửa xong** (mặc định) · Đã đổi máy · Đã hướng dẫn (không phải lỗi) |
| Cancel | **Đã huỷ** (mặc định) · Trùng ticket · Khách không phản hồi |

Ngưỡng "Nằm N ngày" là thuộc tính của option (`nguong_ngay`): Theo dõi sau sửa 7, mọi option khác của nhóm Open 14
(*gồm cả Mới tiếp nhận và CSKH đang xử lý — em tự quyết, vì ticket kẹt ở đó cũng cần lộ ra*); nhóm Done / Cancel không có.

## 5. Mô hình dữ liệu (Masterdata, đi cùng đợt 2)

Bảng mới nằm trong schema module của GWT-App. Luật Masterdata số 3 cấm thêm cột vào bảng đang có → trường mới của ticket
đi vào **bảng mở rộng 1–1**.

```
field_defs                       -- định nghĩa cột tự thêm
  id uuid pk, bang text          -- 'tickets' (sau: 'customers', ...)
  ten text, kieu text            -- 10 loại, check constraint
  cau_hinh jsonb                 -- vd number: {dang:'so'|'tien'|'phan_tram'}
  thu_tu int, an_luc timestamptz -- an_luc ≠ null = đã ẩn (không xoá cứng)
  tao_boi, tao_luc, sua_boi, sua_luc

field_options                    -- option của select / multi-select / trạng thái
  id uuid pk, field_id uuid null -- null + truong='trang_thai' = trạng thái có sẵn
  bang text, truong text
  nhom text null                 -- chỉ trạng thái: 'Open'|'Done'|'Cancel'
  nhan text, mau text            -- 10 màu theo token DS
  thu_tu int, mac_dinh bool, nguong_ngay int null, an_luc timestamptz

ticket_extras                    -- 1–1 với tickets
  ticket_id pk fk → tickets
  trang_thai_id uuid fk → field_options
  trang_thai_tu timestamptz      -- vào trạng thái hiện tại lúc nào (tính "Nằm N ngày")
  gia_tri jsonb not null default '{}'   -- { "<field_id>": giá trị }

field_audit                      -- nhật ký theo từng trường
  bang, dong_id, field_id, cu jsonb, moi jsonb, boi, luc
```

**Trạng thái:** ticket giữ `tickets.state` cho bot và báo cáo. RPC đổi trạng thái ghi **trong cùng một giao dịch**:
`trang_thai_id`, `trang_thai_tu = now()`, `state` = nhóm của option; chuyển nhóm thì chạy đủ việc đóng / mở hiện có.

**"Cách xử lý" khi đóng (quyết định 8):** không thêm cột mới. Hộp đóng ticket ghi vào ô **xử lý của lần lỗi** (bảng lần lỗi
gộp của đợt 1), cho mọi lần còn trống; RPC từ chối vào nhóm Done nếu còn lần lỗi chưa có xử lý. *Em tự quyết: một chỗ sự
thật, báo cáo lỗi đọc được theo từng lần.*

**Loại cột đợt đầu:** Text · Number · Select · Multi-select · Date · Person · Checkbox · URL · Phone · Email.

**View:** `bang_view` thêm `bo_cuc` (bảng | kanban), `nhom_theo` (id trường), `an_nhom[]`, `thu_tu_nhom[]`; cột tự thêm
nằm trong `cot[]` dạng `f:<uuid>`. `chu = email` = view riêng (mặc định); `chu = 'chung'` = view cả team. Seed hai view
chung cho ticket: "Tất cả" (bảng, mặc định) và "Điều phối" (kanban theo trạng thái, chỉ nhóm Open).

## 6. Bảy điểm yếu của Option A và cách xử lý

| # | Điểm yếu | Cách xử lý |
|---|---|---|
| 1 | `jsonb` không tự ép kiểu | Chỉ ghi qua RPC `ghi_truong(bang, dong_id, field_id, gia_tri)`: kiểm theo `kieu` (số là số, Date ISO, option là id còn sống của đúng trường, Person có trong `staff`, URL/Phone/Email đúng mẫu). Trigger trên `ticket_extras` gọi cùng hàm kiểm để chặn đường ghi khác. Quyền ghi bảng chỉ `service_role`. |
| 2 | Không có khoá ngoại tới option / người | **Không xoá cứng**, chỉ đặt `an_luc`. Ô trỏ tới option đã ẩn hiện tên kèm "(đã ẩn)", không chọn mới được. Xoá thật chỉ khi đếm 0 ô đang dùng. |
| 3 | Đổi loại cột | Bước **chuyển đổi kèm xem trước** ("80 ô · 68 chuyển được · 12 không" + danh sách ô không chuyển được); bấm xác nhận mới đổi; giá trị gốc chép vào `field_audit` để lùi. Bảng chuyển: Text↔Select (tạo option từ chữ), Number→Text, Text→Number (ô parse được), Select→Multi-select; cặp khác đi qua Text. |
| 4 | Hai người sửa cùng lúc | Ghi **từng khoá** bằng `jsonb_set(gia_tri, '{<field_id>}', …)` trong một `UPDATE`; không ghi lại cả object. |
| 5 | Bot / báo cáo / Sheet không đọc được khoá uuid | View phẳng `api.tickets_mo_rong` (`security_invoker`), mỗi trường sống một cột đặt tên theo `ten`, option hiện bằng nhãn. Sinh lại khi thêm / đổi tên / ẩn trường bằng hàm có sẵn trong migration, chỉ dựng lại view. |
| 6 | Lọc / sắp theo khoảng chậm hơn | Cỡ GWT (vài nghìn ticket) không đáng kể; GIN index trên `gia_tri` cho lọc bằng / chứa; trường nào đo thấy chậm thì thêm expression index bằng migration riêng. |
| 7 | Nhật ký chỉ theo cột | RPC ghi một dòng `field_audit` cho **mỗi trường** (cũ → mới, ai, lúc nào); tab lịch sử ticket đọc bảng này. |

## 7. Quyền

- **Cấu hình bảng theo khu:** quyền `<khu>.bang.cau_hinh` (`cs.bang.cau_hinh`, `sales.bang.cau_hinh`, `kho.bang.cau_hinh`,
  …), khai trong danh mục quyền như các quyền khác. Cho phép: thêm / đổi tên / đổi màu / chuyển nhóm / ẩn option, sửa ngưỡng
  ngày, thêm / đổi tên / đổi loại / ẩn cột, "Lưu cho cả team" — trên **mọi bảng của khu đó**. Mặc định cấp trưởng khu (CSKH:
  mức TCS); admin luôn có. Người của khu này không cấu hình được bảng khu khác.
- **Điền giá trị, đổi trạng thái:** quyền sửa sẵn có của bảng (ticket: `cs.ticket.tao_sua`).
- **Agent:** chạy dưới danh tính người gọi, không hơn quyền người đó (quyết định 15).

## 8. Giao diện (ghép từ DS, không tự vẽ)

- Menu tiêu đề cột (`TieuDeCot`): Đổi tên · Đổi loại · Ẩn cột · Sửa option — chỉ người có quyền cấu hình thấy.
- Nút "+" (`ThemCot`): mục "Cột mới…" (tên + loại, 10 loại có icon Phosphor).
- Sửa trạng thái: popover 3 nhóm; mỗi option đổi tên tại chỗ, đổi màu, đặt mặc định, chuyển nhóm, ngưỡng ngày, ẩn.
- Đóng ticket (chọn option nhóm Done hoặc kéo thẻ sang cột Done): hộp hỏi "Cách xử lý" bắt buộc; còn lần lỗi đang mở → hỏi
  đóng theo.
- Ô giá trị: `inline-edit` + ô chọn có gõ tìm khi trên 10 mục (`CHUAN-FILTER`), ô ngày, ô người của DS.
- Kanban: cột = option của trường nhóm theo; ẩn / đổi thứ tự cột theo từng view; thẻ có nhãn đỏ "Nằm N ngày" khi quá ngưỡng.

## 9. Để lại cho người làm

- Màu option ánh xạ sang token DS nào; icon từng loại cột (Phosphor).
- Mẫu kiểm URL / Phone / Email (Phone dùng lại tra 9 số cuối).
- Sinh lại view phẳng gọi ngay sau RPC hay qua hàng đợi.
- Danh sách gợi ý 35 ticket (quyết định 17) làm lúc chuyển dữ liệu, file ở `data/` (có nội dung khách, không commit).
