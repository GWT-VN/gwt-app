# Nghiên cứu: màn LỊCH ĐIỀU PHỐI KTV hiện trường — các hãng làm thế nào

Ngày 16/12/2026 · chỉ đọc tài liệu công khai (help center / docs chính thức), không đăng nhập, không xem app thật.
Học **hành vi + bố cục**, không chép giao diện/màu/thương hiệu. Mỗi ý có mã nguồn `[Jx]` → bảng nguồn cuối file.

---

## (a) Tóm tắt 5 dòng

1. Màn điều phối chuẩn ngành = **timeline theo người** (KTV là hàng/cột, thời gian là trục) cho 1 ngày/tuần; lưới tháng chỉ là dạng xem tổng quan (6/8 hãng).
2. Việc chưa xếp nằm ở **panel bật/tắt cạnh lịch** (bên cạnh hoặc dưới bảng), gán bằng **kéo-thả vào ô người×thời gian**; luôn có thêm đường gán không cần kéo (dropdown, click-to-drop, nút Schedule) (6/8).
3. Khối việc ngắn **1–2 dòng**, trường hiển thị **do người dùng chọn**; chi tiết qua **hover preview → click mở panel**. Màu: phần lớn theo **trạng thái**, đã xong thì **xám/gạch**.
4. Điều hướng gần như giống nhau: **Hôm nay + ←/→ + chọn ngày**; lọc theo **người, khu vực/territory, loại việc, trạng thái**.
5. Mobile KTV: mở ra là **lịch hôm nay của chính mình** (danh sách hoặc ngày), không thấy lịch người khác. **Trạng thái rỗng: không hãng nào mô tả** trong tài liệu.

---

## (b) Từng hãng — 6 ý

### 1. Jobber (Schedule — bản "new schedule")

| # | Hành vi |
|---|---|
| 1. Dạng xem | Tháng / Tuần / Ngày + 2 panel phụ gắn kèm: **Bản đồ** và **Chưa xếp** `[J1]`. Ngày có 2 bố cục: **dọc = mỗi người 1 cột** (mặc định của ngày), **ngang = người là hàng, có hàng "Unassigned"** `[J2]`. Mặc định của cả màn: không thấy nguồn ghi. |
| 2. Việc chưa xếp | Icon "Unscheduled" mở **panel bên cạnh**; sắp theo ngày / tên khách / thủ công `[J1]`. **Kéo từ panel vào lịch để xếp, kéo ngược về panel để bỏ xếp** (ngày + tháng) `[J2][J3]`. Ở ngày: kéo sang người khác = đổi người, kéo dọc = đổi giờ, kéo mép = đổi thời lượng, **không đổi sang ngày khác được** `[J2]`. Bản đồ mở cùng lúc thì hiện cả việc chưa xếp để xếp theo vùng `[J1]`. |
| 3. Khối việc | Avatar người được giao; xong = dấu tick, xám hoặc gạch ngang; click mở popup "Edit / View details" `[J1]`. **Màu theo màu lịch của từng người**; nếu chưa đặt thì **màu theo loại** (visit / task / event / request / reminder) `[J1]`. Việc "Anytime" (có ngày, không giờ) nằm **đầu cột/ô ngày** `[J2][J3]`. |
| 4. Điều hướng + lọc | Today, ←/→ theo kỳ, bấm tháng-năm mở chọn ngày `[J1]`. Lọc: **loại**, **người** (chọn nhiều), **trạng thái** (quá hạn / xong / sắp tới, + "khách đã xác nhận") `[J1][J2]`. |
| 5. Rỗng | Không thấy nguồn. |
| 6. Mobile | App có Ngày / Danh sách / 3 ngày / Tuần / Bản đồ; mặc định thấy **lịch của mình**, có thể ghép lịch đồng đội cạnh nhau; đếm số việc xong trong ngày; đọc được offline `[J4]`. |

### 2. Housecall Pro (Schedule / Calendar)

