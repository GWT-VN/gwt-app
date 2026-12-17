# Thiết kế: dashboard Tổng quan CSKH (17/12/2026)

> Trạng thái: **chờ CEO duyệt.** Chưa sửa code. Phần chi phí ticket để đợt sau (CEO 17/12: "làm dashboard trước, chi phí tính sau").

## 1. Vì sao

- **Ai dùng:** bộ phận vận hành — chị Trang, anh Như, chị Hiền (CEO 17/12).
- **Dùng để làm gì** (CEO 17/12): tổng hợp lỗi — **từng máy gặp lỗi nào nhiều nhất · phương án xử lý hiện tại là gì · chi phí bảo
  trì bao nhiêu**. Đầu ra cuối cùng là báo cáo gửi nhà cung cấp Trung Quốc xử lý; hôm nay họ tự tổng hợp tay (file "GWT
  After-sales & Warehouse", cập nhật 15 ngày/lần).
- **Hôm nay:** `/tong-quan` chỉ có 4 ô số (BH chờ duyệt · Ticket đang mở · Bảo trì cần làm · Data cần dọn), không biểu đồ, và
  nằm trong nhóm menu tạm "Theo dõi". `/bao-cao-loi` đã đếm lỗi theo nhóm / máy / tháng nhưng chỉ có bảng.

## 2. Mục tiêu · không làm · coi là hỏng

| | |
|---|---|
| Mục tiêu | Một màn mở ra là thấy: việc đang chờ (4 ô), máy nào lỗi gì nhiều nhất, lỗi đó xử lý theo hướng nào, bảo trì + lắp máy chạy ra sao theo tháng |
| Không làm (đợt này) | Chi phí ticket / chi phí bảo trì; xuất file gửi Trung Quốc; sửa hướng xử lý ngay trên dashboard |
| Coi là hỏng | Số trên dashboard **lệch** số ở Báo cáo lỗi / bảng Ticket khi bấm vào (mất tin ngay); dashboard thành màn thứ hai phải tự bảo trì logic đếm riêng |

## 3. Cách làm đã chọn — A (CEO 17/12)

| Cách | Đánh đổi | |
|---|---|---|
| **A. Tổng quan thành dashboard riêng, đầu menu CSKH** | Một màn trả lời đủ 3 câu; Báo cáo lỗi giữ làm màn xem sâu | **Chọn** |
| B. Gộp biểu đồ vào Báo cáo lỗi | Ít màn hơn, nhưng việc hôm nay và phân tích tách hai nơi | Loại |
| C. Dashboard theo từng máy | Xem sâu một máy tốt, không so được máy nào lỗi nhiều nhất | Loại |

**"Phương án xử lý" (CEO 17/12):** **hướng chuẩn của mã lỗi** (`loi_danh_muc.huong_xu_ly`) là cột chính; **cách đã làm thật**
ở ticket là số phụ.

## 4. Màn hình

```
Tổng quan CSKH                                              [12 tháng ▾]
[Ticket mở 12] [BH chờ duyệt 3] [Bảo trì cần làm 14] [Data cần dọn 71]    ← 4 ô StatCard như hôm nay, bấm = sang danh sách
┌ Lỗi theo mã máy ─────────────────────┐ ┌ Ticket lỗi mỗi tháng ───────┐
│ cột ngang chồng theo nhóm lỗi, top 10│ │ cột theo tháng, chồng nhóm │
└──────────────────────────────────────┘ └────────────────────────────┘
┌ Máy hay lỗi ─────────────────────────────────────────────────────────┐
│ Máy    Lỗi nhiều nhất  Lần  Hướng xử lý chuẩn   Đã xử lý             │
│ GN610  Rò rỉ van       14   Thay van áp          3/14 đã xử lý      │
│ WH30A  Áp yếu           9   Chưa có hướng ⚠      0/9 đã xử lý       │
└──────────────────────────────────────────────────────────────────────┘
┌ Bảo trì mỗi tháng: đã làm / quá hạn ┐ ┌ Máy lắp mới mỗi tháng ─────┐
```

- **Khổ hẹp (≤ 900):** biểu đồ xếp một cột; bảng "Máy hay lỗi" dùng đúng hành vi cuộn/thu cột của DS `Table`.
- **Bấm:** một cột máy / một dòng máy → `/bao-cao-loi?tab=may&m=<mã máy>` (đã lọc sẵn). Một tháng ở biểu đồ ticket →
  `/bao-cao-loi?tab=nhom&tu=<tháng>&den=<tháng>` (cùng cách đếm, xem §5). Ô số → danh sách như hôm nay.
- **Khoảng thời gian:** mặc định 12 tháng gần nhất; chọn được 3 / 6 / 12 tháng / từ đầu (ô chọn DS). Áp cho mọi biểu đồ + bảng,
  không áp cho 4 ô (4 ô là "đang chờ ngay bây giờ").

## 5. Dữ liệu từng khối (đo production 17/12, chỉ đọc)

| Khối | Nguồn | Có bao nhiêu |
|---|---|---|
| 4 ô số | `soLieuTongQuan()` đang có | đủ |
| Lỗi theo mã máy · Ticket lỗi mỗi tháng · bảng Máy hay lỗi | `duLieuTanSuat()` + `locBaoCao()` + `theoMay()` — **cùng hàm Báo cáo lỗi** | 133 ca lỗi · 17 mã máy · 24 mã lỗi |
| Hướng xử lý chuẩn | `loi_danh_muc.huong_xu_ly` (đã có màn Danh mục lỗi để điền) | **1/25 mã có hướng, 0 đã duyệt** |
| Đã xử lý (số phụ) | `ticket_may.trang_thai='da_xu_ly'` trên tổng ca của (máy × mã lỗi); rê chuột xem tối đa 3 ghi chú xử lý gần nhất (`ticket_lan_loi.xu_ly`) | 8/133 ca đã xử lý · 15 ghi chú xử lý |
| Bảo trì mỗi tháng | `maintenance_visit`: đã làm theo `completed_at`, quá hạn = `due_date` đã qua mà chưa làm | 475 lượt · 182 đã làm |
| Máy lắp mới | `installed_base.install_date` theo tháng | 571 máy · 256 trong 12 tháng |

- Hướng xử lý trống → ô hiện "Chưa có hướng" (cờ vàng) + link sang Danh mục lỗi đúng mã đó, để trưởng CS điền. Đây là cách
  dashboard đẩy dữ liệu đầy dần, không giả số.
- Không có khối "Thay lõi": `filter_replacement` trên production = 0 dòng → biểu đồ luôn rỗng. Thêm khi có dữ liệu.

**Cách đếm (quyết định của người viết sau vòng soát, CEO xem lại):**
- Biểu đồ lỗi + bảng đếm **ticket** (rework: 1 ticket = 1 máy + 1 mã lỗi), chỉ nhóm lỗi chính, bỏ ticket đã huỷ — đúng cách tab
  "Theo nhóm"/"Theo máy" của Báo cáo lỗi; vì thế link tháng đi sang tab Theo nhóm lọc đúng tháng (tab "Theo tháng" đếm khác: đếm
  ca, gồm cả huỷ).
- "Đã xử lý" không đếm "đổi máy": số đó nằm ở `ticket_muc`, đọc phải có quyền chi phí — để vào đợt chi phí.
- Hướng xử lý **có chữ nhưng chưa duyệt** vẫn hiện nguyên văn kèm nhãn "Chờ duyệt" (người vận hành cần thấy để duyệt; báo cáo gửi
  Trung Quốc ở đợt sau mới chỉ lấy hướng đã duyệt). Hướng đọc từ `loi_danh_muc` (cùng nguồn với ca lỗi), không theo `CSKH_NGUON`.
- Ô số thứ 3 giữ "Bảo trì cần làm" (quá hạn + sắp tới ≤ 30 ngày, khớp `/bao-tri`); biểu đồ bảo trì tách riêng "quá hạn".

## 6. Ràng buộc

- **Một nguồn đếm:** khối lỗi gọi đúng hàm của Báo cáo lỗi (`duLieuTanSuat`, `locBaoCao`, `theoMay`); không viết truy vấn đếm lỗi thứ hai.
- **DS trước:** biểu đồ = `components/ui/chart.tsx` (Recharts trong `ChartContainer`, màu theo ramp token đã chạy bộ kiểm
  dataviz); ô số = `StatCard`; bảng = DS `Table`; thẻ khối = `TheGap`/`Card` như các màn khác. Không hex/px trần.
- **Quyền:** trang gác như hôm nay (`coTheVaoCS`); khối lỗi cần `cs.ticket.xem` (hàm đã gác) — thiếu quyền thì ẩn khối, không
  đá khỏi trang (bẫy đã gặp với `listKhachChoDuyet`).
- **Menu:** "Tổng quan" ra khỏi nhóm tạm "Theo dõi", đứng **đầu** menu CSKH; bấm khu CSKH vào thẳng `/tong-quan`.
- **Nhóm lỗi:** nhánh rework chưa có PR #41 (nhóm lỗi trưởng CS tự quản); dùng đúng danh sách nhóm mà Báo cáo lỗi đang dùng
  trên nhánh, để khi gộp main hai màn đổi cùng lúc.
- Màu chuỗi theo nhóm lỗi phải cố định (nhóm X luôn một màu ở mọi biểu đồ).

## 7. Để người dựng tự quyết

- Chia component / file; tên hàm.
- Top N máy ở biểu đồ (gợi ý 10, còn lại gộp "Khác").
- Kiểu cột (ngang/dọc) nếu đo ra chữ mã máy bị cắt.
- Trạng thái rỗng / lỗi đọc từng khối (DS `EmptyState`).