| # | Hành vi |
|---|---|
| 1. Dạng xem | Schedule, **Dispatch**, Day, Week, Mon–Fri, Month, **View by Employee** (chọn ở dropdown góc phải) `[H1]`. Ở Dispatch và View by Employee, **"Unassigned" là cột đầu tiên** `[H1]`. Mặc định: không thấy nguồn ghi. |
| 2. Việc chưa xếp | Icon "Unscheduled" góc trên-trái, **có bong bóng đếm số**; danh sách thẻ xám, mới nhất trước (gồm cả việc khách tự đặt online) `[H1]`. **Kéo thẻ vào ô giờ** để xếp; nếu bật thông báo khách thì hỏi có báo khách không `[H1]`. |
| 3. Khối việc | Hover = xem trước. **Bánh răng chọn trường hiện trên khối**: Khách, Số job, Đội, Lịch, Khung giờ đến, Số tiền `[H1]`. **Màu theo người hoặc theo mã vùng (ZIP) cho tới khi bắt đầu làm; sau đó theo trạng thái**; Xong / Đã thu tiền = xám `[H1]`. |
| 4. Điều hướng + lọc | Lịch tháng nhỏ trong menu để nhảy ngày `[H1]`. Lọc: tìm theo tên/tag nhân viên, ô "Unassigned", tick từng người, **Areas (vùng theo ZIP, có màu)**; bản đồ lọc tuyến theo người `[H1]`. Today/←→: không thấy trong nguồn. |
| 5. Rỗng | Không thấy nguồn. |
| 6. Mobile | KTV **chỉ dùng app**, mặc định **List view** (chỉ việc của mình); Android thêm 1 ngày / 3 ngày, iPhone thêm Day + dải 2 tuần ở đầu; **không xem được lịch người khác** `[H2]`. |

### 3. ServiceTitan (Daily / Weekly Dispatch Board)

| # | Hành vi |
|---|---|
| 1. Dạng xem | Tab **Day / Week**; board mặc định theo "Preferred board view", **tài liệu khuyên dùng Daily** `[S1]`. Daily có **ngang (KTV = hàng)** và **dọc (KTV = cột)** `[S1]`. Bản đồ là công cụ riêng; chỉ việc có địa chỉ đã xác thực mới lên bản đồ `[S1]`. |
| 2. Việc chưa xếp | **Jobs Tray nằm DƯỚI board**, dạng bảng, tab mặc định **Unassigned**; tab khác: Alert, Scheduled, Confirmed, Dispatched, Working, Hold, Canceled, Future… `[S2]`. Thêm **Holding Area** (dạng thẻ, nhóm theo vùng/loại) `[S1][S2]`. Gán 3 cách: **kéo vào KTV trên board**, **chọn KTV ở cột "Assign Technicians"**, hoặc **Click-to-drop** (bấm việc rồi bấm ô đích) `[S2]`. Việc đang làm/đã xong không đổi người được `[S1]`. |
| 3. Khối việc | **Trường chọn trong "Job Bubble"**: tên khách, địa chỉ, loại việc, khung giờ đến, số job, tag, đơn vị; hiển thị **1 hoặc 2 dòng** `[S1]`. **Màu theo trạng thái** (đã lên lịch / đã xác nhận / đang làm / đã điều / tạm dừng / xong-xám); **viền đỏ = cảnh báo**; icon "nhiều KTV" `[S1]`. Hover = pop-up, click = flyout chi tiết `[S1]`. Vùng ngoài ca của KTV tô xám `[S1]`. |
| 4. Điều hướng + lọc | **Today, Back/Forward (1 ngày), Calendar chọn ngày**; ô tìm thu board về 1 KTV; nút Refresh `[S1]`. Lọc: đơn vị kinh doanh, đội, kỹ năng, KTV, loại ca; bật "chỉ KTV có ca", ẩn KTV nghỉ phép (KTV đã có việc luôn hiện) `[S1]`. Holding Area lọc thêm **Zone, Job Type** `[S2]`. |
| 5. Rỗng | Không có màn rỗng riêng; FAQ chỉ liệt kê cách kiểm khi "không thấy việc" (đã gán chưa, đúng ngày chưa, **xoá bộ lọc**) `[S1]`. |
| 6. Mobile | App mở ra Home = **lịch hôm nay + việc đang làm** `[S4]`; Calendar **mặc định Day** (khối màu trên trục giờ, khoảng trống = rảnh, tự cuộn tới giờ hiện tại), có Month (chấm báo ngày có việc → bấm mở ngày); cache ±7 ngày offline `[S3]`. |

### 4. Salesforce Field Service (Dispatcher Console / Scheduling Console)

> help.salesforce.com tải bằng JS, công cụ đọc không lấy được nội dung → dùng **Trailhead** (tài liệu đào tạo chính thức của Salesforce).

| # | Hành vi |
|---|---|
| 1. Dạng xem | **Danh sách lịch hẹn + Gantt** (chiếm phần lớn trang) + **Bản đồ** (có lớp giao thông) `[SF1]`. Gantt: **thợ là hàng, nhóm theo territory**, hiện cả vắng mặt, nghỉ, thời gian di chuyển, crew; có thanh KPI phía trên `[SF1]`. **Mặc định hiện hôm nay**; xem theo giờ hoặc nhiều ngày `[SF2]`. |
| 2. Việc chưa xếp | Danh sách lịch hẹn có bộ lọc dựng sẵn **"Unscheduled"** (= chưa có người), cùng In Jeopardy, Rule Violation… `[SF3]`. Cách xếp chính: chọn → **Schedule** (hệ thống tự chọn thợ hợp kỹ năng/rảnh) hoặc **Find Candidates** (gợi ý khe giờ + thời gian di chuyển) `[SF4][SF5][SF3]`. Kéo thả tay được nhưng **có thể vi phạm luật lập lịch → hiện tam giác vàng** `[SF4][SF6]`. |
| 3. Khối việc | Hover = popover chi tiết + thanh thao tác nhanh (đổi trạng thái, sửa, bỏ xếp, tìm ứng viên, xem bản đồ) `[SF6]`. **Màu theo "palette" do người dùng định nghĩa trên một trường** (vd hạn chót) `[SF2]`. Tam giác vàng = vi phạm luật `[SF6]`. |
| 4. Điều hướng + lọc | Gantt: **mũi tên + lịch chọn ngày** `[SF1][SF2]`. Lọc: chính sách lập lịch, **territory**, loại lịch hẹn hiển thị; Gantt lọc thợ theo **kỹ năng / loại nguồn lực**, giờ hiển thị `[SF1]`. |
| 5. Rỗng | Không thấy nguồn. |
| 6. Mobile | App mở ra **lịch hôm nay**; có Calendar xem ngày khác, List, Map có chỉ đường `[SF7]`. |

### 5. Odoo (Field Service + Planning)

| # | Hành vi |
|---|---|
| 1. Dạng xem | Planning hiển thị bằng **Gantt**; người dùng mở ra thấy **lịch của chính mình**, admin xem theo người / vai trò / dự án / đơn bán `[O1]`. Field Service: Gantt "theo User, Project hoặc Worksheet" `[O3]` (tài liệu bản 13); **Map** trong My Tasks, mặc định việc hôm nay `[O2]`. Thang ngày/tuần/tháng: chưa đọc được nguồn. |
| 2. Việc chưa xếp | Ca không có người = **"open shift"** `[O1]`; việc FSM không người **vẫn hiện trên Gantt**, gán bằng **kéo sang người** `[O3]`. Có "Auto Plan" tự gán theo vai trò `[O1]`. Panel backlog riêng: không thấy trong nguồn chính thức. |
| 3. Khối việc | Kéo-thả, kéo giãn, tách, nhân bản ngay trên Gantt `[O1]`. **Màu đặc = đã công bố, sọc chéo = chưa công bố, nền xám = nghỉ phép**, thanh tiến độ khi đang chấm công `[O1]`; ngày ngoài lịch làm việc tô xám `[O3]`. |
| 4. Điều hướng + lọc | Bản đồ: bỏ bộ lọc "Today" để thấy tất cả, sắp theo ngày `[O2]`. Today/←→: chưa đọc được nguồn. |
| 5. Rỗng | Không thấy nguồn. |
| 6. Mobile | My Tasks ▸ Map: việc hôm nay, **thứ tự theo giờ dự kiến tạo lộ trình**, mở Google Maps chỉ đường từ vị trí hiện tại `[O2]`. |

### 6. Zoho FSM (Dispatch Console)

| # | Hành vi |
|---|---|
| 1. Dạng xem | 4 tab: **Gantt** (thợ/crew là hàng, giờ ngang; Day/Week), **Grid** (người × ngày; Day / 4 ngày / Week), **Map** (vị trí GPS thợ), **Calendar** (Month/Week/Day/List) `[Z1][Z2][Z3]`. Mặc định: không thấy nguồn ghi. |
| 2. Việc chưa xếp | **Panel trái** = danh sách work order (mặc định) hoặc lịch hẹn, thu gọn được, có view tuỳ chỉnh `[Z1][Z2]`. **Kéo work order vào đúng khe người×giờ trên Gantt → hiện form xác nhận "Create Appointment" → Schedule / Schedule and Dispatch** `[Z2][Z4]`. Grid: **bấm ô ngày → chọn work order** trong form `[Z3]`. |
| 3. Khối việc | Icon loại việc góc phải; hover popup, click mở chi tiết; **nền xám + góc cam = ngoài territory đang chọn** `[Z2][Z3]`. Grid giới hạn số mục/ngày, còn lại "More…" `[Z3]`. Màu theo trạng thái: không thấy nguồn. |
| 4. Điều hướng + lọc | Bộ chọn khoảng thời gian (Day/Week), refresh `[Z2]`. Lọc danh sách thợ, theo **kỹ năng / territory** `[Z4]`; tuỳ chọn chỉ ngày làm việc / giờ làm việc, chỉ lịch còn hiệu lực `[Z2][Z3]`. |
| 5. Rỗng | Không thấy nguồn. |
| 6. Mobile | Mặc định danh sách lịch hẹn **ngày hiện tại**; icon lịch mở **dải ngày cuộn ngang** để chọn ngày `[Z5]`. |

### 7. Google Calendar (tham chiếu lịch chung, không phải FSM)

| # | Hành vi |
|---|---|
| 1. Dạng xem | Day / Week / Month / Year / Schedule / 4 days; **dạng chọn lần cuối thành mặc định** `[G1]`. "Side-by-side" (nhiều lịch người/phòng cạnh nhau) **chỉ ở Day view** `[G1]`. |
| 2. Việc chưa xếp | Không có panel backlog cho sự kiện. Không tìm thấy nguồn mô tả. |
| 3. Khối | Không đọc nguồn riêng cho nội dung khối. |
| 4. Điều hướng | **Today góc trái, mũi tên trước/sau, lịch tháng nhỏ chọn ngày** `[G1]`. |
| 5. Rỗng | Không thấy nguồn. |
| 6. Mobile | Mở ra là **danh sách sự kiện sắp tới**; đổi view qua menu; nút "Jump to today" `[G2]`. |

### 8. Notion Calendar (tham chiếu lịch chung)

| # | Hành vi |
|---|---|
| 1. Dạng xem | Tuần / tháng; **chỉnh số ngày hiển thị bằng nút ±**; ẩn cuối tuần `[N1][N2]`. Mặc định: không thấy nguồn. |
| 2. Việc chưa xếp | Database Notion mở thành **panel danh sách**; lọc Date để thấy **mục chưa có ngày**, **kéo vào lưới để xếp** `[N3]`. |
| 3. Khối | Mục không giờ = "All-day" ở đầu cột; có giờ = chiếm khung giờ `[N1]`. Màu theo view database `[N3]`. Click mở panel phải để sửa tiêu đề/ngày/giờ `[N3]`. |
| 4. Điều hướng + lọc | **T = hôm nay** (hoặc nút Today), J/K = kỳ sau/trước, phím mũi tên `[N1]`. Lọc theo Status, Date `[N3]`. |
| 5. Rỗng | Không thấy nguồn. |
| 6. Mobile | Chọn 1 / 2 / 3 ngày ở sidebar trái `[N2]`. |

---

## (c) Mẫu chung của ngành

| # | Hành vi | Số hãng / 8 | Hãng · nguồn |
|---|---|---|---|
| **P1** | Dạng điều phối chính = **timeline theo người** (người là hàng hoặc cột) | 6 | Jobber [J2] · HCP [H1] · ServiceTitan [S1] · Salesforce [SF1] · Odoo [O1][O3] · Zoho [Z2][Z3] |
| **P2** | Có thêm **lưới tháng** làm dạng tổng quan | 5 | Jobber [J3] · HCP [H1] · Zoho [Z1] · Google [G1] · Notion [N1] |
| **P3** | **Panel việc chưa xếp** cạnh/dưới lịch, bật-tắt được | 6 | Jobber [J1] · HCP (có đếm) [H1] · ServiceTitan (dưới board, tab Unassigned mặc định) [S2] · Salesforce (bộ lọc Unscheduled) [SF3] · Zoho (panel trái) [Z1] · Notion [N3] |
| **P4** | **Kéo từ panel vào ô người×thời gian** để xếp | 6 | Jobber [J2] · HCP [H1] · ServiceTitan [S2] · Zoho (+form xác nhận) [Z2] · Odoo [O3] · Notion [N3] |
| **P5** | Có **đường gán không cần kéo** (dropdown, click-to-drop, nút Schedule, bấm ô → form) | 4 | ServiceTitan [S2] · Salesforce [SF4][SF5] · Zoho [Z3] · Jobber (bulk "Reschedule & reassign") [J1] |
| **P6** | **Kéo ngược về panel = bỏ xếp** | 1 | Jobber [J2][J3] |
| **P7** | Hàng/cột **"Chưa giao"** nằm ngay trên lưới | 2 | HCP (cột đầu) [H1] · Jobber (hàng, bố cục ngang) [J2] |
| **P8** | Khối **1–2 dòng, trường do người dùng chọn** | 3 | HCP [H1] · ServiceTitan [S1] · Notion (database) [N4] |
| **P9** | **Hover = xem trước, click = panel/flyout chi tiết** | 5 | HCP [H1] · ServiceTitan [S1] · Salesforce [SF6] · Zoho [Z2] · Jobber (popup) [J1] |
| **P10** | **Màu theo trạng thái** (toàn phần hoặc sau khi bắt đầu) | 3 (+2 tuỳ biến) | ServiceTitan [S1] · HCP [H1] · Odoo (công bố/chưa) [O1]; Salesforce palette theo trường [SF2]; Jobber theo người/loại [J1] |
| **P11** | **Việc xong = xám / gạch** | 3 | Jobber [J1] · HCP [H1] · ServiceTitan [S1] |
| **P12** | Đánh dấu **cảnh báo/vi phạm** trên khối (viền đỏ, tam giác) | 2 | ServiceTitan [S1] · Salesforce [SF6] |
| **P13** | **Today + ←/→ + chọn ngày** | 5 | Jobber [J1] · ServiceTitan [S1] · Salesforce [SF1][SF2] · Google [G1] · Notion [N1] |
| **P14** | Lọc theo **người** | 5 | Jobber [J1] · HCP [H1] · ServiceTitan [S1] · Salesforce [SF1] · Zoho [Z4] |
| **P15** | Lọc theo **khu vực** (zone, territory, ZIP) | 4 | HCP [H1] · ServiceTitan [S2] · Salesforce [SF1] · Zoho [Z4] |
| **P16** | Lọc theo **loại việc / trạng thái** | 3 | Jobber [J1] · ServiceTitan [S2] · Notion [N3] |
| **P17** | **Bản đồ** đi kèm lịch | 6 | Jobber [J1] · HCP [H1] · ServiceTitan [S1] · Salesforce [SF1] · Zoho [Z1] · Odoo [O2] |
| **P18** | Ẩn cuối tuần / chỉ giờ-ngày làm / chỉ người có ca | 4 | Jobber app [J4] · ServiceTitan [S1] · Zoho [Z2][Z3] · Notion [N2] |
| **P19** | Mobile KTV mở ra = **hôm nay của chính mình** (danh sách hoặc ngày) | 6 | Jobber [J4] · HCP [H2] · ServiceTitan [S3][S4] · Salesforce [SF7] · Zoho [Z5] · Odoo [O2] |
| **P20** | Có **màn trạng thái rỗng** được mô tả | 0 | Không hãng nào mô tả; ServiceTitan chỉ có FAQ "không thấy việc → xoá lọc" [S1] |

---

## (d) GWT nên làm gì cho màn Lịch (3–5 điều)

Bối cảnh khác ngành: hãng ngoài chia việc **theo giờ**; GWT chia **chuyến = 1 KTV × 1 khách × 1 ngày**, đi tỉnh nên 1 ngày thường 1–2 chuyến → **ô = ngày là đủ**, không cần trục giờ.

1. **Dạng mặc định = Điều phối tuần (KTV là hàng × 7 ngày), thêm hàng "Chưa giao KTV" trên cùng.** Đây chính là timeline theo người của ngành (P1) ở độ phân giải ngày; Lịch tháng giữ làm dạng tổng quan phụ (P2), Danh sách giữ cho tra cứu. Hàng "Chưa giao" theo P7. Thêm tuỳ chọn ẩn CN / chỉ KTV đang làm (P18).
2. **Panel "Chưa xếp chuyến" bật/tắt ở cạnh phải, có số đếm trên nút, kéo lượt bảo trì vào ô KTV×ngày để tạo chuyến** (P3, P4). Bắt buộc có đường không kéo (nút "Xếp" → chọn KTV + ngày) cho bàn phím/mobile (P5). Kéo chuyến về panel = bỏ xếp (P6, chỉ 1 hãng — làm sau nếu cần). Panel nhóm/lọc theo tỉnh để xếp gom vùng (P15).
3. **Khối chuyến tối đa 2 dòng**: dòng 1 tên khách, dòng 2 tỉnh/huyện + biểu tượng/đếm loại việc (lắp · bảo trì · ticket · lõi · thu tiền). Chi tiết đủ (địa chỉ, SĐT, danh sách việc) qua **Xem nhanh** khi bấm (P8, P9). **Màu theo trạng thái chuyến** — không theo KTV vì KTV đã là hàng (P10); chuyến xong mờ/xám (P11); chuyến quá hạn/thiếu thông tin có dấu cảnh báo (P12).
4. **Thanh điều hướng: Hôm nay · ← → · chọn ngày** + lọc **KTV, tỉnh/khu vực, loại việc, trạng thái** (P13–P16). Có bộ lọc → khi rỗng do lọc thì gợi ý "Xoá bộ lọc" (rút từ FAQ ServiceTitan, P20); màn rỗng còn lại GWT tự quyết theo DS vì ngành không có mẫu.
5. **Mobile KTV: mở ra danh sách "Chuyến hôm nay của tôi"**, chỉ chuyến của mình, vuốt sang ngày khác (P19). Bản đồ (P17) để lát sau — phổ biến nhưng không cần cho 5–10 KTV ở giai đoạn này.

---

## (e) Chưa kiểm / không tìm được nguồn

- **Chỉ đọc chữ trong tài liệu**, không xem ảnh chụp màn, không dùng thử app → bố cục chi tiết (độ rộng panel, vị trí chính xác nút) chưa kiểm.
- **Salesforce**: help.salesforce.com không tải được (trang JS) → chỉ dùng Trailhead; chưa có nguồn về mức zoom Gantt (giờ/ngày/tuần), nút Today, màu mặc định, kéo từ danh sách vào Gantt.
- **Odoo**: chưa có tài liệu Field Service bản mới về Gantt — chỉ có bản 13 `[O3]` + Planning bản 19 `[O1]` (trang Planning dài, phần thang thời gian / Today / gán open shift bằng kéo chưa đọc được). Panel backlog chính thức: không tìm thấy.
- **Housecall Pro**: chưa thấy nguồn về Today/←→ và dạng mặc định; chi tiết "Dispatch" là hàng hay cột theo giờ chưa rõ (nguồn chỉ nói "Unassigned là cột đầu").
- **Jobber**: không thấy nguồn ghi dạng mặc định; nội dung chữ trên khối (tên khách/địa chỉ) không được liệt kê.
- **Zoho**: dạng mặc định, màu theo trạng thái, Today/←→ chưa thấy nguồn; mobile chỉ có 1 FAQ.
- **Google Calendar / Notion Calendar**: không có khái niệm backlog điều phối (Notion chỉ qua database); nội dung khối, mặc định của Notion chưa có nguồn.
- **Trạng thái rỗng**: cả 8 hãng không mô tả.
- ServiceTitan: cuộn ngang liên tục ở bố cục dọc ghi "thuộc bản ST-83" → có thể chưa phát hành `[S1]`.

---

## Nguồn

| Mã | URL |
|---|---|
| J1 | https://help.getjobber.com/en/articles/schedule-overview-new-schedule/ |
| J2 | https://help.getjobber.com/es/articles/day-view-of-the-schedule-new-schedule/ |
| J3 | https://help.getjobber.com/es/articles/month-view-of-the-schedule-new-schedule/ |
| J4 | https://help.getjobber.com/es/articles/schedule-in-the-jobber-app/ |
| H1 | https://help.housecallpro.com/en/articles/6367496-schedule-page-overview |
| H2 | https://help.housecallpro.com/en/articles/1029139-viewing-your-schedule-in-the-field |
| S1 | https://help.servicetitan.com/docs/use-the-new-daily-and-weekly-dispatch-board |
| S2 | https://help.servicetitan.com/docs/use-the-job-tray-on-the-new-daily-and-weekly-dispatch-board |
| S3 | https://help.servicetitan.com/v1/docs/use-the-calendar-in-fma |
| S4 | https://help.servicetitan.com/docs/field-mobile-app (Home = lịch hôm nay; chỉ qua kết quả tìm kiếm, chưa mở trang) |
| SF1 | https://trailhead.salesforce.com/content/learn/modules/field-service-dispatcher-console-for-dispatchers/explore-the-dispatcher-console |
| SF2 | https://trailhead.salesforce.com/content/learn/modules/field-service-dispatcher-console-for-dispatchers/customize-your-view |
| SF3 | https://trailhead.salesforce.com/content/learn/modules/scheduling-console-basics/work-with-the-service-appointment-list |
| SF4 | https://trailhead.salesforce.com/content/learn/modules/field-service-dispatcher-console-for-dispatchers/manage-service-appointments |
| SF5 | https://trailhead.salesforce.com/content/learn/modules/field-service-lightning-scheduling-basics/update-a-schedule |
| SF6 | https://trailhead.salesforce.com/content/learn/modules/scheduling-console-basics/modify-appointments-in-the-gantt |
| SF7 | https://trailhead.salesforce.com/content/learn/modules/field-service-mobile/work-from-anywhere |
| O1 | https://www.odoo.com/documentation/19.0/applications/services/planning.html |
| O2 | https://www.odoo.com/documentation/19.0/applications/services/field_service/planning_itinerary.html |
| O3 | https://www.odoo.com/documentation/13.0/applications/services/fsm/overview/manage_employees_schedule.html |
| Z1 | https://help.zoho.com/portal/en/kb/fsm/schedule-and-dispatch/articles/dispatch-console |
| Z2 | https://help.zoho.com/portal/en/kb/fsm/schedule-and-dispatch/articles/dispatch-console-gantt |
| Z3 | https://help.zoho.com/portal/en/kb/fsm/schedule-and-dispatch/articles/dispatch-console-grid |
| Z4 | https://www.zoho.com/fsm/schedule-and-dispatch.html (trang sản phẩm, không phải help) |
| Z5 | https://help.zoho.com/portal/en/kb/fsm/faqs/mobile-application/articles/how-can-i-view-all-service-appointments-scheduled-for-a-particular-day-in-the-zoho-fsm-mobile-app |
| G1 | https://support.google.com/calendar/answer/6110849?hl=en&co=GENIE.Platform%3DDesktop |
| G2 | https://support.google.com/calendar/answer/6110849?co=GENIE.Platform%3DAndroid&hl=en |
| N1 | https://www.notion.com/help/guides/getting-started-with-notion-calendar |
| N2 | https://www.notion.com/help/notion-calendar-settings |
| N3 | https://www.notion.com/help/use-notion-calendar-with-notion |
| N4 | https://www.notion.com/help/calendars |
